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

test('rust/verify-version accepts matching Cargo.toml version and rejects mismatch', () => {
  const cwd = makeWorkspace();
  fs.writeFileSync(
    path.join(cwd, 'Cargo.toml'),
    '[package]\nname = "x"\nversion = "0.2.0"\n[dependencies]\nfoo = { version = "9" }\n',
  );

  runScript('rust/verify-version.cjs', { cwd, env: { EXPECTED_VERSION: '0.2.0' } });
  runScript('rust/verify-version.cjs', {
    cwd,
    env: { EXPECTED_VERSION: '0.3.0' },
    expectFailure: true,
  });
});

test('rust/stage copies the built library to the deployed name', () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'target', 'release'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'target', 'release', 'mylib.dll'), 'dll');

  const { outputs } = runScript('rust/stage.cjs', {
    cwd,
    env: {
      LIB_NAME: 'mylib',
      DEPLOY_PREFIX: 'Photo.Native',
      OUTPUT_DIR: 'dist',
      PLATFORM: 'windows-x64',
    },
  });

  assert.equal(fs.readFileSync(path.join(cwd, 'dist', 'Photo.Native.dll'), 'utf8'), 'dll');
  assert.equal(outputs.deployed, 'Photo.Native.dll');
});

test('rust/stage fails when the built library is missing', () => {
  const cwd = makeWorkspace();
  runScript('rust/stage.cjs', {
    cwd,
    env: {
      LIB_NAME: 'mylib',
      DEPLOY_PREFIX: 'Photo.Native',
      OUTPUT_DIR: 'dist',
      PLATFORM: 'linux-x64',
    },
    expectFailure: true,
  });
});

test('rust/build runs one cargo build or two for macOS', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { cargo: '' });

  runScript('rust/build.cjs', { cwd, env: { ...env, PLATFORM: 'linux-x64' } });
  let calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ['build', '--release']);

  fs.rmSync(env.FAKE_CALLS_FILE);
  runScript('rust/build.cjs', { cwd, env: { ...env, PLATFORM: 'macos' } });
  calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args, ['build', '--release', '--target', 'aarch64-apple-darwin']);
  assert.deepEqual(calls[1].args, ['build', '--release', '--target', 'x86_64-apple-darwin']);
});

test('rust/pack-nuget packs with the stripped version and native dir', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { dotnet: '' });

  runScript('rust/pack-nuget.cjs', {
    cwd,
    env: {
      ...env,
      PROJECT: 'pkg/Pkg.csproj',
      VERSION: 'v1.2.3',
      NATIVE_DIR: '/workspace/dist',
    },
  });

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, [
    'pack',
    'pkg/Pkg.csproj',
    '-c',
    'Release',
    '-o',
    'release',
    '-p:PackageVersion=1.2.3',
    '-p:NativeDir=/workspace/dist',
  ]);
});

test('rust/sync-lock commits and pushes a changed Cargo.lock', () => {
  const cwd = makeWorkspace();
  const { remoteDir, branch } = initGitRepo(cwd, { withRemote: true });
  fs.writeFileSync(path.join(cwd, 'Cargo.lock'), 'version = 1\n');
  git(cwd, ['add', 'Cargo.lock']);
  git(cwd, ['commit', '-qm', 'base lock']);
  git(cwd, ['push', '-q']);
  fs.writeFileSync(path.join(cwd, 'Cargo.lock'), 'version = 2\n');

  runScript('rust/sync-lock.cjs', { cwd, env: { PUSH_REF: branch } });
  assert.equal(git(cwd, ['log', '-1', '--pretty=%s']), 'action: Sync Cargo.lock with the released version');
  assert.equal(
    git(remoteDir, ['log', '-1', '--pretty=%s', branch]),
    'action: Sync Cargo.lock with the released version',
  );

  const head = git(cwd, ['rev-parse', 'HEAD']);
  runScript('rust/sync-lock.cjs', { cwd, env: { PUSH_REF: branch } });
  assert.equal(git(cwd, ['rev-parse', 'HEAD']), head);
});
