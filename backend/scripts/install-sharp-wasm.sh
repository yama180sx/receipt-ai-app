#!/bin/sh

# Legacy Linux x64 CPUs need Sharp's Wasm fallback. Use the packages verified
# by npm ci against package-lock.json, including the Wasm runtime dependency.
set -eu

APP_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$APP_DIR"

node <<'NODE'
const assert = require('node:assert/strict');
const fs = require('node:fs');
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

const native = 'node_modules/@img/sharp-linux-x64';
const backup = `${native}.disabled-for-legacy-cpu.${Date.now()}`;
const hasNative = fs.existsSync(native);
if (hasNative) fs.renameSync(native, backup);
try {
  require('sharp');
  assert.ok(require.cache[require.resolve('@img/sharp-wasm32/sharp.node')], 'Sharp did not load Wasm');
} catch (error) {
  if (hasNative) fs.renameSync(backup, native);
  throw error;
}
console.log('Sharp Wasm fallback: ready');
NODE
