'use strict';

const { capture, log, requiredEnv, setOutput } = require('../lib.cjs');

module.exports = async () => {
  const project = requiredEnv('PROJECT_PATH');
  const result = capture('dotnet', ['msbuild', project, '-getProperty:Version'], {
    errorMessage: `Could not read <Version> from ${project}`,
  });
  const version = result.stdout.trim();
  if (!version) throw new Error(`Could not read <Version> from ${project}`);
  log(`Project version: ${version}`);
  setOutput('version', version);
};
