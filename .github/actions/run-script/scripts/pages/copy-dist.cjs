'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { requiredEnv } = require('../lib.cjs');

module.exports = async () => {
  const siteDir = requiredEnv('SITE_DIRECTORY');
  const publishDir = requiredEnv('PUBLISH_DIRECTORY');
  const dist = path.join(siteDir, 'dist');

  fs.mkdirSync(publishDir, { recursive: true });
  for (const entry of fs.readdirSync(dist, { withFileTypes: true })) {
    fs.cpSync(path.join(dist, entry.name), path.join(publishDir, entry.name), { recursive: true });
  }
};
