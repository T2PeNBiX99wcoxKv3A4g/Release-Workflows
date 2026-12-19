'use strict';

const test = require('node:test');
const path = require('node:path');
const { assert, fs, spawnSync, scriptsDir } = require('./helpers.cjs');

const root = path.resolve(__dirname, '../../../..');
const githubDir = path.join(root, '.github');

function walk(dir, predicate) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(fullPath, predicate);
    return predicate(fullPath) ? [fullPath] : [];
  });
}

test('all GitHub JavaScript files pass node --check', () => {
  const files = walk(githubDir, (file) => file.endsWith('.cjs'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    assert.equal(result.status, 0, `node --check failed for ${file}:\n${result.stderr}`);
  }
});

test('every workflow/action script reference exists', () => {
  const yamlFiles = walk(githubDir, (file) => file.endsWith('.yml') || file.endsWith('.yaml'));
  const missing = [];
  for (const file of yamlFiles) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(/script:\s*([^\s]+\.cjs)/g)) {
      const target = path.join(scriptsDir, match[1]);
      if (!fs.existsSync(target)) missing.push(`${path.relative(root, file)} -> ${match[1]}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('all GitHub workflow/action YAML files are non-empty', () => {
  const yamlFiles = walk(githubDir, (file) => file.endsWith('.yml') || file.endsWith('.yaml'));
  assert.ok(yamlFiles.length > 0);
  for (const file of yamlFiles) {
    assert.ok(fs.readFileSync(file, 'utf8').trim().length > 0, `${file} is empty`);
  }
});
