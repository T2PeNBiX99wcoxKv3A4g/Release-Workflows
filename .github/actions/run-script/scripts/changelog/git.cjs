'use strict';

const { log } = require('../lib/github.cjs');
const { runGit } = require('../lib/git.cjs');

module.exports = async () => {
  const mode = process.env.GIT_MODE;
  const pushRef = process.env.PUSH_REF || '';

  if (mode === 'pull') {
    runGit(['pull', '--rebase', '--autostash', 'origin', pushRef]);
    return;
  }

  if (mode === 'commit') {
    const stagePaths = String(process.env.STAGE_PATHS || '.')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    runGit(['add', '--', ...stagePaths]);
    const status = runGit(['commit', '-m', process.env.COMMIT_MESSAGE || ''], { allowFailure: true });
    if (status !== 0) log('No changes to commit');
    return;
  }

  if (mode === 'push') {
    runGit(['pull', '--rebase', 'origin', pushRef]);
    runGit(['push', 'origin', `HEAD:${pushRef}`]);
    return;
  }

  throw new Error(`Unknown changelog git mode: ${mode}`);
};
