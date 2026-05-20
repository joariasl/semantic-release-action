/**
 * Unit tests for the action's main functionality, src/main.ts
 */
import { jest } from '@jest/globals'
import * as core from '../__fixtures__/core.js'

jest.unstable_mockModule('@actions/core', () => core)

const { parseBranchesInput, run } = await import('../src/main.js')

describe('main.ts', () => {
  const semanticRelease = jest.fn()

  beforeEach(() => {
    core.getInput.mockImplementation((name) => {
      if (name === 'working_directory') {
        return '.'
      }

      return ''
    })
    core.getBooleanInput.mockReturnValue(false)
    semanticRelease.mockReset()
    core.setOutput.mockClear()
    core.setFailed.mockClear()
  })

  afterEach(() => {
    jest.resetAllMocks()
  })

  it('parses comma-separated branches', () => {
    expect(parseBranchesInput('main, next')).toEqual(['main', 'next'])
  })

  it('parses JSON-array branches', () => {
    expect(parseBranchesInput('["main","next"]')).toEqual(['main', 'next'])
  })

  it('filters empty branch entries from both input formats', () => {
    expect(parseBranchesInput('main, , next')).toEqual(['main', 'next'])
    expect(parseBranchesInput('["main","","next"]')).toEqual(['main', 'next'])
  })

  it('throws a clear error for malformed branch JSON', () => {
    expect(() => parseBranchesInput('[main,next]')).toThrow(
      /Invalid branches input\. Use a valid JSON array \(e\.g\. \["main","next"\]\) or a comma-separated list\. Parse error:/
    )
  })

  it('throws a clear error for non-string branch entries in JSON input', () => {
    expect(() => parseBranchesInput('["main",{"name":"next"}]')).toThrow(
      /Invalid branches input\. Use a valid JSON array \(e\.g\. \["main","next"\]\) or a comma-separated list\. Parse error: JSON branch entries must be strings/
    )
  })

  it('sets released=false when semantic-release returns no release', async () => {
    semanticRelease.mockResolvedValueOnce(null)

    await run({ core, semanticRelease })

    expect(core.setOutput).toHaveBeenCalledWith('released', 'false')
    expect(core.setFailed).not.toHaveBeenCalled()
  })

  it('sets release outputs when semantic-release publishes', async () => {
    core.getInput.mockImplementation((name) => {
      if (name === 'working_directory') {
        return '/tmp/repo'
      }

      if (name === 'branches') {
        return 'main,next'
      }

      return ''
    })
    core.getBooleanInput.mockReturnValueOnce(true)
    semanticRelease.mockResolvedValueOnce({
      nextRelease: {
        version: '1.2.3',
        gitTag: 'v1.2.3',
        gitHead: 'abc123'
      }
    })

    await run({ core, semanticRelease })

    expect(semanticRelease).toHaveBeenCalledWith(
      { branches: ['main', 'next'], dryRun: true },
      expect.objectContaining({
        cwd: '/tmp/repo',
        env: process.env,
        stdout: process.stdout,
        stderr: process.stderr
      })
    )
    expect(core.setOutput).toHaveBeenCalledWith('released', 'true')
    expect(core.setOutput).toHaveBeenCalledWith('version', '1.2.3')
    expect(core.setOutput).toHaveBeenCalledWith('git_tag', 'v1.2.3')
    expect(core.setOutput).toHaveBeenCalledWith('git_head', 'abc123')
  })

  it('sets a failed status when semantic-release throws', async () => {
    semanticRelease.mockRejectedValueOnce(new Error('boom'))

    await run({ core, semanticRelease })

    expect(core.setFailed).toHaveBeenCalledWith('boom')
  })
})
