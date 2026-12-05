import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { playPetRest, type StandingClock } from './pet-rest-playback'

const clip = (start: number, frames = 40) => ({ start, frames, frameMs: 80 })
const rig = { columns: 12, rows: 16, idle: clip(0), sit: clip(40), performances: [clip(80, 80), clip(160, 16)] }

describe('standing idle performances', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }) })
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })

  it('samples a wait and a performance separately, plays every frame once and rearms', () => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(.9).mockReturnValue(.5)
    const draw = vi.fn(), end = vi.fn()
    const stop = playPetRest(rig, 'idle', {}, true, draw, end)
    vi.advanceTimersByTime(59_999)
    expect(draw.mock.calls.every(([, , show]) => !show)).toBe(true)
    vi.advanceTimersByTime(1 + 16 * 80)
    expect(draw.mock.calls.filter(([, , show]) => show).map(([c, i]) => c.start + i)).toEqual(Array.from({ length: 16 }, (_, i) => 160 + i))
    expect(end).toHaveBeenCalledOnce()
    expect(draw).toHaveBeenLastCalledWith(rig.idle, 0, false)
    vi.advanceTimersByTime(89_999)
    expect(draw.mock.lastCall?.[2]).toBe(false)
    vi.advanceTimersByTime(1)
    expect(draw.mock.lastCall?.[2]).toBe(true)
    stop()
  })

  it('counts only standing time across rests and cancels an interrupted show', () => {
    vi.spyOn(Math, 'random').mockReturnValue(.99999)
    const clock: StandingClock = {}, draw = vi.fn()
    playPetRest(rig, 'idle', clock, true, draw)()
    const stand = playPetRest(rig, 'idle', clock, true, draw)
    vi.advanceTimersByTime(47_000); stand()
    const sit = playPetRest(rig, 'sit', clock, true, draw)
    vi.advanceTimersByTime(180_000)
    expect(draw.mock.lastCall?.[0]).toBe(rig.sit)
    sit()
    const resume = playPetRest(rig, 'idle', clock, true, draw)
    vi.advanceTimersByTime(72_999)
    expect(draw.mock.lastCall?.[2]).toBe(false)
    vi.advanceTimersByTime(1)
    expect(draw.mock.lastCall?.[2]).toBe(true)
    resume()
    expect(clock.remainingMs).toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
  })
})
