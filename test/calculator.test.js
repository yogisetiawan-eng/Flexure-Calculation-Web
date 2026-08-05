const assert = require("node:assert/strict");
const model = require("../calculator-core.js");

function closeTo(actual, expected, tolerance = 1e-11) {
  const scale = Math.max(Math.abs(expected), 1);
  assert.ok(Math.abs(actual - expected) <= tolerance * scale, `${actual} differs from ${expected}`);
}

const leaf = { E: 200e9, yieldStrength: 965e6, L: 60e-3, b: 10e-3, t: 1.2e-3, travel: 5e-3 };
const parallel = model.calculate("parallel", leaf);
const Iz = leaf.b * leaf.t ** 3 / 12;
closeTo(parallel.driveStiffness, 24 * leaf.E * Iz / leaf.L ** 3);
closeTo(parallel.parasitic, 3 * leaf.travel ** 2 / (5 * leaf.L));
closeTo(parallel.maxTravel, leaf.L ** 2 * leaf.yieldStrength / (3 * leaf.E * leaf.t));
closeTo(parallel.force, parallel.driveStiffness * leaf.travel);
closeTo(model.parallel({ ...leaf, travel: 0 }).longitudinalStiffness, 2 * leaf.E * leaf.b * leaf.t / leaf.L);

const pivotInput = { ...leaf, L: 50e-3, b: 10e-3, t: 0.5e-3, pivotRatio: 0.5, angle: 5 * Math.PI / 180 };
const pivot = model.crossPivot(pivotInput);
const pivotI = pivotInput.b * pivotInput.t ** 3 / 12;
closeTo(pivot.rotationalStiffness, 2 * pivotInput.E * pivotI / pivotInput.L);
closeTo(pivot.buckleLoad, 8 * Math.PI ** 2 * pivotInput.E * pivotI / pivotInput.L ** 2);
closeTo(pivot.maxAngle, 2 * pivotInput.yieldStrength * pivotInput.L / (pivotInput.E * pivotInput.t));
closeTo(pivot.rollingRadius / pivotInput.L, Math.sqrt(2) / 6);

const tangentialInput = { ...leaf, poisson: 0.29, L: 35e-3, b: 8e-3, t: 0.5e-3, radius: 30e-3, travel: 1e-3 };
const tangential = model.tangential(tangentialInput);
const tangentialI = tangentialInput.b * tangentialInput.t ** 3 / 12;
closeTo(tangential.radialStiffness, 22.5 * tangentialInput.E * tangentialI / tangentialInput.L ** 3);
closeTo(tangential.maxTravel, 0.42 * tangentialInput.yieldStrength * tangentialInput.L ** 2 / (tangentialInput.E * tangentialInput.t));
closeTo(tangential.yawStiffness, tangential.radialStiffness * tangentialInput.radius ** 2);
closeTo(tangential.angle, tangentialInput.travel / tangentialInput.radius);
closeTo(tangential.torque, tangential.yawStiffness * tangential.angle);
closeTo(tangential.torque, tangential.force * tangentialInput.radius);

const zeroInput = { E: 200e9, Lp: 60e-3, bp: 10e-3, tp: 1e-3, Ln: 45e-3, bn: 10e-3, tn: 0.610e-3, buckleDistance: 1.5e-3, travel: 1e-3 };
const zero = model.zeroStiffness(zeroInput);
closeTo(zero.resultantStiffness, zero.positiveStiffness + zero.negativeStiffness);
closeTo(zero.force, zero.resultantStiffness * zeroInput.travel);
assert.ok(zero.fullRange > 0);
assert.ok(zero.isStable, "The default quasi-zero design must retain positive net stiffness");
assert.ok(zero.tuningError > 0 && zero.tuningError < 0.05);
assert.ok(zero.targetNegativeThickness > zeroInput.tn);
closeTo(zero.remainingBuckleDistance, zeroInput.buckleDistance - zero.parasitic);
assert.equal(zero.withinRange, true);

const balanceInput = { mass: 2, gravity: 9.80665, armLength: 0.15, springStiffness: 500, anchor: 0.1, radius: 0.06, angle: Math.PI / 6 };
const balance = model.staticBalance(balanceInput);
closeTo(balance.requiredStiffness, balanceInput.mass * balanceInput.gravity * balanceInput.armLength / (balanceInput.anchor * balanceInput.radius));
closeTo(balance.extension ** 2, balanceInput.anchor ** 2 + balanceInput.radius ** 2 - 2 * balanceInput.anchor * balanceInput.radius * Math.sin(balanceInput.angle));
const exactlyBalanced = model.staticBalance({ ...balanceInput, springStiffness: balance.requiredStiffness });
closeTo(exactlyBalanced.balanceError, 0);
closeTo(exactlyBalanced.residualTorque, 0);

assert.throws(() => model.calculate("unknown", {}), /Unknown mechanism/);

const operatingCases = [
  ["parallel", leaf, "travel", parallel.maxTravel],
  ["crossPivot", pivotInput, "angle", pivot.maxAngle],
  ["tangential", tangentialInput, "travel", tangential.maxTravel],
  ["zeroStiffness", zeroInput, "travel", zero.halfRange],
  ["staticBalance", balanceInput, "angle", Math.PI],
];
for (const [type, input, key, limit] of operatingCases) {
  closeTo(model.operatingPoint(type, input, 1)[key], limit);
  closeTo(model.operatingPoint(type, input, -1)[key], -limit);
  closeTo(model.operatingPoint(type, input, 0)[key], 0);
}
closeTo(model.operatingPoint("parallel", leaf, 2).travel, parallel.maxTravel);
assert.throws(() => model.operatingPoint("parallel", leaf, Number.NaN), /finite/);
assert.throws(() => model.operatingPoint("unknown", {}, 0), /Unknown mechanism/);
console.log("All five mechanism equation checks passed.");
