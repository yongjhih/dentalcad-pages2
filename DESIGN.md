---
name: DentalCAD Pages — High-Density Clinical Matrix
description: Zero-PHI 3D dental CAD, 6-DOF virtual articulator, live occlusogram, model diff, and interactive 28-FDI tooth editor workstation built on shadcn/ui and Three.js
colors:
  signal-red: "#e60012"
  signal-red-dark: "#ef3340"
  canvas-ground: "#f2f3f5"
  module-surface: "#ffffff"
  header-strip: "#f5f6f8"
  ink-primary: "#111315"
  ink-muted: "#525b66"
  hairline-border: "#d0d5dd"
  control-track: "#c4cbd6"
  viewport-stage: "#171b21"
  dark-ground: "#0c0f13"
  dark-surface: "#131820"
  dark-border: "#26303d"
  dark-ink: "#f2f4f7"
  clinical-ok: "#15803d"
  clinical-warn: "#d97706"
  clinical-cold: "#0284c7"
typography:
  display:
    fontFamily: "Noto Sans, Noto Sans TC, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "0.04em"
  headline:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  title:
    fontFamily: "Noto Sans, Noto Sans TC, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.02em"
  body:
    fontFamily: "Noto Sans, Noto Sans TC, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "normal"
  label:
    fontFamily: "Noto Sans, Noto Sans TC, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.04em"
  data-mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "normal"
    fontFeature: "tnum"
rounded:
  xs: "2px"
  sm: "3px"
  md: "4px"
  lg: "6px"
spacing:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
components:
  button-primary:
    backgroundColor: "{colors.signal-red}"
    textColor: "{colors.module-surface}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
    height: "28px"
  button-outline:
    backgroundColor: "{colors.module-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.sm}"
    padding: "4px 10px"
    height: "28px"
  module-card:
    backgroundColor: "{colors.module-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.xs}"
    padding: "8px"
  fdi-cell-active:
    backgroundColor: "{colors.signal-red}"
    textColor: "{colors.module-surface}"
    rounded: "{rounded.xs}"
    height: "24px"
---

# Design System: DentalCAD Pages — High-Density Clinical Matrix

## Overview

**Creative North Star: "The High-Density Clinical Matrix"**

DentalCAD Pages translates the precision discipline of contemporary Japanese high-density hairline module grids into a clinical 3D dental CAD and 6-DOF virtual articulator workstation. Every pixel on screen earns its space: hairline-ruled white clinical modules pack camera presets, cross-section clipping, 28-FDI odontogram selection, mandibular kinematics, live occlusal contact clearances, 5-view clinical photos, and signed 3D model deviation telemetry around an uninterrupted dark WebGL stage without bloated SaaS whitespace or glowing sci-fi neon chrome.

The system defaults to a crisp chairside-daylight light matrix (`#f2f3f5` gutter ground, `#ffffff` modules, `#111315` dense ink) and pairs seamlessly with an inverse obsidian-ink dark diagnostic room mode (`#0c0f13` ground, `#131820` modules) plus a declarative pluggable Theme Preset Registry (`src/lib/themes.ts`) supporting Clinical Matrix, Specimen Cobalt, Surgical Teal, and Ortho Graphite palettes in both light and dark polarities.

**Key Characteristics:**
- Hairline `1px` structural module framing with compact uppercase header strips (`#f5f6f8` light / `#171d26` dark)
- Razor-scarce Signal Red reserved strictly for active selection, primary action, live badges, and heavy-bite clinical alerts
- Monochrome ink structural controls (switches, sliders, centered bipolar axes, balance bars, header icons)
- Bold `tabular-nums` diagnostic KPI hierarchy paired with compact bilingual (`en` / `zh-TW`) gothic sans labels
- Always-dark WebGL 3D dual-arch viewport (`#171b21` / `#090c10`) maximizing enamel, gingiva, and heatmap contrast

## Colors

The palette pairs stark clinical neutrality with one disciplined signal hue and strictly semantic diagnostic states, while supporting light/dark polarity and pluggable clinical theme presets through CSS custom properties.

### Primary
- **Signal Clinical Red** (`#e60012` light / `#ef3340` dark): Used exclusively for the `DENTALCAD` brand tab, active shading/camera/articulator mode pill, selected 28-FDI odontogram cell, primary CTA buttons (`Import STL / ZIP`, `Ask AI`, `Place Library Tooth`), `OCCLUSOGRAM LIVE` badge, and heavy-bite collision alerts (`<0.15 mm`).

### Secondary
- **Clinical Diagnostic Semantics**: Clinical Tolerance Green (`#15803d`), Moderate Contact Amber (`#d97706`), and Negative Wear/Clearance Cobalt (`#0284c7`) appear strictly inside 3D Occlusogram heatmaps, Model Diff deviation legends, Zero-PHI verification badges, and prosthetic odontogram markers.

### Neutral
- **Canvas Gutter Ground** (`#f2f3f5` light / `#0c0f13` dark): Thin `6px` structural spacing field separating boxed clinical modules.
- **Module Surface** (`#ffffff` light / `#131820` dark): Primary card body surface for controls, odontogram cells, and numeric readouts.
- **Module Header Strip** (`#f5f6f8` light / `#171d26` dark): Subtle tonal band framing each module title and action switch.
- **Dense Ink Primary** (`#111315` light / `#f2f4f7` dark): Primary UI text, bold KPI figures, checked toggle switches, and structural slider tracks.
- **Clinical Muted Ink** (`#525b66` light / `#98a2b3` dark): Secondary labels, units, and inactive tab titles maintaining ≥4.5:1 contrast.
- **Hairline Structural Border** (`#d0d5dd` light / `#26303d` dark): Exact `1px` borders dividing every module, odontogram tooth cell, and axis slider subcell.
- **WebGL Diagnostic Stage** (`#171b21` light / `#090c10` dark): Dedicated low-glare neutral dark stage preserving enamel luminosity and heatmap readability in both UI themes.

### Named Rules
**The Scarce Signal Rule.** Signal Red (`#e60012`) must never decorate inactive controls, structural switches, disabled clipping sliders, or balance bars; monochrome ink (`#111315` / `#f2f4f7`) carries all non-active structure so active clinical focus reads instantaneously.

## Typography

**Display & UI Font:** `Noto Sans` + `Noto Sans TC` (with `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif` fallback)
**Numeric & Telemetry Font:** `JetBrains Mono` (with `ui-monospace, SFMono-Regular, Menlo, monospace` fallback)

**Character:** Compact neo-grotesk CJK-capable sans delivers razor-crisp bilingual (`en` / `zh-TW`) scanability at dense 11px–13px workstation sizes, while bold `tabular-nums` monospace establishes unmistakable hierarchy for millimeter, degree, area, triangle, and FPS readouts.

### Hierarchy
- **Brand Wordmark (`display`)** (`800`, `0.75rem–0.875rem`, `1.2`, `0.04em` tracking): Solid signal-red header badge anchoring the workstation.
- **Diagnostic KPI (`headline`)** (`800`, `1.125rem`, `1.15`, `-0.02em` tracking, `tabular-nums`): Primary clinical readings (`MIN CLEAR.`, `MEAN CONTACT`, `CONTACT AREA`, `HEAVY`, `RMSD`, `MEAN ABS`, `IN TOLERANCE`, `U6–U6`, `OVERJET`, `OVERBITE`).
- **Module Title (`label`)** (`700`, `0.6875rem`, `1.2`, `0.04em` tracking, uppercase): Single-line boxed module headers.
- **Body & Control Copy (`body`)** (`400–600`, `0.8125rem`, `1.4`): Form labels, dossier metadata, and helper guidance.
- **Micro Telemetry (`data-mono`)** (`600`, `0.625rem–0.6875rem`, `1.3`, `tabular-nums`): Odontogram tooth IDs (`17..37`), viewport triangle/bbox/FPS bar, slider readouts, and raw XML inspector.

### Named Rules
**The Tabular Millimeter Rule.** Every spatial coordinate, clearance, angle, RMSD, tooth number, and FPS figure must use `font-variant-numeric: tabular-nums` in `JetBrains Mono` with explicit physical units (`mm`, `mm²`, `°`, `%`).

## Layout

Desktop (`≥1024px`) uses a zero-waste full-viewport (`100dvh`) 3-column workstation below a fixed `40px` hairline command bar:
- **Left Clinical Tool Rail** (`224px`, collapsible): Stacked hairline modules for Shading & Display, Clipping, 3D Caliper, and Local Cases.
- **Center 3D Clinical Viewport** (`flex: 1`): Dominant WebGL canvas with single-row top camera/status HUD, left vertical open-bite rail, bottom-right spring-return 2D excursion joystick, clinical heatmap legend, and bottom telemetry strip.
- **Right Diagnostic Inspector Matrix** (`416px` default, draggable `320px–580px` via `4px` splitter): Pinned 28-FDI interactive odontogram above 5 hairline-underlined clinical tabs (`Case`, `Artic`, `Photos`, `Diff`, `Edit`).

Mobile (`<1024px`) collapses cleanly into a full-viewport canvas with aspect-adapted 3D camera distance, horizontal bottom-left open-bite seekbar clear of teeth, single-row compact top HUD, and a `44px` 3-tab bottom switcher (`3D View` / `Tools` / `Inspector`).

## Elevation & Depth

Surfaces are **flat by default**; hierarchy is established exclusively through exact `1px` hairline borders (`#d0d5dd` / `#26303d`) and subtle tonal surface stepping (`#f2f3f5` gutter → `#ffffff` card → `#f5f6f8` header strip). Soft shadows (`0 4px 12px -2px rgba(0, 0, 0, 0.16)`) appear only on transient overlays (`Dialog`, `Sheet`, `DropdownMenu`, `SelectContent`).

### Named Rules
**The Flat Hairline Matrix Rule.** Never apply decorative drop shadows, colored glows, or frosted glass blur to docked clinical modules; crisp `1px` framing and tonal header contrast carry all depth.

## Shapes

Razor-crisp architectural corners govern every control (`2px`–`3px` radius via `--radius: 0.1875rem`) matching Japanese print/utility precision:
- Module boxes, odontogram cells, KPI tiles, and 3-column slider subcells use `0px`–`2px` sharp hairline corners.
- Buttons, badges, inputs, and toggle group items use `3px` (`rounded-sm` / `rounded-xs`).
- Only functional tactile thumbs (slider handle, switch thumb, 2D excursion joystick puck) use circular geometry (`9999px`) for unmistakable draggable affordance.

## Components

Built directly on official `shadcn/ui` Base UI primitives (`src/components/ui/`) customized through semantic tokens and `cva` variants.

### Buttons
- **Shape:** Crisp micro-rounded rectangle (`3px` radius).
- **Primary:** Signal Red (`#e60012`) fill with `#ffffff` bold text (`12px`, `24px–28px` height), hover `80%` opacity, `2px` focus ring.
- **Outline / Secondary:** White module surface (`#ffffff` / `#131820`), `1px` border (`#d0d5dd` / `#26303d`), hover muted fill.

### Switches & Sliders
- **Switches:** Monochrome ink checked track (`#111315` light / `#f2f4f7` dark), neutral gray unchecked track (`#c4cbd6`), card-colored circular thumb.
- **Sliders:** `6px` hairline track (`#c4cbd6`), monochrome ink active indicator (`80%` foreground), `12px` circular thumb with `2px` ink ring that highlights Signal Red on hover/focus. Bipolar transform/nudge sliders render a center `0` hairline tick and fill bidirectionally from zero inside individual hairline-bordered subcells.

### Clinical Module Cards (`.clinical-module`)
- **Structure:** Flat `1px` bordered container (`#ffffff` / `#131820`) topped by a `26px` uppercase `.clinical-module-header` strip (`#f5f6f8` / `#171d26`) carrying a neutral `12px` Lucide icon, bold title, and optional right-aligned status badge or toggle switch.

### Signature Component: 28-FDI Interactive Odontogram (`Odontogram28`)
- Two 14-column hairline grids (`17–11 | 21–27` Maxilla, `47–41 | 31–37` Mandible) separated by a midline gap.
- States encoded strictly: Signal Red solid (`selected`), dashed destructive strike-through (`extracted`), dashed muted (`edentulous`), emerald tint + dot (`prosthetic`), amber tint + dot (`displaced`), white card (`present native`).

### Pluggable Theme System (`src/lib/themes.ts`)
- Declarative `THEME_PRESETS` registry exposing Light & Dark CSS token maps (`clinical-matrix`, `specimen-cobalt`, `surgical-teal`, `ortho-graphite`) applied dynamically on `document.documentElement` and synced via `?palette=<id>&theme=<light|dark>`.

## Do's and Don'ts

### Do:
- **Do** keep Signal Red (`#e60012`) scarce—reserved for active selections, primary actions, live badges, and heavy-bite clinical alerts.
- **Do** use `JetBrains Mono` with `tabular-nums` and explicit clinical units (`mm`, `mm²`, `°`) on all measurements and telemetry.
- **Do** preserve both Light and Dark polarity parity across every custom CSS variable and pluggable theme preset in `src/lib/themes.ts`.
- **Do** isolate opposing arches automatically in `Upper` / `Lower` occlusal presets and drop the 3D floor grid safely below maximum mandibular opening.

### Don't:
- **Don't** apply gradient text, decorative glassmorphism, hard neobrutalist offset shadows, or kickers/eyebrows above headings.
- **Don't** color structural switches, disabled clipping sliders, or neutral balance bars with Signal Red or off-palette rainbow accents.
- **Don't** commit or bundle real patient `.stl`, `.xml`, `.pdf`, or clinical photo files into source or `dist/`.
