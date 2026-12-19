'use strict';

const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const token = requiredEnv('GITHUB_TOKEN');
  const owner = requiredEnv('OWNER');

  run('npm', ['config', 'set', '//npm.pkg.github.com/:_authToken', token]);
  run('npm', ['config', 'set', `@${owner.toLowerCase()}:registry`, 'https://npm.pkg.github.com']);
};
