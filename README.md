# Parallel Flexure Calculator

A responsive, dependency-free web calculator for two identical leaf springs in parallel. It reproduces the stiffness and motion equations from the supplied Octave model and the [JPE Precision Point reference](https://www.jpe-innovations.com/precision-point/2-leaf-springs-parallel/).

## What it calculates

- Drive stiffness, `Cx`
- Out-of-plane guiding stiffness, `Cy`
- Longitudinal guiding stiffness at the requested travel, `Cz`
- Parasitic shortening, `uz`
- Maximum travel at the entered yield/allowable stress
- Requested and maximum drive force
- Calculated stress, utilization, and stiffness ratio

Inputs are presented in practical engineering units (GPa, MPa, mm) and converted to SI internally.

## Run locally

Open `index.html` directly in a browser, or serve the folder with any static file server.

```sh
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Scope and limitations

This is an early-stage sizing model for ideal prismatic leaves and a rigid moving body. Critical designs still require checks for fatigue, stress concentration, buckling, tolerances, dynamics, joint compliance, manufacturing effects, and overconstraint.

The Octave input named `v` is omitted because it is unused by the model and is labeled as Poisson's ratio while carrying pressure units.
