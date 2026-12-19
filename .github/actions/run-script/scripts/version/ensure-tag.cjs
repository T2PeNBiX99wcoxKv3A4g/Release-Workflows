'use strict';

const { requiredEnv } = require('../lib/exec.cjs');
const { captureGit, runGit } = require('../lib/git.cjs');
const { log } = require('../lib/github.cjs');

module.exports = async () => {
  const tag = requiredEnv('TAG');

  runGit(['fetch', '--tags']);

  if (captureGit(['rev-parse', tag], { allowFailure: true }).status === 0) {
    log(`Tag ${tag} already exists`);
  } else {
    log(`Tag ${tag} does not exist, creating...`);
    runGit(['tag', tag]);
    runGit(['push', 'origin', tag]);
  }
};
