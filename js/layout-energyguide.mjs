// Pure Geometry Layout for 16 CFR §305.20 Appliance & §305.21 Ceiling Fan EnergyGuide Labels
// Color tokens: 'yellow' (CMYK 0/0/100/0), 'black' (CMYK 0/0/0/100), 'white' (CMYK 0/0/0/0)
import { measureTextPt, wrapText } from './text-metrics.mjs';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function pushRangeScale(items, { x, y, w, low, high, value, ratio, fontPt, pointerLabel }) {
  const barH = 8;
  items.push({ type: 'rect', x, y, w, h: barH, fill: 'white', stroke: 'black', sw: 1.0 });
  items.push({ type: 'line', x1: x, y1: y - 3, x2: x, y2: y + barH + 3, sw: 1.4, color: 'black' });
  items.push({ type: 'line', x1: x + w, y1: y - 3, x2: x + w, y2: y + barH + 3, sw: 1.4, color: 'black' });

  const px = x + clamp(ratio, 0, 1) * w;
  items.push({ type: 'polygon', points: [[px, y - 1], [px - 5.5, y - 10], [px + 5.5, y - 10]], fill: 'black' });

  const tag = pointerLabel || `$${value}`;
  const halfW = measureTextPt(tag, fontPt, true) / 2;
  const clampedX = clamp(px, x + halfW + 1, x + w - halfW - 1);
  items.push({ type: 'text', x: clampedX, y: y - 13, text: tag, fs: fontPt, bold: true, color: 'black', align: 'center' });

  items.push({ type: 'text', x, y: y + barH + fontPt + 4, text: `$${low}`, fs: fontPt, bold: true, color: 'black', align: 'left' });
  items.push({ type: 'text', x: x + w, y: y + barH + fontPt + 4, text: `$${high}`, fs: fontPt, bold: true, color: 'black', align: 'right' });
  items.push({ type: 'text', x: x + w / 2, y: y + barH + fontPt + 4, text: 'Cost Range of Similar Models', fs: Math.max(6.2, fontPt - 0.8), bold: false, color: 'black', align: 'center' });
}

export function layoutApplianceEnergyGuide(state, computed, W, H) {
  const compact = H < 450;
  const pad = compact ? 14 : 18;
  const items = [];
  items.push({ type: 'rect', x: 0, y: 0, w: W, h: H, fill: 'yellow' });
  items.push({ type: 'rect', x: 3, y: 3, w: W - 6, h: H - 6, stroke: 'black', sw: 1.4 });

  // Top Federal header bar
  const hdrH = compact ? 28 : 34;
  items.push({ type: 'rect', x: 0, y: 0, w: W, h: hdrH, fill: 'black' });
  items.push({ type: 'text', x: pad, y: compact ? 18 : 21, text: 'U.S. Government', fs: compact ? 10 : 11.5, bold: true, color: 'white', align: 'left' });
  const fedLines = wrapText('Federal law prohibits removal of this label before consumer purchase.', W - 150, compact ? 6.8 : 7.4, false);
  fedLines.slice(0, 2).forEach((ln, i) => {
    items.push({ type: 'text', x: W - pad, y: (compact ? 11.5 : 13.5) + i * (compact ? 8.5 : 9.5), text: ln, fs: compact ? 6.8 : 7.4, bold: false, color: 'white', align: 'right' });
  });

  // ENERGYGUIDE wordmark
  let y = hdrH + (compact ? 25 : 32);
  items.push({ type: 'text', x: W / 2, y, text: 'ENERGYGUIDE', fs: compact ? 22 : 28, bold: true, color: 'black', align: 'center' });
  y += compact ? 8 : 10;
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 1.8, color: 'black' });

  // Product / Brand / Model / Capacity grid (full wrap, 0 silent truncation, dynamic height + overflow gate)
  y += compact ? 12 : 15;
  const overflowErrors = [];
  const colW = (W - pad * 2 - 12) / 2;
  const safeColW = colW - 1;
  const catFs = compact ? 8.0 : 8.8;
  const catLh = compact ? 9.6 : 10.5;
  const capFs = compact ? 7.2 : 7.8;
  const capLh = compact ? 8.8 : 9.6;
  const metaFs = compact ? 7.6 : 8.2;
  const metaLh = compact ? 9.2 : 10.0;

  let ly = y;
  const leftLines = wrapText(state.categoryNote || 'Covered Appliance', safeColW, catFs, true);
  leftLines.forEach((ln) => {
    items.push({ type: 'text', x: pad, y: ly, text: ln, fs: catFs, bold: true, color: 'black' });
    ly += catLh;
  });
  if (state.capacitySpec) {
    ly += 1.5;
    const capLines = wrapText(`Capacity: ${state.capacitySpec}`, safeColW, capFs, false);
    capLines.forEach((ln) => {
      items.push({ type: 'text', x: pad, y: ly, text: ln, fs: capFs, bold: false, color: 'black' });
      ly += capLh;
    });
  }

  const rightX = pad + colW + 12;
  let ry = y;
  const brandLines = wrapText(`Brand: ${state.brand}`, safeColW, metaFs, false);
  brandLines.forEach((ln) => {
    items.push({ type: 'text', x: rightX, y: ry, text: ln, fs: metaFs, bold: false, color: 'black' });
    ry += metaLh;
  });
  ry += 1.5;
  const modelLines = wrapText(`Model: ${state.modelNumber}`, safeColW, metaFs, true);
  modelLines.forEach((ln) => {
    items.push({ type: 'text', x: rightX, y: ry, text: ln, fs: metaFs, bold: true, color: 'black' });
    ry += metaLh;
  });

  const minGridBottom = y + (compact ? 38 : 46);
  y = Math.max(minGridBottom, Math.max(ly, ry) - 2);
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 1.0, color: 'black' });

  // Compare notice + Primary Yearly Energy Cost
  y += compact ? 13 : 17;
  items.push({ type: 'text', x: W / 2, y, text: 'Compare ONLY to other labels with yellow numbers.', fs: compact ? 7.6 : 8.4, bold: true, color: 'black', align: 'center' });
  y += compact ? 10 : 12;
  items.push({ type: 'text', x: W / 2, y, text: 'Labels with yellow numbers are based on the same test procedures.', fs: compact ? 6.8 : 7.4, bold: false, color: 'black', align: 'center' });

  y += compact ? 20 : 28;
  items.push({ type: 'text', x: W / 2, y, text: 'Estimated Yearly Energy Cost', fs: compact ? 11.5 : 13.5, bold: true, color: 'black', align: 'center' });
  y += compact ? 36 : 48;
  items.push({ type: 'text', x: W / 2, y, text: computed.costDisplay, fs: compact ? 34 : 46, bold: true, color: 'black', align: 'center' });

  // Comparability Scale with clamped endpoint pointer
  const scaleY = y + (compact ? 26 : 36);
  pushRangeScale(items, {
    x: pad + 18, y: scaleY, w: W - (pad + 18) * 2,
    low: computed.rangeLow, high: computed.rangeHigh,
    value: computed.estimatedYearlyCost, ratio: computed.sliderRatio,
    fontPt: compact ? 7.8 : 8.6, pointerLabel: `This Model: ${computed.costDisplay}`
  });

  // Estimated Yearly Electricity Use
  y = scaleY + (compact ? 38 : 48);
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 0.9, color: 'black' });
  y += compact ? 18 : 24;
  items.push({ type: 'text', x: W / 2, y, text: 'Estimated Yearly Electricity Use', fs: compact ? 9.5 : 11.0, bold: true, color: 'black', align: 'center' });
  y += compact ? 22 : 28;
  items.push({ type: 'text', x: W / 2, y, text: `${computed.annualKwh.toLocaleString('en-US')} kWh`, fs: compact ? 19 : 24, bold: true, color: 'black', align: 'center' });

  // Footer statutory bullets & optional attested ENERGY STAR note
  y += compact ? 14 : 20;
  items.push({ type: 'line', x1: pad, y1: y, x2: W - pad, y2: y, sw: 0.9, color: 'black' });
  y += compact ? 12 : 16;
  const bullets = [
    '\u2022 Your cost will depend on your utility rates and use.',
    '\u2022 Cost range based only on models of similar capacity and features.',
    `\u2022 Estimated energy cost based on a national average electricity cost of ${computed.rateCentsDisplay} cents per kWh.`
  ];
  const bFs = compact ? 6.8 : 7.6;
  const bLh = compact ? 9.2 : 10.8;
  for (const b of bullets) {
    for (const ln of wrapText(b, W - pad * 2, bFs, false)) {
      items.push({ type: 'text', x: pad, y, text: ln, fs: bFs, bold: false, color: 'black' });
      y += bLh;
    }
  }
  let contentBottomY = y - bLh + 3;
  if (state.showEnergyStar && state.energyStarAttested) {
    y += 3;
    items.push({ type: 'rect', x: pad, y: y - 9, w: W - pad * 2, h: 16, fill: 'white', stroke: 'black', sw: 0.9 });
    items.push({ type: 'text', x: W / 2, y: y + 2, text: 'ENERGY STAR CERTIFIED (Manufacturer EPA Attested - energystar.gov)', fs: compact ? 6.6 : 7.2, bold: true, color: 'black', align: 'center' });
    contentBottomY = y + 9;
  }
  const footerBaseY = H - (compact ? 11 : 14);
  const footerFs = compact ? 8.2 : 9.2;
  const footerLimitY = footerBaseY - footerFs * 0.85 - 3.5;
  if (contentBottomY > footerLimitY) {
    overflowErrors.push({
      code: 'TEXT_OVERFLOW',
      msg: `Appliance identity fields overflow the ${(W / 72).toFixed(2)}" x ${(H / 72).toFixed(3)}" EnergyGuide vertical slot by ${Math.ceil(contentBottomY - footerLimitY)} pt. Shorten Product Description, Capacity, Brand, or Model${compact ? ' or switch to the 5.25" x 7.375" die' : ''}.`
    });
  }
  items.push({ type: 'text', x: pad, y: footerBaseY, text: '16 CFR Part 305 Prepress', fs: 6.5, bold: false, color: 'black', align: 'left' });
  items.push({ type: 'text', x: W - pad, y: footerBaseY, text: 'ftc.gov/energy', fs: footerFs, bold: true, color: 'black', align: 'right' });

  return { panelW: W, panelH: H, tag: 'ENERGYGUIDE', items, overflowErrors };
}

export function layoutCeilingFanEnergyGuide(state, computed, W, H) {
  const isBox = W >= 350;
  const pad = isBox ? 16 : 10;
  const items = [];
  const overflowErrors = [];
  items.push({ type: 'rect', x: 0, y: 0, w: W, h: H, fill: 'yellow' });
  items.push({ type: 'rect', x: 2.5, y: 2.5, w: W - 5, h: H - 5, stroke: 'black', sw: 1.3 });

  const hdrH = isBox ? 32 : 22;
  items.push({ type: 'rect', x: 0, y: 0, w: W, h: hdrH, fill: 'black' });
  const egFs = isBox ? 18 : 13;
  const egW = measureTextPt('ENERGYGUIDE', egFs, true);
  items.push({ type: 'text', x: pad, y: isBox ? 22 : 15, text: 'ENERGYGUIDE', fs: egFs, bold: true, color: 'white', align: 'left' });

  // Bounded top-right Brand | Model slot (0 collision with ENERGYGUIDE, 0 left-border OOB, 0 silent truncation)
  const topGap = isBox ? 10 : 8;
  const topRightMaxW = W - pad - (pad + egW + topGap);
  const topMetaText = `${state.brand} | ${state.modelNumber}`;
  const topSingleFs = isBox ? 8.2 : 6.6;
  if (measureTextPt(topMetaText, topSingleFs, false) <= topRightMaxW) {
    items.push({ type: 'text', x: W - pad, y: isBox ? 20 : 14, text: topMetaText, fs: topSingleFs, bold: false, color: 'white', align: 'right' });
  } else {
    const topTwoFs = isBox ? 7.2 : 5.8;
    const topLines = wrapText(topMetaText, topRightMaxW, topTwoFs, false);
    if (topLines.length <= 2) {
      const startY = isBox ? 12.5 : 9.2;
      const stepY = isBox ? 10.0 : 7.6;
      topLines.forEach((ln, i) => {
        items.push({ type: 'text', x: W - pad, y: startY + i * stepY, text: ln, fs: topTwoFs, bold: false, color: 'white', align: 'right' });
      });
    } else {
      overflowErrors.push({
        code: 'TEXT_OVERFLOW',
        msg: `Ceiling Fan header ("Brand | Model") requires ${topLines.length} lines inside the ${Math.floor(topRightMaxW)} pt header slot on the ${(W / 72).toFixed(2)}" x ${(H / 72).toFixed(1)}" die. Shorten Brand/Model${!isBox ? ' or switch to the 5.25" x 5.5" template' : ''}.`
      });
    }
  }

  const topY = hdrH + (isBox ? 16 : 10);
  const midX = W * 0.52;
  items.push({ type: 'line', x1: midX, y1: topY - 4, x2: midX, y2: H - (isBox ? 76 : 44), sw: 1.0, color: 'black' });

  // Left half: Estimated Yearly Energy Cost + Comparability Scale
  const leftCx = (pad + midX - 6) / 2;
  items.push({ type: 'text', x: leftCx, y: topY + (isBox ? 10 : 6), text: 'Estimated Yearly', fs: isBox ? 10.5 : 8.2, bold: true, color: 'black', align: 'center' });
  items.push({ type: 'text', x: leftCx, y: topY + (isBox ? 22 : 15), text: 'Energy Cost', fs: isBox ? 10.5 : 8.2, bold: true, color: 'black', align: 'center' });
  items.push({ type: 'text', x: leftCx, y: topY + (isBox ? 64 : 44), text: computed.costDisplay, fs: isBox ? 36 : 26, bold: true, color: 'black', align: 'center' });

  pushRangeScale(items, {
    x: pad + 4, y: topY + (isBox ? 102 : 70), w: midX - pad - 14,
    low: computed.rangeLow, high: computed.rangeHigh,
    value: computed.estimatedYearlyCost, ratio: computed.sliderRatio,
    fontPt: isBox ? 7.6 : 6.3, pointerLabel: computed.costDisplay
  });

  // Right half: Airflow & Airflow Efficiency
  const rx = midX + (isBox ? 12 : 8);
  const rightW = W - rx - pad;
  const rightCx = rx + rightW / 2;
  items.push({ type: 'text', x: rightCx, y: topY + (isBox ? 12 : 7), text: 'Airflow', fs: isBox ? 11.5 : 8.8, bold: true, color: 'black', align: 'center' });
  items.push({ type: 'text', x: rightCx, y: topY + (isBox ? 48 : 34), text: computed.fanCfm.toLocaleString('en-US'), fs: isBox ? 28 : 20, bold: true, color: 'black', align: 'center' });
  items.push({ type: 'text', x: rightCx, y: topY + (isBox ? 62 : 45), text: 'Cubic Feet Per Minute', fs: isBox ? 8.2 : 6.5, bold: true, color: 'black', align: 'center' });

  const effBullets = [
    '\u2022 Higher airflow moves more air.',
    `\u2022 Airflow Efficiency: ${computed.airflowEfficiency} CFM/W`,
    `\u2022 Energy Use: ${computed.fanWatts} Watts (${computed.yearlyKwh} kWh/yr)`
  ];
  let by = topY + (isBox ? 86 : 62);
  const bFs = isBox ? 7.6 : 6.2;
  for (const b of effBullets) {
    for (const ln of wrapText(b, rightW, bFs, false)) {
      items.push({ type: 'text', x: rx, y: by, text: ln, fs: bFs, bold: false, color: 'black' });
      by += isBox ? 11 : 8.5;
    }
  }

  // Bottom bar (bounded categoryNote left slot vs ftc.gov/energy, 0 collision & 0 right-border OOB)
  const botLineY = H - (isBox ? 68 : 40);
  if (by - (isBox ? 11 : 8.5) + 3 > botLineY - 2) {
    overflowErrors.push({
      code: 'TEXT_OVERFLOW',
      msg: `Ceiling Fan airflow efficiency block overflows above footer rule on the ${(W / 72).toFixed(2)}" x ${(H / 72).toFixed(1)}" die.`
    });
  }
  items.push({ type: 'line', x1: pad, y1: botLineY, x2: W - pad, y2: botLineY, sw: 0.9, color: 'black' });
  const footFs = isBox ? 7.4 : 6.0;
  const footLh = isBox ? 9.5 : 7.6;
  let fy = botLineY + (isBox ? 13 : 9.5);
  const estLines = wrapText(
    `All estimates based on typical use, excluding lights (${computed.fanHoursPerDay} hrs/day, ${computed.rateCentsDisplay}\u00a2/kWh).`,
    W - pad * 2, footFs, false
  );
  for (const ln of estLines) {
    items.push({ type: 'text', x: pad, y: fy, text: ln, fs: footFs, bold: false, color: 'black' });
    fy += footLh;
  }
  if (state.showEnergyStar && state.energyStarAttested) {
    fy += isBox ? 2 : 1;
    items.push({ type: 'text', x: pad, y: fy, text: 'ENERGY STAR certified (manufacturer EPA attested).', fs: footFs, bold: true, color: 'black' });
    fy += footLh;
  }

  const ftcFs = isBox ? 8.8 : 7.0;
  const ftcW = measureTextPt('ftc.gov/energy', ftcFs, true);
  const botLeftMaxW = W - pad * 2 - ftcW - 10;
  const catText = state.categoryNote || '16 CFR § 305.21 Ceiling Fan';
  const catLines = wrapText(catText, botLeftMaxW, footFs, false);
  const lastCatBaseY = H - (isBox ? 11 : 7.5);
  const firstCatBaseY = lastCatBaseY - (catLines.length - 1) * footLh;
  const firstCatTopY = firstCatBaseY - footFs * 0.85;
  const prevBottomY = fy - footLh + 2.5;
  if (firstCatTopY < prevBottomY) {
    overflowErrors.push({
      code: 'TEXT_OVERFLOW',
      msg: `Ceiling Fan Product Description requires ${catLines.length} lines inside the ${Math.floor(botLeftMaxW)} pt footer slot on the ${(W / 72).toFixed(2)}" x ${(H / 72).toFixed(1)}" die. Shorten Product Type / Description${!isBox ? ' or switch to the 5.25" x 5.5" template' : ''}.`
    });
  } else {
    catLines.forEach((ln, i) => {
      items.push({ type: 'text', x: pad, y: firstCatBaseY + i * footLh, text: ln, fs: footFs, bold: false, color: 'black' });
    });
  }
  items.push({ type: 'text', x: W - pad, y: lastCatBaseY, text: 'ftc.gov/energy', fs: ftcFs, bold: true, color: 'black', align: 'right' });

  return { panelW: W, panelH: H, tag: 'CEILING FAN', items, overflowErrors };
}
