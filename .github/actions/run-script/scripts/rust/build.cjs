'use strict';

const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const platform = requiredEnv('PLATFORM');

  if (platform === 'macos') {
    run('cargo', ['build', '--release', '--target', 'aarch64-apple-darwin']);
    run('cargo', ['build', '--release', '--target', 'x86_64-apple-darwin']);
  } else {
    run('cargo', ['build', '--release']);
  }
};
