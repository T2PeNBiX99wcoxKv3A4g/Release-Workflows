'use strict';

const path = require('node:path');
const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const cwd = path.resolve(env('WORKING_DIRECTORY', '.'));
  run('bash', ['-c', requiredEnv('COMMAND')], { cwd });
};
