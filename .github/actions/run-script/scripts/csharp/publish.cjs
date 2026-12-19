'use strict';

const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  run('dotnet', [
    'publish',
    requiredEnv('PROJECT_PATH'),
    '-r',
    requiredEnv('RUNTIME'),
    '-c',
    requiredEnv('CONFIGURATION'),
    '-o',
    requiredEnv('OUTPUT_PATH'),
  ]);
};
