// Offline Download & Strict Whitelist JSON Import Utilities for KwhLabel Local v1.0.0
import { createBlankState, VALID_LABEL_TYPES } from './kwhlabel-engine.mjs';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function sanitizeFilename(name) {
  const clean = String(name || 'kwhlabel').toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return (clean || 'kwhlabel').slice(0, 48);
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadPdfBytes(bytes, filename) {
  triggerBlobDownload(new Blob([bytes], { type: 'application/pdf' }), filename);
}
export function downloadSvgFile(svgText, filename) {
  triggerBlobDownload(new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' }), filename);
}
export function downloadJsonFile(obj, filename) {
  triggerBlobDownload(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' }), filename);
}
export function downloadCsvText(csvText, filename) {
  triggerBlobDownload(new Blob([csvText], { type: 'text/csv;charset=utf-8' }), filename);
}

export function downloadPng300Dpi(svgText, widthPt, heightPt, filename) {
  const scale = 300 / 72;
  const pxW = Math.round(widthPt * scale);
  const pxH = Math.round(heightPt * scale);
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = pxW;
        canvas.height = pxH;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, pxW, pxH);
        ctx.drawImage(img, 0, 0, pxW, pxH);
        URL.revokeObjectURL(url);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return reject(new Error('Canvas PNG encoding failed.'));
          triggerBlobDownload(pngBlob, filename);
          resolve({ width: pxW, height: pxH });
        }, 'image/png');
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('SVG rasterization failed.'));
    };
    img.src = url;
  });
}

const STRING_KEYS = [
  'labelType', 'templateId', 'applianceCategory', 'brand', 'modelNumber',
  'categoryNote', 'capacitySpec', 'annualKwh', 'ratePerKwh', 'rangeLow', 'rangeHigh',
  'fanCfm', 'fanWatts', 'fanHoursPerDay', 'rawLumens', 'lampWatts', 'ratedHours',
  'kelvin', 'lightingHoursPerDay'
];
const BOOL_KEYS = ['containsMercury', 'includeFrontPdp', 'showEnergyStar', 'energyStarAttested'];

export function parseImportedKwhJson(rawText, rules, templates) {
  let doc;
  try { doc = JSON.parse(rawText); } catch { throw new Error('Invalid JSON syntax.'); }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('Root JSON must be an object.');
  if (doc.format !== 'kwhlabel-local-v1') throw new Error('Unsupported JSON format (expected "kwhlabel-local-v1").');
  if (!doc.state || typeof doc.state !== 'object' || Array.isArray(doc.state)) throw new Error('Missing "state" object.');

  const src = doc.state;
  const out = createBlankState();
  for (const k of STRING_KEYS) {
    if (src[k] !== undefined) {
      if (typeof src[k] !== 'string' && typeof src[k] !== 'number') {
        throw new Error(`Field "${k}" must be a scalar string or number.`);
      }
      out[k] = String(src[k]);
    }
  }
  for (const k of BOOL_KEYS) {
    if (src[k] !== undefined) {
      if (typeof src[k] !== 'boolean') throw new Error(`Field "${k}" must be a strict boolean.`);
      out[k] = src[k];
    }
  }
  if (!VALID_LABEL_TYPES.includes(out.labelType)) throw new Error(`Invalid labelType "${out.labelType}".`);
  if (!templates.some((t) => t.id === out.templateId)) throw new Error(`Unknown templateId "${out.templateId}".`);
  return { state: out };
}
