# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui (Base UI) + Three.js + Vitest + decoupled domain core (`packages/core` or `src/core`) + Node CLI (`bin/dentalcad.mjs`) + Agent Skills (`skills/`) + MCP Pages (`mcp.html` + `web/*.mjs`) + Covpages + `.devcontainer` + `docker-wrapper`, deployed as a 100% static site to GitHub Pages.

## Users

- **Orthodontists & General Dentists**: Inspect intraoral 3D scans chairside, evaluate dynamic occlusal contacts and mandibular excursions, compare pre/post-treatment stages, and plan extractions, tooth movement, or prosthetic placement with patients.
- **Dental Technicians & Digital CAD/CAM Specialists**: Verify inter-arch occlusion coordinates, occlusal clearance, cross-sectional profiles, emergence profiles, and export edited 3D arch STL models.
- **Patients & Clinical Consultation Teams**: Understand treatment plans intuitively through realistic clinical intraoral coloration, open-bite multi-angle visualization, and shareable URL view states without exposing personal health information.
- **Dental Software Developers & AI Agents**: Reuse decoupled dental geometry, biomechanics, and parsing primitives via CLI, Agent Skills, or browser-native WebMCP (`mcp.html` / `ai-proxy`).

## Product Purpose

**DentalCAD Pages** is a vendor-neutral, 100% browser-executed, Zero-PHI clinical 3D dental CAD, 6-DOF virtual articulator, 3D model diff, and interactive 28-FDI tooth editor workstation. Success means any clinician, technician, or AI assistant can open a static URL with zero installation and zero cloud upload, immediately explore a realistic dual-arch calibration dentition or import local scanner bundles (3Shape TRIOS, Medit, Shining 3D, Carestream, generic STL/ZIP), perform real-time biomechanical and geometric diagnostics at 60fps, interactively edit teeth with natural gingival healing, and export edited STLs or share view states safely.

## Positioning

Unlike generic browser STL viewers (which lack dental semantics, mandibular biomechanics, occlusal heatmaps, and crown-level editing) and unlike closed desktop dental CAD suites (which lock clinics into proprietary scanner ecosystems, heavy OS installs, or cloud uploads), DentalCAD Pages combines full clinical biomechanics, multi-view photo texturing, signed surface comparison, and non-destructive 28-FDI tooth editing in a pure static web workstation with Zero-PHI by construction and open CLI / Agent Skill / WebMCP interoperability.

## Operating Context

- Used chairside on clinical workstation monitors, laptops, and tablets during case reviews, lab QA, and patient consultations.
- Operates completely offline/client-side after static asset load; real patient `.stl`, `.xml`, `.pdf`, and clinical intraoral photos remain strictly in browser memory and local IndexedDB storage.
- Works alongside standard dental clinical conventions: physical units in `mm`, `mm²`, and degrees (`°`); preserved native scanner occlusion coordinates; anatomical Left/Right/Anterior/Posterior orientation; 28-tooth FDI notation (`#17–#11`, `#21–#27`, `#47–#41`, `#31–#37`).
- Integrates into developer and AI-assisted workflows via a standalone Node CLI, bundled Agent Skill (`skills/`), static WebMCP endpoint (`mcp.html`), Covpages coverage reporting, `.devcontainer`, and zero-dependency `docker-wrapper`.

## Capabilities and Constraints

- **Zero-PHI by Construction**: No real patient scans, prescriptions, or clinical photos may ever be committed or bundled into build artifacts. Patient, doctor, and clinic metadata in case dossiers and raw XML views are anonymized/masked by default with manual reveal toggle.
- **Synthetic Dual-Arch Sandbox & Multi-Vendor Ingestion**: Immediate boot into an anatomically structured synthetic 28-tooth dual-arch calibration model. Drag-and-drop / file picker / multi-ZIP ingestion with automatic vendor detection, arch pairing, IndexedDB persistence, and URL query parameter state sync.
- **3D Clinical Viewport**: Smooth orbit/pan/zoom on high-triangle scans (15 MB+), 6 orthodontic camera presets (Front, Upper Occlusal, Lower Occlusal, Right Buccal, Left Buccal, Isometric), clinical shading modes (Photo/Realistic, Enamel, Plaster, Normals, Wireframe, Translucent), independent arch visibility/tint, 3-axis cross-section clipping applied consistently to all layers, and live triangle/bounding-box/FPS readout.
- **5-View Clinical Photo Gallery & 3D Texture Projection**: Synchronized 5-view photo gallery with lightbox and camera linking, plus background-stripped 3D orthographic projection onto full crowns and gingiva without blindspots, composable concurrently with the Occlusogram heatmap.
- **6-DOF Virtual Articulator**: Anatomical posterior-superior TMJ hinge axis with condylar translation across Hinge, Protrusion, Lateral Left/Right, Chewing, Parallel, and Compound modes; adjustable biomechanical angles and physiological curves; playback/speed controls; viewport open-bite vertical seekbar; spring-return 2D excursion joystick; optional trajectory & hinge axis guides.
- **Live Dynamic Occlusogram**: Real-time inter-arch clearance calculation during centric occlusion and motion, clinical color ramp (collision red → tight orange → moderate yellow → functional green → clearance cyan) with adjustable range cap, and quantitative balance telemetry (min/mean clearance, contact/heavy area, L/R and Ant/Post balance).
- **Automated Arch Biometrics & 3D Digital Caliper**: Automated inter-canine/inter-molar width, arch depth, overjet, overbite, midline deviation, arch form ratio, plus multi-segment 3D point-to-point caliper (`mm`, `ΔX/ΔY/ΔZ`).
- **3D Model Diff Comparison**: Signed surface deviation against other saved cases, ad-hoc STLs, or built-in clinical simulation presets; Heatmap / Ghost Overlay / Both modes; auto-centroid alignment + manual 3-axis nudge; RMSD, MAD, mean signed deviation, max +/- deviation, and within-tolerance percentage.
- **Interactive 28-FDI Tooth & Model Editor**: Click-on-mesh or 28-FDI chart selection (synced accurately under mandibular opening), complete anatomical crown extraction up to the scalloped gingival margin with edentulous site recognition (never splitting neighboring teeth), rigid 3D transform / delete / restore with smooth healed alveolar ridge generation, keyboard shortcuts (Delete, Copy/Paste, Undo/Redo), 6-morphology 3D tooth library placement with clinical emergence profiles, and edited binary STL export.
- **UI & Ecosystem Requirements**: Must use `shadcn/ui` components, `three.js` for 3D rendering, Impeccable design craft, bilingual (`en` default / `zh-TW`) live switching, Dark/Light clinical themes, resizable desktop split & mobile responsive layout, interactive showcase/tour, in-app Ask AI drawer, static MCP Pages (`mcp.html` + vendored `web/*.mjs`), Covpages coverage report integration, `.devcontainer`, `docker-wrapper`, and CLI + Agent Skill.

## Evidence on Hand

- Built-in procedurally generated 28-tooth synthetic dual-arch calibration model and synthetic clinical simulation presets (orthodontic alignment, arch expansion, occlusal wear) serve as verifiable Zero-PHI demonstration data.
- No real patient data or clinical testimonials are bundled; all demo cases must be clearly labeled synthetic.

## Product Principles

1. **Clinical Accuracy First**: Preserve native scanner coordinates, millimeter precision, TMJ biomechanics, intact anatomical crown boundaries, and continuous gingival healing.
2. **Privacy by Construction**: Keep 100% of clinical data local to the user's browser and anonymize PHI by default.
3. **Surgical Restraint & Legibility**: Clear clinical hierarchy, zero marketing clutter, tabular numerals for all measurements and telemetry, and uninterrupted 60fps 3D interaction.
4. **Decoupled & AI-Interoperable**: Separate pure dental math, parsing, biomechanics, analysis, and editing engines from the UI so CLI, automated tests, Agent Skills, and WebMCP share one verified core.

## Accessibility & Inclusion

- Bilingual interface (`en` and `zh-TW`) with full keyboard navigation for controls, shortcuts, and overlays.
- High-contrast legibility in both dark clinical monitor mode and bright chairside light mode, tabular numerals for all quantitative readings, and semantic ARIA labels/titles on dialogs, sheets, and form controls.
