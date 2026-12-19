'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { env, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const version = requiredEnv('VERSION').replace(/^v/, '');
  const cwd = path.resolve(requiredEnv('NPM_DIRECTORY'));
  const packCommand = requiredEnv('NPM_PACK_COMMAND');
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const artifacts = path.resolve(workspace, env('ARTIFACTS', 'release'));

  run('npm', ['install', '--no-audit', '--no-fund'], { cwd });
  run('npm', ['version', version, '--no-git-tag-version', '--allow-same-version'], { cwd });
  run('bash', ['-c', packCommand], { cwd });

  fs.mkdirSync(artifacts, { recursive: true });
  const tarballs = fs.readdirSync(cwd).filter((entry) => entry.endsWith('.tgz'));
  if (tarballs.length === 0) throw new Error('No npm tarball was produced.');

  for (const tarball of tarballs) {
    fs.renameSync(path.join(cwd, tarball), path.join(artifacts, tarball));
  }
};
