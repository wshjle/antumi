import { useLayoutEffect, useRef, type ReactNode } from 'react'
import type { PetRest } from '@antumi/protocol'
import { useBackgroundRest } from '../background-rest'
import { playPetRest, type StandingClock } from '../pet-rest-playback'
import { PET_FRAME_SIZE } from '../pet-art-layout'

function position(rig: PetRest, frame: number) {
  return `${frame % rig.columns * 100 / Math.max(1, rig.columns - 1)}% ${Math.floor(frame / rig.columns) * 100 / Math.max(1, rig.rows - 1)}%`
}

export function PetRestFrames({ rig, image, pose, clock, paused, allowShow, onShowEnd, children }: {
  rig: PetRest; image: string; pose: 'idle' | 'sit'; clock: StandingClock
  paused: boolean; allowShow: boolean; onShowEnd?: () => void; children: ReactNode
}) {
  const frame = useRef<HTMLSpanElement>(null), eyes = useRef<HTMLSpanElement>(null)
  const resting = useBackgroundRest((s) => s.resting)
  useLayoutEffect(() => {
    const node = frame.current, overlay = eyes.current
    if (!node || !overlay) return
    let stop: (() => void) | undefined
    const sync = () => {
      stop?.(); stop = undefined
      if (document.hidden || resting || paused) return
      stop = playPetRest(rig, pose, clock, allowShow, (clip, index, performing) => {
        node.style.backgroundPosition = position(rig, clip.start + index)
        node.dataset.restClip = performing ? 'performance' : pose
        overlay.hidden = performing
        const offset = clip.eyeOffsets?.[index]
        overlay.style.transform = offset ? `translate(${offset[0] * 100 / PET_FRAME_SIZE}%, ${offset[1] * 100 / PET_FRAME_SIZE}%)` : ''
      }, onShowEnd)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => { document.removeEventListener('visibilitychange', sync); stop?.() }
  }, [rig, image, pose, clock, paused, resting, allowShow, onShowEnd])
  return <>
    <span ref={frame} className="pet-art-frame" data-rest-clip={pose} style={{
      backgroundImage: `url(${image})`, backgroundSize: `${rig.columns * 100}% ${rig.rows * 100}%`,
      backgroundPosition: position(rig, rig[pose].start)
    }} />
    <span ref={eyes} className="pet-rest-eyes">{children}</span>
  </>
}
