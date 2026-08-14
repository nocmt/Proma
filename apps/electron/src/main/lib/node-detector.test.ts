import { describe, expect, mock, test } from 'bun:test'

mock.module('electron', () => ({
  app: {
    isPackaged: false,
  },
}))

const { checkNodeVersion } = await import('./node-detector')

describe('Node.js 版本检查', () => {
  test('Given 推荐版本 When 检查最低与推荐要求 Then 两者均满足', () => {
    expect(checkNodeVersion('22.13.1')).toEqual({
      meetsMinimum: true,
      meetsRecommended: true,
    })
  })

  test('Given 低于最低要求的版本 When 检查 Then 两者均不满足', () => {
    expect(checkNodeVersion('17.9.0')).toEqual({
      meetsMinimum: false,
      meetsRecommended: false,
    })
  })
})
