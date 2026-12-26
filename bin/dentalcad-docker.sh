#!/usr/bin/env bash
# ==============================================================================
# dentalcad-docker: Zero-dependency Docker/Podman wrapper CLI for DentalCAD Pages
#
# Runs the DentalCAD CLI (inspect, kinematics, audit-phi, serve) inside a
# lightweight container without requiring Node.js or npm on the host machine.
# ==============================================================================

set -e

DENTALCAD_IMAGE="${DENTALCAD_IMAGE:-ghcr.io/yongjhih/dentalcad-pages2:latest}"

CONTAINER_RUNTIME=""
if [ "$DENTALCAD_NO_DOCKER" != "1" ]; then
  if command -v docker >/dev/null 2>&1; then
    CONTAINER_RUNTIME="docker"
  elif command -v podman >/dev/null 2>&1; then
    CONTAINER_RUNTIME="podman"
  fi
fi

if [ "$1" = "--help" ] || [ "$1" = "-h" ] || [ "$1" = "help" ] || [ -z "$1" ]; then
  echo "dentalcad-docker: Zero-dependency Docker wrapper CLI for DentalCAD Pages"
  echo ""
  echo "USAGE:"
  echo "  dentalcad-docker [command] [options]"
  echo ""
  echo "WRAPPER COMMANDS:"
  echo "  build                      Build local Docker image (dentalcad-pages2:latest)"
  echo "  pull                       Pull container image (\$DENTALCAD_IMAGE)"
  echo "  serve [dir] [--port 4173]  Serve static build on host port 4173"
  echo ""
  echo "CLI COMMANDS (forwarded to container):"
  echo "  info [--json]              Show capabilities and Zero-PHI guarantees"
  echo "  inspect <file> [--json]    Inspect local STL or scanner ZIP bundle"
  echo "  kinematics [options]       Compute 6-DOF TMJ mandibular kinematics"
  echo "  audit-phi [dir] [--json]   Verify Zero-PHI compliance on build directory"
  echo ""
  echo "ENVIRONMENT VARIABLES:"
  echo "  DENTALCAD_IMAGE            Container image (default: $DENTALCAD_IMAGE)"
  echo "  DENTALCAD_NO_DOCKER=1      Disable container runtime check (for testing)"
  exit 0
fi

if [ -z "$CONTAINER_RUNTIME" ]; then
  echo "Error: Neither 'docker' nor 'podman' was found in your PATH." >&2
  echo "Alternatively run directly with Node.js: npx dentalcad $*" >&2
  exit 1
fi

if [ "$1" = "build" ]; then
  shift
  exec "$CONTAINER_RUNTIME" build -t dentalcad-pages2:latest "$@" .
fi

if [ "$1" = "pull" ]; then
  shift
  exec "$CONTAINER_RUNTIME" pull "$DENTALCAD_IMAGE" "$@"
fi

if [ "$1" = "--build" ]; then
  shift
  "$CONTAINER_RUNTIME" build -t dentalcad-pages2:latest .
  DENTALCAD_IMAGE="dentalcad-pages2:latest"
fi

DOCKER_TTY_FLAGS="-i"
if [ -t 0 ] && [ -t 1 ]; then
  DOCKER_TTY_FLAGS="-it"
fi

DOCKER_USER_FLAGS=""
if [ "$(uname -s)" != "MINGW"* ] && [ "$(uname -s)" != "CYGWIN"* ] && [ "$(id -u)" != "0" ]; then
  DOCKER_USER_FLAGS="-u $(id -u):$(id -g)"
fi

PORT_FLAGS=""
if [ "$1" = "serve" ]; then
  PORT_FLAGS="-p 4173:4173"
fi

ENV_FLAGS=""
[ -n "$CI" ] && ENV_FLAGS="$ENV_FLAGS -e CI=$CI"
[ -n "$GITHUB_SHA" ] && ENV_FLAGS="$ENV_FLAGS -e GITHUB_SHA=$GITHUB_SHA"

exec "$CONTAINER_RUNTIME" run --rm \
  $DOCKER_TTY_FLAGS \
  $DOCKER_USER_FLAGS \
  $PORT_FLAGS \
  $ENV_FLAGS \
  -v "$PWD:/workspace" \
  -w /workspace \
  "$DENTALCAD_IMAGE" \
  "$@"
