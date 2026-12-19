'use strict';

const test = require('node:test');
const path = require('node:path');
const {
  assert,
  fs,
  git,
  initGitRepo,
  makeFakeTools,
  makeWorkspace,
  runScript,
} = require('./helpers.cjs');

const isWindows = process.platform === 'win32';

test('jvm/checkout-maven checks out an existing maven branch', () => {
  const cwd = makeWorkspace();
  const { branch } = initGitRepo(cwd, { withRemote: true });
  git(cwd, ['checkout', '-qb', 'maven']);
  fs.writeFileSync(path.join(cwd, 'maven-file.txt'), 'maven\n');
  git(cwd, ['add', 'maven-file.txt']);
  git(cwd, ['commit', '-qm', 'maven branch']);
  git(cwd, ['push', '-q', 'origin', 'maven']);
  git(cwd, ['checkout', branch]);

  runScript('jvm/checkout-maven.cjs', { cwd, env: { MAVEN_BRANCH: 'maven' } });

  assert.equal(git(cwd, ['branch', '--show-current']), 'maven');
  assert.ok(fs.existsSync(path.join(cwd, 'maven-file.txt')));
});

test('jvm/checkout-maven creates an orphan branch when the maven branch is missing', () => {
  const cwd = makeWorkspace();
  initGitRepo(cwd, { withRemote: true });

  runScript('jvm/checkout-maven.cjs', { cwd, env: { MAVEN_BRANCH: 'maven-new' } });

  assert.equal(git(cwd, ['branch', '--show-current']), 'maven-new');
  assert.equal(fs.existsSync(path.join(cwd, 'README.md')), false);
});

test('jvm/apply-maven-template replaces the template and pushes a commit', { skip: isWindows }, () => {
  const cwd = makeWorkspace();
  const { remoteDir, branch } = initGitRepo(cwd, { withRemote: true });
  fs.mkdirSync(path.join(cwd, '.github', 'workflows'), { recursive: true });
  fs.mkdirSync(path.join(cwd, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(cwd, '.github', 'workflows', 'old.yml'), 'old\n');
  fs.writeFileSync(path.join(cwd, 'tests', 'old.txt'), 'old\n');
  git(cwd, ['add', '.']);
  git(cwd, ['commit', '-qm', 'old template']);
  git(cwd, ['push', '-q']);

  const { env } = makeFakeTools(cwd, {
    curl: `
const outIndex = args.indexOf('-o');
fs.writeFileSync(args[outIndex + 1], 'archive');
`,
    tar: `fs.writeFileSync('maven-content.txt', 'new\\n');`,
  });

  runScript('jvm/apply-maven-template.cjs', {
    cwd,
    env: {
      ...env,
      MAVEN_BRANCH: branch,
      MAVEN_TEMPLATE_URL: 'https://example.invalid/template.tar.gz',
    },
  });

  assert.equal(fs.existsSync(path.join(cwd, '.github')), false);
  assert.equal(fs.existsSync(path.join(cwd, 'tests')), false);
  assert.equal(fs.readFileSync(path.join(cwd, 'maven-content.txt'), 'utf8'), 'new\n');
  assert.equal(git(cwd, ['log', '-1', '--pretty=%s']), 'action: Update Maven repository template');
  assert.equal(
    git(remoteDir, ['log', '-1', '--pretty=%s', branch]),
    'action: Update Maven repository template',
  );
});

test('jvm/publish-maven copies the repository, commits and pushes', () => {
  const cwd = makeWorkspace();
  const { remoteDir, branch } = initGitRepo(cwd, { withRemote: true });
  fs.mkdirSync(path.join(cwd, '.maven-repository', 'com', 'x'), { recursive: true });
  fs.writeFileSync(path.join(cwd, '.maven-repository', 'com', 'x', 'a.pom'), 'pom');

  runScript('jvm/publish-maven.cjs', {
    cwd,
    env: { TAG: 'v1.0.0', MAVEN_BRANCH: branch },
  });

  assert.equal(fs.readFileSync(path.join(cwd, 'com', 'x', 'a.pom'), 'utf8'), 'pom');
  assert.equal(fs.existsSync(path.join(cwd, '.maven-repository')), false);
  assert.equal(git(cwd, ['log', '-1', '--pretty=%s']), 'action: Publish v1.0.0');
  assert.equal(git(remoteDir, ['log', '-1', '--pretty=%s', branch]), 'action: Publish v1.0.0');
});
