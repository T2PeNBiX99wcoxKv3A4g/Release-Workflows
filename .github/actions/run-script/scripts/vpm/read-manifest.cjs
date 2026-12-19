'use strict';

const { env, requiredEnv } = require('../lib/exec.cjs');
const { log, setOutput } = require('../lib/github.cjs');
const { readVpmManifest } = require('../lib/vpm.cjs');

module.exports = async () => {
  const packageName = requiredEnv('PACKAGE_NAME');
  const { packageDir, version } = readVpmManifest(packageName, env('PACKAGE_PATH'));

  log(`Package directory: ${packageDir} (version ${version})`);
  setOutput('package_dir', packageDir);
  setOutput('version', version);
};
