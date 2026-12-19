'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { requiredEnv, run, setOutput } = require('../lib.cjs');

module.exports = async () => {
  const libName = requiredEnv('LIB_NAME');
  const deployPrefix = requiredEnv('DEPLOY_PREFIX');
  const outputDir = requiredEnv('OUTPUT_DIR');
  const platform = requiredEnv('PLATFORM');

  const deployed =
    platform === 'windows-x64'
      ? `${deployPrefix}.dll`
      : platform === 'linux-x64'
        ? `${deployPrefix}.so`
        : `${deployPrefix}.dylib`;

  fs.mkdirSync(outputDir, { recursive: true });

  if (platform === 'macos') {
    const arm = `target/aarch64-apple-darwin/release/lib${libName}.dylib`;
    const intel = `target/x86_64-apple-darwin/release/lib${libName}.dylib`;
    for (const file of [arm, intel]) {
      if (!fs.existsSync(file)) throw new Error(`Library not found: ${file}`);
    }
    run('lipo', ['-create', arm, intel, '-output', path.join(outputDir, deployed)]);
  } else {
    let built;
    if (platform === 'windows-x64') built = `target/release/${libName}.dll`;
    else if (platform === 'linux-x64') built = `target/release/lib${libName}.so`;
    else throw new Error(`Unknown platform: ${platform}`);

    if (!fs.existsSync(built)) throw new Error(`Library not found: ${built}`);
    fs.copyFileSync(built, path.join(outputDir, deployed));
  }

  setOutput('deployed', deployed);
};
