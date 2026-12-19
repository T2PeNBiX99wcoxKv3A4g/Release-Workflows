'use strict';

const { run, capture } = require('./exec.cjs');

function runGit(args, options = {}) {
  return run('git', args, options);
}

function captureGit(args, options = {}) {
  return capture('git', args, options);
}

module.exports = {
  runGit,
  captureGit,
};
