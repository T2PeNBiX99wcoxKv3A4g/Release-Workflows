'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const packageDir = requiredEnv('PACKAGE_DIR');
  const packageName = requiredEnv('PACKAGE_NAME');
  const packageVersion = requiredEnv('PACKAGE_VERSION');
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const artifacts = path.resolve(workspace, env('ARTIFACTS_PATH', 'release'));

  fs.mkdirSync(artifacts, { recursive: true });
  const output = path.join(artifacts, `${packageName}-${packageVersion}.zip`);
  run('zip', ['-r', output, '.'], { cwd: packageDir });
};
