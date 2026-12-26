// Interactive 16 CFR Part 305 Rate & Cost Calculator for /cfr-305-guide/
function updateCalc() {
  const mode = document.getElementById('g-mode').value;
  const v1 = Number(document.getElementById('g-v1').value);
  const v2 = Number(document.getElementById('g-v2').value);
  const rate = Number(document.getElementById('g-rate').value);
  const out = document.getElementById('g-calc-out');

  const lbl1 = document.getElementById('g-l1');
  const lbl2 = document.getElementById('g-l2');
  if (mode === 'appliance') {
    lbl1.textContent = 'Annual Electricity Use (kWh/yr)';
    lbl2.textContent = 'Reference Range High ($)';
  } else if (mode === 'ceiling_fan') {
    lbl1.textContent = 'Fan Energy Use (Watts)';
    lbl2.textContent = 'Airflow (CFM)';
  } else {
    lbl1.textContent = 'Bulb Power (Watts)';
    lbl2.textContent = 'Rated Life (Hours)';
  }

  if (!Number.isFinite(v1) || v1 <= 0 || !Number.isFinite(rate) || rate <= 0) {
    out.textContent = 'Enter strictly positive finite values to compute 16 CFR Part 305 estimates.';
    out.className = 'status-line mt-8 danger-banner';
    return;
  }

  out.className = 'status-line mt-8';
  if (mode === 'appliance') {
    const cost = Math.round(v1 * rate);
    out.textContent = `§305.20 Appliance: ${Math.round(v1)} kWh/yr × $${rate.toFixed(2)}/kWh = $${cost}/yr Estimated Yearly Energy Cost.`;
  } else if (mode === 'ceiling_fan') {
    const kwh = (v1 * 6.4 * 365) / 1000;
    const cost = Math.round(kwh * rate);
    const eff = Number.isFinite(v2) && v2 > 0 ? Math.round(v2 / v1) : 0;
    out.textContent = `§305.21 Ceiling Fan (6.4 hrs/day): ${kwh.toFixed(1)} kWh/yr → $${cost}/yr | Airflow Efficiency: ${eff} CFM/W.`;
  } else {
    const cost = ((v1 * 3 * 365 / 1000) * rate).toFixed(2);
    const yrs = Number.isFinite(v2) && v2 > 0 ? (v2 / 1095).toFixed(1) : '0.0';
    out.textContent = `§305.23 Lighting Facts (3 hrs/day): $${cost}/yr | Rated Life: ${yrs} years (1,095 hrs/yr basis).`;
  }
}

['g-mode', 'g-v1', 'g-v2', 'g-rate'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', updateCalc);
});
updateCalc();
