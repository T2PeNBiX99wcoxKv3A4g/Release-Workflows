'use strict';

const { capture, log, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const tag = requiredEnv('TAG');

  run('git', ['fetch', '--tags']);
  if (capture('git', ['rev-parse', tag], { allowFailure: true }).status === 0) {
    log('Tag exists');
  } else {
    throw new Error('Tag missing!');
  }
};
