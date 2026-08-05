const JPE = "https://www.jpe-innovations.com/precision-point/";
const BUILTIN_MATERIALS = {
  stainless: { name: "Spring stainless steel", E: 200, yield: 965, poisson: 0.29, density: 8000, spec: "Representative spring-grade values; verify the chosen grade and heat treatment." },
  titanium: { name: "Titanium Ti-6Al-4V", E: 114, yield: 880, poisson: 0.34, density: 4430, spec: "Representative annealed values; verify product form and condition." },
  aluminum: { name: "Aluminum 7075-T6", E: 71.7, yield: 503, poisson: 0.33, density: 2810, spec: "Representative T6 values; flexure fatigue requires separate verification." },
  peek: { name: "PEEK", E: 3.6, yield: 100, poisson: 0.38, density: 1320, spec: "Strongly grade-, temperature-, and time-dependent." },
};

const field = (id, label, symbol, unit, value, factor = 1, options = {}) => ({ id, label, symbol, unit, value, factor, ...options });
const TYPES = {
  parallel: {
    name: "Parallel leaf guidance", short: "Linear motion · baseline", reference: `${JPE}2-leaf-springs-parallel/`,
    description: "Two identical prismatic leaves and a rigid moving body. The model omits fatigue, tolerances, stress concentrations, buckling, dynamics, and joint compliance.",
    fields: [field("L", "Leaf length", "L", "mm", 60, 1e-3), field("b", "Leaf width", "b", "mm", 10, 1e-3), field("t", "Leaf thickness", "t", "mm", 1.2, 1e-3)],
    formulas: [["Drive stiffness", "Cₓ = 24EI/L³"], ["Parasitic shift", "u_z = 3uₓ²/(5L)"], ["Travel limit", "uₓ,max = L²σ/(3Et)"]],
  },
  crossPivot: {
    name: "Reference cross-spring pivot", short: "Angular motion · a = 0.5", reference: `${JPE}cross-spring-pivot/`,
    description: "This calculator uses JPE's reference two-leaf geometry at a = 0.5, where b is the width of each leaf. Classical double-symmetric, Haberland, and zero-rolling-radius variants use configuration factors that are not interchangeable with this result.",
    fields: [field("L", "Leaf length", "L", "mm", 50, 1e-3), field("b", "Width of each leaf", "w", "mm", 10, 1e-3), field("t", "Leaf thickness", "t", "mm", 0.5, 1e-3)],
    formulas: [["Angular stiffness", "Kz = 8(1−3a+3a²)EI/L"], ["Buckle load", "Fb = 8π²EI/L²"], ["Angle limit", "θmax = 2σL/(Et)"]],
  },
  tangential: {
    name: "3 tangential folded leaves", short: "Rotational motion · 120° array", reference: `${JPE}3-parallel-tangential-folded-leaf-springs/`,
    description: "Three identical folded leaves are placed 120° apart. Their angular stiffness variation cancels in the combined radial stiffness; the travel limit is JPE's unidirectional limit.",
    fields: [field("L", "Half folded length", "L", "mm", 35, 1e-3), field("b", "Leaf width", "b", "mm", 8, 1e-3), field("t", "Leaf thickness", "t", "mm", 0.5, 1e-3), field("radius", "Mounting radius", "r", "mm", 30, 1e-3)],
    formulas: [["Radial stiffness", "Cradial = 45EI/(2L³)"], ["Axial stiffness", "Caxial = 3Cz1"], ["Stroke limit", "δuni ≤ 0.42σL²/(Et)"]],
  },
  zeroStiffness: {
    name: "Quasi-zero-stiffness guidance", short: "Stable positive + negative stiffness", reference: `${JPE}zero-stiffness-linear-guidance/`,
    description: "A buckled negative-stiffness leaf compensates a parallel guidance. A practical quasi-zero design must retain a small positive net stiffness; a negative result is unstable even when its magnitude is close to zero. This version assumes the same selected material for both leaf sets and remains highly sensitive to tolerances and assembly.",
    fields: [field("Lp", "Guidance length", "Lₚ", "mm", 60, 1e-3), field("bp", "Guidance width", "wₚ", "mm", 10, 1e-3), field("tp", "Guidance thickness", "tₚ", "mm", 1, 1e-3), field("Ln", "Buckled leaf length", "Lₙ", "mm", 45, 1e-3), field("bn", "Buckled leaf width", "wₙ", "mm", 10, 1e-3), field("tn", "Buckled leaf thickness", "tₙ", "mm", 0.610, 1e-3), field("buckleDistance", "Axial buckle distance", "u_z", "mm", 1.5, 1e-3)],
    formulas: [["Resultant stiffness", "Cₓ = 24EIp/Lp³ − 44.4EIn/Ln³"], ["Parasitic shift", "z = 3uₓ²/(5Lp)"], ["Working range", "−uₓ,max/2 < uₓ < uₓ,max/2"]],
  },
  staticBalance: {
    name: "Static balancing", short: "Gravity compensation · spring sizing", reference: `${JPE}static-balancing/`, noMaterial: true,
    description: "A cable-and-spring mechanism balances a rotating mass when mgl = car. The ideal energy model neglects friction, cable elasticity, spring mass, and geometric interference.",
    fields: [field("mass", "Moving mass", "m", "kg", 2), field("gravity", "Gravity", "g", "m/s²", 9.80665), field("armLength", "Center-of-mass arm", "l", "mm", 150, 1e-3), field("springStiffness", "Spring stiffness", "c", "N/m", 490.333), field("anchor", "Anchor distance", "a", "mm", 100, 1e-3), field("radius", "Pulley / crank radius", "r", "mm", 60, 1e-3)],
    formulas: [["Balance condition", "mgl = car"], ["Spring length", "Δs² = a²+r²−2ar sinθ"], ["Residual torque", "T = (mgl−car) cosθ"]],
  },
};

let currentType = "parallel";
let animationFrame = 0;
let animationStart = 0;
let editingMaterialId = null;
let workspaceDialogMode = "configuration";
const $ = (selector) => document.querySelector(selector);
const el = {
  picker: $("#type-picker"), materialFields: $("#material-fields"), preset: $("#material-preset"), materialSpec: $("#material-spec-preview"), E: $("#youngs-modulus"), yield: $("#yield-strength"), tensile: $("#tensile-strength"), poisson: $("#poisson"), density: $("#density"),
  inputs: $("#dynamic-inputs"), error: $("#input-error"), status: $("#status-badge"), metrics: $("#metrics-grid"), primaryLabel: $("#primary-label"), primary: $("#primary-value"), primaryNote: $("#primary-note"), fill: $("#limit-fill"), warning: $("#warning-card"),
  layer: $("#schematic-layer"), slider: $("#motion-slider"), motionLabel: $("#motion-label"), motionOutput: $("#motion-output"), play: $("#play-motion"), reset: $("#reset-button"), inputHeading: $("#input-heading"), resultHeading: $("#result-heading"), methodCopy: $("#method-copy"), reference: $("#reference-link"), formulas: $("#formula-list"),
  dialog: $("#material-dialog"), materialForm: $("#material-form"), newMaterial: $("#new-material"), deleteMaterial: $("#delete-material"),
  workspaceFolder: $("#workspace-folder"), newWorkspaceFolder: $("#new-workspace-folder"), deleteWorkspaceFolder: $("#delete-workspace-folder"), savedConfiguration: $("#saved-configuration"), saveConfiguration: $("#save-configuration"), loadConfiguration: $("#load-configuration"), deleteConfiguration: $("#delete-configuration"), workspaceNote: $("#workspace-note"),
  workspaceDialog: $("#workspace-dialog"), workspaceForm: $("#workspace-form"), workspaceDialogTitle: $("#workspace-dialog-title"), workspaceNameLabel: $("#workspace-name-label"), workspaceName: $("#workspace-name"), workspaceSubmit: $("#workspace-submit"),
};

function loadCustomMaterials() { try { return JSON.parse(localStorage.getItem("flexure-materials-v1")) || {}; } catch { return {}; } }
function saveCustomMaterials(materials) { localStorage.setItem("flexure-materials-v1", JSON.stringify(materials)); }
const WORKSPACE_KEY = "flexure-workspace-v1";
const DEFAULT_FOLDER = { id: "default", name: "My designs" };
function emptyWorkspace() { return { version: 1, activeFolderId: DEFAULT_FOLDER.id, folders: [{ ...DEFAULT_FOLDER }], configurations: [] }; }
function loadWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(WORKSPACE_KEY));
    if (!saved || !Array.isArray(saved.folders) || !Array.isArray(saved.configurations)) return emptyWorkspace();
    const folders = saved.folders.filter((folder) => folder && typeof folder.id === "string" && /^[a-zA-Z0-9_-]+$/.test(folder.id) && typeof folder.name === "string" && folder.name.trim());
    if (!folders.some((folder) => folder.id === DEFAULT_FOLDER.id)) folders.unshift({ ...DEFAULT_FOLDER });
    const folderIds = new Set(folders.map((folder) => folder.id));
    const configurations = saved.configurations.filter((config) => config && typeof config.id === "string" && /^[a-zA-Z0-9_-]+$/.test(config.id) && typeof config.name === "string" && TYPES[config.type]).map((config) => ({ ...config, folderId: folderIds.has(config.folderId) ? config.folderId : DEFAULT_FOLDER.id, updatedAt: typeof config.updatedAt === "string" ? config.updatedAt : "" }));
    return { version: 1, folders, configurations, activeFolderId: folderIds.has(saved.activeFolderId) ? saved.activeFolderId : DEFAULT_FOLDER.id };
  } catch { return emptyWorkspace(); }
}
function saveWorkspace(workspace) { localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace)); }
function refreshWorkspaceOptions(selectedConfigurationId = "") {
  const workspace = loadWorkspace();
  el.workspaceFolder.innerHTML = workspace.folders.map((folder) => `<option value="${folder.id}">${escapeHtml(folder.name)}</option>`).join("");
  el.workspaceFolder.value = workspace.activeFolderId;
  const visible = workspace.configurations.filter((config) => config.folderId === workspace.activeFolderId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  el.savedConfiguration.innerHTML = visible.length ? visible.map((config) => `<option value="${config.id}">${escapeHtml(config.name)} · ${escapeHtml(TYPES[config.type].name)}</option>`).join("") : '<option value="">No saved configurations</option>';
  if (visible.some((config) => config.id === selectedConfigurationId)) el.savedConfiguration.value = selectedConfigurationId;
  const hasSelection = Boolean(el.savedConfiguration.value);
  el.loadConfiguration.disabled = !hasSelection;
  el.deleteConfiguration.disabled = !hasSelection;
  el.deleteWorkspaceFolder.hidden = workspace.activeFolderId === DEFAULT_FOLDER.id;
  el.workspaceNote.textContent = visible.length ? `${visible.length} saved ${visible.length === 1 ? "configuration" : "configurations"} in this folder.` : "Configurations are saved in this browser on this device.";
}
function captureConfiguration(name) {
  const type = TYPES[currentType];
  return {
    id: `config-${Date.now()}`,
    folderId: el.workspaceFolder.value,
    name,
    type: currentType,
    fields: Object.fromEntries(type.fields.map((item) => [item.id, $(`#field-${item.id}`).value])),
    slider: Number(el.slider.value),
    material: type.noMaterial ? null : { presetId: el.preset.value, E: el.E.value, yield: el.yield.value, tensile: el.tensile.value, poisson: el.poisson.value, density: el.density.value },
    updatedAt: new Date().toISOString(),
  };
}
function restoreConfiguration(config) {
  if (!config || !TYPES[config.type]) return;
  stopAnimation();
  currentType = config.type;
  renderTypePicker();
  buildInputs();
  TYPES[currentType].fields.forEach((item) => { if (config.fields && config.fields[item.id] != null) $(`#field-${item.id}`).value = config.fields[item.id]; });
  el.slider.value = Math.max(-100, Math.min(100, Number(config.slider) || 0));
  if (config.material) {
    const materials = allMaterials();
    el.preset.value = materials[config.material.presetId] ? config.material.presetId : "stainless";
    el.E.value = config.material.E;
    el.yield.value = config.material.yield;
    el.tensile.value = config.material.tensile ?? "";
    el.poisson.value = config.material.poisson;
    el.density.value = config.material.density;
    const selectedMaterial = materials[config.material.presetId];
    el.materialSpec.textContent = selectedMaterial?.spec || "Saved material snapshot.";
    el.deleteMaterial.hidden = !selectedMaterial || !config.material.presetId.startsWith("user-");
  }
  render();
}
function allMaterials() { return { ...BUILTIN_MATERIALS, ...loadCustomMaterials() }; }
function refreshMaterialOptions(selected = el.preset.value || "stainless") {
  const custom = loadCustomMaterials();
  el.preset.innerHTML = `${Object.entries(BUILTIN_MATERIALS).map(([id, m]) => `<option value="${id}">${m.name}</option>`).join("")}<optgroup label="My materials">${Object.entries(custom).map(([id, m]) => `<option value="${id}">${escapeHtml(m.name)}</option>`).join("")}</optgroup>`;
  el.preset.value = allMaterials()[selected] ? selected : "stainless";
  applyMaterial(el.preset.value);
}
function escapeHtml(value) { return String(value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function applyMaterial(id) {
  const m = allMaterials()[id]; if (!m) return;
  el.E.value = m.E; el.yield.value = m.yield; el.tensile.value = m.tensile ?? ""; el.poisson.value = m.poisson; el.density.value = m.density;
  el.preset.title = m.spec || ""; el.materialSpec.textContent = m.spec || "No specification note saved."; el.deleteMaterial.hidden = !id.startsWith("user-"); render();
}

function renderTypePicker() {
  el.picker.innerHTML = Object.entries(TYPES).map(([id, type]) => `<button class="type-card ${id === currentType ? "active" : ""}" data-type="${id}" type="button" aria-pressed="${id === currentType}"><span>${type.name}</span><small>${type.short}</small></button>`).join("");
}
function buildInputs() {
  const type = TYPES[currentType];
  el.inputs.innerHTML = type.fields.map((f) => `<label class="field"><span>${f.label} <em>${f.symbol}</em></span><span class="input-with-unit"><input id="field-${f.id}" data-field="${f.id}" type="number" min="${f.min ?? 0.000001}" ${f.max == null ? "" : `max="${f.max}"`} step="any" value="${f.value}" required><b>${f.unit}</b></span></label>`).join("");
  el.materialFields.hidden = Boolean(type.noMaterial);
  el.inputHeading.textContent = type.name;
  el.resultHeading.textContent = "Calculated response";
  el.methodCopy.textContent = type.description;
  el.reference.href = type.reference;
  el.formulas.innerHTML = type.formulas.map(([name, formula]) => `<div><span>${name}</span><code>${formula}</code></div>`).join("");
  el.slider.value = 0;
  el.motionLabel.textContent = ({ parallel: "Travel uₓ", crossPivot: "Pivot angle θ", tangential: "Rotation θ / edge stroke δ", zeroStiffness: "Travel uₓ", staticBalance: "Operating angle θ" })[currentType];
  updateMotionOutput();
}

function readValues() {
  const type = TYPES[currentType];
  const values = {};
  type.fields.forEach((f) => { values[f.id] = Number($(`#field-${f.id}`).value) * f.factor; });
  if (!type.noMaterial) Object.assign(values, { E: Number(el.E.value) * 1e9, yieldStrength: Number(el.yield.value) * 1e6, poisson: Number(el.poisson.value), density: Number(el.density.value) });
  Object.assign(values, window.FlexureModel.operatingPoint(currentType, values, Number(el.slider.value) / 100));
  return values;
}
function isValid(values) { return Object.values(values).every(Number.isFinite) && Object.entries(values).every(([key, value]) => ["angle", "travel"].includes(key) || (["density", "poisson"].includes(key) ? value >= 0 : value > 0)); }
function number(value, digits = 3) { return Number(value).toLocaleString(undefined, { maximumFractionDigits: digits }); }
function eng(value, unit) {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value); const scales = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1e-3, "m"], [1e-6, "µ"]];
  const scale = scales.find(([limit]) => (abs >= limit && limit >= 1) || (abs > 0 && abs < 1 && abs >= limit && limit < 1));
  return `${number(scale ? value / scale[0] : value, 3)} ${scale ? scale[1] : ""}${unit}`;
}
const mm = (m, d = 3) => `${number(m * 1e3, d)} mm`;
const deg = (rad) => `${number(rad * 180 / Math.PI, 3)}°`;
const pct = (v) => `${number(v * 100, 1)}%`;

function viewModel(result, values) {
  const views = {
    parallel: { label: "Force at illustrated uₓ", primary: eng(result.force, "N"), note: `${mm(values.travel)} illustrated · ±${mm(result.maxTravel)} yield-limited`, utilization: result.utilization, metrics: [["Drive stiffness", eng(result.driveStiffness, "N/m"), "Cₓ"], ["Lateral stiffness", eng(result.lateralStiffness, "N/m"), "Cᵧ"], ["Longitudinal stiffness", eng(result.longitudinalStiffness, "N/m"), "Cz"], ["Parasitic shortening", mm(result.parasitic, 4), "uz"], ["Yield-limited travel", `±${mm(result.maxTravel)}`, "based on σy"], ["Yield-limited force", eng(result.maxForce, "N"), "Cₓ × yield-limited travel"], ["Calculated stress", `${number(result.stress / 1e6, 1)} MPa`, pct(result.utilization)], ["Cz / Cₓ ratio", `${number(result.stiffnessRatio, 0)}×`, "guidance ratio"]], warning: "Illustrated travel exceeds the entered yield strength." },
    crossPivot: { label: "Moment at illustrated θ", primary: eng(result.moment, "N·m"), note: `${deg(values.angle)} illustrated · ±${deg(result.maxAngle)} allowable`, utilization: result.utilization, metrics: [["Rotational stiffness", eng(result.rotationalStiffness, "N·m/rad"), "Kz"], ["Maximum angle", `±${deg(result.maxAngle)}`, "stress limit"], ["Radial buckle load", eng(result.buckleLoad, "N"), "reference load"], ["Rolling radius", mm(result.rollingRadius), "ρ at a = 0.5"], ["Calculated stress", `${number(result.stress / 1e6, 1)} MPa`, pct(result.utilization)]], warning: "Illustrated angle exceeds the analytical stress limit." },
    tangential: { label: "Torque at illustrated rotation", primary: eng(result.torque, "N·m"), note: `${deg(result.angle)} · edge stroke ${mm(values.travel)} · ±${mm(result.maxTravel)} limit`, utilization: result.utilization, metrics: [["Tangential force", eng(result.force, "N"), "C radial × δ"], ["Radial stiffness", eng(result.radialStiffness, "N/m"), "combined"], ["Axial stiffness", eng(result.axialStiffness, "N/m"), "combined"], ["Tilt stiffness", eng(result.tiltStiffness, "N·m/rad"), "Kx = Ky"], ["Yaw stiffness", eng(result.yawStiffness, "N·m/rad"), "Kz"], ["Allowable edge stroke", `±${mm(result.maxTravel)}`, "JPE limit"], ["Calculated stress", `${number(result.stress / 1e6, 1)} MPa`, pct(result.utilization)]], warning: "Illustrated travel exceeds the unidirectional stroke limit." },
    zeroStiffness: { label: "Net force at illustrated uₓ", primary: eng(result.force, "N"), note: `${mm(values.travel)} illustrated · net stiffness ${eng(result.resultantStiffness, "N/m")}`, utilization: result.utilization, safe: result.withinRange && result.isStable && result.tuningError <= 0.05 && result.maxExternalLoad > 0 && result.remainingBuckleDistance > 0, metrics: [["Positive stiffness", eng(result.positiveStiffness, "N/m"), "parallel guide"], ["Negative stiffness", eng(result.negativeStiffness, "N/m"), "buckled leaf"], ["Resultant stiffness", eng(result.resultantStiffness, "N/m"), result.isStable ? `${pct(result.tuningError)} positive residual` : "negative · unstable"], ["Exact-zero leaf thickness", mm(result.targetNegativeThickness, 4), "use slightly less for stability"], ["Working half-range", `±${mm(result.halfRange)}`, "empirical JPE limit"], ["External load limit", eng(result.maxExternalLoad, "N"), "must be positive"], ["Parasitic Z shift", mm(result.parasitic, 4), `${mm(result.remainingBuckleDistance, 4)} buckle distance remains`]], warning: "Retune the negative leaf: the design must have positive net stiffness within 5%, remain inside the working range, preserve buckle distance, and retain positive external-load margin." },
    staticBalance: { label: "Residual torque at illustrated θ", primary: eng(result.residualTorque, "N·m"), note: `${deg(values.angle)} illustrated · ${pct(result.balanceError)} spring mismatch`, utilization: Math.min(Math.abs(result.balanceError), 1), safe: Math.abs(result.balanceError) <= 0.01, metrics: [["Required spring stiffness", eng(result.requiredStiffness, "N/m"), "for exact balance"], ["Balance error", pct(result.balanceError), "spring vs gravity"], ["Spring length", mm(result.extension), "at angle"], ["Gravity energy", eng(result.gravityEnergy, "J"), "Um"], ["Spring energy", eng(result.springEnergy, "J"), "Us"], ["Total energy", eng(result.totalEnergy, "J"), "should remain constant"]], warning: "Spring and gravity coefficients differ by more than 1%; residual torque remains." },
  };
  return views[currentType];
}

function render() {
  let values, result;
  try { values = readValues(); if (!isValid(values)) throw new Error(); result = window.FlexureModel.calculate(currentType, values); if (!Object.values(result).filter((value) => typeof value === "number").every(Number.isFinite)) throw new Error(); } catch { el.error.hidden = false; el.error.textContent = "Enter valid values in every field."; el.primary.textContent = "—"; el.metrics.innerHTML = ""; return; }
  el.error.hidden = true;
  const view = viewModel(result, values); const safe = view.safe ?? view.utilization <= 1;
  el.primaryLabel.textContent = view.label; el.primary.textContent = view.primary; el.primaryNote.textContent = view.note;
  el.fill.style.width = `${Math.min(Math.abs(view.utilization) * 100, 100)}%`;
  const statusText = currentType === "staticBalance"
    ? (safe ? "Balanced" : "Needs tuning")
    : currentType === "zeroStiffness"
      ? (safe ? "Stable quasi-zero" : "Unstable / retune")
      : (safe ? "Within limit" : "Over limit");
  el.status.textContent = statusText;
  el.status.className = `status-badge ${safe ? "safe" : "danger"}`;
  el.warning.hidden = safe; el.warning.textContent = view.warning;
  el.metrics.innerHTML = view.metrics.map(([label, value, note]) => `<article class="metric"><span>${label}</span><strong>${value}</strong><small>${note}</small></article>`).join("");
  drawSchematic(values);
}

function drawSchematic(v) {
  const label = (x, y, text) => `<text class="dim-label" x="${x}" y="${y}">${text}</text>`;
  const rotatePoint = (x, y, degrees, cx, cy) => {
    const angle = degrees * Math.PI / 180;
    return [cx + (x - cx) * Math.cos(angle) - (y - cy) * Math.sin(angle), cy + (x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle)];
  };
  const foldedLeaves = (rotation) => [0, 120, 240].map((degrees) => {
    const fixedAngle = degrees * Math.PI / 180;
    const movingAngle = (degrees + rotation) * Math.PI / 180;
    const sx = 360 + 55 * Math.cos(movingAngle); const sy = 165 + 55 * Math.sin(movingAngle);
    const ex = 360 + 128 * Math.cos(fixedAngle); const ey = 165 + 128 * Math.sin(fixedAngle);
    const length = Math.hypot(ex - sx, ey - sy);
    const normalX = -(ey - sy) / length * 16; const normalY = (ex - sx) / length * 16;
    const mx = (sx + ex) / 2; const my = (sy + ey) / 2;
    return `<path class="leaf-thin" d="M${sx} ${sy} L${mx + normalX} ${my + normalY} L${mx - normalX} ${my - normalY} L${ex} ${ey}"/>`;
  }).join("");
  const drawings = {
    parallel: () => { const maxTravel = v.L ** 2 * v.yieldStrength / (3 * v.E * v.t); const dx = maxTravel ? v.travel / maxTravel * 70 : 0; const parasitic = 3 * v.travel ** 2 / (5 * v.L); const dz = maxTravel ? parasitic * 70 / Math.abs(maxTravel) : 0; const leafWidth = Math.max(3, Math.min(10, 3 + v.t * 2500)); return `<rect class="fixed" x="205" y="270" width="310" height="42" rx="10"/><path class="leaf" style="stroke-width:${leafWidth}" d="M275 270 C275 215 ${275 + dx} ${145 + dz} ${275 + dx} ${90 + dz}"/><path class="leaf" style="stroke-width:${leafWidth}" d="M445 270 C445 215 ${445 + dx} ${145 + dz} ${445 + dx} ${90 + dz}"/><g class="motion-group" transform="translate(${dx} ${dz})"><rect class="moving" x="205" y="48" width="310" height="42" rx="10"/></g><path class="dimension" d="M170 100V260"/>${label(125,185,`L = ${number(v.L*1e3)} mm`)}${label(285,38,`b × t = ${number(v.b*1e3)} × ${number(v.t*1e3)} mm`)}${label(500,115,`uₓ = ${number(v.travel*1e3,2)} mm`)}${label(500,135,`u_z = ${number(parasitic*1e3,4)} mm`)}`; },
    crossPivot: () => { const rotation = v.angle * 180 / Math.PI; const pivotX = 345; const pivotY = 165; const endA = rotatePoint(540,240,rotation,pivotX,pivotY); const endB = rotatePoint(540,90,rotation,pivotX,pivotY); return `<rect class="fixed" x="70" y="60" width="82" height="210" rx="12"/><path class="leaf" d="M150 90L${endA[0]} ${endA[1]}"/><path class="leaf" d="M150 240L${endB[0]} ${endB[1]}"/><g transform="rotate(${rotation} ${pivotX} ${pivotY})"><rect class="moving" x="530" y="60" width="70" height="210" rx="12"/></g><circle cx="${pivotX}" cy="${pivotY}" r="7" fill="#d8ff4f"/>${label(270,300,`L = ${number(v.L*1e3)} mm`)}${label(285,150,"pivot · a = 0.5L")}${label(500,45,`θ = ${number(rotation,2)}°`)}`; },
    tangential: () => { const rotation = v.radius > 0 ? v.travel / v.radius * 180 / Math.PI : 0; const movingMarkers = [0,120,240].map((degrees) => `<circle cx="${360 + 38*Math.cos(degrees*Math.PI/180)}" cy="${165 + 38*Math.sin(degrees*Math.PI/180)}" r="5" fill="#d8ff4f"/>`).join(""); return `<circle class="fixed" cx="360" cy="165" r="128"/>${foldedLeaves(rotation)}<g transform="rotate(${rotation} 360 165)"><circle class="moving" cx="360" cy="165" r="55"/>${movingMarkers}<path class="dimension" d="M360 165H410"/></g><path class="dimension" d="M360 165H482"/>${label(390,153,`r = ${number(v.radius*1e3)} mm`)}${label(245,315,`L = ${number(v.L*1e3)} mm · δ = ${number(v.travel*1e3,2)} mm · θ = ${number(rotation,2)}°`)}`; },
    zeroStiffness: () => { const center = window.FlexureModel.zeroStiffness({ ...v, travel: 0 }); const dx = center.halfRange ? v.travel / center.halfRange * 65 : 0; const parasitic = 3 * v.travel ** 2 / (5 * v.Lp); const dz = center.halfRange ? parasitic * 65 / center.halfRange : 0; return `<rect class="fixed" x="205" y="270" width="310" height="42" rx="10"/><path class="leaf" d="M270 270 C270 215 ${270 + dx} ${145 + dz} ${270 + dx} ${90 + dz}"/><path class="leaf" d="M450 270 C450 215 ${450 + dx} ${145 + dz} ${450 + dx} ${90 + dz}"/><path class="negative" d="M360 270 C300 225 ${420 + dx} ${150 + dz} ${360 + dx} ${90 + dz}"/><g class="motion-group" transform="translate(${dx} ${dz})"><rect class="moving" x="205" y="48" width="310" height="42" rx="10"/></g>${label(115,185,`positive guide tₚ = ${number(v.tp*1e3)} mm`)}${label(370,210,`buckled leaf tₙ = ${number(v.tn*1e3)} mm`)}${label(500,115,`uₓ = ${number(v.travel*1e3,2)} mm`)}${label(500,135,`z = ${number(parasitic*1e3,4)} mm`)}`; },
    staticBalance: () => { const rotation = v.angle * 180 / Math.PI; const scale = 135 / Math.max(v.anchor, v.radius, v.armLength); const pivotX = 360; const pivotY = 170; const anchorX = pivotX; const anchorY = pivotY - v.anchor * scale; const springX = pivotX + v.radius * scale * Math.cos(v.angle); const springY = pivotY - v.radius * scale * Math.sin(v.angle); const massX = pivotX + v.armLength * scale * Math.cos(v.angle); const massY = pivotY - v.armLength * scale * Math.sin(v.angle); return `<path class="fixed" d="M${anchorX-45} ${anchorY-14}H${anchorX+45}V${anchorY+14}H${anchorX-45}Z"/><circle class="fixed" cx="${pivotX}" cy="${pivotY}" r="18"/><path class="negative" d="M${anchorX} ${anchorY}L${springX} ${springY}"/><path class="leaf-thin" d="M${pivotX} ${pivotY}L${massX} ${massY}"/><circle class="moving" cx="${massX}" cy="${massY}" r="28"/><circle cx="${springX}" cy="${springY}" r="6" fill="#d8ff4f"/>${label(410,45,`a = ${number(v.anchor*1e3)} mm · r = ${number(v.radius*1e3)} mm`)}${label(430,290,`l = ${number(v.armLength*1e3)} mm · θ = ${number(rotation,1)}°`)}${label(95,310,`c = ${number(v.springStiffness)} N/m · Δs = ${number(Math.hypot(springX-anchorX,springY-anchorY)/scale*1e3,2)} mm`)}`; },
  };
  el.layer.innerHTML = drawings[currentType](); updateMotionOutput();
}
function updateMotionOutput(values) {
  try {
    const v = values || readValues();
    el.motionOutput.value = currentType === "tangential" ? `${deg(v.travel / v.radius)} · ${mm(v.travel)}` : currentType === "crossPivot" || currentType === "staticBalance" ? deg(v.angle) : mm(v.travel);
  } catch { el.motionOutput.value = "—"; }
}
function stopAnimation() { cancelAnimationFrame(animationFrame); animationFrame = 0; el.play.textContent = "▶ Play motion"; el.play.setAttribute("aria-pressed", "false"); }
function animate(time) { if (!animationStart) animationStart = time; el.slider.value = Math.round(Math.sin((time - animationStart) / 850) * 100); render(); animationFrame = requestAnimationFrame(animate); }

el.picker.addEventListener("click", (event) => { const button = event.target.closest("[data-type]"); if (!button) return; stopAnimation(); currentType = button.dataset.type; renderTypePicker(); buildInputs(); render(); });
el.inputs.addEventListener("input", render); [el.E, el.yield, el.tensile, el.poisson, el.density].forEach((input) => input.addEventListener("input", render));
el.preset.addEventListener("change", () => applyMaterial(el.preset.value));
el.slider.addEventListener("input", () => { stopAnimation(); render(); });
el.play.addEventListener("click", () => { if (animationFrame) return stopAnimation(); animationStart = 0; el.play.textContent = "■ Stop motion"; el.play.setAttribute("aria-pressed", "true"); animationFrame = requestAnimationFrame(animate); });
el.reset.addEventListener("click", () => { stopAnimation(); buildInputs(); applyMaterial(el.preset.value); render(); });
el.newMaterial.addEventListener("click", () => {
  editingMaterialId = el.preset.value.startsWith("user-") ? el.preset.value : null;
  const material = editingMaterialId ? allMaterials()[editingMaterialId] : { name: "", E: el.E.value, yield: el.yield.value, tensile: el.tensile.value, poisson: el.poisson.value, density: el.density.value, spec: "" };
  $("#material-name").value = material.name; $("#material-E").value = material.E; $("#material-yield").value = material.yield; $("#material-tensile").value = material.tensile ?? ""; $("#material-poisson").value = material.poisson; $("#material-density").value = material.density; $("#material-spec").value = material.spec || "";
  $("#save-material").textContent = editingMaterialId ? "Update material" : "Save material";
  el.dialog.showModal();
});
function closeMaterialDialog() {
  editingMaterialId = null;
  el.materialForm.reset();
  if (el.dialog.open) el.dialog.close("cancel");
}
el.materialForm.addEventListener("click", (event) => {
  if (event.target.closest("[data-dialog-cancel]")) closeMaterialDialog();
});
el.dialog.addEventListener("cancel", (event) => { event.preventDefault(); closeMaterialDialog(); });
el.materialForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const tensileInput = $("#material-tensile").value.trim();
  const material = { name: $("#material-name").value.trim(), E: Number($("#material-E").value), yield: Number($("#material-yield").value), tensile: tensileInput ? Number(tensileInput) : null, poisson: Number($("#material-poisson").value), density: Number($("#material-density").value), spec: $("#material-spec").value.trim() };
  const validTensile = material.tensile == null || (Number.isFinite(material.tensile) && material.tensile >= material.yield);
  $("#material-tensile").setCustomValidity(validTensile ? "" : "Ultimate tensile strength must be greater than or equal to yield strength.");
  const validMaterial = material.name && material.E > 0 && material.yield > 0 && validTensile && material.poisson >= 0 && material.poisson <= 0.5 && material.density >= 0 && [material.E, material.yield, material.poisson, material.density].every(Number.isFinite);
  if (!validMaterial) { el.materialForm.reportValidity(); return; }
  const id = editingMaterialId || `user-${Date.now()}`; const materials = loadCustomMaterials(); materials[id] = material; saveCustomMaterials(materials); refreshMaterialOptions(id); editingMaterialId = null; el.materialForm.reset(); el.dialog.close();
});
el.deleteMaterial.addEventListener("click", () => { const id = el.preset.value; if (!id.startsWith("user-")) return; const materials = loadCustomMaterials(); delete materials[id]; saveCustomMaterials(materials); refreshMaterialOptions("stainless"); });

function openWorkspaceDialog(mode) {
  workspaceDialogMode = mode;
  const isFolder = mode === "folder";
  el.workspaceName.setCustomValidity("");
  el.workspaceDialogTitle.textContent = isFolder ? "Create custom folder" : "Save configuration";
  el.workspaceNameLabel.textContent = isFolder ? "Folder name" : "Configuration name";
  el.workspaceName.placeholder = isFolder ? "e.g. Customer projects" : `e.g. ${TYPES[currentType].name} — prototype A`;
  el.workspaceSubmit.textContent = isFolder ? "Create folder" : "Save configuration";
  el.workspaceForm.reset();
  el.workspaceDialog.showModal();
  el.workspaceName.focus();
}
function closeWorkspaceDialog() {
  el.workspaceForm.reset();
  if (el.workspaceDialog.open) el.workspaceDialog.close("cancel");
}
el.newWorkspaceFolder.addEventListener("click", () => openWorkspaceDialog("folder"));
el.saveConfiguration.addEventListener("click", () => {
  try { const values = readValues(); if (!isValid(values)) throw new Error(); }
  catch { el.error.hidden = false; el.error.textContent = "Enter valid values before saving this configuration."; return; }
  openWorkspaceDialog("configuration");
});
el.workspaceFolder.addEventListener("change", () => {
  const workspace = loadWorkspace();
  workspace.activeFolderId = el.workspaceFolder.value;
  saveWorkspace(workspace);
  refreshWorkspaceOptions();
});
el.loadConfiguration.addEventListener("click", () => {
  const workspace = loadWorkspace();
  restoreConfiguration(workspace.configurations.find((config) => config.id === el.savedConfiguration.value));
});
el.deleteConfiguration.addEventListener("click", () => {
  const id = el.savedConfiguration.value;
  if (!id || !window.confirm("Delete this saved configuration?")) return;
  const workspace = loadWorkspace();
  workspace.configurations = workspace.configurations.filter((config) => config.id !== id);
  saveWorkspace(workspace);
  refreshWorkspaceOptions();
});
el.deleteWorkspaceFolder.addEventListener("click", () => {
  const folderId = el.workspaceFolder.value;
  if (folderId === DEFAULT_FOLDER.id || !window.confirm("Remove this folder? Its saved configurations will move to My designs.")) return;
  const workspace = loadWorkspace();
  workspace.configurations = workspace.configurations.map((config) => config.folderId === folderId ? { ...config, folderId: DEFAULT_FOLDER.id } : config);
  workspace.folders = workspace.folders.filter((folder) => folder.id !== folderId);
  workspace.activeFolderId = DEFAULT_FOLDER.id;
  saveWorkspace(workspace);
  refreshWorkspaceOptions();
});
el.workspaceForm.addEventListener("click", (event) => { if (event.target.closest("[data-workspace-cancel]")) closeWorkspaceDialog(); });
el.workspaceDialog.addEventListener("cancel", (event) => { event.preventDefault(); closeWorkspaceDialog(); });
el.workspaceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = el.workspaceName.value.trim();
  if (!name) { el.workspaceForm.reportValidity(); return; }
  const workspace = loadWorkspace();
  if (workspaceDialogMode === "folder") {
    const duplicate = workspace.folders.some((folder) => folder.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    el.workspaceName.setCustomValidity(duplicate ? "A folder with this name already exists." : "");
    if (duplicate) { el.workspaceForm.reportValidity(); return; }
    const folder = { id: `folder-${Date.now()}`, name };
    workspace.folders.push(folder);
    workspace.activeFolderId = folder.id;
    saveWorkspace(workspace);
    refreshWorkspaceOptions();
  } else {
    const config = captureConfiguration(name);
    workspace.configurations.push(config);
    saveWorkspace(workspace);
    refreshWorkspaceOptions(config.id);
  }
  el.workspaceName.setCustomValidity("");
  closeWorkspaceDialog();
});
window.addEventListener("resize", render);

refreshMaterialOptions(); refreshWorkspaceOptions(); renderTypePicker(); buildInputs(); render();
