'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { capture, env, log, requiredEnv, run, setOutput } = require('../lib.cjs');

module.exports = async () => {
  const packageName = requiredEnv('PACKAGE_NAME');
  const packageDir = env('PACKAGE_PATH') || `Packages/${packageName}`;
  const manifest = path.join(packageDir, 'package.json');

  if (!fs.existsSync(manifest) || !fs.statSync(manifest).isFile()) {
    throw new Error(`Package manifest not found: ${manifest}`);
  }

  const version = JSON.parse(fs.readFileSync(manifest, 'utf8')).version;
  if (!version) throw new Error(`No version found in ${manifest}`);

  const tag = `${env('TAG_PREFIX')}${version}`;
  run('git', ['fetch', '--tags']);

  if (capture('git', ['rev-parse', '-q', '--verify', `refs/tags/${tag}`], { allowFailure: true }).status === 0) {
    log(`Tag ${tag} already exists, reusing it`);
  } else {
    log(`Creating tag ${tag}`);
    run('git', ['tag', tag]);
    run('git', ['push', 'origin', tag]);
  }

  setOutput('tag', tag);
  setOutput('version', version);
};
