'use strict';

const { requiredEnv } = require('../lib/exec.cjs');
const { captureGit, runGit } = require('../lib/git.cjs');
const { log } = require('../lib/github.cjs');

module.exports = async () => {
  const pushRef = requiredEnv('PUSH_REF');

  const diff = captureGit(['diff', '--quiet', '--', 'Cargo.lock'], { allowFailure: true });
  if (diff.status === 0) {
    log('Cargo.lock already holds the released version.');
    return;
  }

  runGit(['config', 'user.name', 'github-actions[bot]']);
  runGit(['config', 'user.email', 'github-actions[bot]@users.noreply.github.com']);
  runGit(['add', 'Cargo.lock']);
  runGit(['commit', '-m', 'action: Sync Cargo.lock with the released version']);
  runGit(['pull', '--rebase', 'origin', pushRef]);
  runGit(['push', 'origin', `HEAD:${pushRef}`]);
};
