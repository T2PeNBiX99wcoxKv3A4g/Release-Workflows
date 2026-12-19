'use strict';

const fs = require('node:fs');
const path = require('node:path');

function readVpmManifest(packageName, packagePath) {
  const packageDir = packagePath || `Packages/${packageName}`;
  const manifest = path.join(packageDir, 'package.json');

  if (!fs.existsSync(manifest) || !fs.statSync(manifest).isFile()) {
    throw new Error(`Package manifest not found: ${manifest}`);
  }

  const version = JSON.parse(fs.readFileSync(manifest, 'utf8')).version;
  if (!version) throw new Error(`No version found in ${manifest}`);

  return { packageDir, manifest, version };
}

module.exports = {
  readVpmManifest,
};
