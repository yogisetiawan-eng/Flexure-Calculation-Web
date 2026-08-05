const assert = require("node:assert/strict");
const { calculate } = require("../calculator-core.js");

function closeTo(actual, expected, relativeTolerance = 1e-12) {
  const difference = Math.abs(actual - expected);
  const scale = Math.max(Math.abs(expected), 1);
  assert.ok(difference <= relativeTolerance * scale, `${actual} differs from ${expected}`);
}

const octaveInputs = {
  E: 1.5e9,
  yieldStrength: 965e6,
  L: 60e-3,
  b: 10e-3,
  t: 1.2e-3,
  ux: 5e-3,
};

const result = calculate(octaveInputs);
const Iz = octaveInputs.b * octaveInputs.t ** 3 / 12;
const Ix = octaveInputs.t * octaveInputs.b ** 3 / 12;
closeTo(result.Cx, 2 * 12 * octaveInputs.E * Iz / octaveInputs.L ** 3);
closeTo(result.Cy, 2 * 3 * octaveInputs.E * Ix / octaveInputs.L ** 3);
closeTo(result.Cz, 350 * octaveInputs.E * octaveInputs.b * octaveInputs.t ** 3
  / ((175 * octaveInputs.t ** 2 + 3 * octaveInputs.ux ** 2) * octaveInputs.L));
closeTo(result.uz, (3 / 5) * octaveInputs.ux ** 2 / octaveInputs.L);
closeTo(result.maxUx, octaveInputs.L ** 2 * octaveInputs.yieldStrength
  / (3 * octaveInputs.E * octaveInputs.t));
closeTo(result.force, result.Cx * octaveInputs.ux);
closeTo(result.maxF, result.Cx * result.maxUx);

const zeroTravel = calculate({ ...octaveInputs, ux: 0 });
closeTo(zeroTravel.Cz, 2 * octaveInputs.E * octaveInputs.b * octaveInputs.t / octaveInputs.L);
closeTo(zeroTravel.uz, 0);
closeTo(zeroTravel.force, 0);

console.log("All calculator equation checks passed.");
