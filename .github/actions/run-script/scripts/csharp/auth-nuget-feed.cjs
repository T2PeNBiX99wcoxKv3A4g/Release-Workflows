'use strict';

const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const owner = requiredEnv('OWNER');
  const token = requiredEnv('GITHUB_TOKEN');
  const actor = process.env.GITHUB_ACTOR || '';

  run('dotnet', [
    'nuget',
    'add',
    'source',
    `https://nuget.pkg.github.com/${owner}/index.json`,
    '--username',
    actor,
    '--password',
    token,
    '--store-password-in-clear-text',
    '--name',
    'github',
  ]);
};
