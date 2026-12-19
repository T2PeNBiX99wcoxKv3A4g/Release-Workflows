'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { requiredEnv, run } = require('../lib.cjs');

function copyDirContents(source, destination) {
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    fs.cpSync(path.join(source, entry.name), path.join(destination, entry.name), { recursive: true });
  }
}

module.exports = async () => {
  const tag = requiredEnv('TAG');
  const branch = requiredEnv('MAVEN_BRANCH');
  const repositoryDir = '.maven-repository';

  copyDirContents(repositoryDir, '.');
  fs.rmSync(repositoryDir, { recursive: true, force: true });

  run('git', ['add', '.']);
  const commit = run('git', ['commit', '-m', `action: Publish ${tag}`], { allowFailure: true });
  if (commit !== 0) return;
  run('git', ['push', 'origin', branch]);
};
