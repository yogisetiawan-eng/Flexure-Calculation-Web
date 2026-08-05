# Flexure Design Studio

A responsive, dependency-free engineering calculator for early-stage sizing and visualization of precision mechanisms. The models follow the linked [JPE Precision Point](https://www.jpe-innovations.com/precision-point/) references.

## Included calculators

- Two parallel leaf-spring guidance
- Cross-spring pivot
- Three parallel and tangential folded leaf springs at 120°
- Zero-stiffness linear guidance
- Static balancing mechanism

Each mode provides mechanism-specific inputs, live results, limit feedback, formulas, and an annotated schematic. The schematic slider is the operating-point input: force, moment, torque, stress, parasitic motion, and energy update with the illustrated signed displacement or angle. Motion playback drives the same calculations continuously.

## Workspace

Users can create custom folders and save named calculator configurations in them. A saved configuration includes the mechanism type, geometry, material values, and illustrated operating point. Configurations can be loaded or deleted later. Removing a custom folder moves its configurations to **My designs** instead of deleting them.

Workspace data is stored in browser `localStorage`; it remains on that browser and device and is not uploaded.

## Material library

Four representative presets are included. Users can add their own named materials with Young's modulus, yield strength, optional ultimate tensile strength, Poisson's ratio, density, and a specification/source note. Custom materials are stored in browser `localStorage`; they remain on that browser and device and are not uploaded.

The flexure travel-limit equations use yield strength. Ultimate tensile strength is retained as a reference property and is not used as the elastic design limit. Material and stress values are starting points only; verify the exact grade, temper, product form, temperature, fatigue requirement, safety factor, and design allowables for every real design.

## Run locally

Open `index.html` directly, or serve the folder:

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Test

```sh
npm test
```

The test suite independently checks the core equations for all five mechanism modes and the schematic, material, and saved-workspace interaction contracts.

## Scope and limitations

These analytical models support concept design, not certification. Critical designs require separate checks for fatigue, stress concentration, buckling stability, manufacturing and assembly tolerances, dynamics, material variability, joint compliance, overconstraint, and failure consequences. Zero-stiffness mechanisms are particularly sensitive to leaf thickness and assembly state.
