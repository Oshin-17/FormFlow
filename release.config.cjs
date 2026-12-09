
module.exports = {
  branches: ['main'],

  plugins: [
    '@semantic-release/commit-analyzer',
    '@semantic-release/release-notes-generator',
    '@semantic-release/github',

    [
      '@semantic-release/exec',
      {
        successCmd:
          'echo "release_created=true" >> "$GITHUB_OUTPUT" && echo "version=${nextRelease.version}" >> "$GITHUB_OUTPUT" && echo "tag_name=${nextRelease.gitTag}" >> "$GITHUB_OUTPUT" && echo "commit=${nextRelease.gitHead}" >> "$GITHUB_OUTPUT"'
      }
    ]
  ]
};
