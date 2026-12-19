'use strict';

const { env, run } = require('../lib.cjs');

module.exports = async () => {
  const entries = env('EXTRA_VERSION_FILES')
    .split('\n')
    .map((line) => line.replace(/\r$/, ''))
    .filter((line) => line !== '');

  for (const entry of entries) {
    const separator = entry.indexOf('|');
    const file = separator === -1 ? entry : entry.slice(0, separator);
    const key = separator === -1 ? '' : entry.slice(separator + 1);

    const args = ['sync-version', file];
    if (key) args.push('--version-key', key);
    if (env('DEBUG') === 'true') args.push('--debug');
    run('python', ['.scripts/change_version.py', ...args]);
  }
};
