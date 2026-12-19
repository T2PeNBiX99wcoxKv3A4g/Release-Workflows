'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { requiredEnv } = require('../lib.cjs');

function collectMetaFiles(root, current, results) {
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    const fullPath = path.join(current, entry.name);
    if (entry.isDirectory()) {
      collectMetaFiles(root, fullPath, results);
    } else if (entry.isFile() && entry.name.endsWith('.meta')) {
      results.push(path.posix.join(root.replace(/\\/g, '/'), path.relative(root, fullPath).replace(/\\/g, '/')));
    }
  }
}

module.exports = async () => {
  const packageDir = requiredEnv('PACKAGE_DIR');
  const files = [];
  collectMetaFiles(packageDir, packageDir, files);

  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const listFile = path.join(workspace, 'metaList');
  const contents = files.length > 0 ? `${files.join('\n')}\n` : '';
  fs.writeFileSync(listFile, contents);
};
