'use strict';

const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const version = requiredEnv('VERSION').replace(/^v/, '');
  run('dotnet', [
    'pack',
    requiredEnv('PROJECT'),
    '-c',
    'Release',
    '-o',
    'release',
    `-p:PackageVersion=${version}`,
    `-p:NativeDir=${requiredEnv('NATIVE_DIR')}`,
  ]);
};
