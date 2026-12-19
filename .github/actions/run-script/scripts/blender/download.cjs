'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { capture, exportVariable, log, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const version = requiredEnv('BLENDER_VERSION');
  const series = version.replace(/\.[^.]+$/, '');
  const url = `https://download.blender.org/release/Blender${series}/blender-${version}-linux-x64.tar.xz`;

  const tempDir = requiredEnv('RUNNER_TEMP');
  const blenderDir = path.join(tempDir, 'blender');
  const archive = path.join(tempDir, 'blender.tar.xz');
  fs.mkdirSync(blenderDir, { recursive: true });

  run('curl', ['-fsSL', '-o', archive, url]);
  run('tar', ['-xf', archive, '-C', blenderDir]);

  const blenderBin = path.join(blenderDir, `blender-${version}-linux-x64`, 'blender');
  let executable = false;
  try {
    fs.accessSync(blenderBin, fs.constants.X_OK);
    executable = fs.statSync(blenderBin).isFile();
  } catch {
    executable = false;
  }

  if (!executable) {
    log(`Blender binary not found at ${blenderBin}`);
    run('ls', ['-l', blenderDir], { allowFailure: true });
    throw new Error(`Blender binary not found at ${blenderBin}`);
  }

  exportVariable('BLENDER_BIN', blenderBin);
  const { stdout } = capture(blenderBin, ['--version']);
  log(stdout.split(/\r?\n/)[0] || '');
};
