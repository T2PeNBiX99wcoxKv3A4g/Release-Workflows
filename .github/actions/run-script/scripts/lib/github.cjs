'use strict';

const { appendFileSync } = require('node:fs');
const crypto = require('node:crypto');

function log(message) {
  process.stdout.write(`${message}\n`);
}

function warn(message) {
  process.stdout.write(`::warning::${message}\n`);
}

function writeCommand(file, name, value) {
  const string = String(value ?? '');
  if (string.includes('\n') || string.includes('\r')) {
    const delimiter = `ghadelimiter_${crypto.randomUUID()}`;
    appendFileSync(file, `${name}<<${delimiter}\n${string}\n${delimiter}\n`);
  } else {
    appendFileSync(file, `${name}=${string}\n`);
  }
}

function setOutput(name, value) {
  if (process.env.GITHUB_OUTPUT) writeCommand(process.env.GITHUB_OUTPUT, name, value);
  else log(`[output] ${name}=${value}`);
}

function exportVariable(name, value) {
  if (process.env.GITHUB_ENV) writeCommand(process.env.GITHUB_ENV, name, value);
  else log(`[env] ${name}=${value}`);
}

module.exports = {
  log,
  warn,
  setOutput,
  exportVariable,
};
