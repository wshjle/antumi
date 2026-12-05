import { lazy, Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AVATAR_SIZE, LEGACY_AVATAR_SIZE, MAX_ATTACHMENT_BYTES, type UploadedAvatar } from '@antumi/protocol'
import { encodeCroppedAvatar, encodePresetAvatar } from '../avatar-encoding'
import { useOccludesBrowser } from '../browser-occlusion'
import { perform, useCore } from '../core-store'
import { t } from '../i18n'
import { agentAvatarSource } from './AgentAvatar'
import { SquadAvatar } from './SquadAvatar'
import type { AvatarGalleryProps } from './AvatarGallery'
import { CloseIcon, ImageIcon, PencilIcon, RefreshIcon, SquadIcon } from './icons'
import './avatar-dialog.css'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const centered = { x: 0.5, y: 0.5, zoom: 1 }
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const arrowDirection = new Map<string, [number, number]>([
  ['ArrowLeft', [-1, 0]], ['ArrowRight', [1, 0]], ['ArrowUp', [0, -1]], ['ArrowDown', [0, 1]]
])
const AgentAvatarGallery = lazy(() => import('./AgentAvatarGallery'))
const SquadAvatarGallery = lazy(() => import('./SquadAvatarGallery'))

export function AvatarEditButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="avatar-edit-button" aria-label={label} title={label} aria-haspopup="dialog" onClick={onClick}>
    {children}<span className="avatar-edit-pencil"><PencilIcon /></span>
  </button>
}

export function AgentAvatarDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const saved = useCore((state) => state.agentProfileAvatars[id]?.avatar)
  const preview = (src: string) => <img className="agent-avatar" src={src} alt={t('AgentAvatar.preview')} draggable={false} />
  return <AvatarDialog title={t('AgentAvatar.edit')} current={preview(agentAvatarSource(id, saved))} onClose={onClose}
    gallery={{ component: AgentAvatarGallery, saved: saved?.kind === 'upload' ? saved.src : undefined }}
    alternative={{ label: t('AgentAvatar.shuffle'), icon: <RefreshIcon />, choose: () => ({ kind: 'robot', seed: crypto.randomUUID() } as const), preview: (avatar) => preview(agentAvatarSource(id, avatar)) }}
    onSave={async (avatar) => Boolean(await perform((rpc) => rpc.call('agentProfiles.setAvatar', { id, avatar })))} />
}

export function SquadAvatarDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const saved = useCore((state) => state.squadAvatars[id]?.avatar)
  return <AvatarDialog title={t('Squads.editAvatar')} current={<span className="squad-card-icon"><SquadAvatar id={id} /></span>} onClose={onClose}
    gallery={{ component: SquadAvatarGallery, saved: saved?.src }}
    alternative={{ label: t('Squads.defaultAvatar'), icon: <SquadIcon />, choose: () => null, preview: () => <span className="squad-card-icon"><SquadIcon /></span>, isCurrent: !saved }}
    onSave={async (avatar) => Boolean(await perform((rpc) => rpc.call('squads.setAvatar', { id, avatar })))} />
}

type AvatarSelection<Choice> = { kind: 'alternative'; value: Choice } | { kind: 'preset'; src: string }

function AvatarDialog<Choice>({ title, current, gallery, alternative, onSave, onClose }: {
  title: string; current: ReactNode; onClose: () => void
  gallery: { component: ComponentType<AvatarGalleryProps>; saved?: string }
  alternative: { label: string; icon: ReactNode; choose: () => Choice; preview: (choice: Choice) => ReactNode; isCurrent?: boolean }
  onSave: (avatar: UploadedAvatar | Choice) => Promise<boolean>
}) {
  useOccludesBrowser()
  const titleId = useId()
  const cropHelpId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const source = useRef<{ request: number; bitmap: ImageBitmap | null }>({ request: 0, bitmap: null })
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [selection, setSelection] = useState<AvatarSelection<Choice>>()
  const [image, setImage] = useState<ImageBitmap | null>(null)
  const [crop, setCrop] = useState(centered)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const size = useCore((state) => state.rpc?.features.includes('avatar-256') ? AVATAR_SIZE : LEGACY_AVATAR_SIZE)
  const side = image ? Math.min(image.width, image.height) / crop.zoom : 0

  useEffect(() => {
    const element = dialog.current
    const current = source.current
    element?.showModal()
    return () => {
      current.request++
      current.bitmap?.close()
      current.bitmap = null
      element?.close()
    }
  }, [])

  useLayoutEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context || !image) return
    context.clearRect(0, 0, size, size)
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, (image.width - side) * crop.x, (image.height - side) * crop.y,
      side, side, 0, 0, size, size)
  }, [image, crop.x, crop.y, side, size])

  const close = () => {
    dialog.current?.close()
    onClose()
  }

  const choose = (next?: AvatarSelection<Choice>) => {
    drag.current = null
    source.current.bitmap?.close()
    source.current.bitmap = null
    setImage(null)
    setSelection(next)
    setError(null)
  }

  const chooseFile = async (file: File) => {
    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_ATTACHMENT_BYTES) {
      setError(t('AgentAvatar.fileHint'))
      return
    }
    const current = source.current
    const request = ++current.request
    setLoading(true)
    setError(null)
    try {
      const bitmap = await createImageBitmap(file)
      if (request !== current.request) { bitmap.close(); return }
      current.bitmap?.close()
      current.bitmap = bitmap
      drag.current = null
      setImage(bitmap)
      setCrop(centered)
      setSelection(undefined)
    } catch {
      if (request === current.request) setError(t('AgentAvatar.invalidImage'))
    } finally {
      if (request === current.request) setLoading(false)
    }
  }

  // dx and dy are fractions of the preview, so dragging works at any displayed size.
  const move = (dx: number, dy: number) => {
    if (!image || busy || loading) return
    setCrop((current) => ({ ...current,
      x: image.width > side ? clamp(current.x - dx * side / (image.width - side)) : current.x,
      y: image.height > side ? clamp(current.y - dy * side / (image.height - side)) : current.y
    }))
  }
  const dragImage = (event: PointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.id !== event.pointerId) return
    const width = event.currentTarget.getBoundingClientRect().width
    move((event.clientX - drag.current.x) / width, (event.clientY - drag.current.y) / width)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  const save = async () => {
    if (busy || loading) return
    setBusy(true)
    setError(null)
    try {
      const cropped = canvas.current
      const next = cropped ? encodeCroppedAvatar(cropped)
        : selection?.kind === 'preset' ? await encodePresetAvatar(selection.src, size) : selection?.value
      if (next === undefined) setError(t('AgentAvatar.invalidImage'))
      else if (await onSave(next)) close()
      else setError(useCore.getState().error ?? t('AgentAvatar.saveFailed'))
    } catch {
      setError(t('AgentAvatar.invalidImage'))
    } finally {
      setBusy(false)
    }
  }

  const preview = selection?.kind === 'preset' ? <img className="agent-avatar" src={selection.src} alt={t('AgentAvatar.preview')} draggable={false} />
    : selection ? alternative.preview(selection.value) : current
  const selectedPreset = selection?.kind === 'preset' ? selection.src : selection || image ? undefined : gallery.saved
  const Gallery = gallery.component

  return createPortal(<dialog ref={dialog} className="modal avatar-dialog" aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); if (!busy) close() }}
    onClick={(event) => { if (event.target === event.currentTarget && !busy) close() }}>
    <div className="modal-body">
      <header className="modal-header"><h2 id={titleId}>{title}</h2>
        <button type="button" className="icon-button modal-close" aria-label={t('BackdropPicker.close')} disabled={busy} onClick={close}><CloseIcon /></button>
      </header>
      <div className="avatar-preview">
        {image ? <canvas ref={canvas} width={size} height={size} tabIndex={0}
          aria-label={t('AgentAvatar.crop')} aria-describedby={cropHelpId}
          onPointerDown={(event) => {
            if (busy || loading || event.button !== 0 || drag.current) return
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
          }}
          onPointerMove={dragImage}
          onLostPointerCapture={(event) => { if (drag.current?.id === event.pointerId) drag.current = null }}
          onKeyDown={(event) => {
            const direction = arrowDirection.get(event.key)
            if (!direction) return
            event.preventDefault()
            move(direction[0] * 0.05, direction[1] * 0.05)
          }} /> : preview}
      </div>
      {image && <div className="avatar-crop-controls">
        <label>{t('AgentAvatar.zoom')}<input type="range" min="1" max="3" step="0.01" value={crop.zoom} disabled={busy || loading}
          onChange={(event) => setCrop({ ...crop, zoom: event.target.valueAsNumber })} /></label>
        <p id={cropHelpId} className="muted">{t('AgentAvatar.cropHint')}</p>
      </div>}
      <div className="avatar-actions">
        <button type="button" className="button" disabled={loading || busy || (alternative.isCurrent && !image && !selection)}
          onClick={() => choose(alternative.isCurrent ? undefined : { kind: 'alternative', value: alternative.choose() })}>{alternative.icon}{alternative.label}</button>
        <button type="button" className="button" disabled={loading || busy} onClick={() => picker.current?.click()}><ImageIcon />{t(loading ? 'AgentAvatar.loading' : 'AgentAvatar.upload')}</button>
        <input ref={picker} type="file" hidden accept={IMAGE_TYPES.join(',')} onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) void chooseFile(file)
        }} />
      </div>
      <Suspense fallback={null}>
        <Gallery selected={selectedPreset} disabled={busy || loading}
          onSelect={(src) => choose(src === gallery.saved ? undefined : { kind: 'preset', src })} />
      </Suspense>
      {error && <p className="modal-error" role="alert">{error}</p>}
      <footer className="modal-footer">
        <button type="button" className="button ghost" disabled={busy} onClick={close}>{t('AgentAvatar.cancel')}</button>
        <button type="button" className="button primary" disabled={busy || loading || (!selection && !image)} onClick={() => void save()}>{t(busy ? 'AgentAvatar.saving' : 'AgentAvatar.save')}</button>
      </footer>
    </div>
  </dialog>, document.body)
}
