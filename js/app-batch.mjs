// Batch CSV Controller for KwhLabel Local v1.0.0 (up to 100 mixed SKUs, anti-washout shared header)
import { CSV_SAMPLES, KWHLABEL_RULES, KWHLABEL_TEMPLATES } from './data-bundle.mjs';
import { parseBatchCsv, reevaluateBatchRows } from './csv-batch.mjs';
import { renderKwhSvg } from './svg-renderer.mjs';
import { generateBatchMultiUpPdf } from './pdf-engine.mjs';
import { downloadCsvText, downloadPdfBytes, escapeHtml } from './export-utils.mjs';

let batchRows = [];
let selectedIdx = 0;

function readSharedHeader() {
  return {
    brand: (document.getElementById('b-brand')?.value || '').trim(),
    ratePerKwh: (document.getElementById('b-rate')?.value || '').trim(),
    overrideBrand: Boolean(document.getElementById('b-override-brand')?.checked),
    overrideRate: Boolean(document.getElementById('b-override-rate')?.checked)
  };
}

function setBatchStatus(msg, isError = false) {
  const el = document.getElementById('batch-status');
  if (!el) return;
  if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
  el.textContent = msg;
  el.className = `status-line mt-8 ${isError ? 'danger-banner' : ''}`;
  el.classList.remove('hidden');
}

function renderBatchTableAndPreview({ preserveFatal = false } = {}) {
  const readyRows = batchRows.filter((r) => r.ready);
  const blockedCount = batchRows.length - readyRows.length;
  document.getElementById('batch-summary').innerHTML =
    `<span class="badge neutral">Total: ${batchRows.length}</span> <span class="badge ok">Ready: ${readyRows.length}</span> <span class="badge ${blockedCount ? 'danger' : 'neutral'}">Blocked: ${blockedCount}</span>`;

  const tbody = document.getElementById('batch-tbody');
  tbody.innerHTML = batchRows.map((r, idx) => {
    const statusBadge = r.ready
      ? '<span class="badge ok">READY</span>'
      : `<span class="badge danger">BLOCKED (${r.errors.length})</span>`;
    const detail = r.ready
      ? `${escapeHtml(r.layout.compliance.computed.costDisplay || '')} · ${escapeHtml(r.state.brand)} ${escapeHtml(r.state.modelNumber)}`
      : escapeHtml(r.errors.map((e) => `[${e.code}] ${e.msg}`).join(' | '));
    return `
      <tr>
        <td>${r.rowIndex}</td>
        <td><span class="inline-code">${escapeHtml(r.sku)}</span></td>
        <td>${escapeHtml(r.rowLabelType)}</td>
        <td>${escapeHtml(r.rowTemplateId)}</td>
        <td>${statusBadge}</td>
        <td>${detail}</td>
        <td><button type="button" class="btn btn-sm" data-row-inspect="${idx}">Inspect</button></td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('button[data-row-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedIdx = Number(btn.dataset.rowInspect);
      renderSelectedPreview();
    });
  });

  const pdfBtn = document.getElementById('btn-batch-pdf');
  pdfBtn.disabled = readyRows.length === 0;
  const statusEl = document.getElementById('batch-status');
  const hasVisibleFatal = Boolean(statusEl && !statusEl.classList.contains('hidden') && statusEl.classList.contains('danger-banner'));
  if (readyRows.length === 0 && !preserveFatal && !hasVisibleFatal) setBatchStatus('');
  renderSelectedPreview();
}

function renderSelectedPreview() {
  const stage = document.getElementById('batch-preview-stage');
  const row = batchRows[selectedIdx] || batchRows[0];
  if (!row) {
    stage.innerHTML = '<div class="muted-txt">Parse a CSV to inspect individual SKU proofs.</div>';
    return;
  }
  if (!row.ready || !row.layout) {
    const firstErr = row.errors[0]?.msg || 'Blocked by compliance gate.';
    stage.innerHTML = `<div class="blocked-stage"><strong>Row #${row.rowIndex} (${escapeHtml(row.sku)}) BLOCKED</strong><p>${escapeHtml(firstErr)}</p></div>`;
    return;
  }
  stage.innerHTML = renderKwhSvg(row.layout);
}

function runParse() {
  const csvText = document.getElementById('csv-input').value;
  const res = parseBatchCsv(csvText, readSharedHeader(), KWHLABEL_RULES, KWHLABEL_TEMPLATES);
  if (!res.ok) {
    batchRows = [];
    setBatchStatus(res.fatalError, true);
    renderBatchTableAndPreview({ preserveFatal: true });
    return;
  }
  batchRows = res.rows;
  selectedIdx = 0;
  setBatchStatus(batchRows.some((r) => r.ready) ? `Parsed ${batchRows.length} SKU row(s) offline.` : '');
  renderBatchTableAndPreview();
}

function runHotReeval() {
  if (batchRows.length === 0) return;
  batchRows = reevaluateBatchRows(batchRows, readSharedHeader(), KWHLABEL_RULES, KWHLABEL_TEMPLATES);
  setBatchStatus('');
  renderBatchTableAndPreview();
}

function init() {
  document.getElementById('csv-input').value = CSV_SAMPLES.sampleCsv;
  document.getElementById('btn-parse-csv').addEventListener('click', runParse);
  document.getElementById('btn-sample-csv').addEventListener('click', () => {
    document.getElementById('csv-input').value = CSV_SAMPLES.sampleCsv;
    runParse();
  });
  document.getElementById('btn-download-sample').addEventListener('click', () => {
    try {
      downloadCsvText(CSV_SAMPLES.sampleCsv + '\n', 'kwhlabel-sample-6skus.csv');
      setBatchStatus('Downloaded 6-SKU mixed sample CSV locally.');
    } catch (err) { setBatchStatus(`Sample CSV download failed: ${err.message}`, true); }
  });
  document.getElementById('input-csv-file').addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      document.getElementById('csv-input').value = await file.text();
      runParse();
    } catch (err) { setBatchStatus(`CSV read error: ${err.message}`, true); }
    finally { ev.target.value = ''; }
  });

  ['b-brand', 'b-rate', 'b-override-brand', 'b-override-rate'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', runHotReeval);
  });

  document.getElementById('btn-batch-pdf').addEventListener('click', () => {
    const ready = batchRows.filter((r) => r.ready);
    if (ready.length === 0) return;
    try {
      const bytes = generateBatchMultiUpPdf(ready);
      downloadPdfBytes(bytes, `kwhlabel-batch-${ready.length}skus-cmyk.pdf`);
      setBatchStatus(`Exported Native DeviceCMYK Batch Proof PDF (${ready.length} ready SKU(s) · ${bytes.length} bytes).`);
    } catch (err) { setBatchStatus(`Batch PDF export failed: ${err.message}`, true); }
  });

  runParse();
}

init();
