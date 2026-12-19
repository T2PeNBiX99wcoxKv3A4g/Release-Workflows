'use strict';

const { spawnSync } = require('node:child_process');

function env(name, fallback = '') {
  const value = process.env[name];
  return value === undefined ? fallback : value;
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function envOptions(cwd, extraEnv) {
  return {
    cwd,
    env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
  };
}

function run(command, args = [], options = {}) {
  const { cwd, env: extraEnv, input, allowFailure = false, errorMessage } = options;
  const spawnOptions = envOptions(cwd, extraEnv);
  spawnOptions.stdio = input === undefined ? 'inherit' : ['pipe', 'inherit', 'inherit'];
  if (input !== undefined) spawnOptions.input = input;

  const result = spawnSync(command, args, spawnOptions);
  if (result.error) {
    if (result.error.code === 'ENOENT') throw new Error(`Command not found: ${command}`);
    throw result.error;
  }
  if (result.status !== 0 && !allowFailure) {
    const code = result.status ?? result.signal;
    throw new Error(errorMessage || `Command failed with exit code ${code}: ${command}`);
  }
  return result.status;
}

function capture(command, args = [], options = {}) {
  const { cwd, env: extraEnv, allowFailure = false, errorMessage } = options;
  const result = spawnSync(command, args, {
    ...envOptions(cwd, extraEnv),
    encoding: 'utf8',
  });
  if (result.error) {
    if (result.error.code === 'ENOENT') throw new Error(`Command not found: ${command}`);
    throw result.error;
  }
  if (result.status !== 0 && !allowFailure) {
    const details = (result.stderr || '').trim();
    throw new Error(errorMessage || `Command failed with exit code ${result.status}: ${command}${details ? `\n${details}` : ''}`);
  }
  return result;
}

module.exports = {
  env,
  requiredEnv,
  run,
  capture,
};
