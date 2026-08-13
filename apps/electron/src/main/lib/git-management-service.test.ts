import { describe, expect, test } from 'bun:test'
import { getGitManagementStatus } from './git-management-service'

describe('Git 管理状态', () => {
  test('非仓库路径返回明确的空状态', async () => {
    const result = await getGitManagementStatus('/private/tmp/不存在的-proma-git-path')
    expect(result.isGitRepo).toBe(false)
    expect(result.staged).toEqual([])
    expect(result.unstaged).toEqual([])
  })

  test('当前 Proma 仓库能读取分支和变更分组', async () => {
    const result = await getGitManagementStatus(process.cwd())
    expect(result.isGitRepo).toBe(true)
    expect(typeof result.gitRoot).toBe('string')
    expect(Array.isArray(result.staged)).toBe(true)
    expect(Array.isArray(result.untracked)).toBe(true)
  })
})
