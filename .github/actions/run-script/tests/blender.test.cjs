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

test('blender/verify-manifest accepts matching version and rejects mismatch', () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'ext'));
  fs.writeFileSync(
    path.join(cwd, 'ext', 'blender_manifest.toml'),
    'schema_version = "1.0.0"\nversion = "2.3.4"\n',
  );

  runScript('blender/verify-manifest.cjs', {
    cwd,
    env: { SOURCE_DIR: 'ext', EXPECTED_VERSION: '2.3.4' },
  });
  runScript('blender/verify-manifest.cjs', {
    cwd,
    env: { SOURCE_DIR: 'ext', EXPECTED_VERSION: '9.9.9' },
    expectFailure: true,
  });
});

test('blender/build calls the Blender CLI with source and output dirs', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const blenderBin = path.join(cwd, 'fake-blender');
  const callsFile = path.join(cwd, 'blender-calls.jsonl');
  fs.writeFileSync(
    blenderBin,
    `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
fs.appendFileSync(process.env.BLENDER_CALLS, JSON.stringify(process.argv.slice(2)) + '\\n');
`,
  );
  fs.chmodSync(blenderBin, 0o755);

  runScript('blender/build.cjs', {
    cwd,
    env: {
      SOURCE_DIR: 'ext',
      OUTPUT_DIR: 'dist',
      BLENDER_BIN: blenderBin,
      BLENDER_CALLS: callsFile,
    },
  });

  assert.ok(fs.existsSync(path.join(cwd, 'dist')));
  const calls = fs.readFileSync(callsFile, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(calls[0], [
    '--command',
    'extension',
    'build',
    '--source-dir',
    'ext',
    '--output-dir',
    'dist',
  ]);
});

test('blender/download downloads Blender and exports BLENDER_BIN', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const runnerTemp = path.join(cwd, 'runner-temp');
  fs.mkdirSync(runnerTemp);
  const { env } = makeFakeTools(cwd, {
    curl: `
const outIndex = args.indexOf('-o');
fs.writeFileSync(args[outIndex + 1], 'tar');
`,
    tar: `
const cIndex = args.indexOf('-C');
const blenderDir = args[cIndex + 1];
const binDir = path.join(blenderDir, 'blender-5.3.0-linux-x64');
fs.mkdirSync(binDir, { recursive: true });
const bin = path.join(binDir, 'blender');
fs.writeFileSync(bin, '#!/bin/sh\\necho "Blender 5.3.0"\\n');
fs.chmodSync(bin, 0o755);
`,
  });

  const result = runScript('blender/download.cjs', {
    cwd,
    env: {
      ...env,
      BLENDER_VERSION: '5.3.0',
      RUNNER_TEMP: runnerTemp,
    },
  });

  const expectedBin = path.join(runnerTemp, 'blender', 'blender-5.3.0-linux-x64', 'blender');
  assert.equal(result.exported.BLENDER_BIN, expectedBin);
  assert.ok(fs.existsSync(expectedBin));
  assert.match(result.stdout, /Blender 5\.3\.0/);

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls[0].tool, 'curl');
  assert.ok(
    calls[0].args.includes('https://download.blender.org/release/Blender5.3/blender-5.3.0-linux-x64.tar.xz'),
  );
  assert.equal(calls[1].tool, 'tar');
  assert.ok(calls[1].args.some((arg) => arg.includes(runnerTemp)));
});
