#!/bin/sh

# Legacy Linux x64 CPUs need Sharp's Wasm fallback. Use the packages verified
# by npm ci against package-lock.json, including the Wasm runtime dependency.
set -eu

APP_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$APP_DIR"

node <<'NODE'
const assert = require('node:assert/strict');
const { packages } = require('./package-lock.json');
for (const name of ['sharp', '@img/sharp-wasm32', '@emnapi/runtime']) {
  const path = `node_modules/${name}`;
  const installed = require(`./${path}/package.json`);
  assert.equal(installed.version, packages[path].version, `${name} differs from package-lock.json`);
}
assert.equal(
  packages['node_modules/@img/sharp-wasm32'].version,
  packages['node_modules/sharp'].version,
  'Sharp and its Wasm binding must use the same version'
);

NODE

# Docker overlay filesystems can reject directory renames across layers (EXDEV).
# mv handles that case by copying the directory before removing the original.
native_dir=node_modules/@img/sharp-linux-x64
backup=
if [ -d "$native_dir" ]; then
  backup="$native_dir.disabled-for-legacy-cpu.$(date +%s)"
  mv "$native_dir" "$backup"
fi

if ! node <<'NODE'
const assert = require('node:assert/strict');
require('sharp');
assert.ok(require.cache[require.resolve('@img/sharp-wasm32/sharp.node')], 'Sharp did not load Wasm');
NODE
then
  if [ -n "$backup" ]; then
    mv "$backup" "$native_dir"
  fi
  exit 1
fi
echo 'Sharp Wasm fallback: ready'
