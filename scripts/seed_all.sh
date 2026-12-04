#!/usr/bin/env bash
# ==============================================================================
# scripts/seed_all.sh - One-click Database Bootstrap & Seed for VPS / Local
# ==============================================================================
set -e

# Resolve repository root directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${ROOT_DIR}"

echo "============================================================"
echo "🌍 GEO-ESTATE AUTOMATED DATABASE BOOTSTRAP & SEED"
echo "============================================================"

# Detect Python executable: prioritize server-ai virtualenv, fallback to system python3
if [ -f "${ROOT_DIR}/apps/server-ai/.venv/bin/python" ]; then
    PYTHON_BIN="${ROOT_DIR}/apps/server-ai/.venv/bin/python"
    echo "🐍 Using server-ai virtualenv: ${PYTHON_BIN}"
elif command -v python3 >/dev/null 2>&1; then
    PYTHON_BIN="python3"
    echo "🐍 Using system python3: $(which python3)"
elif command -v python >/dev/null 2>&1; then
    PYTHON_BIN="python"
    echo "🐍 Using system python: $(which python)"
else
    echo "❌ Error: Python 3 not found on this system. Please install Python 3."
    exit 1
fi

# Execute all-in-one seed script with passed arguments
"${PYTHON_BIN}" "${SCRIPT_DIR}/seed_all.py" "$@"
