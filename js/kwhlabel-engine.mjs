// US FTC 16 CFR Part 305 Compliance Math & Hard Gate Engine
// Covers §305.20 Appliance EnergyGuide, §305.21 Ceiling Fan EnergyGuide, and §305.23 Lighting Facts
import { findNonWinAnsiChars } from './winansi.mjs';
import { layoutApplianceEnergyGuide, layoutCeilingFanEnergyGuide } from './layout-energyguide.mjs';
import { layoutLightingFactsPanels } from './layout-lighting.mjs';

export const VALID_LABEL_TYPES = ['appliance', 'ceiling_fan', 'lighting_facts'];

export function createBlankState() {
  return {
    labelType: 'appliance',
    templateId: '5.25x7.375',
    applianceCategory: 'refrigerator',
    brand: '',
    modelNumber: '',
    categoryNote: '',
    capacitySpec: '',
    annualKwh: '245',
    ratePerKwh: '0.16',
    rangeLow: '31',
    rangeHigh: '58',
    fanCfm: '4850',
    fanWatts: '38',
    fanHoursPerDay: '6.4',
    rawLumens: '800',
    lampWatts: '9',
    ratedHours: '15000',
    kelvin: '2700',
    lightingHoursPerDay: '3.0',
    containsMercury: false,
    includeFrontPdp: true,
    showEnergyStar: false,
    energyStarAttested: false
  };
}

function parseStrictPositive(raw, fieldLabel, code, errors) {
  const s = String(raw ?? '').trim();
  if (!s || !/^-?\d+(\.\d+)?$/.test(s)) {
    errors.push({ code, msg: `${fieldLabel} must be a valid finite number.` });
    return null;
  }
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0) {
    errors.push({ code, msg: `${fieldLabel} must be strictly greater than 0.` });
    return null;
  }
  return n;
}

function normalizeForScan(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\u2018\u2019`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function evaluateCompliance(state, rules, templates) {
  const errors = [];
  const warnings = [];
  const limits = rules.fieldLimits || {};

  if (!VALID_LABEL_TYPES.includes(state.labelType)) {
    errors.push({ code: 'INVALID_LABEL_TYPE', msg: `Unsupported labelType "${state.labelType}".` });
  }
  const tpl = templates.find((t) => t.id === state.templateId);
  if (!tpl) {
    errors.push({ code: 'INVALID_TEMPLATE', msg: `Unknown die template "${state.templateId}".` });
  } else if (VALID_LABEL_TYPES.includes(state.labelType) && !tpl.allowedTypes.includes(state.labelType)) {
    errors.push({
      code: 'TEMPLATE_TYPE_MISMATCH',
      msg: `Template "${tpl.shortName}" is not valid for ${state.labelType}. Allowed: ${tpl.allowedTypes.join(', ')}.`
    });
  }

  // Required identity text, explicit FIELD_LIMITS & WinAnsi check (0 HTML maxlength silent truncation)
  const textChecks = [
    ['brand', 'Brand / Manufacturer', true, limits.brand || 48],
    ['modelNumber', 'Model Number', true, limits.modelNumber || 40],
    ['categoryNote', 'Product Type / Description', true, limits.categoryNote || 72],
    ['capacitySpec', 'Capacity / Size Spec', false, limits.capacitySpec || 48]
  ];
  for (const [k, label, req, maxLen] of textChecks) {
    const val = String(state[k] ?? '').trim();
    if (req && !val) errors.push({ code: 'REQUIRED_FIELD_MISSING', msg: `${label} is required.` });
    if (val.length > maxLen) {
      errors.push({ code: 'FIELD_TOO_LONG', msg: `${label} exceeds ${maxLen} characters (${val.length}/${maxLen}).` });
    }
    const bad = findNonWinAnsiChars(val);
    if (bad.length > 0) {
      errors.push({ code: 'NON_WINANSI_CHAR', msg: `${label} contains non-WinAnsi character(s): ${bad.join(' ')}.` });
    }
  }

  // Prohibited government approval / endorsement claims
  const scanStr = normalizeForScan([state.brand, state.modelNumber, state.categoryNote, state.capacitySpec].join(' '));
  for (const phrase of (rules.prohibitedClaims || [])) {
    if (scanStr.includes(normalizeForScan(phrase))) {
      errors.push({
        code: 'PROHIBITED_GOV_CLAIM',
        msg: `Prohibited government endorsement claim detected ("${phrase}"). FTC 16 CFR Part 305 forbids "FTC Approved" / "DOE Certified" / "Government Endorsed" wording.`
      });
    }
  }

  // ENERGY STAR attestation gate
  if (state.showEnergyStar === true && state.energyStarAttested !== true) {
    errors.push({
      code: 'ENERGY_STAR_UNATTESTED',
      msg: 'Cannot display ENERGY STAR note without checking the EPA ENERGY STAR certification attestation.'
    });
  }

  const ratePerKwh = parseStrictPositive(state.ratePerKwh, 'Electricity Rate ($/kWh)', 'INVALID_RATE', errors);
  if (ratePerKwh !== null && (ratePerKwh < 0.01 || ratePerKwh > 2.0)) {
    errors.push({ code: 'INVALID_RATE_RANGE', msg: 'Electricity rate must be between $0.01 and $2.00 per kWh.' });
  }

  const computed = {
    labelType: state.labelType,
    ratePerKwh: ratePerKwh ?? 0,
    rateCentsDisplay: ratePerKwh !== null ? Number((ratePerKwh * 100).toFixed(2)) : 0
  };

  if (state.labelType === 'appliance') {
    const annualKwh = parseStrictPositive(state.annualKwh, 'Estimated Yearly Electricity Use (kWh)', 'INVALID_KWH', errors);
    const rangeLow = parseStrictPositive(state.rangeLow, 'Comparability Range Low ($)', 'INVALID_RANGE', errors);
    const rangeHigh = parseStrictPositive(state.rangeHigh, 'Comparability Range High ($)', 'INVALID_RANGE', errors);
    if (annualKwh !== null && ratePerKwh !== null) {
      const estCost = Math.round(annualKwh * ratePerKwh);
      computed.annualKwh = Math.round(annualKwh);
      computed.estimatedYearlyCost = estCost;
      computed.costDisplay = `$${estCost}`;
      if (rangeLow !== null && rangeHigh !== null) {
        if (rangeLow >= rangeHigh) {
          errors.push({ code: 'RANGE_INVALID_ORDER', msg: `Range Low ($${rangeLow}) must be strictly less than Range High ($${rangeHigh}).` });
        } else if (estCost < rangeLow) {
          errors.push({ code: 'VALUE_BELOW_RANGE', msg: `Estimated Yearly Energy Cost ($${estCost}) is below Range Low ($${rangeLow}). Update range bounds before export.` });
        } else if (estCost > rangeHigh) {
          errors.push({ code: 'VALUE_ABOVE_RANGE', msg: `Estimated Yearly Energy Cost ($${estCost}) exceeds Range High ($${rangeHigh}). Update range bounds before export.` });
        } else {
          computed.rangeLow = rangeLow;
          computed.rangeHigh = rangeHigh;
          computed.sliderRatio = (estCost - rangeLow) / (rangeHigh - rangeLow);
        }
      }
    }
  } else if (state.labelType === 'ceiling_fan') {
    const cfm = parseStrictPositive(state.fanCfm, 'Airflow (CFM)', 'INVALID_CFM', errors);
    const watts = parseStrictPositive(state.fanWatts, 'Energy Use (Watts)', 'INVALID_WATTS', errors);
    const hours = parseStrictPositive(state.fanHoursPerDay, 'Daily Use Hours', 'INVALID_HOURS', errors);
    const rangeLow = parseStrictPositive(state.rangeLow, 'Comparability Range Low ($)', 'INVALID_RANGE', errors);
    const rangeHigh = parseStrictPositive(state.rangeHigh, 'Comparability Range High ($)', 'INVALID_RANGE', errors);
    if (hours !== null && hours > 24) errors.push({ code: 'INVALID_HOURS', msg: 'Daily use hours cannot exceed 24.' });
    if (cfm !== null && watts !== null && hours !== null && ratePerKwh !== null) {
      const yearlyKwh = (watts * hours * 365) / 1000;
      const estCost = Math.round(yearlyKwh * ratePerKwh);
      const eff = Math.round(cfm / watts);
      computed.fanCfm = Math.round(cfm);
      computed.fanWatts = Math.round(watts);
      computed.fanHoursPerDay = hours;
      computed.yearlyKwh = Number(yearlyKwh.toFixed(1));
      computed.estimatedYearlyCost = estCost;
      computed.costDisplay = `$${estCost}`;
      computed.airflowEfficiency = eff;
      if (rangeLow !== null && rangeHigh !== null) {
        if (rangeLow >= rangeHigh) {
          errors.push({ code: 'RANGE_INVALID_ORDER', msg: `Range Low ($${rangeLow}) must be strictly less than Range High ($${rangeHigh}).` });
        } else if (estCost < rangeLow) {
          errors.push({ code: 'VALUE_BELOW_RANGE', msg: `Ceiling Fan Estimated Yearly Cost ($${estCost}) is below Range Low ($${rangeLow}).` });
        } else if (estCost > rangeHigh) {
          errors.push({ code: 'VALUE_ABOVE_RANGE', msg: `Ceiling Fan Estimated Yearly Cost ($${estCost}) exceeds Range High ($${rangeHigh}).` });
        } else {
          computed.rangeLow = rangeLow;
          computed.rangeHigh = rangeHigh;
          computed.sliderRatio = (estCost - rangeLow) / (rangeHigh - rangeLow);
        }
      }
    }
  } else if (state.labelType === 'lighting_facts') {
    const rawLm = parseStrictPositive(state.rawLumens, 'Raw Brightness (Lumens)', 'INVALID_LUMENS', errors);
    const watts = parseStrictPositive(state.lampWatts, 'Energy Used (Watts)', 'INVALID_WATTS', errors);
    const ratedHours = parseStrictPositive(state.ratedHours, 'Rated Life (Hours)', 'INVALID_RATED_HOURS', errors);
    const kelvin = parseStrictPositive(state.kelvin, 'Light Appearance (Kelvin)', 'INVALID_KELVIN', errors);
    const hours = parseStrictPositive(state.lightingHoursPerDay, 'Daily Use Hours', 'INVALID_HOURS', errors);
    if (hours !== null && hours > 24) errors.push({ code: 'INVALID_HOURS', msg: 'Daily use hours cannot exceed 24.' });
    const kb = rules.kelvinBounds || { minHard: 1800, maxHard: 7000, scaleMin: 2000, scaleMax: 6500 };
    if (kelvin !== null) {
      if (kelvin < kb.minHard || kelvin > kb.maxHard) {
        errors.push({ code: 'KELVIN_OUT_OF_RANGE', msg: `Color temperature (${kelvin}K) must be within ${kb.minHard}K–${kb.maxHard}K.` });
      } else if (kelvin < kb.scaleMin || kelvin > kb.scaleMax) {
        warnings.push({ code: 'KELVIN_SCALE_CLAMPED', msg: `${Math.round(kelvin)}K is outside standard 2000K–6500K tick span; pointer is visually clamped to scale endpoint.` });
      }
    }
    if (rawLm !== null && watts !== null && ratedHours !== null && kelvin !== null && hours !== null && ratePerKwh !== null) {
      const roundedLm = Math.round(rawLm / 5) * 5;
      const yearlyKwh = (watts * hours * 365) / 1000;
      const exactCost = yearlyKwh * ratePerKwh;
      const costFixed = exactCost.toFixed(2);
      const lifeYears = Number((ratedHours / (hours * 365)).toFixed(1));
      const clampedK = Math.max(kb.scaleMin, Math.min(kb.scaleMax, kelvin));
      computed.brightnessLumens = roundedLm;
      computed.lampWatts = Number(watts.toFixed(1));
      computed.ratedHours = Math.round(ratedHours);
      computed.lifeYears = lifeYears;
      computed.lightingHoursPerDay = hours;
      computed.estimatedYearlyCost = Number(costFixed);
      computed.costDisplay = `$${costFixed}`;
      computed.kelvin = Math.round(kelvin);
      computed.kelvinRatio = (clampedK - kb.scaleMin) / (kb.scaleMax - kb.scaleMin);
      computed.containsMercury = Boolean(state.containsMercury);
    }
  }

  let panels = [];
  if (errors.length === 0 && tpl) {
    if (state.labelType === 'appliance') {
      const w = tpl.isMultiUp ? 378 : tpl.widthPt;
      const h = tpl.isMultiUp ? 531 : tpl.heightPt;
      panels = [layoutApplianceEnergyGuide(state, computed, w, h)];
    } else if (state.labelType === 'ceiling_fan') {
      const w = tpl.isMultiUp ? 288 : tpl.widthPt;
      const h = tpl.isMultiUp ? 216 : tpl.heightPt;
      panels = [layoutCeilingFanEnergyGuide(state, computed, w, h)];
    } else if (state.labelType === 'lighting_facts') {
      panels = layoutLightingFactsPanels(state, computed);
    }
    for (const pnl of panels) {
      for (const oe of (pnl.overflowErrors || [])) errors.push(oe);
    }
  }

  return { ok: errors.length === 0, errors, warnings, computed, template: tpl || null, panels: errors.length === 0 ? panels : [] };
}
