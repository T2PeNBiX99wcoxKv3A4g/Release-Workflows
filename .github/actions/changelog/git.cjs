'use strict';

const { spawnSync } = require('node:child_process');

function runGit(args, { allowFailure = false } = {}) {
  const result = spawnSync('git', args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`git ${args[0]} failed with exit code ${result.status ?? result.signal}`);
  }
  return result.status;
}

module.exports = async ({ core }) => {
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
    if (status !== 0) core.info('No changes to commit');
    return;
  }

  if (mode === 'push') {
    runGit(['pull', '--rebase', 'origin', pushRef]);
    runGit(['push', 'origin', `HEAD:${pushRef}`]);
    return;
  }

  throw new Error(`Unknown changelog git mode: ${mode}`);
};
