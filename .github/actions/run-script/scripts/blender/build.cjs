'use strict';

const fs = require('node:fs');
const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const sourceDir = requiredEnv('SOURCE_DIR');
  const outputDir = requiredEnv('OUTPUT_DIR');
  const blenderBin = requiredEnv('BLENDER_BIN');

  fs.mkdirSync(outputDir, { recursive: true });
  run(blenderBin, ['--command', 'extension', 'build', '--source-dir', sourceDir, '--output-dir', outputDir]);
  run('ls', ['-l', outputDir]);
};
