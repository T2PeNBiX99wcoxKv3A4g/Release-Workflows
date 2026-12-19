'use strict';

const path = require('node:path');
const { env, log, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const token = env('AUTH_TOKEN');
  if (!token) {
    log(env('SKIP_MESSAGE', 'Token is not configured; skipping publish.'));
    return;
  }

  const target = requiredEnv('PUBLISH_TARGET');
  const cwd = path.resolve(requiredEnv('NPM_DIRECTORY'));
  const tag = env('PRERELEASE') === 'true' ? 'next' : 'latest';

  if (target === 'npm') {
    run('npm', ['config', 'set', '//registry.npmjs.org/:_authToken', token], { cwd });
    run('npm', ['publish', '--access', 'public', '--tag', tag], { cwd });
    return;
  }

  if (target === 'github') {
    run('npm', ['config', 'set', '//npm.pkg.github.com/:_authToken', token], { cwd });
    run('npm', ['publish', '--registry', 'https://npm.pkg.github.com', '--tag', tag], { cwd });
    return;
  }

  throw new Error(`Unknown publish target: ${target}`);
};
