'use strict';

const path = require('node:path');

if (process.env.GITHUB_WORKSPACE) process.chdir(process.env.GITHUB_WORKSPACE);

const scriptName = process.env.INPUT_SCRIPT;
if (!scriptName) {
  console.error('::error::run-script: missing script input');
  process.exit(1);
}

const scriptPath = path.join(__dirname, 'scripts', scriptName);

try {
  const run = require(scriptPath);
  Promise.resolve(typeof run === 'function' ? run() : run).catch((error) => {
    const message = error && error.stack ? error.stack : String(error);
    console.error(`::error::${message}`);
    process.exit(1);
  });
} catch (error) {
  const message = error && error.stack ? error.stack : String(error);
  console.error(`::error::${message}`);
  process.exit(1);
}
