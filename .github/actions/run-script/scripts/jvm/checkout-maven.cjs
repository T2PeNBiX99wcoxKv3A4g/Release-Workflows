'use strict';

const { capture, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const branch = requiredEnv('MAVEN_BRANCH');

  run('git', ['fetch', 'origin']);
  run('git', ['reset', '--hard']);
  run('git', ['clean', '-fdx']);
  run('git', ['fetch', 'origin', `${branch}:${branch}`], { allowFailure: true });

  if (capture('git', ['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], { allowFailure: true }).status === 0) {
    run('git', ['checkout', branch]);
  } else {
    run('git', ['checkout', '--orphan', branch]);
    run('git', ['rm', '-rf', '.'], { allowFailure: true });
    run('git', ['clean', '-fdx']);
  }
};
