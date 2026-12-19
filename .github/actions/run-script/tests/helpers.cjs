'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repoRoot = path.resolve(__dirname, '../../../..');
const runner = path.join(repoRoot, '.github/actions/run-script/index.cjs');
const scriptsDir = path.join(repoRoot, '.github/actions/run-script/scripts');

const GIT_ENV = {
  GIT_CONFIG_COUNT: '2',
  GIT_CONFIG_KEY_0: 'commit.gpgsign',
  GIT_CONFIG_VALUE_0: 'false',
  GIT_CONFIG_KEY_1: 'tag.gpgsign',
  GIT_CONFIG_VALUE_1: 'false',
};

function makeWorkspace(prefix = 'rw-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function parseCommandFile(file) {
  if (!fs.existsSync(file)) return {};
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
  const result = {};
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.includes('<<')) {
      const [name, delimiter] = line.split('<<');
      const values = [];
      i += 1;
      while (i < lines.length && lines[i] !== delimiter) {
        values.push(lines[i]);
        i += 1;
      }
      result[name] = values.join('\n');
      continue;
    }
    const eq = line.indexOf('=');
    if (eq !== -1) result[line.slice(0, eq)] = line.slice(eq + 1);
  }
  return result;
}

function runScript(script, options = {}) {
  const { cwd = makeWorkspace(), env = {}, expectFailure = false } = options;
  const outputFile = path.join(cwd, '.github-output');
  const envFile = path.join(cwd, '.github-env');
  for (const file of [outputFile, envFile]) fs.rmSync(file, { force: true });

  const childEnv = {
    ...process.env,
    ...GIT_ENV,
    GITHUB_WORKSPACE: cwd,
    GITHUB_OUTPUT: outputFile,
    GITHUB_ENV: envFile,
    INPUT_SCRIPT: script,
    ...env,
  };
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete childEnv[key];
  }

  const result = spawnSync(process.execPath, [runner], {
    cwd,
    env: childEnv,
    encoding: 'utf8',
  });
  const outputs = parseCommandFile(outputFile);
  const exported = parseCommandFile(envFile);

  if (expectFailure) {
    assert.notEqual(
      result.status,
      0,
      `expected ${script} to fail, stdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  } else {
    assert.equal(
      result.status,
      0,
      `script ${script} failed (status ${result.status})\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }

  return { result, outputs, exported, stdout: result.stdout, stderr: result.stderr, cwd };
}

function git(cwd, args, options = {}) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...GIT_ENV },
  });
  if (result.status !== 0 && !options.allowFailure) {
    throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

function initGitRepo(cwd, { withRemote = false } = {}) {
  fs.writeFileSync(path.join(cwd, 'README.md'), 'init\n');
  git(cwd, ['init', '-q']);
  git(cwd, ['config', 'user.name', 'test']);
  git(cwd, ['config', 'user.email', 'test@example.com']);
  git(cwd, ['add', '.']);
  git(cwd, ['commit', '-qm', 'init']);

  let remoteDir = null;
  if (withRemote) {
    remoteDir = makeWorkspace('rw-remote-');
    git(remoteDir, ['init', '--bare', '-q']);
    git(cwd, ['remote', 'add', 'origin', remoteDir]);
    const branch = git(cwd, ['branch', '--show-current']);
    git(cwd, ['push', '-q', '-u', 'origin', branch]);
    return { remoteDir, branch };
  }
  return { remoteDir, branch: git(cwd, ['branch', '--show-current']) };
}

function createFakeTool(binDir, name, body = '') {
  if (process.platform === 'win32') {
    throw new Error('fake tools require a POSIX runner');
  }
  fs.mkdirSync(binDir, { recursive: true });
  const file = path.join(binDir, name);
  const source = `#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_CALLS_FILE, JSON.stringify({ tool: ${JSON.stringify(name)}, args, cwd: process.cwd() }) + '\\n');
${body}
`;
  fs.writeFileSync(file, source);
  fs.chmodSync(file, 0o755);
  return file;
}

function makeFakeTools(workspace, tools) {
  const binDir = path.join(workspace, 'fake-bin');
  const callsFile = path.join(workspace, 'fake-calls.jsonl');
  fs.mkdirSync(binDir, { recursive: true });
  for (const [name, body] of Object.entries(tools)) {
    createFakeTool(binDir, name, body);
  }
  return {
    callsFile,
    env: {
      PATH: `${binDir}${path.delimiter}${process.env.PATH}`,
      FAKE_CALLS_FILE: callsFile,
    },
  };
}

function readFakeCalls(callsFile) {
  if (!fs.existsSync(callsFile)) return [];
  return fs
    .readFileSync(callsFile, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

module.exports = {
  assert,
  fs,
  os,
  path,
  spawnSync,
  repoRoot,
  runner,
  scriptsDir,
  GIT_ENV,
  makeWorkspace,
  runScript,
  git,
  initGitRepo,
  createFakeTool,
  makeFakeTools,
  readFakeCalls,
};
