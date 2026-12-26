// Vector SVG Renderer (Web sRGB #FFF200 Process Yellow / #000000 Black) + 16 CFR §305.27 E-Commerce EnergyGuide Web Badge SVG
const RGB_MAP = {
  yellow: '#FFF200',
  black: '#000000',
  white: '#FFFFFF',
  gray20: '#CCCCCC'
};

function escXml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderPanelSvgInner(panel, ox, oy) {
  const out = [`<g transform="translate(${ox.toFixed(2)},${oy.toFixed(2)})">`];
  for (const it of panel.items) {
    if (it.type === 'rect') {
      const fill = it.fill ? RGB_MAP[it.fill] || '#000000' : 'none';
      const stroke = it.stroke ? RGB_MAP[it.stroke] || '#000000' : 'none';
      out.push(`<rect x="${it.x.toFixed(2)}" y="${it.y.toFixed(2)}" width="${it.w.toFixed(2)}" height="${it.h.toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="${(it.sw || 0.8).toFixed(2)}" />`);
    } else if (it.type === 'line') {
      const stroke = RGB_MAP[it.color || 'black'] || '#000000';
      out.push(`<line x1="${it.x1.toFixed(2)}" y1="${it.y1.toFixed(2)}" x2="${it.x2.toFixed(2)}" y2="${it.y2.toFixed(2)}" stroke="${stroke}" stroke-width="${(it.sw || 0.8).toFixed(2)}" />`);
    } else if (it.type === 'polygon') {
      const pts = it.points.map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`).join(' ');
      const fill = RGB_MAP[it.fill || 'black'] || '#000000';
      out.push(`<polygon points="${pts}" fill="${fill}" />`);
    } else if (it.type === 'circle') {
      const fill = it.fill ? RGB_MAP[it.fill] || '#FFFFFF' : 'none';
      const stroke = RGB_MAP[it.stroke || 'black'] || '#000000';
      out.push(`<circle cx="${it.cx.toFixed(2)}" cy="${it.cy.toFixed(2)}" r="${it.r.toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="${(it.sw || 1.2).toFixed(2)}" />`);
    } else if (it.type === 'text') {
      const anchor = it.align === 'center' ? 'middle' : it.align === 'right' ? 'end' : 'start';
      const fill = RGB_MAP[it.color || 'black'] || '#000000';
      const weight = it.bold ? '700' : '400';
      out.push(
        `<text x="${it.x.toFixed(2)}" y="${it.y.toFixed(2)}" font-family="Helvetica, Arial, sans-serif" font-size="${it.fs.toFixed(2)}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${escXml(it.text)}</text>`
      );
    }
  }
  out.push('</g>');
  return out.join('');
}

export function renderKwhSvg(layoutResult) {
  const panels = layoutResult.panels || [];
  if (panels.length === 0) return '';
  if (panels.length === 1) {
    const p = panels[0];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.panelW} ${p.panelH}" width="${p.panelW}" height="${p.panelH}" role="img" aria-label="16 CFR Part 305 Label">${renderPanelSvgInner(p, 0, 0)}</svg>`;
  }
  const gap = 16;
  const totalW = panels[0].panelW + gap + panels[1].panelW;
  const totalH = Math.max(panels[0].panelH, panels[1].panelH);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" role="img" aria-label="16 CFR 305.23 Lighting Facts and Front PDP">${renderPanelSvgInner(panels[0], 0, 0)}${renderPanelSvgInner(panels[1], panels[0].panelW + gap, 0)}</svg>`;
}

export function renderWebBadgeSvg(state, computed) {
  // 16 CFR §305.27 clickable website disclosure icon for Amazon / Home Depot / Lowe's listings
  const isLight = state.labelType === 'lighting_facts';
  const W = 220;
  const H = 96;
  const bg = isLight ? '#FFFFFF' : '#FFF200';
  const title = isLight ? 'Lighting Facts' : 'ENERGYGUIDE';
  const metric = isLight
    ? `${computed.brightnessLumens} lm · ${computed.costDisplay}/yr`
    : `${computed.costDisplay} / yr Est. Cost`;
  const sub = isLight
    ? `${computed.lampWatts}W · ${computed.lifeYears.toFixed(1)} yrs · ${computed.kelvin}K`
    : state.labelType === 'ceiling_fan'
      ? `${computed.fanCfm.toLocaleString('en-US')} CFM · ${computed.airflowEfficiency} CFM/W`
      : `${computed.annualKwh.toLocaleString('en-US')} kWh/yr · ${computed.rateCentsDisplay}\u00a2/kWh`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="16 CFR 305.27 Web Energy Disclosure Badge">`,
    `<rect x="0" y="0" width="${W}" height="${H}" rx="4" fill="${bg}" />`,
    `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="3" fill="none" stroke="#000000" stroke-width="2.5" />`,
    `<rect x="2" y="2" width="${W - 4}" height="24" fill="#000000" />`,
    `<text x="${W / 2}" y="18" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="${isLight ? '#FFFFFF' : '#FFF200'}" text-anchor="middle">${escXml(title)}</text>`,
    `<text x="${W / 2}" y="49" font-family="Helvetica, Arial, sans-serif" font-size="16" font-weight="700" fill="#000000" text-anchor="middle">${escXml(metric)}</text>`,
    `<text x="${W / 2}" y="67" font-family="Helvetica, Arial, sans-serif" font-size="10" font-weight="400" fill="#000000" text-anchor="middle">${escXml(sub)}</text>`,
    `<text x="${W / 2}" y="84" font-family="Helvetica, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#000000" text-anchor="middle">16 CFR \u00a7 305.27 Web Disclosure</text>`,
    '</svg>'
  ].join('');
}
