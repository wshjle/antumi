import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import type { PetPoseLoop } from '@antumi/protocol'
import { useBackgroundRest } from '../background-rest'
import { playPetFrames, type PetFrameClip, type StandingClock } from '../pet-rest-playback'
import { PET_FRAME_SIZE } from '../pet-art-layout'

function position(columns: number, rows: number, frame: number) {
  return `${frame % columns * 100 / Math.max(1, columns - 1)}% ${Math.floor(frame / columns) * 100 / Math.max(1, rows - 1)}%`
}

export function PetFrames({ columns, rows, clip, crop, image, pose, clock, paused, shows, onShowEnd, children }: {
  columns: number; rows: number; clip: PetFrameClip; crop?: PetPoseLoop['crop']; image: string; pose: string
  paused: boolean; clock?: StandingClock; shows?: readonly PetFrameClip[]; onShowEnd?: () => void; children?: ReactNode
}) {
  const frame = useRef<HTMLSpanElement>(null), eyes = useRef<HTMLSpanElement>(null)
  const resting = useBackgroundRest((s) => s.resting)
  useLayoutEffect(() => {
    const node = frame.current, overlay = eyes.current
    if (!node) return
    let stop: (() => void) | undefined
    const sync = () => {
      stop?.(); stop = undefined
      if (document.hidden || resting || paused) return
      stop = playPetFrames(clip, (current, index, performing) => {
        node.style.backgroundPosition = position(columns, rows, (current.start ?? 0) + index)
        node.dataset.restClip = performing ? 'performance' : pose
        if (overlay) {
          const offset = current.eyeOffsets?.[index]
          overlay.hidden = performing || offset === null
          overlay.style.transform = offset ? `translate(${offset[0] * 100 / PET_FRAME_SIZE}%, ${offset[1] * 100 / PET_FRAME_SIZE}%)` : ''
        }
      }, shows, clock, onShowEnd)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => { document.removeEventListener('visibilitychange', sync); stop?.() }
  }, [clip, columns, rows, image, pose, clock, paused, resting, shows, onShowEnd])
  const percent = (n: number) => `${n * 100 / PET_FRAME_SIZE}%`
  const bounds: CSSProperties = crop ? {
    position: 'absolute', left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height)
  } : {}
  return <>
    <span ref={frame} className="pet-art-frame" data-rest-clip={pose} style={{
      ...bounds, backgroundImage: `url(${image})`, backgroundSize: `${columns * 100}% ${rows * 100}%`,
      backgroundPosition: position(columns, rows, clip.start ?? 0)
    }} />
    <span ref={eyes} className="pet-rest-eyes">{children}</span>
  </>
}
