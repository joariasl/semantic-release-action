const core = require("@actions/core");
const semanticRelease = require("semantic-release");

function parseBranchesInput(raw) {
  if (!raw) {
    return undefined;
  }

  const value = raw.trim();
  if (!value) {
    return undefined;
  }

  if (value.startsWith("[")) {
    try {
      return JSON.parse(value);
    } catch (error) {
      throw new Error(
        `Invalid branches input. Use a valid JSON array (e.g. ["main","next"]) or a comma-separated list. Parse error: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  return value
    .split(",")
    .map((branch) => branch.trim())
    .filter(Boolean);
}

async function run(deps = {}) {
  const toolkit = deps.core || core;
  const release = deps.semanticRelease || semanticRelease;

  try {
    const workingDirectory = toolkit.getInput("working_directory") || ".";
    const dryRun = toolkit.getBooleanInput("dry_run");
    const branches = parseBranchesInput(toolkit.getInput("branches"));

    const result = await release(
      {
        branches,
        dryRun,
      },
      {
        cwd: workingDirectory,
        env: process.env,
        stdout: process.stdout,
        stderr: process.stderr,
      }
    );

    if (!result) {
      toolkit.setOutput("released", "false");
      return;
    }

    toolkit.setOutput("released", "true");
    toolkit.setOutput("version", result.nextRelease.version);
    toolkit.setOutput("git_tag", result.nextRelease.gitTag);
    toolkit.setOutput("git_head", result.nextRelease.gitHead);
  } catch (error) {
    toolkit.setFailed(error instanceof Error ? error.message : String(error));
  }
}

if (require.main === module) {
  run();
}

module.exports = {
  parseBranchesInput,
  run,
};
