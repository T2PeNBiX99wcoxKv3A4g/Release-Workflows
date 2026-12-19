'use strict';

const { capture, log, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const pushRef = requiredEnv('PUSH_REF');

  const diff = capture('git', ['diff', '--quiet', '--', 'Cargo.lock'], { allowFailure: true });
  if (diff.status === 0) {
    log('Cargo.lock already holds the released version.');
    return;
  }

  run('git', ['config', 'user.name', 'github-actions[bot]']);
  run('git', ['config', 'user.email', 'github-actions[bot]@users.noreply.github.com']);
  run('git', ['add', 'Cargo.lock']);
  run('git', ['commit', '-m', 'action: Sync Cargo.lock with the released version']);
  run('git', ['pull', '--rebase', 'origin', pushRef]);
  run('git', ['push', 'origin', `HEAD:${pushRef}`]);
};
