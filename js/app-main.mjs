// Workbench Controller for KwhLabel Local v1.0.0 (100% client-side, zero fetch)
import { KWHLABEL_PRESETS, KWHLABEL_RULES, KWHLABEL_TEMPLATES } from './data-bundle.mjs';
import { createBlankState } from './kwhlabel-engine.mjs';
import { layoutKwhLabel } from './label-layout.mjs';
import { renderKwhSvg, renderWebBadgeSvg } from './svg-renderer.mjs';
import { generateSingleLabelPdf } from './pdf-engine.mjs';
import {
  downloadJsonFile, downloadPdfBytes, downloadPng300Dpi, downloadSvgFile,
  escapeHtml, parseImportedKwhJson, sanitizeFilename
} from './export-utils.mjs';
import { bindFormListeners, syncFormFromState } from './app-main-form.mjs';

const state = createBlankState();
let activePresetId = KWHLABEL_PRESETS[0].id;
let lastLayout = null;
let lastSvg = '';

function clonePreset(p) { return JSON.parse(JSON.stringify(p.state)); }

function setExportStatus(msg, isError = false) {
  const el = document.getElementById('export-status');
  if (!el) return;
  if (!msg) { el.classList.add('hidden'); el.textContent = ''; return; }
  el.textContent = msg;
  el.className = `status-line mt-8 ${isError ? 'danger-banner' : ''}`;
  el.classList.remove('hidden');
}

function renderChips() {
  const pBox = document.getElementById('preset-chips');
  if (pBox) {
    pBox.innerHTML = KWHLABEL_PRESETS.map((p) => (
      `<button type="button" class="chip${p.id === activePresetId ? ' active' : ''}" data-preset-id="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    )).join('');
    pBox.querySelectorAll('button[data-preset-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = KWHLABEL_PRESETS.find((x) => x.id === btn.dataset.presetId);
        if (!found) return;
        activePresetId = found.id;
        Object.assign(state, createBlankState(), clonePreset(found));
        syncFormFromState(state);
        setExportStatus('');
        refresh();
      });
    });
  }

  const dBox = document.getElementById('die-chips');
  if (dBox) {
    const allowed = KWHLABEL_TEMPLATES.filter((t) => t.allowedTypes.includes(state.labelType));
    dBox.innerHTML = allowed.map((t) => (
      `<button type="button" class="chip${t.id === state.templateId ? ' active' : ''}" data-tpl-id="${escapeHtml(t.id)}">${escapeHtml(t.shortName)}</button>`
    )).join('');
    dBox.querySelectorAll('button[data-tpl-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.templateId = btn.dataset.tplId;
        setExportStatus('');
        refresh();
      });
    });
  }

  const rBox = document.getElementById('rate-chips');
  if (rBox) {
    rBox.innerHTML = KWHLABEL_RULES.ratePresets.map((rp) => (
      `<button type="button" class="chip${Number(state.ratePerKwh) === rp.value ? ' active' : ''}" data-rate="${rp.value}">${escapeHtml(rp.label)}</button>`
    )).join('');
    rBox.querySelectorAll('button[data-rate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.ratePerKwh = btn.dataset.rate;
        const inp = document.getElementById('f-ratePerKwh');
        if (inp) inp.value = state.ratePerKwh;
        setExportStatus('');
        refresh();
      });
    });
  }
}

function refresh() {
  renderChips();
  const layout = layoutKwhLabel(state, KWHLABEL_RULES, KWHLABEL_TEMPLATES);
  lastLayout = layout;
  const comp = layout.compliance;
  const c = comp.computed;

  document.getElementById('kpi-cost').textContent = c.costDisplay || '--';
  document.getElementById('kpi-metric').textContent = state.labelType === 'lighting_facts'
    ? (c.brightnessLumens ? `${c.brightnessLumens} lm / ${c.lifeYears} yrs` : '--')
    : state.labelType === 'ceiling_fan'
      ? (c.airflowEfficiency ? `${c.airflowEfficiency} CFM/W` : '--')
      : (c.annualKwh ? `${c.annualKwh} kWh/yr` : '--');
  document.getElementById('kpi-color').textContent = state.labelType === 'lighting_facts'
    ? 'CMYK 0/0/0/100'
    : 'CMYK 0/0/100/0 + K';

  const ready = layout.ok;
  const badge = document.getElementById('audit-badge');
  badge.textContent = ready ? 'COMPLIANT · READY' : `BLOCKED (${comp.errors.length})`;
  badge.className = `badge ${ready ? 'ok' : 'danger'}`;

  const alertsEl = document.getElementById('compliance-alerts');
  const items = [
    ...comp.errors.map((e) => `<li class="alert-danger">[${escapeHtml(e.code)}] ${escapeHtml(e.msg)}</li>`),
    ...comp.warnings.map((w) => `<li class="alert-warn">[${escapeHtml(w.code)}] ${escapeHtml(w.msg)}</li>`)
  ];
  alertsEl.innerHTML = items.length > 0
    ? `<ul class="alert-list">${items.join('')}</ul>`
    : `<div class="status-line">All 16 CFR Part 305 gates passed (${escapeHtml(layout.template.cfr)} · ${escapeHtml(layout.template.shortName)}).</div>`;

  const stage = document.getElementById('svg-stage');
  if (ready) {
    lastSvg = renderKwhSvg(layout);
    stage.innerHTML = lastSvg;
  } else {
    lastSvg = '';
    setExportStatus('');
    stage.innerHTML = `<div class="blocked-stage"><strong>Prepress Export Blocked (${comp.errors.length} gate${comp.errors.length > 1 ? 's' : ''})</strong><p>${escapeHtml(comp.errors[0].msg)}</p></div>`;
  }

  ['btn-pdf', 'btn-svg', 'btn-png', 'btn-web-badge'].forEach((id) => {
    const b = document.getElementById(id);
    if (b) b.disabled = !ready;
  });
}

function init() {
  Object.assign(state, createBlankState(), clonePreset(KWHLABEL_PRESETS[0]));
  syncFormFromState(state);
  bindFormListeners(state, KWHLABEL_RULES, KWHLABEL_TEMPLATES, () => { setExportStatus(''); refresh(); });

  document.getElementById('btn-pdf').addEventListener('click', () => {
    try {
      const bytes = generateSingleLabelPdf(lastLayout);
      const fname = `${sanitizeFilename(state.modelNumber || state.brand)}-${state.templateId}-cmyk.pdf`;
      downloadPdfBytes(bytes, fname);
      setExportStatus(`Exported Native DeviceCMYK Vector PDF (${fname} · ${bytes.length} bytes).`);
    } catch (err) { setExportStatus(`PDF export failed: ${err.message}`, true); }
  });

  document.getElementById('btn-svg').addEventListener('click', () => {
    try {
      const fname = `${sanitizeFilename(state.modelNumber || state.brand)}-${state.templateId}.svg`;
      downloadSvgFile(lastSvg, fname);
      setExportStatus(`Exported Vector SVG (${fname}).`);
    } catch (err) { setExportStatus(`SVG export failed: ${err.message}`, true); }
  });

  document.getElementById('btn-png').addEventListener('click', async () => {
    const btn = document.getElementById('btn-png');
    btn.disabled = true;
    try {
      const p0 = lastLayout.panels[0];
      const totalW = lastLayout.panels.length > 1 ? p0.panelW + 16 + lastLayout.panels[1].panelW : p0.panelW;
      const totalH = lastLayout.panels.length > 1 ? Math.max(p0.panelH, lastLayout.panels[1].panelH) : p0.panelH;
      const fname = `${sanitizeFilename(state.modelNumber || state.brand)}-${state.templateId}-300dpi.png`;
      const meta = await downloadPng300Dpi(lastSvg, totalW, totalH, fname);
      setExportStatus(`Exported 300 DPI Web PNG (${meta.width}x${meta.height} px · ${fname}).`);
    } catch (err) { setExportStatus(`PNG export failed: ${err.message}`, true); }
    finally { refresh(); }
  });

  document.getElementById('btn-web-badge').addEventListener('click', () => {
    try {
      const badgeSvg = renderWebBadgeSvg(state, lastLayout.compliance.computed);
      const fname = `${sanitizeFilename(state.modelNumber || state.brand)}-305-27-badge.svg`;
      downloadSvgFile(badgeSvg, fname);
      setExportStatus(`Exported 16 CFR §305.27 E-Commerce Web Badge SVG (${fname}).`);
    } catch (err) { setExportStatus(`Web badge export failed: ${err.message}`, true); }
  });

  document.getElementById('btn-json-export').addEventListener('click', () => {
    try {
      downloadJsonFile({ format: 'kwhlabel-local-v1', exportedAt: new Date().toISOString(), state }, `${sanitizeFilename(state.modelNumber || state.brand)}-backup.json`);
      setExportStatus('Saved local JSON backup (no data uploaded).');
    } catch (err) { setExportStatus(`JSON export failed: ${err.message}`, true); }
  });

  document.getElementById('input-json-import').addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseImportedKwhJson(await file.text(), KWHLABEL_RULES, KWHLABEL_TEMPLATES);
      activePresetId = '';
      Object.assign(state, createBlankState(), parsed.state);
      syncFormFromState(state);
      refresh();
      setExportStatus(`Imported local JSON backup (${file.name}).`);
    } catch (err) { setExportStatus(err.message, true); }
    finally { ev.target.value = ''; }
  });

  refresh();
}

init();
