'use strict';

const { requiredEnv } = require('../lib/exec.cjs');
const { runGit } = require('../lib/git.cjs');

module.exports = async () => {
  runGit(['clone', requiredEnv('PYTHON_SCRIPTS_REPO'), '.scripts']);
};
