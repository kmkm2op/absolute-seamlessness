#!/usr/bin/env bash
# Builds a self-contained copy of the theme with the rules inlined instead of loaded from
# GitHub Pages: for offline use, or for testing edits to AbsoluteSeamlessness.css before publishing.
# Usage: ./make-standalone.sh [output file]   (default: dist/AbsoluteSeamlessness.theme.css)
set -euo pipefail
cd "$(dirname "$0")"
out=${1:-dist/AbsoluteSeamlessness.theme.css}
mkdir -p "$(dirname "$out")"
{
    grep -v -F 'kmkm2op.github.io/absolute-seamlessness/AbsoluteSeamlessness.css' AbsoluteSeamlessness.theme.css
    echo
    cat AbsoluteSeamlessness.css
} > "$out"
echo "Wrote $out"
