// Workbench Form Synchronization for KwhLabel Local v1.0.0
const TEXT_FIELDS = [
  'labelType', 'applianceCategory', 'brand', 'modelNumber', 'categoryNote', 'capacitySpec',
  'annualKwh', 'ratePerKwh', 'rangeLow', 'rangeHigh',
  'fanCfm', 'fanWatts', 'fanHoursPerDay',
  'rawLumens', 'lampWatts', 'ratedHours', 'kelvin', 'lightingHoursPerDay'
];

const BOOL_FIELDS = ['containsMercury', 'includeFrontPdp', 'showEnergyStar', 'energyStarAttested'];

const DEFAULT_TEMPLATE_BY_TYPE = {
  appliance: '5.25x7.375',
  ceiling_fan: '4.0x3.0',
  lighting_facts: '2.5x3.5'
};

export function syncSectionVisibility(state) {
  const t = state.labelType;
  document.getElementById('sec-appliance')?.classList.toggle('hidden', t !== 'appliance');
  document.getElementById('sec-ceiling-fan')?.classList.toggle('hidden', t !== 'ceiling_fan');
  document.getElementById('sec-lighting')?.classList.toggle('hidden', t !== 'lighting_facts');
  document.getElementById('sec-range-bounds')?.classList.toggle('hidden', t === 'lighting_facts');
  document.getElementById('wrap-cat-select')?.classList.toggle('hidden', t !== 'appliance');
  document.getElementById('wrap-estar-attest')?.classList.toggle('hidden', !state.showEnergyStar);
}

export function syncFormFromState(state) {
  for (const k of TEXT_FIELDS) {
    const el = document.getElementById(`f-${k}`);
    if (el) el.value = state[k] ?? '';
  }
  for (const k of BOOL_FIELDS) {
    const el = document.getElementById(`f-${k}`);
    if (el) el.checked = Boolean(state[k]);
  }
  syncSectionVisibility(state);
}

export function bindFormListeners(state, rules, templates, onChange) {
  for (const k of TEXT_FIELDS) {
    const el = document.getElementById(`f-${k}`);
    if (!el) continue;
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      state[k] = el.value;
      if (k === 'labelType') {
        const curTpl = templates.find((x) => x.id === state.templateId);
        if (!curTpl || !curTpl.allowedTypes.includes(state.labelType)) {
          state.templateId = DEFAULT_TEMPLATE_BY_TYPE[state.labelType] || '5.25x7.375';
        }
        if (state.labelType === 'appliance') state.ratePerKwh = String(rules.defaults.applianceRatePerKwh);
        else if (state.labelType === 'ceiling_fan') state.ratePerKwh = String(rules.defaults.ceilingFanRatePerKwh);
        else if (state.labelType === 'lighting_facts') state.ratePerKwh = String(rules.defaults.lightingRatePerKwh);
        syncFormFromState(state);
      }
      onChange();
    });
  }

  for (const k of BOOL_FIELDS) {
    const el = document.getElementById(`f-${k}`);
    if (!el) continue;
    el.addEventListener('change', () => {
      state[k] = el.checked;
      if (k === 'showEnergyStar' && !el.checked) {
        state.energyStarAttested = false;
        const att = document.getElementById('f-energyStarAttested');
        if (att) att.checked = false;
      }
      syncSectionVisibility(state);
      onChange();
    });
  }
}
