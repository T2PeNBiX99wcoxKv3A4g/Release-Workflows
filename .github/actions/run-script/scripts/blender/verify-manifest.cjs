'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { requiredEnv, log } = require('../lib.cjs');

module.exports = async () => {
  const sourceDir = requiredEnv('SOURCE_DIR');
  const expected = requiredEnv('EXPECTED_VERSION');
  const manifest = path.join(sourceDir, 'blender_manifest.toml');

  const lines = fs.readFileSync(manifest, 'utf8').split(/\r?\n/);
  const line = lines.find((entry) => /^version[ \t]*=/.test(entry)) || '';
  const match = line.match(/"([^"]+)"/);
  const actual = match ? match[1] : '';

  log(`manifest version: ${actual} (expected ${expected})`);
  if (actual !== expected) {
    throw new Error('Version mismatch: the checkout is not on the version-bump commit.');
  }
};
