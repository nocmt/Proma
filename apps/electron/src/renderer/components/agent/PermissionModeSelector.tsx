/**
 * PermissionModeSelector — Agent 权限模式切换器
 *
 * 集成在 AgentHeader 中，紧凑的双模式切换按钮。
 * 支持循环切换和工作区级别的持久化。
 * 每个会话独立维护自己的权限模式。
 */

import * as React from 'react'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { Zap, Map as MapIcon, Hand, ShieldCheck, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { agentPermissionModeMapAtom, agentDefaultPermissionModeAtom, sessionPersistedPermissionModeAtom, sessionExistsAtom, agentPlanModeSessionsAtom } from '@/atoms/agent-atoms'
import type { PromaPermissionMode } from '@proma/shared'
import { PROMA_PERMISSION_MODE_CONFIG, PROMA_PERMISSION_MODE_ORDER } from '@proma/shared'
import { getDisplayedPermissionMode, updatePlanModeSessionSet } from '@/lib/agent-plan-mode'
import { inputToolbarButtonClass } from '@/components/ai-elements/input-toolbar-styles'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const MODE_ICONS: Record<PromaPermissionMode, React.ComponentType<{ className?: string }>> = {
  default: Hand,
  auto: ShieldCheck,
  bypassPermissions: Zap,
  plan: MapIcon,
}

interface PermissionModeSelectorProps {
  sessionId: string
}

export function PermissionModeSelector({ sessionId }: PermissionModeSelectorProps): React.ReactElement | null {
  const [modeMap, setModeMap] = useAtom(agentPermissionModeMapAtom)
  const setPlanModeSessions = useSetAtom(agentPlanModeSessionsAtom)
  const planModeSessions = useAtomValue(agentPlanModeSessionsAtom)
  const defaultMode = useAtomValue(agentDefaultPermissionModeAtom)
  const persistedSessionMode = useAtomValue(sessionPersistedPermissionModeAtom(sessionId))
  const mode = modeMap.get(sessionId) ?? persistedSessionMode ?? defaultMode
  const planModeActive = planModeSessions.has(sessionId)
  const displayMode = getDisplayedPermissionMode(mode, planModeActive)
  const sessionExistsInList = useAtomValue(sessionExistsAtom(sessionId))
  const [open, setOpen] = React.useState(false)
  const closeTimerRef = React.useRef<number | null>(null)

  const cancelClose = React.useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleClose = React.useCallback(() => {
    cancelClose()
    closeTimerRef.current = window.setTimeout(() => setOpen(false), 180)
  }, [cancelClose])

  React.useEffect(() => () => cancelClose(), [cancelClose])

  // 初始化：如果当前 session 不在 Map 中，按以下优先级读回：
  // 1. session meta.permissionMode（每个 tab 独立持久化，重启恢复各自的值）
  // 2. 默认完全自动模式
  // 注意：只写入当前 session，不回写到 agentDefaultPermissionModeAtom，避免跨会话污染。
  React.useEffect(() => {
    if (!sessionExistsInList) return

    setModeMap((prev: Map<string, PromaPermissionMode>) => {
      if (prev.has(sessionId)) return prev
      const next = new Map(prev)
      next.set(sessionId, persistedSessionMode ?? defaultMode)
      return next
    })
  }, [sessionId, persistedSessionMode, sessionExistsInList, defaultMode, setModeMap])

  const selectMode = React.useCallback(async (nextMode: PromaPermissionMode) => {
    const prevMode = mode
    const prevPlanModeActive = planModeActive

    // 乐观更新当前 session 的模式
    setModeMap((prev: Map<string, PromaPermissionMode>) => {
      const next = new Map(prev)
      next.set(sessionId, nextMode)
      return next
    })
    setPlanModeSessions((prev: Set<string>) =>
      updatePlanModeSessionSet(prev, sessionId, nextMode === 'plan')
    )

    // 热切换运行中的当前 session；失败时回滚 modeMap 保持 UI/后端一致
    try {
      await window.electronAPI.updateSessionPermissionMode(sessionId, nextMode)
    } catch (error) {
      console.error('[PermissionModeSelector] 运行中切换权限模式失败，回滚 UI:', error)
      setModeMap((prev: Map<string, PromaPermissionMode>) => {
        const next = new Map(prev)
        next.set(sessionId, prevMode)
        return next
      })
      setPlanModeSessions((prev: Set<string>) =>
        updatePlanModeSessionSet(prev, sessionId, prevPlanModeActive || prevMode === 'plan')
      )
    }
  }, [mode, planModeActive, sessionId, setModeMap, setPlanModeSessions])

  const config = PROMA_PERMISSION_MODE_CONFIG[displayMode]
  const Icon = MODE_ICONS[displayMode]

  return (
    <Popover open={open} onOpenChange={(nextOpen) => { cancelClose(); setOpen(nextOpen) }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={config.label}
          title={`${config.label}：${config.description}`}
          className={inputToolbarButtonClass}
          onMouseEnter={() => { cancelClose(); setOpen(true) }}
          onMouseLeave={scheduleClose}
        >
          <Icon className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-64 p-1"
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <div className="mb-1 border-b border-border/50 px-2 py-1.5">
          <p className="text-xs font-medium text-foreground">权限模式</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">悬浮打开，点击选项立即切换</p>
        </div>
          {PROMA_PERMISSION_MODE_ORDER.map((candidate) => {
            const candidateConfig = PROMA_PERMISSION_MODE_CONFIG[candidate]
            const CandidateIcon = MODE_ICONS[candidate]
            return <button key={candidate} type="button" onClick={() => { void selectMode(candidate); setOpen(false); requestAnimationFrame(() => document.querySelector<HTMLElement>('.ProseMirror')?.focus()) }} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm outline-none transition-colors hover:bg-accent/70 focus-visible:bg-accent/70"><CandidateIcon className="size-4 shrink-0" /><span className="min-w-0 flex-1"><span className="block font-medium">{candidateConfig.label}</span><span className="block text-xs text-muted-foreground">{candidateConfig.description}</span></span>{displayMode === candidate && <Check className="size-4 shrink-0 text-primary" />}</button>
          })}
      </PopoverContent>
    </Popover>
  )
}
