import * as React from 'react'
import { Check, Download, FolderOpen, Loader2, Minus, Plus, RefreshCw, RotateCcw, Sparkles } from 'lucide-react'
import type { GitChangeEntry, GitManagementStatus, GitRepositoryCandidate } from '@proma/shared'
import { useAtomValue } from 'jotai'
import { agentSessionsAtom, agentWorkspacesAtom, currentAgentWorkspaceIdAtom, workspaceAttachedDirectoriesMapAtom } from '@/atoms/agent-atoms'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export interface GitManagementPanelProps {
  sessionId: string
  onFileClick: (filePath: string, isUntracked: boolean, gitRoot?: string) => void
}

interface RepositoryFolderProps {
  repository: GitRepositoryCandidate
  status: GitManagementStatus | undefined
  sessionId: string
  message: string
  busy: boolean
  generatingMessage: boolean
  onMessageChange: (message: string) => void
  onGenerateMessage: () => void
  onRun: (action: () => Promise<{ ok: boolean; message: string }>) => void
  onFileClick: GitManagementPanelProps['onFileClick']
}

export function GitManagementPanel({ onFileClick, sessionId }: GitManagementPanelProps): React.ReactElement {
  const workspaces = useAtomValue(agentWorkspacesAtom)
  const sessions = useAtomValue(agentSessionsAtom)
  const workspaceId = useAtomValue(currentAgentWorkspaceIdAtom)
  const session = sessions.find((item) => item.id === sessionId)
  const workspace = workspaces.find((item) => item.id === (session?.workspaceId ?? workspaceId))
  const workspaceAttachedDirectories = useAtomValue(workspaceAttachedDirectoriesMapAtom)
  const candidatePaths = React.useMemo(
    () => [
      ...(workspace?.projectRootPath ? [workspace.projectRootPath] : []),
      ...(workspace ? (workspaceAttachedDirectories.get(workspace.id) ?? []) : []),
      ...(session?.attachedDirectories ?? []),
      ...(session?.activeWorktree?.path ? [session.activeWorktree.path] : []),
    ],
    [session?.activeWorktree?.path, session?.attachedDirectories, workspace?.id, workspace?.projectRootPath, workspaceAttachedDirectories],
  )
  const [repositories, setRepositories] = React.useState<GitRepositoryCandidate[]>([])
  const [statuses, setStatuses] = React.useState<Map<string, GitManagementStatus>>(new Map())
  const [message, setMessage] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [generatingMessage, setGeneratingMessage] = React.useState(false)
  const [openGroups, setOpenGroups] = React.useState<Set<string>>(new Set())

  const refresh = React.useCallback(async (): Promise<void> => {
    const nextRepositories = await window.electronAPI.listManagedGitRepositories(sessionId)
    const nextStatuses = new Map<string, GitManagementStatus>()
    await Promise.all(nextRepositories.filter((item) => item.isGitRepo).map(async (item) => {
      nextStatuses.set(item.path, await window.electronAPI.getGitManagementStatus(item.path))
    }))
    setRepositories(nextRepositories)
    setStatuses(nextStatuses)
    setOpenGroups((previous) => previous.size === 0
      ? new Set(nextRepositories.map((item) => item.path))
      : new Set(nextRepositories.map((item) => item.path).filter((path) => previous.has(path))))
  }, [sessionId])

  React.useEffect(() => { void refresh() }, [refresh])

  const run = React.useCallback(async (action: () => Promise<{ ok: boolean; message: string }>): Promise<void> => {
    setBusy(true)
    try {
      const result = await action()
      if (!result.ok) window.alert(result.message)
      else await refresh()
    } finally {
      setBusy(false)
    }
  }, [refresh])

  const toggleGroup = (path: string): void => {
    setOpenGroups((previous) => {
      const next = new Set(previous)
      if (next.has(path)) next.delete(path)
      else next.add(path)
      return next
    })
  }

  if (candidatePaths.length === 0 || repositories.length === 0) {
    return <div className="flex flex-1 items-center justify-center px-4 text-center text-xs text-muted-foreground">当前会话没有可管理的项目目录</div>
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        <div className="space-y-2">
          {repositories.map((repository) => (
            <RepositoryFolder
              key={repository.path}
              repository={repository}
              status={statuses.get(repository.path)}
              sessionId={sessionId}
              message={message}
              busy={busy}
              generatingMessage={generatingMessage}
              onMessageChange={setMessage}
              onGenerateMessage={() => {
                const status = statuses.get(repository.path)
                const changes = status ? [...status.unstaged, ...status.untracked] : []
                if (!status || (!status.staged.length && !changes.length) || busy || generatingMessage) return
                setGeneratingMessage(true)
                void window.electronAPI.generateGitCommitMessage({ sessionId, repoPath: repository.path }).then((result) => {
                  if (result.ok) setMessage(result.message)
                  else window.alert(result.message)
                }).finally(() => setGeneratingMessage(false))
              }}
              onRun={(action) => { void run(action) }}
              onFileClick={onFileClick}
            />
          ))}
        </div>
      </div>
      <div className="flex justify-end border-t border-border/60 px-2 py-1">
        <Button size="icon" variant="ghost" className="size-7" onClick={() => void refresh()} disabled={busy} aria-label="刷新仓库状态" title="刷新仓库状态"><RefreshCw className="size-3.5" /></Button>
      </div>
    </div>
  )
}

function RepositoryFolder({ repository, status, sessionId, message, busy, generatingMessage, onMessageChange, onGenerateMessage, onRun, onFileClick }: RepositoryFolderProps): React.ReactElement {
  const [open, setOpen] = React.useState(true)
  const [stagedOpen, setStagedOpen] = React.useState(true)
  const [changesOpen, setChangesOpen] = React.useState(true)
  const allChanges = status ? [...status.unstaged, ...status.untracked] : []
  const gitRoot = status?.gitRoot ?? repository.path

  return (
    <section className="overflow-hidden rounded-lg border border-border/70 bg-card/20 shadow-sm">
      <button type="button" className="flex w-full items-center gap-2 border-b border-border/60 px-2.5 py-2 text-left text-xs font-semibold hover:bg-muted/40" onClick={() => setOpen((value) => !value)}>
        <FolderOpen className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate">{repository.displayName}</span>
        <span className="text-[10px] font-normal text-muted-foreground">{repository.isGitRepo ? `${allChanges.length + (status?.staged.length ?? 0)} 项` : '未初始化'}</span>
      </button>
      {open && (repository.isGitRepo && status ? (
        <div className="space-y-1 p-1.5">
          <div className="rounded-md border border-border/60 bg-background/30 p-1.5">
            <div className="relative">
              <Input value={message} onChange={(event) => onMessageChange(event.target.value)} placeholder="提交信息" className="h-8 pr-9 text-xs" />
              <Button type="button" size="icon" variant="ghost" className="absolute right-0.5 top-1/2 size-7 -translate-y-1/2" title="AI 生成提交信息" aria-label="AI 生成提交信息" onClick={onGenerateMessage} disabled={busy || generatingMessage || (!status.staged.length && !allChanges.length)}>
                {generatingMessage ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}
              </Button>
            </div>
            <div className="mt-1.5 flex items-center gap-1">
              <Button size="sm" className="h-7 flex-1 text-xs" disabled={busy || !message.trim() || status.staged.length === 0} onClick={() => onRun(async () => { const result = await window.electronAPI.commitGit({ repoPath: repository.path, message }); if (result.ok) onMessageChange(''); return result })}><Check className="mr-1 size-3.5" />提交</Button>
              <Button size="sm" variant="outline" className="h-7 text-xs" disabled={busy} onClick={() => onRun(() => window.electronAPI.pullGit({ repoPath: repository.path }))}><Download className="mr-1 size-3.5" />拉取</Button>
            </div>
          </div>
          <GitGroup title={`暂存的更改 (${status.staged.length})`} open={stagedOpen} onOpenChange={setStagedOpen} action={<Button type="button" size="icon" variant="ghost" className="size-6" title="取消全部暂存" onClick={(event) => { event.stopPropagation(); onRun(() => window.electronAPI.unstageGitFiles({ repoPath: repository.path, filePaths: status.staged.map((file) => file.filePath) })) }} disabled={busy || status.staged.length === 0}><Minus className="size-3.5" /></Button>}>
            {status.staged.length === 0 ? <EmptyGroup text="暂无暂存文件" /> : status.staged.map((file) => <GitFileRow key={`staged-${repository.path}-${file.filePath}`} file={file} onClick={() => onFileClick(file.filePath, false, gitRoot)} action={<Button size="icon" variant="ghost" className="size-6" title="取消暂存" onClick={(event) => { event.stopPropagation(); onRun(() => window.electronAPI.unstageGitFiles({ repoPath: repository.path, filePaths: [file.filePath] })) }}><Minus className="size-3" /></Button>} />)}
          </GitGroup>
          <GitGroup title={`已变更 (${allChanges.length})`} open={changesOpen} onOpenChange={setChangesOpen} action={<Button type="button" size="icon" variant="ghost" className="size-6" title="全部暂存" onClick={(event) => { event.stopPropagation(); onRun(() => window.electronAPI.stageGitFiles({ repoPath: repository.path, filePaths: allChanges.map((file) => file.filePath) })) }} disabled={busy || allChanges.length === 0}><Plus className="size-3.5" /></Button>}>
            {allChanges.length === 0 ? <EmptyGroup text="工作区干净" /> : allChanges.map((file) => <GitFileRow key={`change-${repository.path}-${file.filePath}`} file={file} onClick={() => onFileClick(file.filePath, file.status === 'untracked', gitRoot)} action={<span className="flex items-center gap-0.5"><Button size="icon" variant="ghost" className="size-6" title="加入暂存" onClick={(event) => { event.stopPropagation(); onRun(() => window.electronAPI.stageGitFiles({ repoPath: repository.path, filePaths: [file.filePath] })) }}><Plus className="size-3" /></Button>{file.status === 'untracked' && <Button size="icon" variant="ghost" className="size-6" title="添加到 .gitignore" onClick={(event) => { event.stopPropagation(); onRun(() => window.electronAPI.addToGitignore({ repoPath: repository.path, filePath: file.filePath, sessionId })) }}><FolderOpen className="size-3" /></Button>}{file.status !== 'untracked' && <Button size="icon" variant="ghost" className="size-6 text-muted-foreground hover:text-destructive" title="还原" onClick={(event) => { event.stopPropagation(); onRun(async () => { await window.electronAPI.revertFile({ dirPath: repository.path, filePath: file.filePath, gitRoot, sessionId }); return { ok: true, message: '已还原' } }) }}><RotateCcw className="size-3" /></Button>}</span>} />)}
          </GitGroup>
        </div>
      ) : <div className="flex items-center justify-between gap-2 px-3 py-3 text-xs text-muted-foreground"><span>该目录尚未初始化 Git</span><Button size="sm" variant="outline" onClick={() => onRun(() => window.electronAPI.initGitRepository({ repoPath: repository.path, sessionId }))}>初始化仓库</Button></div>)}
    </section>
  )
}

function GitGroup({ title, open, onOpenChange, action, children }: { title: string; open: boolean; onOpenChange: (open: boolean) => void; action?: React.ReactNode; children: React.ReactNode }): React.ReactElement {
  return <section className="rounded-md border border-border/50 bg-background/20"><div className="flex items-center"><button type="button" className="flex min-w-0 flex-1 items-center gap-1 px-2 py-1.5 text-left text-xs font-medium hover:bg-muted/30" onClick={() => onOpenChange(!open)}><FolderOpen className="size-3 text-muted-foreground" />{title}</button>{action && <div className="mr-1">{action}</div>}</div>{open && <div className="pb-1">{children}</div>}</section>
}

function GitFileRow({ file, onClick, action }: { file: GitChangeEntry; onClick: () => void; action: React.ReactNode }): React.ReactElement {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick() }
  }
  return <div role="button" tabIndex={0} className="group flex w-full items-center gap-1 px-2 py-1 text-left text-xs hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary" onClick={onClick} onKeyDown={handleKeyDown}><span className={cn('w-4 text-center font-semibold', file.status === 'deleted' ? 'text-destructive' : file.status === 'untracked' || file.status === 'added' ? 'text-emerald-500' : 'text-amber-500')}>{file.status === 'deleted' ? 'D' : file.status === 'untracked' || file.status === 'added' ? 'A' : 'M'}</span><span className="min-w-0 flex-1 truncate font-mono">{file.filePath}</span><span className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" onClick={(event) => event.stopPropagation()}>{action}</span></div>
}

function EmptyGroup({ text }: { text: string }): React.ReactElement { return <div className="px-3 py-3 text-xs text-muted-foreground">{text}</div> }
