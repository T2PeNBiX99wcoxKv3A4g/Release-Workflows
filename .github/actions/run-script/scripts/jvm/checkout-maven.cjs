'use strict';

const { requiredEnv } = require('../lib/exec.cjs');
const { captureGit, runGit } = require('../lib/git.cjs');

module.exports = async () => {
  const branch = requiredEnv('MAVEN_BRANCH');

  runGit(['fetch', 'origin']);
  runGit(['reset', '--hard']);
  runGit(['clean', '-fdx']);
  runGit(['fetch', 'origin', `${branch}:${branch}`], { allowFailure: true });

  if (captureGit(['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], { allowFailure: true }).status === 0) {
    runGit(['checkout', branch]);
  } else {
    runGit(['checkout', '--orphan', branch]);
    runGit(['rm', '-rf', '.'], { allowFailure: true });
    runGit(['clean', '-fdx']);
  }
};
