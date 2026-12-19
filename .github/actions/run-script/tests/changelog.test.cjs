'use strict';

const test = require('node:test');
const path = require('node:path');
const {
  assert,
  fs,
  git,
  initGitRepo,
  makeWorkspace,
  runScript,
} = require('./helpers.cjs');

test('changelog/git commits, ignores empty changes and pushes', () => {
  const cwd = makeWorkspace();
  const { remoteDir, branch } = initGitRepo(cwd, { withRemote: true });
  fs.writeFileSync(path.join(cwd, 'CHANGELOG.md'), 'new\n');

  runScript('changelog/git.cjs', {
    cwd,
    env: {
      GIT_MODE: 'commit',
      STAGE_PATHS: 'CHANGELOG.md',
      COMMIT_MESSAGE: 'action: Update CHANGELOG.md',
    },
  });
  assert.equal(git(cwd, ['log', '-1', '--pretty=%s']), 'action: Update CHANGELOG.md');

  const second = runScript('changelog/git.cjs', {
    cwd,
    env: {
      GIT_MODE: 'commit',
      STAGE_PATHS: 'CHANGELOG.md',
      COMMIT_MESSAGE: 'action: Update CHANGELOG.md',
    },
  });
  assert.match(second.stdout, /No changes to commit/);

  runScript('changelog/git.cjs', {
    cwd,
    env: { GIT_MODE: 'push', PUSH_REF: branch },
  });
  assert.equal(
    git(remoteDir, ['log', '-1', '--pretty=%s', branch]),
    'action: Update CHANGELOG.md',
  );
});

test('changelog/git pull rebases onto remote changes', () => {
  const cwd = makeWorkspace();
  const { remoteDir, branch } = initGitRepo(cwd, { withRemote: true });

  const clone = makeWorkspace('rw-clone-');
  git(clone, ['clone', '-q', remoteDir, '.']);
  git(clone, ['config', 'user.name', 'other']);
  git(clone, ['config', 'user.email', 'other@example.com']);
  fs.writeFileSync(path.join(clone, 'README.md'), 'remote change\n');
  git(clone, ['commit', '-qam', 'remote commit']);
  git(clone, ['push', '-q']);

  runScript('changelog/git.cjs', {
    cwd,
    env: { GIT_MODE: 'pull', PUSH_REF: branch },
  });

  assert.equal(fs.readFileSync(path.join(cwd, 'README.md'), 'utf8').replace(/\r\n/g, '\n'), 'remote change\n');
  assert.equal(git(cwd, ['log', '-1', '--pretty=%s']), 'remote commit');
});
