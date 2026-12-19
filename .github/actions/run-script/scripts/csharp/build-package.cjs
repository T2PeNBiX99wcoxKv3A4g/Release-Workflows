'use strict';

const fs = require('node:fs');
const { requiredEnv, run } = require('../lib.cjs');

module.exports = async () => {
  const kind = requiredEnv('PACKAGE_KIND');
  const script = requiredEnv('PACKAGE_SCRIPT');

  if (kind === 'msi') {
    run(
      'pwsh',
      [
        '-NoProfile',
        '-Command',
        `$ErrorActionPreference = 'stop'; & "./${script}"; if ($LASTEXITCODE -ne 0) { throw "The MSI script failed" }`,
      ],
      { errorMessage: 'The MSI script failed' },
    );
    return;
  }

  const images = {
    rpm: {
      image: 'fedora:latest',
      setup: 'dnf -y install rpm-build tar gzip >/dev/null',
    },
    deb: {
      image: 'debian:stable',
      setup: '',
    },
    arch: {
      image: 'archlinux:latest',
      setup: 'pacman -Syu --noconfirm --needed zstd libarchive',
    },
  };

  const config = images[kind];
  if (!config) throw new Error(`Unknown package kind: ${kind}`);

  fs.chmodSync(script, 0o755);

  const command = `${config.setup && `${config.setup} && `}${script}`;
  run(
    'docker',
    [
      'run',
      '--rm',
      '-v',
      `${process.cwd()}:/src`,
      '-w',
      '/src',
      '-e',
      'VERSION',
      '-e',
      'PUBLISH_DIR',
      '-e',
      'OUTPUT_DIR',
      '-e',
      'RUNTIME',
      config.image,
      'bash',
      '-c',
      command,
    ],
    { errorMessage: `The ${kind.toUpperCase()} script failed` },
  );
};
