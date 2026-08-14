import { describe, expect, mock, test } from 'bun:test'

mock.module('electron', () => ({
  app: {
    isPackaged: false,
  },
}))

const { checkEnvironment } = await import('./environment-checker')

describe('环境检测', () => {
  test('Given 同时发起多次检查 When 环境探测仍在进行 Then 复用同一份检测结果', async () => {
    const [firstResult, secondResult] = await Promise.all([
      checkEnvironment(),
      checkEnvironment(),
    ])

    expect(firstResult).toBe(secondResult)
  })

  test('Given 完成一次检查 When 读取结果 Then 包含 Node.js、Git 和检查时间', async () => {
    const result = await checkEnvironment()

    expect(typeof result.nodejs.installed).toBe('boolean')
    expect(typeof result.git.installed).toBe('boolean')
    expect(result.checkedAt).toBeGreaterThan(0)
  })
})
