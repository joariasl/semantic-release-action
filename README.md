# semantic-release-action

GitHub Action for running
[semantic-release](https://github.com/semantic-release/semantic-release).

## Usage

```yaml
name: Release

on:
  push:
    branches:
      - main

jobs:
  release:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      issues: write
      pull-requests: write
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: npm ci
      - uses: joariasl/semantic-release-action@v1
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
        with:
          working_directory: .
          dry_run: false
          branches: '["main","next"]'
```

## Outputs

- `released`: `"true"` when a release is published, otherwise `"false"`
- `version`: published release version
- `git_tag`: published git tag
- `git_head`: commit SHA for the published release
