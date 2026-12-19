'use strict';

const { captureGit } = require('../lib/git.cjs');
const { log, setOutput } = require('../lib/github.cjs');

module.exports = async () => {
  let newTag = process.env.NORMAL_TAG || process.env.PRE_TAG || '';
  let newVersion = process.env.NORMAL_VERSION || process.env.PRE_VERSION || '';
  const previousTag = process.env.NORMAL_PREVIOUS_TAG || process.env.PRE_PREVIOUS_TAG || '';
  const releaseType = process.env.NORMAL_RELEASE_TYPE || process.env.PRE_RELEASE_TYPE || '';

  if (!newTag) {
    captureGit(['fetch', '--tags'], { allowFailure: true });
    newTag = captureGit(['describe', '--tags', '--abbrev=0'], { allowFailure: true }).stdout.trim();
    if (!newTag) {
      const tags = captureGit(['tag', '--sort=-v:refname'], { allowFailure: true }).stdout;
      newTag = tags.split(/\r?\n/).find((line) => line.trim() !== '')?.trim() || '';
    }
    if (newTag) log(`No new tag was generated; reusing existing tag ${newTag}`);
  }

  if (!newVersion && newTag) newVersion = newTag.replace(/^v/, '');

  setOutput('new_tag', newTag);
  setOutput('new_version', newVersion);
  setOutput('previous_tag', previousTag);
  setOutput('release_type', releaseType);
};
