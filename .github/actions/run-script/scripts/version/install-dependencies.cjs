'use strict';

const { run } = require('../lib/exec.cjs');

module.exports = async () => {
  run('pip', ['install', '-r', '.scripts/requirements.txt']);
};
