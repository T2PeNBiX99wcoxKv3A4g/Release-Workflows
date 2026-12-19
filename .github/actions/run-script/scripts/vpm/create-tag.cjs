'use strict';

const { env, requiredEnv } = require('../lib/exec.cjs');
const { captureGit, runGit } = require('../lib/git.cjs');
const { log, setOutput } = require('../lib/github.cjs');
const { readVpmManifest } = require('../lib/vpm.cjs');

module.exports = async () => {
  const packageName = requiredEnv('PACKAGE_NAME');
  const { version } = readVpmManifest(packageName, env('PACKAGE_PATH'));

  const tag = `${env('TAG_PREFIX')}${version}`;
  runGit(['fetch', '--tags']);

  if (captureGit(['rev-parse', '-q', '--verify', `refs/tags/${tag}`], { allowFailure: true }).status === 0) {
    log(`Tag ${tag} already exists, reusing it`);
  } else {
    log(`Creating tag ${tag}`);
    runGit(['tag', tag]);
    runGit(['push', 'origin', tag]);
  }

  setOutput('tag', tag);
  setOutput('version', version);
};
