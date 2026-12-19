'use strict';

const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const args = ['sync-version', requiredEnv('README_FILE_PATH')];
  if (env('REPLACE_VERSION_KEY')) args.push('--version-key', env('REPLACE_VERSION_KEY'));
  if (env('DEBUG') === 'true') args.push('--debug');
  run('python', ['.scripts/change_version.py', ...args]);
};
