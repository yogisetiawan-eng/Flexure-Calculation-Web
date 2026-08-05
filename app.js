const presets = {
  stainless: { E: 200, yield: 965 },
  titanium: { E: 114, yield: 880 },
  aluminum: { E: 71.7, yield: 503 },
  peek: { E: 3.6, yield: 100 },
};

const defaults = { preset: "stainless", E: 200, yield: 965, L: 60, b: 10, t: 1.2, ux: 4 };

const elements = {
  form: document.querySelector("#calculator-form"),
  preset: document.querySelector("#material-preset"),
  E: document.querySelector("#youngs-modulus"),
  yield: document.querySelector("#yield-strength"),
  L: document.querySelector("#length"),
  b: document.querySelector("#width"),
  t: document.querySelector("#thickness"),
  ux: document.querySelector("#travel"),
  reset: document.querySelector("#reset-button"),
  error: document.querySelector("#input-error"),
  status: document.querySelector("#status-badge"),
  warning: document.querySelector("#warning-card"),
  force: document.querySelector("#force-value"),
  forceNote: document.querySelector("#force-note"),
  fill: document.querySelector("#travel-fill"),
  canvas: document.querySelector("#force-chart"),
  outputs: {
    Cx: document.querySelector("#cx-value"),
    Cy: document.querySelector("#cy-value"),
    Cz: document.querySelector("#cz-value"),
    uz: document.querySelector("#uz-value"),
    maxUx: document.querySelector("#max-travel-value"),
    maxF: document.querySelector("#max-force-value"),
    stress: document.querySelector("#stress-value"),
    utilization: document.querySelector("#utilization-value"),
    ratio: document.querySelector("#ratio-value"),
  },
};

function readInputs() {
  // Conversions to SI: GPa → Pa and mm → m.
  return {
    E: Number(elements.E.value) * 1e9,
    yieldStrength: Number(elements.yield.value) * 1e6,
    L: Number(elements.L.value) * 1e-3,
    b: Number(elements.b.value) * 1e-3,
    t: Number(elements.t.value) * 1e-3,
    ux: Number(elements.ux.value) * 1e-3,
  };
}

function isValid(values) {
  return Object.values(values).every(Number.isFinite)
    && values.E > 0 && values.yieldStrength > 0 && values.L > 0
    && values.b > 0 && values.t > 0 && values.ux >= 0;
}

function formatEngineering(value, unit) {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const scales = [
    { min: 1e9, factor: 1e9, prefix: "G" },
    { min: 1e6, factor: 1e6, prefix: "M" },
    { min: 1e3, factor: 1e3, prefix: "k" },
  ];
  const scale = scales.find((candidate) => abs >= candidate.min);
  if (scale) return `${(value / scale.factor).toLocaleString(undefined, { maximumFractionDigits: 3 })} ${scale.prefix}${unit}`;
  return `${value.toLocaleString(undefined, { maximumFractionDigits: abs < 10 ? 3 : 2 })} ${unit}`;
}

function formatMillimetres(metres, precision = 3) {
  return `${(metres * 1e3).toLocaleString(undefined, { maximumFractionDigits: precision })} mm`;
}

function clearResults() {
  elements.error.hidden = false;
  elements.force.textContent = "—";
  elements.forceNote.textContent = "Enter valid dimensions to calculate.";
  Object.values(elements.outputs).forEach((output) => { output.textContent = "—"; });
  elements.fill.style.width = "0%";
  elements.warning.hidden = true;
  drawChart(null);
}

function render() {
  const values = readInputs();
  if (!isValid(values)) return clearResults();

  elements.error.hidden = true;
  const result = window.FlexureModel.calculate(values);
  const isOverLimit = result.utilization > 1;
  elements.status.textContent = isOverLimit ? "Over stress limit" : "Within limit";
  elements.status.className = `status-badge ${isOverLimit ? "danger" : "safe"}`;
  elements.warning.hidden = !isOverLimit;
  elements.force.textContent = formatEngineering(result.force, "N");
  elements.forceNote.textContent = `${formatMillimetres(values.ux)} requested · ${formatMillimetres(result.maxUx)} allowable at entered stress`;
  elements.fill.style.width = `${Math.min(result.utilization * 100, 100)}%`;
  elements.outputs.Cx.textContent = formatEngineering(result.Cx, "N/m");
  elements.outputs.Cy.textContent = formatEngineering(result.Cy, "N/m");
  elements.outputs.Cz.textContent = formatEngineering(result.Cz, "N/m");
  elements.outputs.uz.textContent = formatMillimetres(result.uz, 4);
  elements.outputs.maxUx.textContent = formatMillimetres(result.maxUx);
  elements.outputs.maxF.textContent = formatEngineering(result.maxF, "N");
  elements.outputs.stress.textContent = `${(result.stress / 1e6).toLocaleString(undefined, { maximumFractionDigits: 1 })} MPa`;
  elements.outputs.utilization.textContent = `${(result.utilization * 100).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
  elements.outputs.ratio.textContent = `${result.ratio.toLocaleString(undefined, { maximumFractionDigits: 0 })}×`;
  drawChart({ ...result, requestedUx: values.ux });
}

function drawChart(data) {
  const canvas = elements.canvas;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(Math.round(rect.width * dpr), 1);
  canvas.height = Math.max(Math.round(rect.height * dpr), 1);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const w = rect.width;
  const h = rect.height;
  ctx.clearRect(0, 0, w, h);

  const pad = { top: 16, right: 18, bottom: 32, left: 48 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;
  ctx.font = "10px Inter, system-ui, sans-serif";
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#343c37";
  ctx.fillStyle = "#89928b";
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.top + (plotH * i / 4);
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
  }
  ctx.fillText("Travel (mm)", w - 76, h - 7);
  ctx.save(); ctx.translate(12, pad.top + 54); ctx.rotate(-Math.PI / 2); ctx.fillText("Force (N)", 0, 0); ctx.restore();
  if (!data) return;

  const maxX = Math.max(data.maxUx, data.requestedUx, 0.001) * 1.15;
  const maxY = data.Cx * maxX;
  const point = (ux, force) => ({
    x: pad.left + (ux / maxX) * plotW,
    y: pad.top + plotH - (force / maxY) * plotH,
  });

  ctx.strokeStyle = "#d8ff4f";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  const origin = point(0, 0);
  const end = point(maxX, maxY);
  ctx.moveTo(origin.x, origin.y); ctx.lineTo(end.x, end.y); ctx.stroke();

  const points = [
    { p: point(data.maxUx, data.maxF), color: "#d8ff4f", label: "Allowable" },
    { p: point(data.requestedUx, data.force), color: "#f4f7ee", label: "Requested" },
  ];
  points.forEach(({ p, color, label }) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#a8b0a2";
    ctx.fillText(label, Math.min(p.x + 8, w - 66), Math.max(p.y - 9, 12));
  });

  ctx.fillStyle = "#89928b";
  ctx.fillText("0", pad.left - 3, h - 12);
  ctx.fillText(`${(maxX * 1e3).toFixed(1)}`, w - pad.right - 18, h - 12);
  ctx.fillText(`${maxY.toFixed(maxY < 10 ? 2 : 0)}`, 5, pad.top + 4);
}

elements.form.addEventListener("input", (event) => {
  if (event.target !== elements.preset && [elements.E, elements.yield].includes(event.target)) elements.preset.value = "custom";
  render();
});

elements.preset.addEventListener("change", () => {
  const preset = presets[elements.preset.value];
  if (preset) {
    elements.E.value = preset.E;
    elements.yield.value = preset.yield;
  }
  render();
});

elements.reset.addEventListener("click", () => {
  elements.preset.value = defaults.preset;
  elements.E.value = defaults.E;
  elements.yield.value = defaults.yield;
  elements.L.value = defaults.L;
  elements.b.value = defaults.b;
  elements.t.value = defaults.t;
  elements.ux.value = defaults.ux;
  render();
});

window.addEventListener("resize", () => render());
render();
