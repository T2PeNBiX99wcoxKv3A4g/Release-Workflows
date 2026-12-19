'use strict';

const fs = require('node:fs');
const { requiredEnv, setOutput } = require('../lib.cjs');

function globToRegExp(pattern) {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`);
}

module.exports = async () => {
  const pattern = requiredEnv('BUILD_PATTERN');
  const matcher = globToRegExp(pattern);

  let entries = [];
  try {
    entries = fs.readdirSync('build', { withFileTypes: true });
  } catch {
    entries = [];
  }

  const match = entries.find((entry) => entry.isDirectory() && matcher.test(entry.name));
  if (!match) throw new Error(`Could not find cx_Freeze build directory (${pattern}).`);

  setOutput('path', `build/${match.name}`);
};
