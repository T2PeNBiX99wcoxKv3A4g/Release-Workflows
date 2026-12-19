'use strict';

const { requiredEnv } = require('../lib/exec.cjs');
const { log } = require('../lib/github.cjs');
const { readTomlVersion } = require('../lib/version.cjs');

module.exports = async () => {
  const expected = requiredEnv('EXPECTED_VERSION');
  const actual = readTomlVersion('Cargo.toml');

  log(`Cargo.toml version: ${actual} (expected ${expected})`);
  if (actual !== expected) {
    throw new Error('Version mismatch: the checkout is not on the version-bump commit.');
  }
};
