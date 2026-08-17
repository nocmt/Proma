/**
 * 工具分类规则 — Agent 权限系统
 *
 * 定义安全工具白名单、安全 Bash 命令模式和危险命令列表。
 * 用于智能模式下的自动允许/询问判断。
 */

/** 始终安全的工具（免询问） */
export const SAFE_TOOLS: readonly string[] = [
  'Read',            // 文件读取
  'Glob',            // 文件名搜索
  'Grep',            // 内容搜索
  'WebSearch',       // 网络搜索
  'WebFetch',        // 网页获取
  // Pi 受管浏览器：网页隔离、下载与弹窗策略已在主进程处理，网页权限默认拒绝。
  'BrowserObserve',
  // 浏览器导航、点击、填写和按键会改变外部状态，必须经过权限策略。
  'BrowserScreenshot',
  'BrowserListTabs',
  'BrowserNewTab',
  'BrowserSelectTab',
  'BrowserCloseTab',
  'BrowserPreviewOpen',
  'TodoRead',        // Todo 列表读取

  'TaskOutput',      // 后台任务输出
  // 注意：AskUserQuestion 不在此列表 — 由 canUseTool 拦截并展示交互式 UI
]

/** 安全的 Bash 命令模式（只读操作） */
export const SAFE_BASH_PATTERNS: readonly RegExp[] = [
  /^git\s+(status|log|diff|show|branch|remote|tag)\b/,
  /^ls\b/,
  /^head\b/,
  /^tail\b/,
  /^grep\b/,
  /^rg\b/,
  /^which\b/,
  /^pwd$/,
  /^env$/,
  /^whoami$/,
  /^uname\b/,
  /^tree\b/,
  /^wc\b/,
  /^file\b/,
  /^stat\b/,
  /^du\b/,
  /^df\b/,
  /^node\s+--version$/,
  /^bun\s+--version$/,
  /^npm\s+(list|ls|view|info|outdated)\b/,
  /^bun\s+(pm\s+ls)\b/,
  // 注意：cat/echo/find 不在此列表中
  // - cat 可读取敏感文件（~/.ssh/id_rsa 等）
  // - echo 可通过重定向写入文件
  // - find 的 -exec/-delete 可执行任意命令/删除文件
]

/** 危险命令前缀（需特别标记⚠️） */
export const DANGEROUS_COMMANDS: readonly string[] = [
  'rm', 'rmdir',
  'sudo', 'su',
  'chmod', 'chown',
  'mv',
  'dd',
  'kill', 'killall', 'pkill',
  'git push', 'git reset', 'git rebase', 'git checkout',
  'git clean', 'git branch -D', 'git branch -d',
  'npm publish',
  'curl', 'wget',
  'ssh', 'scp',
  'docker', 'kubectl', 'terraform', 'aws', 'gcloud',
]

/** 不应通过普通“始终允许”绕过的 Shell 结构。 */
export const HARD_BLOCKED_COMMAND_PATTERNS: readonly RegExp[] = [
  /(?:^|\s)(?:bash|sh|zsh|fish|node|python(?:3)?|ruby|perl|php)\s+(?:-c|-e|--eval)\b/i,
  /(?:^|\s)(?:eval|exec)\s/i,
  /(?:^|\s)(?:curl|wget)\b[^\n]*\|\s*(?:bash|sh|zsh|fish)/i,
  /(?:^|\s)base64\s+(?:-d|--decode)\b[^\n]*\|/i,
  /(?:^|\s)rm\s+(?:-[^\n]*f[^\n]*\s+)?(?:\/|~|\$HOME|\$USERPROFILE)(?:\s|$)/i,
]

/**
 * 检测 Bash 命令是否包含危险结构
 *
 * 检测管道、输出重定向、exec 子命令等危险模式。
 * MVP 阶段使用简单字符串检测，后续可升级为 shell AST 解析。
 */
export function hasDangerousStructure(command: string): boolean {
  // 管道操作
  if (/[|]/.test(command)) return true
  // 输出重定向
  if (/>{1,2}/.test(command)) return true
  // find -exec / -delete（可执行任意命令/删除文件）
  if (/\b-exec\b/.test(command) || /\b-delete\b/.test(command)) return true
  // 命令链接操作符（&&、;）
  if (/[;&]/.test(command)) return true
  // 子 shell / 命令替换（$(...) 和反引号）
  if (/\$\(/.test(command) || /`/.test(command)) return true
  return false
}

/**
 * 判断 Bash 命令是否匹配安全模式
 */
export function isSafeBashCommand(command: string): boolean {
  const trimmed = command.trim()
  if (hasDangerousStructure(trimmed)) return false
  return SAFE_BASH_PATTERNS.some((pattern) => pattern.test(trimmed))
}

/**
 * 判断命令是否为危险命令
 */
export function isDangerousCommand(command: string): boolean {
  const trimmed = command.trim().toLowerCase()
  return DANGEROUS_COMMANDS.some((dc) => trimmed.startsWith(dc.toLowerCase()))
}

/** 判断命令是否命中不可由普通白名单绕过的硬阻断规则。 */
export function isHardBlockedCommand(command: string): boolean {
  const trimmed = command.trim()
  return HARD_BLOCKED_COMMAND_PATTERNS.some((pattern) => pattern.test(trimmed))
}

/** 规范化路径，供权限边界比较使用。 */
export function normalizePermissionPath(value: string): string {
  return value.trim().replaceAll('\\', '/').replace(/\/+/g, '/').replace(/\/$/, '').toLowerCase()
}

/** 判断路径是否位于授权根目录中。 */
export function isPathWithinRoots(value: string, roots: readonly string[]): boolean {
  const path = normalizePermissionPath(value)
  return roots.some((root) => {
    const normalizedRoot = normalizePermissionPath(root)
    return path === normalizedRoot || path.startsWith(`${normalizedRoot}/`)
  })
}

/** 敏感目录/凭据文件不允许通过“始终授权”放行。 */
export function isSensitivePermissionPath(value: string): boolean {
  const path = normalizePermissionPath(value)
  return /(^|\/)\.ssh(?:\/|$)/.test(path)
    || /(^|\/)\.gnupg(?:\/|$)/.test(path)
    || /(^|\/)(?:\.env(?:\..*)?|credentials?|secrets?)(?:$|\/)/.test(path)
    || /(?:id_rsa|id_ed25519|private_key|token|password|passwd|\.pem|\.p12|\.key)$/.test(path)
}
