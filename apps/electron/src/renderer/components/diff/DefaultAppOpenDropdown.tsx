/** 预览面板的文件打开方式菜单。 */
import * as React from 'react'
import { ChevronDown, ExternalLink, FolderOpen, Terminal } from 'lucide-react'
import type { FileAccessOptions } from '@proma/shared'
import { useDefaultAppForFile } from '@/hooks/useDefaultAppForFile'
import { cn } from '@/lib/utils'

interface Props { filePath: string; access?: FileAccessOptions; className?: string }

export function DefaultAppOpenDropdown({ filePath, access, className }: Props): React.ReactElement {
  const info = useDefaultAppForFile(filePath, access)
  const [open, setOpen] = React.useState(false)
  const [editors, setEditors] = React.useState<import('@proma/shared').EditorApp[]>([])
  const rootRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    let cancelled = false
    window.electronAPI.scanEditors().then((value) => { if (!cancelled) setEditors(value) }).catch(() => undefined)
    return () => { cancelled = true }
  }, [])
  React.useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent): void => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close, true)
    return () => document.removeEventListener('mousedown', close, true)
  }, [open])
  const directory = filePath.slice(0, Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')))
  const invoke = (appName?: string, targetPath = filePath): void => {
    setOpen(false)
    void window.electronAPI.systemOpenFile(targetPath, appName, access)
  }
  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <button type="button" aria-label="选择打开方式" title={info ? `用 ${info.name} 打开` : '选择打开方式'} onClick={() => setOpen((value) => !value)} className="flex h-6 max-w-[140px] items-center gap-1 rounded px-1.5 text-[11px] text-muted-foreground hover:bg-muted/50 hover:text-foreground">
        {info ? <img src={info.iconDataUrl} alt="" className="size-4" /> : <ExternalLink className="size-4" />}
        <span className="truncate">{info?.name ?? '系统默认应用'}</span><ChevronDown className={cn('size-3', open && 'rotate-180')} />
      </button>
      {open && <div className="absolute right-0 top-full z-50 mt-1 min-w-[190px] rounded-md border border-border bg-popover p-1 shadow-md">
        <MenuItem icon={<ExternalLink className="size-3.5" />} onClick={() => invoke()}>用系统默认应用打开</MenuItem>
        <MenuItem icon={<FolderOpen className="size-3.5" />} onClick={() => { setOpen(false); void window.electronAPI.showInFolder(filePath, access) }}>在文件夹中显示</MenuItem>
        {directory && <MenuItem icon={<Terminal className="size-3.5" />} onClick={() => invoke('Terminal', directory)}>在终端中打开</MenuItem>}
        {editors.length > 0 && <div className="my-1 h-px bg-border" />}
        {editors.map((editor) => <MenuItem key={editor.path} onClick={() => invoke(editor.name)}>{`用 ${editor.name} 打开`}</MenuItem>)}
      </div>}
    </div>
  )
}

function MenuItem({ icon, children, onClick }: { icon?: React.ReactNode; children: React.ReactNode; onClick: () => void }): React.ReactElement {
  return <button type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-accent">{icon}<span className="truncate">{children}</span></button>
}
