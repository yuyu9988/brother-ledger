#!/bin/bash
cd "$(dirname "$0")"
export PATH="$PATH:/Applications/ChatGPT.app/Contents/Resources"
if [ ! -d node_modules ]; then npm ci || exit 1; fi
node node_modules/vite/bin/vite.js --host 127.0.0.1 --open
