# DentalCAD Pages

[![MCP Pages: Connect](https://img.shields.io/badge/MCP%20Pages-Connect-238636?logo=github&logoColor=white)](https://yongjhih.github.io/ai-proxy/dashboard#add-url=https%3A%2F%2Fyongjhih.github.io%2Fdentalcad-pages2%2Fmcp.html)
[![Zero-PHI](https://img.shields.io/badge/Zero--PHI-100%25%20Browser--Only-e60012)](./PRODUCT.md)
[![Covpages](https://yongjhih.github.io/dentalcad-pages2/covpages/badge.svg)](https://yongjhih.github.io/dentalcad-pages2/covpages/)

**DentalCAD Pages** is a vendor-neutral, 100% client-side, Zero-PHI clinical **3D Dental CAD, 6-DOF Virtual Articulator, Live Occlusogram, 3D Model Diff & Interactive 28-FDI Tooth Editor Workstation** built with React 19, TypeScript, Tailwind CSS v4, `shadcn/ui` (Base UI), and Three.js.

## Key Capabilities

- **Zero-PHI by Construction**: Boots into a realistic synthetic 28-tooth dual-arch calibration model (plus a synthetic edentulous `#44` demo). All imported `.stl`, `.zip`, `.xml`, and clinical photos are processed strictly in browser memory and IndexedDB with default-on PHI masking.
- **Multi-Vendor Scanner Ingestion**: Automatic vendor detection & arch pairing for 3Shape TRIOS, Medit, Shining 3D, Carestream, and generic STL/ZIP bundles.
- **3D Clinical Viewport & 5-View Photo Projection**: 6 orthodontic camera presets, 6 clinical shading modes, synchronized 3-axis clipping, unobstructed 5-view orthographic photo projection composable concurrently with the Occlusogram heatmap.
- **6-DOF Virtual Articulator & Live Occlusogram**: Posterior-superior TMJ condylar hinge axis, 7 physiological modes (including 4-channel Compound mixer), Posselt/custom curves, open-bite seekbar, 2D excursion joystick, live clearance heatmap, and L/R + Ant/Post contact balance telemetry.
- **Automated Arch Biometrics & 3D Digital Caliper**: U3–U3, L3–L3, U6–U6, L6–L6, Overjet, Overbite, Midline Δ, arch ratio, and 3D point-to-point caliper.
- **3D Model Diff**: Signed surface deviation against saved cases, ad-hoc STLs, or clinical simulation presets (Alignment, Expansion, Wear) with Heatmap / Ghost / Both views and RMSD telemetry.
- **Interactive 28-FDI Tooth & Alveolar Ridge Editor**: Scalloped crown extraction, anti-split edentulous site recognition, smooth healed alveolar ridges, rigid 3D transform / extract / restore / copy-paste / undo-redo, 6-morphology prosthetic library with clinical emergence profiles, and binary STL export.

## Ecosystem Support

- **Live Workstation**: https://yongjhih.github.io/dentalcad-pages2/
- **Documentation (`/docs`)**: https://yongjhih.github.io/dentalcad-pages2/docs/
- **CLI**: `node bin/dentalcad.mjs info | inspect <file> | kinematics | audit-phi [dir] | serve [dir]`
- **Agent Skill**: [`skills/dentalcad/SKILL.md`](./skills/dentalcad/SKILL.md)
- **MCP Pages (WebMCP)**: Static endpoint at [`public/mcp.html`](./public/mcp.html) (`npx ai-proxy add https://yongjhih.github.io/dentalcad-pages2/mcp.html`)
- **Covpages**: `npm run test:coverage && npm run covpages` → [`public/covpages/`](./public/covpages/)
- **Dev Container**: [`.devcontainer/devcontainer.json`](./.devcontainer/devcontainer.json)
- **Docker Wrapper**: [`bin/dentalcad-docker.sh`](./bin/dentalcad-docker.sh) & [`Dockerfile`](./Dockerfile)

## Development

```bash
npm ci
npm run dev
npm run test:coverage
npm run test:e2e
npm run selftest
npm run covpages
npm run build
npm run audit:phi
```
