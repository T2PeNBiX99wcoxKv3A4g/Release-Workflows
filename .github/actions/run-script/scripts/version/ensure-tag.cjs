'use strict';

const { capture, log, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const tag = requiredEnv('TAG');

  run('git', ['fetch', '--tags']);

  if (capture('git', ['rev-parse', tag], { allowFailure: true }).status === 0) {
    log(`Tag ${tag} already exists`);
  } else {
    log(`Tag ${tag} does not exist, creating...`);
    run('git', ['tag', tag]);
    run('git', ['push', 'origin', tag]);
  }
};
