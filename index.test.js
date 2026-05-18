const test = require("node:test");
const assert = require("node:assert/strict");

const { parseBranchesInput, run } = require("./index");

test("parseBranchesInput supports comma separated values", () => {
  assert.deepEqual(parseBranchesInput("main, next"), ["main", "next"]);
});

test("parseBranchesInput supports JSON arrays", () => {
  assert.deepEqual(parseBranchesInput('["main","next"]'), ["main", "next"]);
});

test("parseBranchesInput throws a clear error for invalid JSON arrays", () => {
  assert.throws(
    () => parseBranchesInput("[main,next]"),
    /Invalid branches input\. Use a valid JSON array \(e\.g\. \["main","next"\]\) or a comma-separated list\. Parse error:/
  );
});

test("run sets released false when semantic-release returns no release", async () => {
  const outputs = new Map();
  const fakeCore = {
    getInput(name) {
      if (name === "working_directory") return ".";
      if (name === "branches") return "";
      return "";
    },
    getBooleanInput() {
      return false;
    },
    setOutput(key, value) {
      outputs.set(key, value);
    },
    setFailed(message) {
      throw new Error(`unexpected failure: ${message}`);
    },
  };

  await run({
    core: fakeCore,
    semanticRelease: async () => null,
  });

  assert.equal(outputs.get("released"), "false");
});

test("run sets release outputs when semantic-release publishes", async () => {
  const outputs = new Map();
  const fakeCore = {
    getInput(name) {
      if (name === "working_directory") return "/tmp/repo";
      if (name === "branches") return "main,next";
      return "";
    },
    getBooleanInput(name) {
      return name === "dry_run";
    },
    setOutput(key, value) {
      outputs.set(key, value);
    },
    setFailed(message) {
      throw new Error(`unexpected failure: ${message}`);
    },
  };

  let options;
  let context;
  await run({
    core: fakeCore,
    semanticRelease: async (incomingOptions, incomingContext) => {
      options = incomingOptions;
      context = incomingContext;
      return {
        nextRelease: {
          version: "1.2.3",
          gitTag: "v1.2.3",
          gitHead: "abc123",
        },
      };
    },
  });

  assert.deepEqual(options, { branches: ["main", "next"], dryRun: true });
  assert.equal(context.cwd, "/tmp/repo");
  assert.equal(outputs.get("released"), "true");
  assert.equal(outputs.get("version"), "1.2.3");
  assert.equal(outputs.get("git_tag"), "v1.2.3");
  assert.equal(outputs.get("git_head"), "abc123");
});

test("run sets failure when semantic-release throws", async () => {
  let failure;
  const fakeCore = {
    getInput() {
      return "";
    },
    getBooleanInput() {
      return false;
    },
    setOutput() {},
    setFailed(message) {
      failure = message;
    },
  };

  await run({
    core: fakeCore,
    semanticRelease: async () => {
      throw new Error("boom");
    },
  });

  assert.equal(failure, "boom");
});
