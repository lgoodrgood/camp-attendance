#!/bin/bash
cd "$(dirname "$0")" || exit 1
# Double-click on macOS. Node.js 18+ is required.
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 18 or newer is required. Install it from https://nodejs.org/ and double-click this file again."
  read -r -p "Press Return to close..."
  exit 1
fi
node server.mjs --open
