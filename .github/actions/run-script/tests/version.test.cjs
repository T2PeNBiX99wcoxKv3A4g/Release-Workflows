'use strict';

const test = require('node:test');
const path = require('node:path');
const {
  assert,
  fs,
  git,
  initGitRepo,
  makeFakeTools,
  makeWorkspace,
  readFakeCalls,
  runScript,
} = require('./helpers.cjs');

const isWindows = process.platform === 'win32';

test('version/resolve-tag reuses the latest existing tag', () => {
  const cwd = makeWorkspace();
  initGitRepo(cwd);
  git(cwd, ['tag', 'v1.0.0']);
  fs.writeFileSync(path.join(cwd, 'README.md'), 'next\n');
  git(cwd, ['commit', '-qam', 'next']);
  git(cwd, ['tag', 'v1.2.3']);

  const { outputs } = runScript('version/resolve-tag.cjs', {
    cwd,
    env: {
      NORMAL_TAG: '',
      NORMAL_VERSION: '',
      NORMAL_PREVIOUS_TAG: '',
      NORMAL_RELEASE_TYPE: '',
      PRE_TAG: '',
      PRE_VERSION: '',
      PRE_PREVIOUS_TAG: '',
      PRE_RELEASE_TYPE: '',
    },
  });

  assert.equal(outputs.new_tag, 'v1.2.3');
  assert.equal(outputs.new_version, '1.2.3');
});

test('version/resolve-tag prefers normal outputs and falls back to pre-release', () => {
  const cwd = makeWorkspace();
  initGitRepo(cwd);

  let { outputs } = runScript('version/resolve-tag.cjs', {
    cwd,
    env: {
      NORMAL_TAG: 'v2.0.0',
      NORMAL_VERSION: '2.0.0',
      NORMAL_PREVIOUS_TAG: 'v1.9.0',
      NORMAL_RELEASE_TYPE: 'minor',
      PRE_TAG: 'v2.0.0-beta.1',
      PRE_VERSION: '2.0.0-beta.1',
      PRE_PREVIOUS_TAG: '',
      PRE_RELEASE_TYPE: 'pre',
    },
  });
  assert.equal(outputs.new_tag, 'v2.0.0');
  assert.equal(outputs.new_version, '2.0.0');
  assert.equal(outputs.previous_tag, 'v1.9.0');
  assert.equal(outputs.release_type, 'minor');

  ({ outputs } = runScript('version/resolve-tag.cjs', {
    cwd,
    env: {
      NORMAL_TAG: '',
      NORMAL_VERSION: '',
      PRE_TAG: 'v2.0.0-beta.1',
      PRE_VERSION: '2.0.0-beta.1',
      PRE_PREVIOUS_TAG: 'v1.9.0',
      PRE_RELEASE_TYPE: 'pre',
    },
  }));
  assert.equal(outputs.new_tag, 'v2.0.0-beta.1');
  assert.equal(outputs.new_version, '2.0.0-beta.1');
  assert.equal(outputs.release_type, 'pre');
});

test('version/ensure-tag creates and pushes a tag, verify-tag checks it', () => {
  const cwd = makeWorkspace();
  const { remoteDir, branch } = initGitRepo(cwd, { withRemote: true });

  runScript('version/verify-tag.cjs', { cwd, env: { TAG: 'v3.0.0' }, expectFailure: true });

  runScript('version/ensure-tag.cjs', { cwd, env: { TAG: 'v3.0.0' } });
  runScript('version/ensure-tag.cjs', { cwd, env: { TAG: 'v3.0.0' } });
  runScript('version/verify-tag.cjs', { cwd, env: { TAG: 'v3.0.0' } });

  assert.equal(git(cwd, ['tag', '--list', 'v3.0.0']), 'v3.0.0');
  const remoteTags = git(remoteDir, ['tag', '--list', 'v3.0.0']);
  assert.equal(remoteTags, 'v3.0.0');
  assert.ok(branch);
});

test('version/clone-scripts clones the scripts repo and remove-scripts cleans it', () => {
  const source = makeWorkspace('rw-scripts-source-');
  initGitRepo(source);
  fs.writeFileSync(path.join(source, 'requirements.txt'), 'typer\n');
  git(source, ['add', 'requirements.txt']);
  git(source, ['commit', '-qm', 'requirements']);

  const cwd = makeWorkspace();
  runScript('version/clone-scripts.cjs', {
    cwd,
    env: { PYTHON_SCRIPTS_REPO: source },
  });
  assert.ok(fs.existsSync(path.join(cwd, '.scripts', 'requirements.txt')));

  runScript('version/remove-scripts.cjs', { cwd });
  assert.equal(fs.existsSync(path.join(cwd, '.scripts')), false);
  runScript('version/remove-scripts.cjs', { cwd });
});

test(
  'version set/sync wrappers forward arguments and outputs to the Python script',
  { skip: isWindows },
  () => {
    const cwd = makeWorkspace();
    const syncLog = path.join(cwd, 'sync-log.json');
    const { env } = makeFakeTools(cwd, {
      python: `
if (args[1] === 'set-version') {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'new_version=7.8.9\\n');
}
if (args[1] === 'sync-version') {
  fs.appendFileSync(process.env.SYNC_LOG, JSON.stringify(args.slice(2)) + '\\n');
}
if (args[1] === 'install-check') process.exit(0);
`,
    });

    const result = runScript('version/set-version.cjs', {
      cwd,
      env: {
        ...env,
        VERSION_FILE_PATH: 'Directory.Build.props',
        VERSION_KEYWORD: 'Version',
        NEW_VERSION: 'v7.8.9',
        REQUIRE_KEYWORDS: 'Version,Prefix',
        SET_VERSION_MAX_MATCHES: '2',
        DEBUG: 'true',
      },
    });
    assert.equal(result.outputs.new_version, '7.8.9');
    assert.equal(result.result.status, 0);

    let calls = readFakeCalls(env.FAKE_CALLS_FILE);
    assert.deepEqual(calls[0].args, [
      '.scripts/change_version.py',
      'set-version',
      'Directory.Build.props',
      'Version',
      'v7.8.9',
      '--require-keywords',
      'Version,Prefix',
      '--max-matches',
      '2',
      '--debug',
    ]);

    fs.rmSync(syncLog, { force: true });
    runScript('version/sync-readme.cjs', {
      cwd,
      env: {
        ...env,
        SYNC_LOG: syncLog,
        README_FILE_PATH: 'README.md',
        REPLACE_VERSION_KEY: 'Version',
        DEBUG: '',
      },
    });
    runScript('version/sync-extra-files.cjs', {
      cwd,
      env: {
        ...env,
        SYNC_LOG: syncLog,
        EXTRA_VERSION_FILES: 'a.json|version\r\nb.txt\n\nc.props|Version|X\n',
        DEBUG: 'true',
      },
    });

    const syncCalls = fs
      .readFileSync(syncLog, 'utf8')
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line));
    assert.deepEqual(syncCalls, [
      ['README.md', '--version-key', 'Version'],
      ['a.json', '--version-key', 'version', '--debug'],
      ['b.txt', '--debug'],
      ['c.props', '--version-key', 'Version|X', '--debug'],
    ]);
  },
);

test('version/install-dependencies invokes pip with the requirements file', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { pip: '' });
  runScript('version/install-dependencies.cjs', { cwd, env });
  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ['install', '-r', '.scripts/requirements.txt']);
});
