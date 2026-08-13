import { describe, expect, test } from 'bun:test'
import { isEditableTextPreviewPath } from './editable-text-file'

describe('isEditableTextPreviewPath', () => {
  test('识别代码和无扩展名文本文件', () => {
    expect(isEditableTextPreviewPath('/workspace/src/main.ts')).toBe(true)
    expect(isEditableTextPreviewPath('/workspace/Dockerfile')).toBe(true)
  })

  test('排除图片、SVG 和视频预览', () => {
    expect(isEditableTextPreviewPath('/workspace/icon.svg')).toBe(false)
    expect(isEditableTextPreviewPath('/workspace/photo.png')).toBe(false)
    expect(isEditableTextPreviewPath('/workspace/demo.mp4')).toBe(false)
  })
})
