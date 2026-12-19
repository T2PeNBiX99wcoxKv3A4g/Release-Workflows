'use strict';

const path = require('node:path');
const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const cwd = path.resolve(requiredEnv('WORKING_DIRECTORY'));
  run('npm', ['ci', '--no-audit', '--no-fund'], { cwd });
  run('npm', ['run', 'build'], { cwd });
};
