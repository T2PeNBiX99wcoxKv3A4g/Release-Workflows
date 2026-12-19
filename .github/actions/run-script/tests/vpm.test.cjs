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

function writePackage(cwd, name, version) {
  const dir = path.join(cwd, 'Packages', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, version }));
  return dir;
}

test('vpm/read-manifest outputs package directory and version', () => {
  const cwd = makeWorkspace();
  writePackage(cwd, 'com.test.pkg', '1.4.2');

  const { outputs } = runScript('vpm/read-manifest.cjs', {
    cwd,
    env: { PACKAGE_NAME: 'com.test.pkg', PACKAGE_PATH: '' },
  });
  assert.equal(outputs.package_dir, 'Packages/com.test.pkg');
  assert.equal(outputs.version, '1.4.2');
});

test('vpm/read-manifest fails for a missing manifest or version', () => {
  const missing = makeWorkspace();
  runScript('vpm/read-manifest.cjs', {
    cwd: missing,
    env: { PACKAGE_NAME: 'com.missing', PACKAGE_PATH: '' },
    expectFailure: true,
  });

  const empty = makeWorkspace();
  const dir = path.join(empty, 'Packages/com.empty');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'com.empty' }));
  runScript('vpm/read-manifest.cjs', {
    cwd: empty,
    env: { PACKAGE_NAME: 'com.empty', PACKAGE_PATH: '' },
    expectFailure: true,
  });
});

test('vpm/list-meta writes all nested .meta files to metaList', () => {
  const cwd = makeWorkspace();
  const dir = writePackage(cwd, 'com.test.pkg', '1.0.0');
  fs.mkdirSync(path.join(dir, 'Editor'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'A.cs.meta'), 'meta');
  fs.writeFileSync(path.join(dir, 'Editor', 'B.cs.meta'), 'meta');
  fs.writeFileSync(path.join(dir, 'A.cs'), 'code');

  runScript('vpm/list-meta.cjs', {
    cwd,
    env: { PACKAGE_DIR: 'Packages/com.test.pkg' },
  });

  const metas = fs.readFileSync(path.join(cwd, 'metaList'), 'utf8').trim().split('\n').sort();
  assert.deepEqual(metas, [
    'Packages/com.test.pkg/A.cs.meta',
    'Packages/com.test.pkg/Editor/B.cs.meta',
  ]);
});

test('vpm/list-meta still creates an empty metaList without .meta files', () => {
  const cwd = makeWorkspace();
  writePackage(cwd, 'com.test.pkg', '1.0.0');
  runScript('vpm/list-meta.cjs', { cwd, env: { PACKAGE_DIR: 'Packages/com.test.pkg' } });
  assert.equal(fs.readFileSync(path.join(cwd, 'metaList'), 'utf8'), '');
});

test('vpm/create-tag creates or reuses the tag from package.json', () => {
  const cwd = makeWorkspace();
  const { remoteDir } = initGitRepo(cwd, { withRemote: true });
  writePackage(cwd, 'com.test.pkg', '1.2.3');

  let result = runScript('vpm/create-tag.cjs', {
    cwd,
    env: { PACKAGE_NAME: 'com.test.pkg', PACKAGE_PATH: '', TAG_PREFIX: '' },
  });
  assert.equal(result.outputs.tag, '1.2.3');
  assert.equal(result.outputs.version, '1.2.3');
  assert.equal(git(cwd, ['tag', '--list', '1.2.3']), '1.2.3');
  assert.equal(git(remoteDir, ['tag', '--list', '1.2.3']), '1.2.3');

  result = runScript('vpm/create-tag.cjs', {
    cwd,
    env: { PACKAGE_NAME: 'com.test.pkg', PACKAGE_PATH: '', TAG_PREFIX: '' },
  });
  assert.equal(result.outputs.tag, '1.2.3');
});

test('vpm/create-archive creates the archive in the artifacts directory', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const dir = writePackage(cwd, 'com.test.pkg', '1.0.0');
  fs.writeFileSync(path.join(dir, 'A.cs'), 'a');

  const { env } = makeFakeTools(cwd, {
    zip: `
const outputIndex = args.indexOf('-r') + 1;
if (outputIndex > 0) fs.writeFileSync(args[outputIndex], 'zip');
`,
  });

  runScript('vpm/create-archive.cjs', {
    cwd,
    env: {
      ...env,
      PACKAGE_DIR: 'Packages/com.test.pkg',
      PACKAGE_NAME: 'com.test.pkg',
      PACKAGE_VERSION: '1.0.0',
      ARTIFACTS_PATH: 'release',
    },
  });

  const archive = path.join(cwd, 'release', 'com.test.pkg-1.0.0.zip');
  assert.equal(fs.readFileSync(archive, 'utf8'), 'zip');
  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, ['-r', archive, '.']);
  assert.equal(calls[0].cwd, path.resolve(cwd, 'Packages', 'com.test.pkg'));
});

test('vpm/download-listing-action downloads and unpacks the binary', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, {
    curl: `
const outIndex = args.indexOf('-o');
fs.writeFileSync(args[outIndex + 1], 'zip');
`,
    unzip: `
const dirIndex = args.indexOf('-d');
fs.mkdirSync(args[dirIndex + 1], { recursive: true });
fs.writeFileSync(path.join(args[dirIndex + 1], 'package-list-action'), 'binary');
`,
    chmod: '',
  });

  runScript('vpm/download-listing-action.cjs', {
    cwd,
    env: {
      ...env,
      CI_REPOSITORY: 'owner/repo',
      CI_VERSION: 'v1.2.3',
      CI_DIRECTORY: 'ci',
      RUNNER_TEMP: cwd,
    },
  });

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.deepEqual(
    calls.map((call) => call.tool),
    ['curl', 'unzip', 'chmod'],
  );
  assert.ok(
    calls[0].args.includes('https://github.com/owner/repo/releases/download/v1.2.3/package-list-action-linux-x64.zip'),
  );
  assert.equal(fs.existsSync(path.join(cwd, 'ci', 'package-list-action')), true);
  assert.deepEqual(calls[2].args, ['+x', 'ci/package-list-action']);
});

test('vpm/run-listing-action passes the expected arguments', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const binDir = path.join(cwd, 'ci');
  fs.mkdirSync(binDir, { recursive: true });
  const binary = path.join(binDir, 'package-list-action');
  const callLog = path.join(cwd, 'listing-calls.json');
  fs.writeFileSync(
    binary,
    `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
fs.appendFileSync(process.env.LISTING_CALLS, JSON.stringify({
  args: process.argv.slice(2),
  cwd: process.cwd(),
  token: process.env.GITHUB_TOKEN,
}) + '\\n');
`,
  );
  fs.chmodSync(binary, 0o755);

  runScript('vpm/run-listing-action.cjs', {
    cwd,
    env: {
      CI_DIRECTORY: 'ci',
      PUBLISH_DIRECTORY: 'Website',
      PACKAGE_NAME: 'com.test.pkg',
      GITHUB_TOKEN: 'token',
      LISTING_CALLS: callLog,
    },
  });

  let calls = fs.readFileSync(callLog, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].args, [
    '--root',
    'ci',
    '--list-publish-directory',
    path.join(cwd, 'Website'),
    '--current-package-name',
    'com.test.pkg',
  ]);
  assert.equal(calls[0].cwd, cwd);
  assert.equal(calls[0].token, 'token');

  runScript('vpm/run-listing-action.cjs', {
    cwd,
    env: {
      CI_DIRECTORY: 'ci',
      PUBLISH_DIRECTORY: 'Website',
      PACKAGE_NAME: '',
      GITHUB_TOKEN: 'token',
      LISTING_CALLS: callLog,
    },
  });
  calls = fs.readFileSync(callLog, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(calls[1].args, [
    '--root',
    'ci',
    '--list-publish-directory',
    path.join(cwd, 'Website'),
  ]);
});
