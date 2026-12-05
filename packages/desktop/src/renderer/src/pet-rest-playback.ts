import type { PetRest } from '@antumi/protocol'

type Clip = PetRest['idle']
export type StandingClock = { remainingMs?: number }
const nextInterval = () => 60_000 + Math.random() * 60_000

// Keep the standing budget across short walks. A higher-priority pose cancels a show.
export function playPetRest(rest: PetRest, pose: 'idle' | 'sit', clock: StandingClock, allowShow: boolean,
  draw: (clip: Clip, index: number, performing: boolean) => void, onShowEnd?: () => void) {
  const loop = rest[pose]
  const eligible = pose === 'idle' && allowShow && rest.performances.length > 0
  let clip = loop, start = performance.now()
  let due = eligible ? start + (clock.remainingMs ?? nextInterval()) : Infinity
  let timer: ReturnType<typeof setTimeout>
  function tick() {
    const now = performance.now()
    if (clip !== loop && now >= start + clip.frames * clip.frameMs) {
      clip = loop; start = now; due = now + nextInterval()
      onShowEnd?.()
    } else if (now >= due) {
      clip = rest.performances[Math.floor(Math.random() * rest.performances.length)] ?? loop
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
