import type { PetPoseLoop } from '@antumi/protocol'

export type PetFrameClip = Pick<PetPoseLoop, 'frames' | 'frameMs' | 'eyeOffsets'> & { start?: number }
export type StandingClock = { remainingMs?: number }
const nextInterval = () => 60_000 + Math.random() * 60_000

// Only standing accrues a performance budget. Other authored poses just repeat their clip.
export function playPetFrames(loop: PetFrameClip, draw: (clip: PetFrameClip, index: number, performing: boolean) => void,
  shows?: readonly PetFrameClip[], clock?: StandingClock, onShowEnd?: () => void) {
  let clip = loop, start = performance.now()
  const eligible = clock && shows?.length
  let due = eligible ? start + (clock.remainingMs ?? nextInterval()) : Infinity
  let timer: ReturnType<typeof setTimeout>
  function tick() {
    const now = performance.now()
    if (clip !== loop && now >= start + clip.frames * clip.frameMs) {
      clip = loop; start = now; due = now + nextInterval()
      onShowEnd?.()
    } else if (shows && now >= due) {
      clip = shows[Math.floor(Math.random() * shows.length)] ?? loop
      start = now; due = Infinity
    }
    const elapsedFrames = Math.floor((now - start) / clip.frameMs)
    draw(clip, elapsedFrames % clip.frames, clip !== loop)
    const nextFrame = start + (elapsedFrames + 1) * clip.frameMs
    timer = setTimeout(tick, Math.max(1, Math.min(nextFrame, due) - now))
  }
  tick()
  return () => {
    clearTimeout(timer)
    if (eligible) clock.remainingMs = clip === loop ? Math.max(0, due - performance.now()) : undefined
  }
}
