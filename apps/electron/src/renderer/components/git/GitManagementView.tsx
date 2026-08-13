import * as React from 'react'
import { Check, GitBranch, RefreshCw, Upload, Plus, Minus, RotateCcw, FolderOpen, Sparkles, Loader2 } from 'lucide-react'
import type { GitChangeEntry, GitManagementStatus } from '@proma/shared'
import { useAtomValue } from 'jotai'
import { agentWorkspacesAtom, currentAgentWorkspaceIdAtom, agentSessionsAtom } from '@/atoms/agent-atoms'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export function GitManagementView(): React.ReactElement {
  const workspaces = useAtomValue(agentWorkspacesAtom)
  const workspaceId = useAtomValue(currentAgentWorkspaceIdAtom)
  const repoPath = workspaces.find((workspace) => workspace.id === workspaceId)?.projectRootPath ?? ''
  const [status, setStatus] = React.useState<GitManagementStatus | null>(null)
  const [message, setMessage] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const refresh = React.useCallback(async (): Promise<void> => { if (repoPath) setStatus(await window.electronAPI.getGitManagementStatus(repoPath)); else setStatus(null) }, [repoPath])
  React.useEffect(() => { void refresh() }, [refresh])
  const run = React.useCallback(async (action: () => Promise<{ ok: boolean; message: string }>): Promise<void> => { setBusy(true); try { const result = await action(); if (!result.ok) window.alert(result.message); else { setSelected(new Set()); await refresh() } } finally { setBusy(false) } }, [refresh])
  const toggle = (filePath: string): void => setSelected((previous) => { const next = new Set(previous); if (next.has(filePath)) next.delete(filePath); else next.add(filePath); return next })
  const allUnstaged = [...(status?.unstaged ?? []), ...(status?.untracked ?? [])]
  if (!repoPath) return <EmptyGitState text="当前项目没有可用的本地项目目录" />
  if (!status?.isGitRepo) return <EmptyGitState text="当前项目不是 Git 仓库" />
  const stagedSelection = status.staged.filter((file) => selected.has(file.filePath)).map((file) => file.filePath)
  const unstagedSelection = allUnstaged.filter((file) => selected.has(file.filePath)).map((file) => file.filePath)
  return <div className="flex h-full min-h-0 flex-col overflow-hidden bg-content-area"><div className="flex items-center gap-3 border-b border-border/60 px-6 py-4"><GitBranch className="size-5 text-primary" /><div className="min-w-0 flex-1"><h2 className="text-base font-semibold">源代码管理</h2><p className="truncate text-xs text-muted-foreground">{status.branch ?? '未命名分支'} · {status.gitRoot}</p></div><Button size="icon" variant="ghost" onClick={() => void refresh()} disabled={busy} aria-label="刷新"><RefreshCw className="size-4" /></Button><Button size="sm" variant="outline" onClick={() => void run(() => window.electronAPI.pushGit({ repoPath }))} disabled={busy || status.ahead === 0}><Upload className="mr-1.5 size-4" />发布</Button></div><div className="min-h-0 flex-1 overflow-y-auto p-6"><div className="mx-auto max-w-4xl space-y-6"><GitSection title={`暂存的更改 ${status.staged.length}`} empty="暂无暂存文件" files={status.staged} selected={selected} onToggle={toggle} action={<Button size="sm" variant="ghost" disabled={busy || status.staged.length === 0} onClick={() => void run(() => window.electronAPI.unstageGitFiles({ repoPath, filePaths: stagedSelection.length > 0 ? stagedSelection : status.staged.map((file) => file.filePath) }))}><Minus className="mr-1 size-3.5" />{stagedSelection.length > 0 ? '取消选中暂存' : '全部取消暂存'}</Button>} /><GitSection title={`当前更改 ${allUnstaged.length}`} empty="工作区干净" files={allUnstaged} selected={selected} onToggle={toggle} action={<Button size="sm" variant="ghost" disabled={busy || allUnstaged.length === 0} onClick={() => void run(() => window.electronAPI.stageGitFiles({ repoPath, filePaths: unstagedSelection.length > 0 ? unstagedSelection : allUnstaged.map((file) => file.filePath) }))}><Plus className="mr-1 size-3.5" />{unstagedSelection.length > 0 ? '暂存选中' : '全部暂存'}</Button>} /><section className="rounded-xl border border-border/60 bg-card/30 p-4"><h3 className="mb-3 text-sm font-semibold">提交</h3><div className="flex gap-2"><Input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="提交信息" /><Button onClick={() => void run(async () => { const result = await window.electronAPI.commitGit({ repoPath, message }); if (result.ok) setMessage(''); return result })} disabled={busy || !message.trim() || status.staged.length === 0}><Check className="mr-1.5 size-4" />提交</Button></div><p className="mt-2 text-xs text-muted-foreground">仅提交已暂存文件</p></section></div></div></div>
}

export interface GitManagementPanelProps {
  sessionId: string
  onFileClick: (filePath: string, isUntracked: boolean, gitRoot?: string) => void
}

export function GitManagementPanel({ onFileClick, sessionId }: GitManagementPanelProps): React.ReactElement {
  const workspaces = useAtomValue(agentWorkspacesAtom)
  const sessions = useAtomValue(agentSessionsAtom)
  const workspaceId = useAtomValue(currentAgentWorkspaceIdAtom)
  const sessionWorkspaceId = sessions.find((session) => session.id === sessionId)?.workspaceId
  const repoPath = workspaces.find((workspace) => workspace.id === (sessionWorkspaceId ?? workspaceId))?.projectRootPath ?? ''
  const [status, setStatus] = React.useState<GitManagementStatus | null>(null)
  const [message, setMessage] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [generatingMessage, setGeneratingMessage] = React.useState(false)
  const [stagedOpen, setStagedOpen] = React.useState(true)
  const [changesOpen, setChangesOpen] = React.useState(true)
  const refresh = React.useCallback(async (): Promise<void> => { if (repoPath) setStatus(await window.electronAPI.getGitManagementStatus(repoPath)) }, [repoPath])
  React.useEffect(() => { void refresh() }, [refresh])
  const run = React.useCallback(async (action: () => Promise<{ ok: boolean; message: string }>): Promise<void> => { setBusy(true); try { const result = await action(); if (!result.ok) window.alert(result.message); else await refresh() } finally { setBusy(false) } }, [refresh])
  if (!repoPath || !status?.isGitRepo) return <div className="flex flex-1 items-center justify-center px-4 text-center text-xs text-muted-foreground">{repoPath ? '当前项目不是 Git 仓库' : '当前项目没有本地目录'}</div>
  const gitRoot = status.gitRoot ?? repoPath
  const allChanges = [...status.unstaged, ...status.untracked]
  const generateMessage = async (): Promise<void> => {
    if (busy || generatingMessage || (!status.staged.length && !allChanges.length)) return
    setGeneratingMessage(true)
    try {
      const result = await window.electronAPI.generateGitCommitMessage({ sessionId, repoPath })
      if (result.ok) setMessage(result.message)
      else window.alert(result.message)
    } finally {
      setGeneratingMessage(false)
    }
  }
  const stageAll = () => void run(() => window.electronAPI.stageGitFiles({ repoPath, filePaths: allChanges.map((file) => file.filePath) }))
  const unstageAll = () => void run(() => window.electronAPI.unstageGitFiles({ repoPath, filePaths: status.staged.map((file) => file.filePath) }))
  return <div className="flex min-h-0 flex-1 flex-col overflow-hidden"><div className="border-b border-border/70 p-2"><div className="relative"><Input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="提交信息（⌘/Ctrl+Enter 提交）" className="pr-9" onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void run(async () => { const result = await window.electronAPI.commitGit({ repoPath, message }); if (result.ok) setMessage(''); return result }) }} /><Button type="button" size="icon" variant="ghost" className="absolute right-1 top-1/2 size-7 -translate-y-1/2" title="AI 生成提交信息" aria-label="AI 生成提交信息" onClick={() => void generateMessage()} disabled={busy || generatingMessage || (!status.staged.length && !allChanges.length)}>{generatingMessage ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />}</Button></div><div className="mt-2 flex items-center gap-1"><Button size="sm" className="h-7 flex-1" onClick={() => void run(async () => { const result = await window.electronAPI.commitGit({ repoPath, message }); if (result.ok) setMessage(''); return result })} disabled={busy || !message.trim() || status.staged.length === 0}><Check className="mr-1 size-3.5" />提交</Button><Button size="sm" variant="outline" className="h-7" onClick={() => void run(() => window.electronAPI.pushGit({ repoPath }))} disabled={busy || status.ahead === 0}><Upload className="mr-1 size-3.5" />发布</Button><Button size="icon" variant="ghost" className="size-7" onClick={() => void refresh()} disabled={busy} aria-label="刷新"><RefreshCw className="size-3.5" /></Button></div></div><div className="min-h-0 flex-1 overflow-y-auto"><GitGroup title={`暂存的更改 (${status.staged.length})`} open={stagedOpen} onOpenChange={setStagedOpen} action={<Button type="button" size="icon" variant="ghost" className="size-6" title="取消全部暂存" aria-label="取消全部暂存" onClick={(event) => { event.stopPropagation(); unstageAll() }} disabled={busy || status.staged.length === 0}><Minus className="size-3.5" /></Button>}>{status.staged.length === 0 ? <EmptyGroup text="暂无暂存文件" /> : status.staged.map((file) => <GitFileRow key={`staged-${file.filePath}`} file={file} onClick={() => onFileClick(file.filePath, false, gitRoot)} action={<Button size="icon" variant="ghost" className="size-6" title="取消暂存" onClick={(event) => { event.stopPropagation(); void run(() => window.electronAPI.unstageGitFiles({ repoPath, filePaths: [file.filePath] })) }}><Minus className="size-3" /></Button>} />)}</GitGroup><GitGroup title={`更改 (${allChanges.length})`} open={changesOpen} onOpenChange={setChangesOpen} action={<Button type="button" size="icon" variant="ghost" className="size-6" title="全部暂存" aria-label="全部暂存" onClick={(event) => { event.stopPropagation(); stageAll() }} disabled={busy || allChanges.length === 0}><Plus className="size-3.5" /></Button>}>{allChanges.length === 0 ? <EmptyGroup text="工作区干净" /> : allChanges.map((file) => <GitFileRow key={`change-${file.filePath}`} file={file} onClick={() => onFileClick(file.filePath, file.status === 'untracked', gitRoot)} action={<span className="flex items-center gap-0.5"><Button size="icon" variant="ghost" className="size-6" title="加入暂存" onClick={(event) => { event.stopPropagation(); void run(() => window.electronAPI.stageGitFiles({ repoPath, filePaths: [file.filePath] })) }}><Plus className="size-3" /></Button>{file.status !== 'untracked' && <Button size="icon" variant="ghost" className="size-6 text-muted-foreground hover:text-destructive" title="还原" onClick={(event) => { event.stopPropagation(); void run(async () => { await window.electronAPI.revertFile({ dirPath: repoPath, filePath: file.filePath, gitRoot, sessionId }); return { ok: true, message: '已还原' } }) }}><RotateCcw className="size-3" /></Button>}</span>} />)}</GitGroup></div></div>
}

function GitGroup({ title, open, onOpenChange, action, children }: { title: string; open: boolean; onOpenChange: (open: boolean) => void; action?: React.ReactNode; children: React.ReactNode }): React.ReactElement { return <section className="border-b border-border/60"><div className="flex items-center"><button type="button" className="flex min-w-0 flex-1 items-center gap-1 px-2 py-2 text-left text-xs font-semibold hover:bg-muted/40" onClick={() => onOpenChange(!open)}><FolderOpen className="size-3.5 text-muted-foreground" />{title}</button>{action && <div className="mr-1">{action}</div>}</div>{open && <div className="pb-1">{children}</div>}</section> }
function GitFileRow({ file, onClick, action }: { file: GitChangeEntry; onClick: () => void; action: React.ReactNode }): React.ReactElement { return <button type="button" className="group flex w-full items-center gap-1 px-2 py-1 text-left text-xs hover:bg-muted/50" onClick={onClick}><span className={cn('w-4 text-center font-semibold', file.status === 'deleted' ? 'text-destructive' : file.status === 'untracked' || file.status === 'added' ? 'text-emerald-500' : 'text-amber-500')}>{file.status === 'deleted' ? 'D' : file.status === 'untracked' || file.status === 'added' ? 'A' : 'M'}</span><span className="min-w-0 flex-1 truncate font-mono">{file.filePath}</span><span className="opacity-0 group-hover:opacity-100">{action}</span></button> }
function EmptyGroup({ text }: { text: string }): React.ReactElement { return <div className="px-3 py-3 text-xs text-muted-foreground">{text}</div> }
function GitSection({ title, empty, files, selected, onToggle, action }: { title: string; empty: string; files: GitChangeEntry[]; selected: Set<string>; onToggle: (path: string) => void; action: React.ReactNode }): React.ReactElement { return <section className="rounded-xl border border-border/60 bg-card/30 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">{title}</h3>{action}</div>{files.length === 0 ? <div className="rounded-lg border border-dashed border-border/60 px-3 py-5 text-center text-xs text-muted-foreground">{empty}</div> : files.map((file) => <label key={file.filePath} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted/50"><input type="checkbox" checked={selected.has(file.filePath)} onChange={() => onToggle(file.filePath)} /><span className={cn('w-5 text-center text-[11px] font-semibold', file.status === 'deleted' ? 'text-destructive' : file.status === 'added' || file.status === 'untracked' ? 'text-emerald-500' : 'text-amber-500')}>{file.status === 'deleted' ? 'D' : file.status === 'added' || file.status === 'untracked' ? 'A' : 'M'}</span><span className="truncate font-mono text-xs">{file.filePath}</span></label>)}</section> }
function EmptyGitState({ text }: { text: string }): React.ReactElement { return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">{text}</div> }
