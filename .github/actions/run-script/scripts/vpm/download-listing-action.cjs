'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const repository = requiredEnv('CI_REPOSITORY');
  const version = env('CI_VERSION', 'latest');
  const directory = env('CI_DIRECTORY', 'ci');
  const tempDir = requiredEnv('RUNNER_TEMP');

  const base =
    version === 'latest'
      ? `https://github.com/${repository}/releases/latest/download`
      : `https://github.com/${repository}/releases/download/${version}`;
  const archive = path.join(tempDir, 'package-list-action.zip');

  run('curl', ['-fsSL', '--retry', '3', '--retry-all-errors', `${base}/package-list-action-linux-x64.zip`, '-o', archive]);
  fs.mkdirSync(directory, { recursive: true });
  run('unzip', ['-q', '-o', archive, '-d', directory]);
  run('chmod', ['+x', path.join(directory, 'package-list-action')]);
};
