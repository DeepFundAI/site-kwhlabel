// Batch CSV Parser & Anti-Washout Re-Evaluator (up to 100 mixed SKUs, sku <= 28 WinAnsi)
import { createBlankState, evaluateCompliance, VALID_LABEL_TYPES } from './kwhlabel-engine.mjs';
import { layoutKwhLabel } from './label-layout.mjs';
import { findNonWinAnsiChars } from './winansi.mjs';

export const MAX_BATCH_ROWS = 100;

function parseCsvLines(text) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQ = false;
  const s = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (inQ) {
      if (ch === '"' && s[i + 1] === '"') { cur += '"'; i += 1; }
      else if (ch === '"') inQ = false;
      else cur += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += ch;
  }
  if (cur.length > 0 || row.length > 0) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function parseStrictBoolCell(raw, label, errs) {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === '') return false;
  if (v === 'true') return true;
  if (v === 'false') return false;
  errs.push({ code: 'CSV_INVALID_BOOL', msg: `${label} must be true, false, or blank (got "${raw}").` });
  return false;
}

function evaluateRowEntry(entry, sharedHeader, rules, templates) {
  const merged = { ...entry.baseState };
  if (sharedHeader.overrideBrand && sharedHeader.brand) merged.brand = sharedHeader.brand;
  if (sharedHeader.overrideRate && sharedHeader.ratePerKwh) merged.ratePerKwh = sharedHeader.ratePerKwh;
  // Strictly preserve per-row labelType, templateId, and csvRowErrors (anti-washout)
  merged.labelType = entry.rowLabelType;
  merged.templateId = entry.rowTemplateId;

  const comp = evaluateCompliance(merged, rules, templates);
  const allErrors = [...entry.csvRowErrors, ...comp.errors];
  const ready = allErrors.length === 0;
  const layout = ready ? layoutKwhLabel(merged, rules, templates) : null;

  return {
    ...entry,
    state: merged,
    errors: allErrors,
    warnings: comp.warnings,
    ready: Boolean(ready && layout && layout.ok),
    layout
  };
}

export function parseBatchCsv(csvText, sharedHeader, rules, templates) {
  const matrix = parseCsvLines(csvText);
  if (matrix.length < 2) {
    return { ok: false, fatalError: 'CSV must include a header row and at least 1 SKU row.', rows: [] };
  }
  const headers = matrix[0].map((h) => h.trim());
  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_BATCH_ROWS) {
    return { ok: false, fatalError: `Batch limit is ${MAX_BATCH_ROWS} SKUs (received ${dataRows.length}). Split your CSV.`, rows: [] };
  }

  const tplIds = new Set(templates.map((t) => t.id));
  const outRows = dataRows.map((cols, idx) => {
    const rec = {};
    headers.forEach((h, hi) => { rec[h] = (cols[hi] ?? '').trim(); });
    const csvRowErrors = [];
    const sku = rec.sku || '';
    if (!sku) csvRowErrors.push({ code: 'CSV_SKU_MISSING', msg: 'SKU is required.' });
    if (sku.length > 28) csvRowErrors.push({ code: 'CSV_SKU_TOO_LONG', msg: `SKU exceeds 28 chars (${sku.length}/28).` });
    const badSku = findNonWinAnsiChars(sku);
    if (badSku.length > 0) csvRowErrors.push({ code: 'CSV_SKU_NON_WINANSI', msg: `SKU contains non-WinAnsi char(s): ${badSku.join(' ')}.` });

    const rowLabelType = rec.labelType || '';
    if (!VALID_LABEL_TYPES.includes(rowLabelType)) {
      csvRowErrors.push({ code: 'CSV_INVALID_LABEL_TYPE', msg: `Invalid labelType "${rowLabelType}" (expected appliance, ceiling_fan, or lighting_facts).` });
    }
    const rowTemplateId = rec.templateId || '';
    if (!tplIds.has(rowTemplateId)) {
      csvRowErrors.push({ code: 'CSV_INVALID_TEMPLATE', msg: `Invalid templateId "${rowTemplateId}".` });
    }
    const containsMercury = parseStrictBoolCell(rec.containsMercury, 'containsMercury', csvRowErrors);

    const baseState = {
      ...createBlankState(),
      labelType: rowLabelType,
      templateId: rowTemplateId,
      brand: rec.brand || sharedHeader.brand || '',
      modelNumber: rec.modelNumber || '',
      categoryNote: rec.categoryNote || '',
      capacitySpec: rec.capacitySpec || '',
      annualKwh: rec.annualKwh || '',
      ratePerKwh: rec.ratePerKwh || sharedHeader.ratePerKwh || '',
      rangeLow: rec.rangeLow || '',
      rangeHigh: rec.rangeHigh || '',
      fanCfm: rec.fanCfm || '',
      fanWatts: rec.fanWatts || '',
      fanHoursPerDay: rec.fanHoursPerDay || '6.4',
      rawLumens: rec.rawLumens || '',
      lampWatts: rec.lampWatts || '',
      ratedHours: rec.ratedHours || '',
      kelvin: rec.kelvin || '',
      lightingHoursPerDay: rec.lightingHoursPerDay || '3.0',
      containsMercury,
      includeFrontPdp: false
    };

    const entry = { rowIndex: idx + 1, sku, rowLabelType, rowTemplateId, csvRowErrors, baseState };
    return evaluateRowEntry(entry, sharedHeader, rules, templates);
  });

  return { ok: true, fatalError: '', rows: outRows };
}

export function reevaluateBatchRows(rows, sharedHeader, rules, templates) {
  return rows.map((r) => evaluateRowEntry(r, sharedHeader, rules, templates));
}
