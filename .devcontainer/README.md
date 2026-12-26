# DentalCAD Pages Dev Container

This `.devcontainer` provides a reproducible Node 22 + TypeScript + Vite + Vitest + Three.js development environment with `ai-proxy` host relay bridging (`http://host.docker.internal:8788`).

## Forwarded Ports

- `5173` — Vite dev server (`npm run dev -- --host`)
- `4173` — Static production preview (`npm run preview` / `dentalcad serve dist`)
- `8788` — Host `ai-proxy` local MCP Pages relay

## Quickstart

1. Open the repository in VS Code / Cursor / GitHub Codespaces and run **Dev Containers: Reopen in Container**.
2. Run `npm run test:coverage && npm run covpages` to generate Covpages reports.
3. Run `npm run audit:phi` to verify Zero-PHI compliance.
