const EDITABLE_TEXT_EXTENSIONS = new Set([
  '.txt', '.text', '.log', '.md', '.markdown', '.csv', '.json', '.xml', '.html', '.htm',
  '.js', '.jsx', '.ts', '.tsx', '.py', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf',
  '.sh', '.bash', '.zsh', '.bat', '.cmd', '.css', '.scss', '.less', '.sql', '.graphql',
  '.env', '.gitignore', '.dart', '.go', '.rs', '.java', '.kt', '.swift', '.c', '.h', '.cpp',
  '.hpp', '.rb', '.php', '.lua', '.lock',
])
const EDITABLE_TEXT_BASENAMES = new Set(['dockerfile', 'makefile', 'license', 'changelog'])
const NON_TEXT_PREVIEW_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico', '.mp4', '.mov', '.webm', '.avi', '.mkv'])

export function isEditableTextPreviewPath(filePath: string): boolean {
  const baseName = filePath.toLowerCase().split(/[\\/]/).pop() ?? ''
  const dot = baseName.lastIndexOf('.')
  const extension = dot >= 0 ? baseName.slice(dot) : ''
  if (NON_TEXT_PREVIEW_EXTENSIONS.has(extension)) return false
  return EDITABLE_TEXT_EXTENSIONS.has(extension) || EDITABLE_TEXT_BASENAMES.has(baseName)
}
