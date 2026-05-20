import * as core from '@actions/core'
import { createRequire } from 'node:module'
import { join } from 'node:path'

type SemanticReleaseResult =
  | {
      nextRelease: {
        version: string
        gitTag: string
        gitHead: string
      }
    }
  | false
  | null
  | undefined

type SemanticReleaseFunction = (
  options: {
    branches?: string[]
    dryRun: boolean
  },
  context: {
    cwd: string
    env: NodeJS.ProcessEnv
    stdout: NodeJS.WriteStream
    stderr: NodeJS.WriteStream
  }
) => Promise<SemanticReleaseResult>

type RunDependencies = {
  core?: typeof core
  semanticRelease?: SemanticReleaseFunction
}

export function parseBranchesInput(raw: string): string[] | undefined {
  const value = raw.trim()
  if (!value) {
    return undefined
  }

  if (value.startsWith('[')) {
    try {
      const parsed = JSON.parse(value)
      if (!Array.isArray(parsed)) {
        throw new Error('JSON input must be an array')
      }

      if (parsed.some((branch) => typeof branch !== 'string')) {
        throw new Error('JSON branch entries must be strings')
      }

      return parsed.map((branch) => branch.trim()).filter(Boolean)
    } catch (error) {
      throw new Error(
        `Invalid branches input. Use a valid JSON array (e.g. ["main","next"]) or a comma-separated list. Parse error: ${
          error instanceof Error ? error.message : String(error)
        }`,
        { cause: error }
      )
    }
  }

  return value
    .split(',')
    .map((branch) => branch.trim())
    .filter(Boolean)
}

/**
 * Runs semantic-release and exports release metadata as action outputs.
 */
export async function run(deps: RunDependencies = {}): Promise<void> {
  const toolkit = deps.core ?? core

  try {
    const workingDirectory = toolkit.getInput('working_directory') || '.'
    const dryRun = toolkit.getBooleanInput('dry_run')
    const branches = parseBranchesInput(toolkit.getInput('branches'))
    const release =
      deps.semanticRelease ?? (await loadSemanticRelease(workingDirectory))

    const result = await release(
      {
        branches,
        dryRun
      },
      {
        cwd: workingDirectory,
        env: process.env,
        stdout: process.stdout,
        stderr: process.stderr
      }
    )

    if (!result || !result.nextRelease) {
      toolkit.setOutput('released', 'false')
      return
    }

    toolkit.setOutput('released', 'true')
    toolkit.setOutput('version', result.nextRelease.version)
    toolkit.setOutput('git_tag', result.nextRelease.gitTag)
    toolkit.setOutput('git_head', result.nextRelease.gitHead)
  } catch (error) {
    toolkit.setFailed(error instanceof Error ? error.message : String(error))
  }
}

async function loadSemanticRelease(
  workingDirectory: string
): Promise<SemanticReleaseFunction> {
  const require = createRequire(join(workingDirectory, 'package.json'))
  let modulePath: string
  try {
    modulePath = require.resolve('semantic-release', {
      paths: [workingDirectory]
    })
  } catch (error) {
    throw new Error(
      'semantic-release not found in working directory. Please ensure it is installed via npm ci or npm install.',
      { cause: error }
    )
  }

  const semanticReleaseModule = await import(modulePath)
  const semanticRelease = semanticReleaseModule.default

  if (typeof semanticRelease !== 'function') {
    throw new Error(
      'Failed to load semantic-release from the working directory'
    )
  }

  return semanticRelease as SemanticReleaseFunction
}
