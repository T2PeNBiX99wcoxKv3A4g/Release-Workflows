'use strict';

const fs = require('node:fs');

module.exports = async () => {
  fs.rmSync('.scripts', { recursive: true, force: true });
};
