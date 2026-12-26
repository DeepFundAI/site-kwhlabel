// Native DeviceCMYK PDF 1.4 Generator for 16 CFR Part 305 (Single Die, US Letter Proof Sheet & Batch Multi-Up)
import {
  assemblePdfDocument, drawCircleCmyk, drawLineCmyk,
  drawPolygonCmyk, drawRectCmyk, drawTextCmyk
} from './pdf-primitives.mjs';
import { measureTextPt, wrapText } from './text-metrics.mjs';

const MM_TO_PT = 72 / 25.4;

function drawPanelItemsCmyk(ops, items, ox, oy, pageH) {
  for (const it of items) {
    if (it.type === 'rect') {
      drawRectCmyk(ops, ox + it.x, oy + it.y, it.w, it.h, { fill: it.fill || '', stroke: it.stroke || '', strokeWidth: it.sw || 0.8 }, pageH);
    } else if (it.type === 'line') {
      drawLineCmyk(ops, ox + it.x1, oy + it.y1, ox + it.x2, oy + it.y2, it.sw || 0.8, it.color || 'black', pageH);
    } else if (it.type === 'polygon') {
      const shifted = it.points.map(([px, py]) => [ox + px, oy + py]);
      drawPolygonCmyk(ops, shifted, { fill: it.fill || 'black', stroke: it.stroke || '' }, pageH);
    } else if (it.type === 'circle') {
      drawCircleCmyk(ops, ox + it.cx, oy + it.cy, it.r, { fill: it.fill || '', stroke: it.stroke || 'black', strokeWidth: it.sw || 1.2 }, pageH);
    } else if (it.type === 'text') {
      drawTextCmyk(ops, ox + it.x, oy + it.y, it.text, it.fs, Boolean(it.bold), it.color || 'black', pageH, it.align || 'left', false, it.scaleX || 1.0);
    }
  }
}

function drawCropMarksCmyk(ops, x, y, w, h, pageH) {
  const g = 2;
  const len = 7;
  const segs = [
    [x - g - len, y, x - g, y], [x, y - g - len, x, y - g],
    [x + w + g, y, x + w + g + len, y], [x + w, y - g - len, x + w, y - g],
    [x - g - len, y + h, x - g, y + h], [x, y + h + g, x, y + h + g + len],
    [x + w + g, y + h, x + w + g + len, y + h], [x + w, y + h + g, x + w, y + h + g + len]
  ];
  for (const [x1, y1, x2, y2] of segs) {
    drawLineCmyk(ops, x1, y1, x2, y2, 0.6, 'black', pageH);
  }
}

function drawDualRulersCmyk(ops, pageW, topY, pageH) {
  const inLen = 6 * 72; // 432.00 pt exact
  const mmLen = 150 * MM_TO_PT; // 425.19685 pt exact
  const xIn = (pageW - inLen) / 2;
  const xMm = (pageW - mmLen) / 2;

  drawLineCmyk(ops, xIn, topY, xIn + inLen, topY, 0.8, 'black', pageH);
  for (let i = 0; i <= 6; i += 1) {
    const tx = xIn + i * 72;
    drawLineCmyk(ops, tx, topY - 5, tx, topY + 5, 0.7, 'black', pageH);
  }
  drawTextCmyk(ops, pageW / 2, topY - 7, 'CALIBRATION RULER: 6.00 in EXACT (VERIFY AT 100% PRINT SCALE)', 6.5, true, 'black', pageH, 'center');

  const yMm = topY + 34;
  drawLineCmyk(ops, xMm, yMm, xMm + mmLen, yMm, 0.8, 'black', pageH);
  for (let m = 0; m <= 150; m += 10) {
    const tx = xMm + m * MM_TO_PT;
    const h = m % 50 === 0 ? 5.5 : 3.0;
    drawLineCmyk(ops, tx, yMm - h, tx, yMm + h, 0.65, 'black', pageH);
  }
  drawTextCmyk(ops, pageW / 2, yMm - 7, 'METRIC CALIBRATION RULER: 150.0 mm EXACT', 6.5, true, 'black', pageH, 'center');
}

function fitBatchCaption(sku, tag, maxW) {
  const caption = `SKU: ${String(sku || '').trim()} (${tag})`;
  if (measureTextPt(caption, 6.8, true) <= maxW) return { fs: 6.8, lines: [caption] };
  return { fs: 6.0, lines: wrapText(caption, maxW, 6.0, true) };
}

export function generateSingleLabelPdf(layoutResult) {
  const tpl = layoutResult.template;
  if (tpl.isMultiUp) {
    const W = 612;
    const H = 792;
    const ops = [];
    drawRectCmyk(ops, 0, 0, W, H, { fill: 'white' }, H);
    drawTextCmyk(ops, W / 2, 26, 'US LETTER 8.5" x 11" 16 CFR PART 305 CMYK PROOF SHEET (100% ACTUAL SIZE)', 8.0, true, 'black', H, 'center');

    const panels = layoutResult.panels;
    if (panels.length === 1) {
      const pnl = panels[0];
      const ox = (W - pnl.panelW) / 2;
      const oy = 64;
      drawCropMarksCmyk(ops, ox, oy, pnl.panelW, pnl.panelH, H);
      drawPanelItemsCmyk(ops, pnl.items, ox, oy, H);
      if (pnl.panelH <= 260) {
        const oy2 = oy + pnl.panelH + 46;
        drawCropMarksCmyk(ops, ox, oy2, pnl.panelW, pnl.panelH, H);
        drawPanelItemsCmyk(ops, pnl.items, ox, oy2, H);
      }
    } else {
      const gap = 36;
      const totalW = panels[0].panelW + gap + panels[1].panelW;
      const x0 = (W - totalW) / 2;
      const y0 = 110;
      drawCropMarksCmyk(ops, x0, y0, panels[0].panelW, panels[0].panelH, H);
      drawPanelItemsCmyk(ops, panels[0].items, x0, y0, H);
      const x1 = x0 + panels[0].panelW + gap;
      drawCropMarksCmyk(ops, x1, y0, panels[1].panelW, panels[1].panelH, H);
      drawPanelItemsCmyk(ops, panels[1].items, x1, y0, H);
    }

    drawDualRulersCmyk(ops, W, 704, H);
    return assemblePdfDocument([{ w: W, h: H, ops }]);
  }

  const pages = layoutResult.panels.map((pnl) => {
    const ops = [];
    drawPanelItemsCmyk(ops, pnl.items, 0, 0, pnl.panelH);
    return { w: pnl.panelW, h: pnl.panelH, ops };
  });
  return assemblePdfDocument(pages);
}

export function generateBatchMultiUpPdf(readyItems) {
  const W = 612;
  const H = 792;
  // Pack 100%-scale labels cleanly onto US Letter pages: large EnergyGuide (w > 300) 1-per-page, compact panels 2-per-page
  const sheets = [];
  let pendingSmall = [];
  const flushSmall = () => {
    if (pendingSmall.length > 0) {
      sheets.push(pendingSmall);
      pendingSmall = [];
    }
  };
  for (const entry of readyItems) {
    const pnl = entry.layout.panels[0];
    const item = { sku: entry.sku, tag: `${entry.state.labelType.toUpperCase()} ${entry.state.templateId}`, panel: pnl };
    if (pnl.panelW > 300 || pnl.panelH > 320) {
      flushSmall();
      sheets.push([item]);
    } else {
      pendingSmall.push(item);
      if (pendingSmall.length === 2) flushSmall();
    }
  }
  flushSmall();

  const pages = sheets.map((slots, idx) => {
    const ops = [];
    drawRectCmyk(ops, 0, 0, W, H, { fill: 'white' }, H);
    drawTextCmyk(ops, W / 2, 26, `KWHLABEL LOCAL CMYK BATCH SHEET - PAGE ${idx + 1} OF ${sheets.length} (100% SCALE)`, 8.0, true, 'black', H, 'center');

    if (slots.length === 1) {
      const s = slots[0];
      const ox = (W - s.panel.panelW) / 2;
      const oy = 62;
      drawCropMarksCmyk(ops, ox, oy, s.panel.panelW, s.panel.panelH, H);
      drawPanelItemsCmyk(ops, s.panel.items, ox, oy, H);
      const cap = fitBatchCaption(s.sku, s.tag, s.panel.panelW);
      cap.lines.forEach((ln, li) => drawTextCmyk(ops, ox, oy + s.panel.panelH + 20 + li * 8, ln, cap.fs, true, 'black', H, 'left'));
    } else {
      slots.forEach((s, si) => {
        const ox = (W - s.panel.panelW) / 2;
        const oy = si === 0 ? 64 : 374;
        drawCropMarksCmyk(ops, ox, oy, s.panel.panelW, s.panel.panelH, H);
        drawPanelItemsCmyk(ops, s.panel.items, ox, oy, H);
        const cap = fitBatchCaption(s.sku, s.tag, Math.max(220, s.panel.panelW));
        cap.lines.forEach((ln, li) => drawTextCmyk(ops, ox, oy + s.panel.panelH + 20 + li * 8, ln, cap.fs, true, 'black', H, 'left'));
      });
    }
    drawDualRulersCmyk(ops, W, 704, H);
    return { w: W, h: H, ops };
  });

  return assemblePdfDocument(pages);
}
