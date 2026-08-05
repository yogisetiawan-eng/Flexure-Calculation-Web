(function initFlexureModel(root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  root.FlexureModel = model;
}(typeof globalThis !== "undefined" ? globalThis : this, function createFlexureModel() {
  const inertia = (width, thickness) => width * thickness ** 3 / 12;

  function parallel({ E, yieldStrength, L, b, t, travel }) {
    const Iz = inertia(b, t);
    const Ix = inertia(t, b);
    const area = b * t;
    const driveStiffness = 24 * E * Iz / L ** 3;
    const lateralStiffness = 6 * E * Ix / L ** 3;
    const longitudinalStiffness = travel === 0
      ? 2 * E * area / L
      : 350 * E * b * t ** 3 / ((175 * t ** 2 + 3 * travel ** 2) * L);
    const parasitic = 3 * travel ** 2 / (5 * L);
    const maxTravel = L ** 2 * yieldStrength / (3 * E * t);
    const stress = 3 * E * t * Math.abs(travel) / L ** 2;
    return {
      force: driveStiffness * travel,
      driveStiffness,
      lateralStiffness,
      longitudinalStiffness,
      parasitic,
      maxTravel,
      maxForce: driveStiffness * maxTravel,
      stress,
      utilization: stress / yieldStrength,
      stiffnessRatio: longitudinalStiffness / driveStiffness,
    };
  }

  function crossPivot({ E, yieldStrength, L, b, t, pivotRatio = 0.5, angle }) {
    const I = inertia(b, t);
    const rotationalStiffness = 8 * (1 - 3 * pivotRatio + 3 * pivotRatio ** 2) * E * I / L;
    const maxAngle = 2 * yieldStrength * L / (E * t);
    const buckleLoad = 8 * Math.PI ** 2 * E * I / L ** 2;
    const rollingRadius = -Math.sqrt(2) * L * (36 * (pivotRatio - 0.5) ** 2 - 5) / 30;
    return {
      moment: rotationalStiffness * angle,
      rotationalStiffness,
      maxAngle,
      buckleLoad,
      rollingRadius,
      stress: E * t * Math.abs(angle) / (2 * L),
      utilization: Math.abs(angle) / maxAngle,
    };
  }

  function tangential({ E, yieldStrength, poisson, L, b, t, radius, travel }) {
    const I = inertia(b, t);
    const radialStiffness = 22.5 * E * I / L ** 3;
    const individualAxial = E * t * b ** 3 / ((2 * L) ** 3 + 4 * b ** 2 * L * (1 + poisson));
    const axialStiffness = 3 * individualAxial;
    const maxTravel = 0.42 * yieldStrength * L ** 2 / (E * t);
    const angle = travel / radius;
    const yawStiffness = radialStiffness * radius ** 2;
    return {
      force: radialStiffness * travel,
      torque: yawStiffness * angle,
      angle,
      radialStiffness,
      axialStiffness,
      tiltStiffness: axialStiffness * radius ** 2,
      yawStiffness,
      maxTravel,
      stress: yieldStrength * Math.abs(travel) / maxTravel,
      utilization: Math.abs(travel) / maxTravel,
    };
  }

  function zeroStiffness({ E, Lp, bp, tp, Ln, bn, tn, buckleDistance, travel }) {
    const Ip = inertia(bp, tp);
    const In = inertia(bn, tn);
    const positiveStiffness = 24 * E * Ip / Lp ** 3;
    const negativeStiffness = -44.4 * E * In / Ln ** 3;
    const resultantStiffness = positiveStiffness + negativeStiffness;
    const targetNegativeThickness = Math.cbrt((24 * Ip * Ln ** 3) / (44.4 * bn * Lp ** 3 / 12));
    const xi = Lp / (10000 * Lp + 7569 * Ln);
    const fullRange = 29 * Math.sqrt(15) * xi * Math.sqrt(buckleDistance * Ln / xi);
    const positiveBuckleLoad = 8 * Math.PI ** 2 * E * Ip / Lp ** 2;
    const negativeBuckleLoad = 4 * Math.PI ** 2 * E * In / Ln ** 2;
    const maxExternalLoad = (positiveBuckleLoad - negativeBuckleLoad) / 3;
    const parasitic = 3 * travel ** 2 / (5 * Lp);
    const tuningError = resultantStiffness / positiveStiffness;
    return {
      force: resultantStiffness * travel,
      positiveStiffness,
      negativeStiffness,
      resultantStiffness,
      targetNegativeThickness,
      tuningError,
      isStable: resultantStiffness >= 0,
      fullRange,
      halfRange: fullRange / 2,
      parasitic,
      remainingBuckleDistance: buckleDistance - parasitic,
      positiveBuckleLoad,
      negativeBuckleLoad,
      maxExternalLoad,
      utilization: Math.abs(travel) / (fullRange / 2),
      withinRange: Math.abs(travel) <= fullRange / 2,
    };
  }

  function staticBalance({ mass, gravity, armLength, springStiffness, anchor, radius, angle }) {
    const gravityCoefficient = mass * gravity * armLength;
    const springCoefficient = springStiffness * anchor * radius;
    const requiredStiffness = gravityCoefficient / (anchor * radius);
    const extension = Math.sqrt(anchor ** 2 + radius ** 2 - 2 * anchor * radius * Math.sin(angle));
    const gravityEnergy = gravityCoefficient * Math.sin(angle);
    const springEnergy = 0.5 * springStiffness * extension ** 2;
    return {
      requiredStiffness,
      balanceError: springCoefficient / gravityCoefficient - 1,
      residualTorque: (gravityCoefficient - springCoefficient) * Math.cos(angle),
      extension,
      gravityEnergy,
      springEnergy,
      totalEnergy: gravityEnergy + springEnergy,
    };
  }

  function calculate(type, values) {
    const calculators = { parallel, crossPivot, tangential, zeroStiffness, staticBalance };
    if (!calculators[type]) throw new Error(`Unknown mechanism type: ${type}`);
    return calculators[type](values);
  }

  function operatingPoint(type, values, position) {
    const normalized = Math.max(-1, Math.min(1, Number(position)));
    if (!Number.isFinite(normalized)) throw new Error("Motion position must be a finite number");
    switch (type) {
      case "parallel":
        return { travel: normalized * values.L ** 2 * values.yieldStrength / (3 * values.E * values.t) };
      case "crossPivot":
        return { angle: normalized * 2 * values.yieldStrength * values.L / (values.E * values.t) };
      case "tangential":
        return { travel: normalized * 0.42 * values.yieldStrength * values.L ** 2 / (values.E * values.t) };
      case "zeroStiffness":
        return { travel: normalized * zeroStiffness({ ...values, travel: 0 }).halfRange };
      case "staticBalance":
        return { angle: normalized * Math.PI };
      default:
        throw new Error(`Unknown mechanism type: ${type}`);
    }
  }

  return { calculate, operatingPoint, parallel, crossPivot, tangential, zeroStiffness, staticBalance };
}));
