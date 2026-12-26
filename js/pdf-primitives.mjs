// Zero-dependency ISO 32000-1 Native DeviceCMYK Vector PDF 1.4 Primitives
// STRICT: Emits ONLY DeviceCMYK operators (k/K) — ZERO RGB (rg/RG) operators; explicit Tz reset inside every BT...ET
import { measureTextPt } from './text-metrics.mjs';
import { encodePdfWinAnsi } from './winansi.mjs';

export function f(n) { return Number(n).toFixed(2); }

const CMYK_MAP = {
  yellow: '0 0 1 0',
  black: '0 0 0 1',
  white: '0 0 0 0',
  gray20: '0 0 0 0.20'
};

export function cmykTuple(token) {
  return CMYK_MAP[token] || CMYK_MAP.black;
}

function fontTag(bold, italic) {
  if (bold && italic) return 'F4';
  if (bold) return 'F2';
  if (italic) return 'F3';
  return 'F1';
}

export function drawTextCmyk(ops, x, topY, text, fs, bold, colorToken, pageH, align = 'left', italic = false, scaleX = 1.0) {
  const display = String(text ?? '');
  const encoded = encodePdfWinAnsi(display);
  let tx = x;
  if (align === 'center') tx = x - measureTextPt(display, fs, bold, italic, scaleX) / 2;
  else if (align === 'right') tx = x - measureTextPt(display, fs, bold, italic, scaleX);
  const tzPct = Math.round(scaleX * 100);
  ops.push(`BT /${fontTag(bold, italic)} ${f(fs)} Tf ${tzPct} Tz ${cmykTuple(colorToken)} k ${f(tx)} ${f(pageH - topY)} Td (${encoded}) Tj ET`);
}

export function drawLineCmyk(ops, x1, topY1, x2, topY2, width, colorToken, pageH, dash = '') {
  const dashOp = dash ? `[${dash}] 0 d ` : '';
  ops.push(`q ${cmykTuple(colorToken)} K ${f(width)} w ${dashOp}${f(x1)} ${f(pageH - topY1)} m ${f(x2)} ${f(pageH - topY2)} l S Q`);
}

export function drawRectCmyk(ops, x, topY, w, h, { fill = '', stroke = '', strokeWidth = 0.8, dash = '' } = {}, pageH) {
  const py = pageH - topY - h;
  ops.push('q');
  if (fill) ops.push(`${cmykTuple(fill)} k`);
  if (stroke) ops.push(`${cmykTuple(stroke)} K ${f(strokeWidth)} w`);
  if (dash) ops.push(`[${dash}] 0 d`);
  const op = fill && stroke ? 'B' : fill ? 'f' : 'S';
  ops.push(`${f(x)} ${f(py)} ${f(w)} ${f(h)} re ${op}`);
  ops.push('Q');
}

export function drawPolygonCmyk(ops, points, { fill = 'black', stroke = '', strokeWidth = 0.8 } = {}, pageH) {
  if (!points || points.length < 3) return;
  ops.push('q');
  if (fill) ops.push(`${cmykTuple(fill)} k`);
  if (stroke) ops.push(`${cmykTuple(stroke)} K ${f(strokeWidth)} w`);
  const [x0, y0] = points[0];
  let path = `${f(x0)} ${f(pageH - y0)} m`;
  for (let i = 1; i < points.length; i += 1) {
    path += ` ${f(points[i][0])} ${f(pageH - points[i][1])} l`;
  }
  const op = fill && stroke ? 'B' : fill ? 'f' : 'S';
  ops.push(`${path} h ${op}`);
  ops.push('Q');
}

export function drawCircleCmyk(ops, cx, topCy, r, { fill = '', stroke = 'black', strokeWidth = 1.2 } = {}, pageH) {
  const cy = pageH - topCy;
  const k = 0.55228475 * r;
  ops.push('q');
  if (fill) ops.push(`${cmykTuple(fill)} k`);
  if (stroke) ops.push(`${cmykTuple(stroke)} K ${f(strokeWidth)} w`);
  const segs = [
    `${f(cx + r)} ${f(cy)} m`,
    `${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)} c`,
    `${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} c`,
    `${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)} c`,
    `${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} c`
  ];
  const op = fill && stroke ? 'B' : fill ? 'f' : 'S';
  ops.push(`${segs.join(' ')} h ${op}`);
  ops.push('Q');
}

export function assemblePdfDocument(pages) {
  const objects = [];
  const addObj = (body) => { objects.push(body); return objects.length; };
  const catalogId = addObj('');
  const pagesId = addObj('');
  const f1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const f3Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>');
  const f4Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>');

  const pageIds = [];
  for (const pg of pages) {
    const stream = pg.ops.join('\n') + '\n';
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    const pid = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${f(pg.w)} ${f(pg.h)}] /Resources << /Font << /F1 ${f1Id} 0 R /F2 ${f2Id} 0 R /F3 ${f3Id} 0 R /F4 ${f4Id} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pid);
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks = ['%PDF-1.4\n'];
  const offsets = [0];
  let byteLen = chunks[0].length;
  for (let i = 0; i < objects.length; i += 1) {
    offsets.push(byteLen);
    const block = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    chunks.push(block);
    byteLen += block.length;
  }
  const xrefPos = byteLen;
  chunks.push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objects.length; i += 1) {
    chunks.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);

  const text = chunks.join('');
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i) & 0xff;
  return bytes;
}
