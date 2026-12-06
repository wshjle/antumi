import { useContext, useEffect, useMemo, useState } from 'react'
import { z } from 'zod'
import { artifactDocumentRequest, artifactUrlRequest, isArtifactUrlTool, type ChatItem, type RpcConnection } from '@antumi/protocol'
import { openAddressInBrowser } from '../browser-state'
import { useBrowserSupported, useCore } from '../core-store'
import { canRevealFile, revealFile } from '../desktop-bridge'
import { t } from '../i18n'
import { ChatMarkdown, ChatRoots } from './ChatMarkdown'
import { ChatPaths } from './ChatToolCard'
import { ChatToolIcon } from './ChatToolIcon'
import { ChevronRightIcon, ExternalIcon, RefreshIcon } from './icons'

type ToolItem = Extract<ChatItem, { kind: 'tool' }>

const ArtifactMetadataDisk = z.object({
  summary: z.string().optional(),
  userFacing: z.boolean().optional(),
  requestFeedback: z.boolean().optional()
})

const ArtifactUrlDisk = z.object({
  url: z.string().min(1),
  title: z.string().optional(),
  description: z.string().optional()
})

type DiskSnapshot = {
  key: string
  rpc: RpcConnection
  text: string | null
  metadata: z.infer<typeof ArtifactMetadataDisk> | null
}

function decodeBase64Utf8(base64: string): string {
  const raw = atob(base64)
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return new TextDecoder().decode(bytes)
}

function parseJsonWith<T>(text: string | null, schema: z.ZodType<T>): T | null {
  if (!text) return null
  try {
    const parsed = schema.safeParse(JSON.parse(text))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function safeArtifactHref(raw: string | null): { href: string; host: string; external: boolean } | null {
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return { href: parsed.href, host: parsed.host || parsed.href, external: true }
    }
    if (parsed.protocol === 'file:') {
      return { href: parsed.href, host: decodeURIComponent(parsed.pathname.split('/').filter(Boolean).at(-1) ?? parsed.href), external: false }
    }
    return null
  } catch {
    return null
  }
}

function parentDirectory(path: string | null): string | null {
  if (!path) return null
  const idx = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return idx > 0 ? path.slice(0, idx) : null
}

function headingFromMarkdown(markdown: string | null): string | null {
  if (!markdown) return null
  const match = /^#\s+(.+)$/m.exec(markdown)
  const heading = match?.[1]?.replace(/[*_`~]/g, '').trim()
  return heading || null
}

function useArtifactDisk(conversationId: string, path: string | null, active: boolean, generation: number) {
  const rpc = useCore((state) => state.rpc)
  const key = `${conversationId}:${generation}:${path ?? ''}`
  const [snapshot, setSnapshot] = useState<DiskSnapshot | null>(null)

  useEffect(() => {
    if (!rpc || !path || !active) return
    let canceled = false
    void Promise.all([
      rpc.call('previews.read', { conversationId, path }).catch(() => null),
      rpc.call('previews.read', { conversationId, path: `${path}.metadata.json` }).catch(() => null)
    ]).then(([file, meta]) => {
      if (canceled) return
      const text = file ? decodeBase64Utf8(file.data) : null
      const metadata = parseJsonWith(meta ? decodeBase64Utf8(meta.data) : null, ArtifactMetadataDisk)
      setSnapshot({ key, rpc, text, metadata })
    })
    return () => {
      canceled = true
    }
  }, [active, conversationId, key, path, rpc])

  if (!path || !active) return { loading: false, text: null, metadata: null }
  if (!rpc || snapshot?.rpc !== rpc || snapshot.key !== key) return { loading: true, text: null, metadata: null }
  return { loading: false, text: snapshot.text, metadata: snapshot.metadata }
}

export function ChatArtifactCard({ conversationId, item }: { conversationId: string; item: ToolItem }) {
  return isArtifactUrlTool(item.name)
    ? <ArtifactUrlCard conversationId={conversationId} item={item} />
    : <ArtifactDocumentCard conversationId={conversationId} item={item} />
}

function ArtifactUrlCard({ conversationId, item }: { conversationId: string; item: ToolItem }) {
  const inline = useMemo(() => artifactUrlRequest(item.input, item.title), [item.input, item.title])
  const browsable = useBrowserSupported()
  const [generation, setGeneration] = useState(0)
  const pending = item.status === 'running'
  const disk = useArtifactDisk(conversationId, inline.path, !pending && inline.userFacing !== false, generation)
  const diskUrl = useMemo(() => parseJsonWith(disk.text, ArtifactUrlDisk), [disk.text])

  if (inline.userFacing === false || disk.metadata?.userFacing === false) return null

  const target = safeArtifactHref(diskUrl?.url ?? inline.url)
  if (!target) {
    if (pending || disk.loading) {
      return (
        <div className="chat-preview chat-artifact" data-status={item.status}>
          <div className="chat-preview-head">
            <ChatToolIcon name={item.name} status={item.status} />
            <span className="chat-preview-title">{inline.title ?? t('chatTools.artifactUrl')}</span>
          </div>
          <p className="chat-preview-note muted">{t('ChatArtifactCard.preparing')}</p>
        </div>
      )
    }
    return null
  }

  const title = diskUrl?.title ?? inline.title ?? target.host
  const description = diskUrl?.description ?? inline.description ?? disk.metadata?.summary ?? null

  return (
    <div className="chat-preview chat-artifact chat-artifact-url" data-status={item.status}>
      <div className="chat-preview-head">
        <ChatToolIcon name={item.name} status={item.status} />
        <span className="chat-preview-title">{title}</span>
        <span className="chat-preview-path" title={target.href}>{target.host}</span>
        <span className="chat-preview-actions">
          {inline.path && (
            <button type="button" className="tool-button" aria-label={t('ChatPreviewCard.reload')} data-tooltip={t('ChatPreviewCard.reload')} data-tooltip-side="top-end" onClick={() => setGeneration((n) => n + 1)}>
              <RefreshIcon />
            </button>
          )}
          {browsable && (
            <button type="button" className="link-button" onClick={() => void openAddressInBrowser(target.href, conversationId)}>
              {t('ChatArtifactCard.openInBrowser')}
            </button>
          )}
          {target.external && (
            <a className="link-button chat-artifact-external" href={target.href} target="_blank" rel="noreferrer" title={target.href}>
              <span>{t('ChatArtifactCard.openExternal')}</span>
              <ExternalIcon />
            </a>
          )}
        </span>
      </div>
      {description && <p className="chat-artifact-summary">{description}</p>}
    </div>
  )
}

function ArtifactDocumentCard({ conversationId, item }: { conversationId: string; item: ToolItem }) {
  const inline = useMemo(() => artifactDocumentRequest(item.input, item.title), [item.input, item.title])
  const shorten = useContext(ChatPaths)
  const roots = useContext(ChatRoots)
  const [generation, setGeneration] = useState(0)
  const [toggled, setToggled] = useState<boolean | null>(null)
  const pending = item.status === 'running'
  const disk = useArtifactDisk(conversationId, inline.path, !pending && inline.userFacing !== false, generation)

  if (inline.userFacing === false || disk.metadata?.userFacing === false) return null

  const markdown = disk.text ?? inline.content
  const summary = disk.metadata?.summary ?? inline.summary
  const heading = headingFromMarkdown(markdown)
  const fileName = inline.path ? inline.path.split(/[\\/]/).at(-1) ?? inline.path : null
  const title = heading ?? inline.title ?? fileName ?? t('chatTools.artifactDocument')
  const defaultOpen = !summary && Boolean(markdown && markdown.length <= 1600)
  const open = toggled ?? defaultOpen
  const artifactDir = parentDirectory(inline.path)
  const markdownRoots = useMemo(
    () => (artifactDir && !roots.includes(artifactDir) ? [artifactDir, ...roots] : roots),
    [artifactDir, roots]
  )

  return (
    <div className="chat-preview chat-artifact chat-artifact-doc" data-status={item.status} data-open={open || undefined}>
      <div className="chat-preview-head">
        <button
          type="button"
          className="chat-artifact-toggle"
          aria-expanded={open}
          disabled={!markdown && !pending && !disk.loading}
          onClick={() => setToggled(!open)}
        >
          <span className="chat-tool-chevron" aria-hidden="true"><ChevronRightIcon /></span>
          <ChatToolIcon name={item.name} status={item.status} />
          <span className="chat-preview-title">{title}</span>
        </button>
        {fileName && fileName !== title && <span className="chat-preview-path" title={inline.path ?? undefined}>{shorten(fileName)}</span>}
        <span className="chat-preview-actions">
          {inline.path && (
            <button type="button" className="tool-button" aria-label={t('ChatPreviewCard.reload')} data-tooltip={t('ChatPreviewCard.reload')} data-tooltip-side="top-end" onClick={() => setGeneration((n) => n + 1)}>
              <RefreshIcon />
            </button>
          )}
          {markdown && (
            <button type="button" className="link-button" onClick={() => setToggled(!open)}>
              {t(open ? 'ChatArtifactCard.collapse' : 'ChatArtifactCard.expand')}
            </button>
          )}
          {inline.path && canRevealFile() && (
            <button type="button" className="link-button" onClick={() => void revealFile([inline.path!])}>
              {t('ChatArtifactCard.showFile')}
            </button>
          )}
        </span>
      </div>
      {summary && !open && <p className="chat-artifact-summary">{summary}</p>}
      {open && (
        pending || disk.loading
          ? <p className="chat-preview-note muted">{t('ChatArtifactCard.preparing')}</p>
          : markdown
            ? (
              <div className="chat-artifact-body">
                <ChatRoots.Provider value={markdownRoots}>
                  <ChatMarkdown text={markdown} />
                </ChatRoots.Provider>
              </div>
            )
            : <p className="chat-preview-note muted">{t('ChatArtifactCard.unavailable')}</p>
      )}
    </div>
  )
}
