import { describe, expect, test } from 'bun:test'
import { cleanCommitMessage, GIT_COMMIT_MESSAGE_PROMPT } from './git-commit-message'

describe('Git 提交信息生成', () => {
  test('Given 模型返回 Markdown 代码块 When 清理 Then 保留纯提交信息', () => {
    expect(cleanCommitMessage('```text\nfeat(git): 增加提交信息生成\n```')).toBe('feat(git): 增加提交信息生成')
  })

  test('Given 空模型输出 When 清理 Then 返回空值', () => {
    expect(cleanCommitMessage('  ')).toBeNull()
  })

  test('提示词要求 Conventional Commits 且只输出提交信息', () => {
    expect(GIT_COMMIT_MESSAGE_PROMPT).toContain('Conventional Commits')
    expect(GIT_COMMIT_MESSAGE_PROMPT).toContain('最终只输出 commit message')
  })
})
