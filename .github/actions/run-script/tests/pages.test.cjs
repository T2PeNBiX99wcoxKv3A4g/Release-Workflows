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

test('pages/copy-dist copies dist contents including dotfiles', () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'site', 'dist', 'assets'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'site', 'dist', 'index.html'), 'hi');
  fs.writeFileSync(path.join(cwd, 'site', 'dist', '.nojekyll'), '');
  fs.writeFileSync(path.join(cwd, 'site', 'dist', 'assets', 'app.js'), 'js');

  runScript('pages/copy-dist.cjs', {
    cwd,
    env: { SITE_DIRECTORY: 'site', PUBLISH_DIRECTORY: 'Website' },
  });

  assert.equal(fs.readFileSync(path.join(cwd, 'Website', 'index.html'), 'utf8'), 'hi');
  assert.equal(fs.readFileSync(path.join(cwd, 'Website', '.nojekyll'), 'utf8'), '');
  assert.equal(fs.readFileSync(path.join(cwd, 'Website', 'assets', 'app.js'), 'utf8'), 'js');
});

test('pages/run-command executes the command in the working directory', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'sub'));
  runScript('pages/run-command.cjs', {
    cwd,
    env: { WORKING_DIRECTORY: 'sub', COMMAND: 'mkdir -p out && printf hello > out/file.txt' },
  });
  assert.equal(fs.readFileSync(path.join(cwd, 'sub', 'out', 'file.txt'), 'utf8'), 'hello');

  runScript('pages/run-command.cjs', {
    cwd,
    env: { WORKING_DIRECTORY: 'sub', COMMAND: 'exit 3' },
    expectFailure: true,
  });
});

test('pages/build-npm-site installs and builds in the site directory', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'site'));
  const { env } = makeFakeTools(cwd, { npm: '' });

  runScript('pages/build-npm-site.cjs', {
    cwd,
    env: { ...env, WORKING_DIRECTORY: 'site' },
  });

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args, ['ci', '--no-audit', '--no-fund']);
  assert.deepEqual(calls[1].args, ['run', 'build']);
  for (const call of calls) assert.equal(call.cwd, path.resolve(cwd, 'site'));
});

test('pages/auth-npm-feed configures token and lowercase scope', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { npm: '' });

  runScript('pages/auth-npm-feed.cjs', {
    cwd,
    env: { ...env, GITHUB_TOKEN: 'secret-token', OWNER: 'T2PeNBiX99wcoxKv3A4g' },
  });

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].args, [
    'config',
    'set',
    '//npm.pkg.github.com/:_authToken',
    'secret-token',
  ]);
  assert.deepEqual(calls[1].args, [
    'config',
    'set',
    '@t2penbix99wcoxkv3a4g:registry',
    'https://npm.pkg.github.com',
  ]);
});
