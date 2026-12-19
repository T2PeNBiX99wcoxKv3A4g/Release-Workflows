'use strict';

const { log, run } = require('../lib.cjs');

module.exports = async () => {
  const packages = (process.env.PACKAGES || '').split(/\s+/).filter(Boolean);
  if (packages.length === 0) {
    log('No apt packages requested.');
    return;
  }

  run('sudo', ['apt-get', 'update']);
  run('sudo', ['apt-get', 'install', '-y', ...packages]);
};
