(function initFlexureModel(root, factory) {
  const model = factory();
  if (typeof module === "object" && module.exports) module.exports = model;
  root.FlexureModel = model;
}(typeof globalThis !== "undefined" ? globalThis : this, function createFlexureModel() {
  function calculate({ E, yieldStrength, L, b, t, ux }) {
    const Iz = (b * t ** 3) / 12;
    const Ix = (t * b ** 3) / 12;
    const A = b * t;
    const Cx = 2 * ((12 * E * Iz) / L ** 3);
    const Cy = 2 * ((3 * E * Ix) / L ** 3);
    const Cz = ux === 0
      ? 2 * E * A / L
      : (350 * E * b * t ** 3) / ((175 * t ** 2 + 3 * ux ** 2) * L);
    const uz = (3 / 5) * (ux ** 2 / L);
    const maxUx = (L ** 2 * yieldStrength) / (3 * E * t);
    const stress = (3 * E * t * ux) / L ** 2;
    const force = Cx * ux;
    const maxF = Cx * maxUx;
    return {
      Cx, Cy, Cz, uz, maxUx, stress, force, maxF,
      utilization: stress / yieldStrength,
      ratio: Cz / Cx,
    };
  }

  return { calculate };
}));
