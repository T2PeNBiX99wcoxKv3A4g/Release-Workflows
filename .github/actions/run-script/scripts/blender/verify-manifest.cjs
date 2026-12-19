'use strict';

const path = require('node:path');
const { requiredEnv } = require('../lib/exec.cjs');
const { log } = require('../lib/github.cjs');
const { readTomlVersion } = require('../lib/version.cjs');

module.exports = async () => {
  const sourceDir = requiredEnv('SOURCE_DIR');
  const expected = requiredEnv('EXPECTED_VERSION');
  const actual = readTomlVersion(path.join(sourceDir, 'blender_manifest.toml'));

  log(`manifest version: ${actual} (expected ${expected})`);
  if (actual !== expected) {
    throw new Error('Version mismatch: the checkout is not on the version-bump commit.');
  }
};
