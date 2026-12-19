'use strict';

const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const args = [
    'set-version',
    requiredEnv('VERSION_FILE_PATH'),
    requiredEnv('VERSION_KEYWORD'),
    requiredEnv('NEW_VERSION'),
  ];

  if (env('REQUIRE_KEYWORDS')) args.push('--require-keywords', env('REQUIRE_KEYWORDS'));
  args.push('--max-matches', env('SET_VERSION_MAX_MATCHES', '1'));
  if (env('DEBUG') === 'true') args.push('--debug');

  run('python', ['.scripts/change_version.py', ...args]);
};
