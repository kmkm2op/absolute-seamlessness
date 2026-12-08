#!/usr/bin/env bash
# Builds a self-contained copy of the theme with the rules inlined instead of loaded from
# GitHub Pages: for offline use, or for testing edits to SeamlessDarkTheme.css before publishing.
# Usage: ./make-standalone.sh [output file]   (default: dist/SeamlessDarkTheme.theme.css)
set -euo pipefail
cd "$(dirname "$0")"
out=${1:-dist/SeamlessDarkTheme.theme.css}
mkdir -p "$(dirname "$out")"
{
    grep -v -F 'kmkm2op.github.io/absolute-seamlessness/SeamlessDarkTheme.css' SeamlessDarkTheme.theme.css
    echo
    cat SeamlessDarkTheme.css
} > "$out"
echo "Wrote $out"
