'use strict';

const path = require('node:path');
const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const ciDirectory = env('CI_DIRECTORY', 'ci');
  const publishDirectory = requiredEnv('PUBLISH_DIRECTORY');
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const binary = path.join(ciDirectory, 'package-list-action');

  const args = [
    '--root',
    ciDirectory,
    '--list-publish-directory',
    path.join(workspace, publishDirectory),
  ];

  const packageName = env('PACKAGE_NAME');
  if (packageName) args.push('--current-package-name', packageName);

  run(binary, args, { cwd: workspace });
};
