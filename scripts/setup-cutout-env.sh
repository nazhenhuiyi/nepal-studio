#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="${NEPAL_CUTOUT_VENV:-"$ROOT_DIR/.venv-cutout"}"
REQUIREMENTS="$ROOT_DIR/skills/nepal-memory-asset-variants/scripts/requirements-cutout.txt"

choose_python() {
  if [[ -n "${NEPAL_CUTOUT_SETUP_PYTHON:-}" ]]; then
    printf '%s\n' "$NEPAL_CUTOUT_SETUP_PYTHON"
    return
  fi

  for candidate in python3.11 python3.12 python3; do
    if ! command -v "$candidate" >/dev/null 2>&1; then
      continue
    fi

    if "$candidate" - <<'PY' >/dev/null 2>&1
import sys
raise SystemExit(0 if sys.version_info[:2] in {(3, 11), (3, 12)} else 1)
PY
    then
      printf '%s\n' "$candidate"
      return
    fi
  done

  return 1
}

PYTHON_BIN="$(choose_python || true)"

if [[ -z "$PYTHON_BIN" ]]; then
  echo "No supported Python found. Install Python 3.11 or 3.12, or set NEPAL_CUTOUT_SETUP_PYTHON." >&2
  exit 1
fi

echo "Using Python: $PYTHON_BIN"
echo "Creating cutout venv: $VENV_DIR"
"$PYTHON_BIN" -m venv "$VENV_DIR"

"$VENV_DIR/bin/python" -m ensurepip --upgrade
"$VENV_DIR/bin/python" -m pip install --upgrade pip
"$VENV_DIR/bin/python" -m pip install -r "$REQUIREMENTS"
"$VENV_DIR/bin/python" - <<'PY'
import cv2
import numpy
import pymatting

print(f"cutout dependencies ok: cv2={cv2.__version__} numpy={numpy.__version__}")
PY
