import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import type { PetPerformanceAtlas, PetPoseLoop } from '@antumi/protocol'
import { useBackgroundRest } from '../background-rest'
import { playPetFrames, type PetFrameClip, type PerformanceClock } from '../pet-rest-playback'
import { PET_FRAME_SIZE } from '../pet-art-layout'

function position(columns: number, rows: number, frame: number) {
  return `${frame % columns * 100 / Math.max(1, columns - 1)}% ${Math.floor(frame / columns) * 100 / Math.max(1, rows - 1)}%`
}

function atlasStyle(image: string, columns: number, rows: number, start: number, crop?: PetPoseLoop['crop']): CSSProperties {
  const percent = (n: number) => `${n * 100 / PET_FRAME_SIZE}%`
  return {
    ...(crop && { position: 'absolute', left: percent(crop.x), top: percent(crop.y), width: percent(crop.width), height: percent(crop.height) }),
    backgroundImage: `url(${image})`, backgroundSize: `${columns * 100}% ${rows * 100}%`,
    backgroundPosition: position(columns, rows, start)
  }
}

export function PetFrames({ columns, rows, clip, crop, image, pose, clock, paused, shows, showAtlas, showImage, onShowEnd, children }: {
  columns: number; rows: number; clip: PetFrameClip; crop?: PetPoseLoop['crop']; image: string; pose: string
  paused: boolean; clock?: PerformanceClock; shows?: readonly PetFrameClip[]; showAtlas?: PetPerformanceAtlas; showImage?: string
  onShowEnd?: () => void; children?: ReactNode
}) {
  const frame = useRef<HTMLSpanElement>(null), performanceFrame = useRef<HTMLSpanElement>(null), eyes = useRef<HTMLSpanElement>(null)
  const resting = useBackgroundRest((s) => s.resting)
  useLayoutEffect(() => {
    const node = frame.current, alternate = performanceFrame.current, overlay = eyes.current
    if (!node) return
    let stop: (() => void) | undefined
    const draw = (current: PetFrameClip, index: number, performing: boolean) => {
      const separate = performing && alternate && showAtlas
      const target = separate ? alternate : node
      node.hidden = Boolean(separate)
      if (alternate) alternate.hidden = !separate
      target.style.backgroundPosition = position(separate ? showAtlas.columns : columns, separate ? showAtlas.rows : rows, (current.start ?? 0) + index)
      target.dataset.restClip = performing ? 'performance' : pose
      if (overlay) {
        const offset = current.eyeOffsets?.[index]
        overlay.hidden = performing || offset === null
        overlay.style.transform = offset ? `translate(${offset[0] * 100 / PET_FRAME_SIZE}%, ${offset[1] * 100 / PET_FRAME_SIZE}%)` : ''
      }
    }
    const sync = () => {
      stop?.(); stop = undefined
      if (document.hidden || resting || paused) {
        draw(clip, 0, false)
        return
      }
      stop = playPetFrames(clip, draw, shows, clock, onShowEnd)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => { document.removeEventListener('visibilitychange', sync); stop?.() }
  }, [clip, columns, rows, image, pose, clock, paused, resting, shows, showAtlas, showImage, onShowEnd])
  return <>
    <span ref={frame} className="pet-art-frame" data-rest-clip={pose} style={atlasStyle(image, columns, rows, clip.start ?? 0, crop)} />
    {showAtlas && showImage && <span ref={performanceFrame} className="pet-art-frame" hidden
      style={atlasStyle(showImage, showAtlas.columns, showAtlas.rows, 0, showAtlas.crop)} />}
    <span ref={eyes} className="pet-rest-eyes">{children}</span>
  </>
}
