'use strict';

const test = require('node:test');
const path = require('node:path');
const {
  assert,
  fs,
  makeFakeTools,
  makeWorkspace,
  readFakeCalls,
  runScript,
} = require('./helpers.cjs');

const isWindows = process.platform === 'win32';

test('npm/pack installs, bumps the version, runs the pack command and moves the tarball', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'pkg'));
  const { env } = makeFakeTools(cwd, {
    npm: '',
    bash: `
if (args[0] === '-c') {
  fs.writeFileSync(path.join(process.cwd(), 'rw-test-1.2.3.tgz'), 'tgz');
}
`,
  });

  runScript('npm/pack.cjs', {
    cwd,
    env: {
      ...env,
      VERSION: 'v1.2.3',
      NPM_DIRECTORY: 'pkg',
      NPM_PACK_COMMAND: 'npm run pack',
      ARTIFACTS: 'release',
    },
  });

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.deepEqual(
    calls.map((call) => [call.tool, call.args]),
    [
      ['npm', ['install', '--no-audit', '--no-fund']],
      ['npm', ['version', '1.2.3', '--no-git-tag-version', '--allow-same-version']],
      ['bash', ['-c', 'npm run pack']],
    ],
  );
  for (const call of calls) assert.equal(call.cwd, path.resolve(cwd, 'pkg'));
  assert.equal(fs.readFileSync(path.join(cwd, 'release', 'rw-test-1.2.3.tgz'), 'utf8'), 'tgz');
});

test('npm/pack fails when no tarball is produced', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'pkg'));
  const { env } = makeFakeTools(cwd, { npm: '', bash: '' });

  runScript('npm/pack.cjs', {
    cwd,
    env: {
      ...env,
      VERSION: '1.0.0',
      NPM_DIRECTORY: 'pkg',
      NPM_PACK_COMMAND: 'npm run pack',
      ARTIFACTS: 'release',
    },
    expectFailure: true,
  });
});

test('npm/publish skips without a token and publishes to the right registry', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'pkg'));
  const { env } = makeFakeTools(cwd, { npm: '' });

  runScript('npm/publish.cjs', {
    cwd,
    env: { ...env, NPM_DIRECTORY: 'pkg', AUTH_TOKEN: '', PUBLISH_TARGET: 'npm' },
  });
  assert.equal(readFakeCalls(env.FAKE_CALLS_FILE).length, 0);

  const runPublish = (extraEnv) => {
    fs.rmSync(env.FAKE_CALLS_FILE, { force: true });
    runScript('npm/publish.cjs', {
      cwd,
      env: { ...env, NPM_DIRECTORY: 'pkg', AUTH_TOKEN: 'token', ...extraEnv },
    });
    return readFakeCalls(env.FAKE_CALLS_FILE);
  };

  let calls = runPublish({ PUBLISH_TARGET: 'npm', PRERELEASE: 'false' });
  assert.deepEqual(
    calls.map((call) => call.args),
    [
      ['config', 'set', '//registry.npmjs.org/:_authToken', 'token'],
      ['publish', '--access', 'public', '--tag', 'latest'],
    ],
  );

  calls = runPublish({ PUBLISH_TARGET: 'npm', PRERELEASE: 'true' });
  assert.deepEqual(calls[1].args, ['publish', '--access', 'public', '--tag', 'next']);

  calls = runPublish({ PUBLISH_TARGET: 'github', PRERELEASE: 'false' });
  assert.deepEqual(
    calls.map((call) => call.args),
    [
      ['config', 'set', '//npm.pkg.github.com/:_authToken', 'token'],
      ['publish', '--registry', 'https://npm.pkg.github.com', '--tag', 'latest'],
    ],
  );

  runScript('npm/publish.cjs', {
    cwd,
    env: { ...env, NPM_DIRECTORY: 'pkg', AUTH_TOKEN: 'token', PUBLISH_TARGET: 'other' },
    expectFailure: true,
  });
});
