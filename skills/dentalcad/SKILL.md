---
name: dentalcad
description: Operate the DentalCAD Pages CLI, Zero-PHI audit, 6-DOF mandibular kinematics calculator, STL/ZIP scanner bundle inspector, and browser WebMCP endpoint (mcp.html) for clinical 3D dental CAD workflows.
---

# DentalCAD Pages Agent Skill (`skills/dentalcad`)

Use this skill when inspecting intraoral STL/ZIP scans, computing 6-DOF TMJ mandibular kinematics, verifying Zero-PHI static builds, or controlling an open DentalCAD Pages 3D workstation through WebMCP (`mcp.html` + `ai-proxy`).

## 1. Non-Negotiable Privacy Rules

1. **Zero-PHI by Construction**: Never commit, copy, or bundle real patient `.stl`, `.ply`, `.dcm`, `.3ox`, `.xml`, or `.pdf` files into the repository or `dist/`.
2. **Audit Every Release**: Run `dentalcad audit-phi dist` (or `npm run audit:phi`) before deploying to GitHub Pages.
3. **Browser-Only Patient Processing**: Patient files stay exclusively in browser memory / IndexedDB or local CLI inspection.

## 2. CLI Commands (`dentalcad` / `dentalcad-docker`)

```bash
# Inspect product capabilities & FDI support
npx dentalcad info --json

# Inspect a local STL mesh or multi-vendor scanner ZIP bundle (3Shape, Medit, Shining 3D, Carestream)
npx dentalcad inspect ./local-scan.zip --json

# Compute 6-DOF anatomical TMJ kinematics (hinge, protrusion, lateral_left, lateral_right, chewing, parallel)
npx dentalcad kinematics --mode hinge --stroke 0.35 --max-opening 28 --condylar 32 --json

# Audit a build output directory for Zero-PHI compliance
npx dentalcad audit-phi dist --json

# Serve the static build locally
npx dentalcad serve dist --port 4173
```

### Zero-Dependency Docker Wrapper

When Node.js is not installed on the host, run the exact same CLI through Docker or Podman:

```bash
./bin/dentalcad-docker.sh build
./bin/dentalcad-docker.sh info --json
./bin/dentalcad-docker.sh kinematics --mode protrusion --stroke 0.5 --json
./bin/dentalcad-docker.sh audit-phi dist --json
```

## 3. WebMCP Browser Control (`mcp.html` + `ai-proxy`)

1. Register the static MCP endpoint with local `ai-proxy`:
   ```bash
   npx ai-proxy add https://yongjhih.github.io/dentalcad-pages2/mcp.html
   ```
2. Verify MCP compliance locally:
   ```bash
   ai-proxy doctor --dir public
   ai-proxy doctor --dir dist
   ```
3. Available WebMCP tools:
   - `list_cases` (read-only) — list built-in synthetic calibration cases & supported vendors.
   - `compute_kinematics` (read-only) — compute 6-DOF TMJ mandibular displacement.
   - `analyze_arch_biometrics` (read-only) — read live arch biometrics from an open DentalCAD tab.
   - `control_viewer` (state-modifying — invoke only when explicitly requested by the user) — change camera preset, shading, 5-view photo projection, occlusogram, articulator stroke, or selected FDI tooth via `BroadcastChannel('dentalcad-mcp')`.
   - `audit_zero_phi_policy` (read-only) — verify Zero-PHI and tab-scoped handshake invariants.
