'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { capture, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const templateUrl = requiredEnv('MAVEN_TEMPLATE_URL');
  const branch = requiredEnv('MAVEN_BRANCH');
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maven-template-'));
  const archive = path.join(tempDir, 'template.tar.gz');

  try {
    run('curl', ['-fsSL', templateUrl, '-o', archive]);
    run('tar', ['-xz', '-f', archive, '--strip-components=1']);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  fs.rmSync('.github', { recursive: true, force: true });
  fs.rmSync('tests', { recursive: true, force: true });

  run('git', ['add', '-A']);

  const diff = capture('git', ['diff', '--cached', '--quiet'], { allowFailure: true });
  if (diff.status !== 0) {
    run('git', ['commit', '-m', 'action: Update Maven repository template']);
    run('git', ['push', 'origin', branch]);
  }
};
