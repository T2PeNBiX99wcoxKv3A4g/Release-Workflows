'use strict';

const test = require('node:test');
const path = require('node:path');
const {
  assert,
  fs,
  makeFakeTools,
  makeWorkspace,
  readFakeCalls,
  runScript,
} = require('./helpers.cjs');

const isWindows = process.platform === 'win32';

test('csharp/read-version reads Version and outputs it', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, {
    dotnet: "process.stdout.write('4.5.6\\n');",
  });

  const result = runScript('csharp/read-version.cjs', {
    cwd,
    env: { ...env, PROJECT_PATH: 'Test.csproj' },
  });

  assert.equal(result.outputs.version, '4.5.6');
  assert.deepEqual(readFakeCalls(env.FAKE_CALLS_FILE)[0].args, [
    'msbuild',
    'Test.csproj',
    '-getProperty:Version',
  ]);

  const empty = makeWorkspace();
  const emptyTools = makeFakeTools(empty, { dotnet: '' });
  runScript('csharp/read-version.cjs', {
    cwd: empty,
    env: { ...emptyTools.env, PROJECT_PATH: 'Test.csproj' },
    expectFailure: true,
  });
});

test('csharp/publish calls dotnet publish with the runtime arguments', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { dotnet: '' });

  runScript('csharp/publish.cjs', {
    cwd,
    env: {
      ...env,
      PROJECT_PATH: 'src/App/App.csproj',
      RUNTIME: 'linux-x64',
      CONFIGURATION: 'Release',
      OUTPUT_PATH: 'publish/linux-x64/',
    },
  });

  assert.deepEqual(readFakeCalls(env.FAKE_CALLS_FILE)[0].args, [
    'publish',
    'src/App/App.csproj',
    '-r',
    'linux-x64',
    '-c',
    'Release',
    '-o',
    'publish/linux-x64/',
  ]);
});

test('csharp/auth-nuget-feed adds the GitHub Packages source', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { dotnet: '' });

  runScript('csharp/auth-nuget-feed.cjs', {
    cwd,
    env: {
      ...env,
      OWNER: 'owner',
      GITHUB_TOKEN: 'secret',
      GITHUB_ACTOR: 'actor',
    },
  });

  assert.deepEqual(readFakeCalls(env.FAKE_CALLS_FILE)[0].args, [
    'nuget',
    'add',
    'source',
    'https://nuget.pkg.github.com/owner/index.json',
    '--username',
    'actor',
    '--password',
    'secret',
    '--store-password-in-clear-text',
    '--name',
    'github',
  ]);
});

test('csharp/push-nupkg skips without token and pushes sorted packages', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'release'));
  const { env } = makeFakeTools(cwd, { dotnet: '' });

  runScript('csharp/push-nupkg.cjs', {
    cwd,
    env: { ...env, ARTIFACTS: 'release', API_KEY: '', SOURCE: 'https://example.invalid' },
  });
  assert.equal(readFakeCalls(env.FAKE_CALLS_FILE).length, 0);

  runScript('csharp/push-nupkg.cjs', {
    cwd,
    env: { ...env, ARTIFACTS: 'release', API_KEY: 'token', SOURCE: 'https://example.invalid' },
    expectFailure: true,
  });

  fs.writeFileSync(path.join(cwd, 'release', 'b.nupkg'), 'b');
  fs.writeFileSync(path.join(cwd, 'release', 'a.nupkg'), 'a');
  fs.writeFileSync(path.join(cwd, 'release', 'note.txt'), 'x');

  runScript('csharp/push-nupkg.cjs', {
    cwd,
    env: { ...env, ARTIFACTS: 'release', API_KEY: 'token', SOURCE: 'https://example.invalid' },
  });

  assert.deepEqual(readFakeCalls(env.FAKE_CALLS_FILE)[0].args, [
    'nuget',
    'push',
    'release/a.nupkg',
    'release/b.nupkg',
    '--api-key',
    'token',
    '--source',
    'https://example.invalid',
    '--skip-duplicate',
  ]);
});

test('csharp/pack-library resolves the project, packs and copies the DLL', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'MyProj'));
  fs.writeFileSync(path.join(cwd, 'MyProj', 'MyProj.csproj'), '<Project />');
  const { env } = makeFakeTools(cwd, {
    dotnet: `
if (args[0] === 'pack') {
  const outIndex = args.indexOf('-o');
  const outDir = args[outIndex + 1];
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'MyProj.2.3.4.nupkg'), 'nupkg');
  const csproj = args[1];
  const projectDir = path.dirname(csproj);
  const name = path.basename(csproj, '.csproj');
  const dllDir = path.join(projectDir, 'bin', 'Release', 'net11.0');
  fs.mkdirSync(dllDir, { recursive: true });
  fs.writeFileSync(path.join(dllDir, name + '.dll'), 'dll');
}
`,
  });

  runScript('csharp/pack-library.cjs', {
    cwd,
    env: {
      ...env,
      VERSION: 'v2.3.4',
      PROJECT_PATH: 'MyProj',
      CONFIGURATION: 'Release',
      ARTIFACTS: 'release',
      PACK_PROPERTIES: 'Authors=Test\r\nDescription=Hello',
    },
  });

  assert.equal(fs.readFileSync(path.join(cwd, 'release', 'MyProj.dll'), 'utf8'), 'dll');
  assert.ok(fs.existsSync(path.join(cwd, 'release', 'MyProj.2.3.4.nupkg')));
  assert.deepEqual(readFakeCalls(env.FAKE_CALLS_FILE)[0].args, [
    'pack',
    'MyProj/MyProj.csproj',
    '-c',
    'Release',
    '-o',
    'release',
    '-p:PackageVersion=2.3.4',
    '-p:Authors=Test',
    '-p:Description=Hello',
  ]);
});

test('csharp/pack-library fails when the project does not exist', () => {
  const cwd = makeWorkspace();
  runScript('csharp/pack-library.cjs', {
    cwd,
    env: {
      VERSION: '1.0.0',
      PROJECT_PATH: 'missing',
      CONFIGURATION: 'Release',
      ARTIFACTS: 'release',
      PACK_PROPERTIES: '',
    },
    expectFailure: true,
  });
});

test('csharp/build-package runs the container packaging scripts', { skip: isWindows }, () => {
  const cases = [
    {
      kind: 'rpm',
      image: 'fedora:latest',
      expectedCommand: 'dnf -y install rpm-build tar gzip >/dev/null && installer/linux/build.sh',
    },
    { kind: 'deb', image: 'debian:stable', expectedCommand: 'installer/linux/build.sh' },
    {
      kind: 'arch',
      image: 'archlinux:latest',
      expectedCommand: 'pacman -Syu --noconfirm --needed zstd libarchive && installer/linux/build.sh',
    },
  ];

  for (const testCase of cases) {
    const cwd = makeWorkspace();
    fs.mkdirSync(path.join(cwd, 'installer', 'linux'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'installer', 'linux', 'build.sh'), '#!/bin/sh\n');
    const { env } = makeFakeTools(cwd, { docker: '' });

    runScript('csharp/build-package.cjs', {
      cwd,
      env: {
        ...env,
        PACKAGE_KIND: testCase.kind,
        PACKAGE_SCRIPT: 'installer/linux/build.sh',
        VERSION: '1.0.0',
        PUBLISH_DIR: 'publish/linux-x64',
        OUTPUT_DIR: 'publish/linux-x64',
        RUNTIME: 'linux-x64',
      },
    });

    const calls = readFakeCalls(env.FAKE_CALLS_FILE);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].args, [
      'run',
      '--rm',
      '-v',
      `${cwd}:/src`,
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
      testCase.image,
      'bash',
      '-c',
      testCase.expectedCommand,
    ]);
  }
});

test('csharp/build-package invokes PowerShell for the MSI script', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  fs.mkdirSync(path.join(cwd, 'installer', 'windows'), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'installer', 'windows', 'build-msi.ps1'), '# msi\n');
  const { env } = makeFakeTools(cwd, { pwsh: '' });

  runScript('csharp/build-package.cjs', {
    cwd,
    env: {
      ...env,
      PACKAGE_KIND: 'msi',
      PACKAGE_SCRIPT: 'installer/windows/build-msi.ps1',
      VERSION: '1.0.0',
      PUBLISH_DIR: 'publish/win-x64',
      OUTPUT_DIR: 'publish/win-x64',
      RUNTIME: 'win-x64',
    },
  });

  const calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].args[0], '-NoProfile');
  assert.equal(calls[0].args[1], '-Command');
  assert.match(calls[0].args[2], /installer\/windows\/build-msi\.ps1/);
  assert.match(calls[0].args[2], /\$LASTEXITCODE/);
  assert.match(calls[0].args[2], /ErrorActionPreference/);
});

test('linux/apt-install updates and installs requested packages', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { env } = makeFakeTools(cwd, { sudo: '' });

  runScript('linux/apt-install.cjs', { cwd, env: { ...env, PACKAGES: 'clang zlib1g-dev' } });
  let calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.deepEqual(calls.map((call) => call.args), [
    ['apt-get', 'update'],
    ['apt-get', 'install', '-y', 'clang', 'zlib1g-dev'],
  ]);

  fs.rmSync(env.FAKE_CALLS_FILE);
  runScript('linux/apt-install.cjs', { cwd, env: { ...env, PACKAGES: '' } });
  calls = readFakeCalls(env.FAKE_CALLS_FILE);
  assert.equal(calls.length, 0);
});
