'use strict';

const fs = require('node:fs');
const { log, requiredEnv } = require('../lib.cjs');

module.exports = async () => {
  const expected = requiredEnv('EXPECTED_VERSION');
  const contents = fs.readFileSync('Cargo.toml', 'utf8');
  const line = contents.split(/\r?\n/).find((entry) => /^version[ \t]*=/.test(entry)) || '';
  const match = line.match(/"([^"]+)"/);
  const actual = match ? match[1] : '';

  log(`Cargo.toml version: ${actual} (expected ${expected})`);
  if (actual !== expected) {
    throw new Error('Version mismatch: the checkout is not on the version-bump commit.');
  }
};
