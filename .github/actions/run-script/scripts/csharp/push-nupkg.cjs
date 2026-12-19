'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { env, log, requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const token = env('API_KEY');
  if (!token) {
    log(env('SKIP_MESSAGE', 'API key is not configured; skipping NuGet publish.'));
    return;
  }

  const artifacts = requiredEnv('ARTIFACTS');
  let entries = [];
  try {
    entries = fs.readdirSync(artifacts);
  } catch {
    entries = [];
  }

  const packages = entries
    .filter((entry) => entry.endsWith('.nupkg'))
    .map((entry) => path.join(artifacts, entry))
    .sort();

  if (packages.length === 0) throw new Error('No .nupkg file was produced.');

  run('dotnet', [
    'nuget',
    'push',
    ...packages,
    '--api-key',
    token,
    '--source',
    requiredEnv('SOURCE'),
    '--skip-duplicate',
  ]);
};
