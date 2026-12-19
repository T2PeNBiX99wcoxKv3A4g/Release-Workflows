'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { requiredEnv, run } = require('../lib/exec.cjs');
const { captureGit, runGit } = require('../lib/git.cjs');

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

  runGit(['add', '-A']);

  const diff = captureGit(['diff', '--cached', '--quiet'], { allowFailure: true });
  if (diff.status !== 0) {
    runGit(['commit', '-m', 'action: Update Maven repository template']);
    runGit(['push', 'origin', branch]);
  }
};
