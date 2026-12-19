'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { env, log, requiredEnv, run } = require('../lib.cjs');

function findDll(configuration, name) {
  const targetName = `${name}.dll`;
  let found = null;

  function walk(dir) {
    if (found) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (found) return;
      if (entry.isDirectory()) {
        if (entry.name === 'obj' || entry.name === '.git' || entry.name === 'node_modules') continue;
        walk(path.join(dir, entry.name));
      } else if (entry.isFile() && entry.name === targetName) {
        const relative = path.relative(process.cwd(), path.join(dir, entry.name)).split(path.sep);
        const matches = relative.some((segment, index) => {
          if (segment !== configuration || index === 0) return false;
          return relative.slice(0, index).includes('bin') && relative.length - (index + 1) >= 2;
        });
        if (matches) found = path.join(dir, entry.name);
      }
    }
  }

  walk(process.cwd());
  return found;
}

module.exports = async () => {
  const version = requiredEnv('VERSION').replace(/^v/, '');
  const projectPath = requiredEnv('PROJECT_PATH');
  const configuration = env('CONFIGURATION', 'Release');
  const artifacts = env('ARTIFACTS', 'release');
  const packProperties = env('PACK_PROPERTIES', '');

  let csproj = projectPath;
  let stats;
  try {
    stats = fs.statSync(csproj);
  } catch {
    stats = null;
  }
  if (stats && stats.isDirectory()) {
    const found = fs.readdirSync(csproj).find((entry) => entry.endsWith('.csproj'));
    csproj = found ? path.join(csproj, found) : '';
  } else if (!stats) {
    csproj = '';
  }

  if (!csproj || !fs.existsSync(csproj) || !fs.statSync(csproj).isFile()) {
    throw new Error(`Project not found: ${projectPath}`);
  }

  const props = packProperties
    .split('\n')
    .map((line) => line.replace(/\r$/, ''))
    .filter((line) => line !== '')
    .map((line) => `-p:${line}`);

  fs.mkdirSync(artifacts, { recursive: true });
  run('dotnet', [
    'pack',
    csproj,
    '-c',
    configuration,
    '-o',
    artifacts,
    `-p:PackageVersion=${version}`,
    ...props,
  ]);

  const name = path.basename(csproj, '.csproj');
  const dll = findDll(configuration, name);
  if (dll) {
    fs.copyFileSync(dll, path.join(artifacts, `${name}.dll`));
  } else {
    log(`Warning: ${name}.dll was not found; only the NuGet package will be released.`);
  }
};
