// Unified Layout Dispatcher for KwhLabel Local v1.0.0
import { evaluateCompliance } from './kwhlabel-engine.mjs';

export function resolveInnerDimensions(state, template) {
  if (!template || !template.isMultiUp) {
    return { w: template?.widthPt || 378, h: template?.heightPt || 531 };
  }
  if (state.labelType === 'ceiling_fan') return { w: 288, h: 216 };
  if (state.labelType === 'lighting_facts') return { w: 180, h: 252 };
  return { w: 378, h: 531 };
}

export function layoutKwhLabel(state, rules, templates) {
  const compliance = evaluateCompliance(state, rules, templates);
  const tpl = compliance.template || templates[0];
  if (!compliance.ok) {
    return { ok: false, compliance, template: tpl, panels: [] };
  }
  return {
    ok: true,
    compliance,
    template: tpl,
    panels: compliance.panels || []
  };
}
