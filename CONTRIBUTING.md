# Contributing to USTHB Virtual Lab 3D — Électronique (TP ELN)

Contributions from USTHB students, teachers, and electronics enthusiasts are welcome!

## Development Workflow

1. Fork the repository and create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
2. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
3. Before opening a Pull Request, run the full electrical solver and safety verification suite:
   ```bash
   npm run test:engine
   npm run build
   ```
   All 11 engine tests (9 montages / 16 variants) and the Vite production build must pass cleanly.

## Design Constraints (Please Respect)
- **Topology-agnostic validation:** Validate circuits electrically via the Union-Find Safety Graph (`src/engine/netlistValidator.js`) and solver (`src/engine/circuitSolver.js`) rather than hardcoding exact wire-pair lists.
- **60 FPS laptop-friendly 3D performance:** Keep `frameloop="demand"`, `shadows={false}`, WebGL `<BadgeSprite>` labels (zero always-on `<Html>` DOM overlays), lightweight `meshLambertMaterial` for matte surfaces, and zero `backdrop-blur` over the WebGL canvas.
