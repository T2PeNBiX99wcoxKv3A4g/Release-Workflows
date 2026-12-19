'use strict';

const fs = require('node:fs');

function readTomlVersion(filePath) {
  const contents = fs.readFileSync(filePath, 'utf8');
  const line = contents.split(/\r?\n/).find((entry) => /^version[ \t]*=/.test(entry)) || '';
  const match = line.match(/"([^"]+)"/);
  return match ? match[1] : '';
}

module.exports = {
  readTomlVersion,
};
