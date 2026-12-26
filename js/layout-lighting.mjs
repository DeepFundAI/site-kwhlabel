// Pure Geometry Layout for 16 CFR §305.23 Lighting Facts (Side/Rear Box 2.5"x3.5" + Companion Front PDP Badge)
// Color tokens: 'white' (CMYK 0/0/0/0), 'black' (CMYK 0/0/0/100), 'gray20' (CMYK 0/0/0/20)
import { measureTextPt, wrapText } from './text-metrics.mjs';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function layoutLightingFactsPanels(state, computed) {
  const W = 180; // 2.5 in
  const H = 252; // 3.5 in
  const pad = 9;
  const items = [];
  const overflowErrors = [];

  items.push({ type: 'rect', x: 0, y: 0, w: W, h: H, fill: 'white' });
  items.push({ type: 'rect', x: 3, y: 3, w: W - 6, h: H - 6, stroke: 'black', sw: 1.5 });

  // Title header
  items.push({ type: 'text', x: pad, y: 20, text: 'Lighting Facts', fs: 15.5, bold: true, color: 'black' });
  items.push({ type: 'text', x: W - pad, y: 20, text: 'Per Bulb', fs: 7.5, bold: true, color: 'black', align: 'right' });
  items.push({ type: 'line', x1: pad, y1: 25, x2: W - pad, y2: 25, sw: 3.0, color: 'black' });

  // Brightness (rounded to nearest 5 lumens)
  let y = 38;
  items.push({ type: 'text', x: pad, y, text: 'Brightness', fs: 9.0, bold: true, color: 'black' });
  items.push({ type: 'text', x: W - pad, y, text: `${computed.brightnessLumens.toLocaleString('en-US')} lumens`, fs: 9.5, bold: true, color: 'black', align: 'right' });
  y += 5;
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 1.0, color: 'black' });

  // Estimated Yearly Energy Cost
  y += 11;
  items.push({ type: 'text', x: pad, y, text: 'Estimated Yearly', fs: 8.5, bold: true, color: 'black' });
  items.push({ type: 'text', x: pad, y: y + 9.5, text: 'Energy Cost', fs: 8.5, bold: true, color: 'black' });
  items.push({ type: 'text', x: W - pad, y: y + 6.5, text: computed.costDisplay, fs: 13.5, bold: true, color: 'black', align: 'right' });
  y += 18.5;
  items.push({ type: 'text', x: pad, y, text: `Based on ${computed.lightingHoursPerDay} hrs/day, ${computed.rateCentsDisplay}\u00a2/kWh`, fs: 6.2, bold: false, color: 'black' });
  y += 7.5;
  items.push({ type: 'text', x: pad, y, text: 'Cost depends on rates and use', fs: 6.0, bold: false, color: 'black' });
  y += 4.5;
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 1.0, color: 'black' });

  // Life
  y += 11;
  items.push({ type: 'text', x: pad, y, text: 'Life', fs: 9.0, bold: true, color: 'black' });
  items.push({ type: 'text', x: W - pad, y, text: `${computed.lifeYears.toFixed(1)} years`, fs: 9.5, bold: true, color: 'black', align: 'right' });
  y += 8.5;
  items.push({ type: 'text', x: pad, y, text: `Based on ${computed.lightingHoursPerDay} hrs/day (${computed.ratedHours.toLocaleString('en-US')} hrs)`, fs: 6.2, bold: false, color: 'black' });
  y += 4.5;
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 1.0, color: 'black' });

  // Light Appearance Kelvin Scale (2000K - 6500K, pointer clamped)
  y += 11;
  items.push({ type: 'text', x: pad, y, text: 'Light Appearance', fs: 8.8, bold: true, color: 'black' });
  const barX = pad + 4;
  const barW = W - (pad + 4) * 2;
  const barY = y + 20;
  items.push({ type: 'rect', x: barX, y: barY, w: barW, h: 7, fill: 'gray20', stroke: 'black', sw: 0.8 });
  const px = barX + clamp(computed.kelvinRatio, 0, 1) * barW;
  items.push({ type: 'polygon', points: [[px, barY - 1], [px - 4.2, barY - 7.5], [px + 4.2, barY - 7.5]], fill: 'black' });
  const kTag = `${computed.kelvin}K`;
  const halfK = measureTextPt(kTag, 6.8, true) / 2;
  items.push({ type: 'text', x: clamp(px, barX + halfK, barX + barW - halfK), y: barY - 9, text: kTag, fs: 6.8, bold: true, color: 'black', align: 'center' });
  items.push({ type: 'text', x: barX, y: barY + 14.5, text: 'Warm (2000K)', fs: 6.2, bold: false, color: 'black', align: 'left' });
  items.push({ type: 'text', x: barX + barW, y: barY + 14.5, text: 'Cool (6500K)', fs: 6.2, bold: false, color: 'black', align: 'right' });

  y = barY + 20;
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 1.0, color: 'black' });

  // Energy Used
  y += 11;
  items.push({ type: 'text', x: pad, y, text: 'Energy Used', fs: 9.0, bold: true, color: 'black' });
  items.push({ type: 'text', x: W - pad, y, text: `${computed.lampWatts} watts`, fs: 9.5, bold: true, color: 'black', align: 'right' });
  let blockBottomY = y + 3;

  // Optional Contains Mercury vector Hg circle + epa.gov/cfl (coexists cleanly with attested ENERGY STAR)
  if (computed.containsMercury) {
    const ruleY = blockBottomY + 2.5;
    items.push({ type: 'line', x1: pad, y1: ruleY, x2: W - pad, y2: ruleY, sw: 0.9, color: 'black' });
    const cx = pad + 9.5;
    const cy = ruleY + 13;
    items.push({ type: 'circle', cx, cy, r: 8.0, fill: 'white', stroke: 'black', sw: 1.3 });
    items.push({ type: 'text', x: cx, y: cy + 2.6, text: 'Hg', fs: 7.5, bold: true, color: 'black', align: 'center' });
    const hgLines = wrapText('Contains Mercury. For more on clean up and safe disposal, visit epa.gov/cfl.', W - pad * 2 - 26, 5.8, true);
    hgLines.forEach((ln, i) => {
      items.push({ type: 'text', x: pad + 21.5, y: ruleY + 8.5 + i * 7.0, text: ln, fs: 5.8, bold: i === 0, color: 'black' });
    });
    const textBottom = ruleY + 8.5 + (hgLines.length - 1) * 7.0 + 2.5;
    blockBottomY = Math.max(cy + 8.5, textBottom);
  }

  // Independent ENERGY STAR block (never swallowed when containsMercury is true)
  if (state.showEnergyStar && state.energyStarAttested) {
    const esRuleY = blockBottomY + 2.5;
    items.push({ type: 'line', x1: pad, y1: esRuleY, x2: W - pad, y2: esRuleY, sw: 0.7, color: 'black' });
    const esBaseY = esRuleY + 9.0;
    items.push({ type: 'text', x: pad, y: esBaseY, text: 'ENERGY STAR certified (EPA attested)', fs: 6.2, bold: true, color: 'black' });
    blockBottomY = esBaseY + 2.5;
  }

  // Model / Brand footer (full wrap, 0 silent truncation, explicit TEXT_OVERFLOW gate if vertical slot exceeded)
  const idFs = 5.6;
  const idLh = 7.0;
  const idLines = wrapText(`${state.brand} | ${state.modelNumber}`, W - pad * 2, idFs, false);
  const lastIdBaseY = H - 7.5;
  const firstIdBaseY = lastIdBaseY - (idLines.length - 1) * idLh;
  const firstIdTopY = firstIdBaseY - idFs * 0.85;
  if (firstIdTopY < blockBottomY + 2.5) {
    overflowErrors.push({
      code: 'TEXT_OVERFLOW',
      msg: `Lighting Facts Brand | Model footer requires ${idLines.length} lines and overflows the 2.5" x 3.5" panel by ${Math.ceil(blockBottomY + 2.5 - firstIdTopY)} pt. Shorten Brand or Model Number.`
    });
  } else {
    idLines.forEach((ln, i) => {
      items.push({ type: 'text', x: pad, y: firstIdBaseY + i * idLh, text: ln, fs: idFs, bold: false, color: 'black' });
    });
  }

  const panels = [{ panelW: W, panelH: H, tag: 'LIGHTING FACTS', items, overflowErrors }];

  if (state.includeFrontPdp !== false) {
    const fw = 156;
    const fh = 96;
    const fItems = [];
    fItems.push({ type: 'rect', x: 0, y: 0, w: fw, h: fh, fill: 'white' });
    fItems.push({ type: 'rect', x: 2, y: 2, w: fw - 4, h: fh - 4, stroke: 'black', sw: 1.4 });
    fItems.push({ type: 'rect', x: 2, y: 2, w: fw - 4, h: 17, fill: 'black' });
    fItems.push({ type: 'text', x: fw / 2, y: 13.5, text: 'FRONT PDP DISCLOSURE (§305.23)', fs: 6.6, bold: true, color: 'white', align: 'center' });
    fItems.push({ type: 'line', x1: fw / 2, y1: 19, x2: fw / 2, y2: fh - 16, sw: 0.9, color: 'black' });

    fItems.push({ type: 'text', x: fw * 0.25, y: 33, text: 'Brightness', fs: 7.6, bold: true, color: 'black', align: 'center' });
    fItems.push({ type: 'text', x: fw * 0.25, y: 54, text: `${computed.brightnessLumens}`, fs: 16, bold: true, color: 'black', align: 'center' });
    fItems.push({ type: 'text', x: fw * 0.25, y: 66, text: 'lumens', fs: 7.5, bold: false, color: 'black', align: 'center' });

    fItems.push({ type: 'text', x: fw * 0.75, y: 33, text: 'Est. Energy Cost', fs: 7.4, bold: true, color: 'black', align: 'center' });
    fItems.push({ type: 'text', x: fw * 0.75, y: 54, text: computed.costDisplay, fs: 15, bold: true, color: 'black', align: 'center' });
    fItems.push({ type: 'text', x: fw * 0.75, y: 66, text: 'per year', fs: 7.5, bold: false, color: 'black', align: 'center' });

    fItems.push({ type: 'line', x1: 2, y1: fh - 16, x2: fw - 2, y2: fh - 16, sw: 0.7, color: 'black' });
    fItems.push({ type: 'text', x: fw / 2, y: fh - 6, text: `Based on ${computed.lightingHoursPerDay} hrs/day, ${computed.rateCentsDisplay}\u00a2/kWh`, fs: 5.8, bold: false, color: 'black', align: 'center' });

    panels.push({ panelW: fw, panelH: fh, tag: 'FRONT PDP BADGE', items: fItems });
  }

  return panels;
}
