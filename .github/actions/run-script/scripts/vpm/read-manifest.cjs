'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { env, log, requiredEnv, setOutput } = require('../lib.cjs');

module.exports = async () => {
  const packageName = requiredEnv('PACKAGE_NAME');
  const packageDir = env('PACKAGE_PATH') || `Packages/${packageName}`;
  const manifest = path.join(packageDir, 'package.json');

  if (!fs.existsSync(manifest) || !fs.statSync(manifest).isFile()) {
    throw new Error(`Package manifest not found: ${manifest}`);
  }

  const version = JSON.parse(fs.readFileSync(manifest, 'utf8')).version;
  if (!version) throw new Error(`No version found in ${manifest}`);

  log(`Package directory: ${packageDir} (version ${version})`);
  setOutput('package_dir', packageDir);
  setOutput('version', version);
};
