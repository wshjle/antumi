import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BUILTIN_PET } from '../pet-library'
import { PetSprite, petSkin } from './PetSprite'
import type { PetPose } from './pet-skin'

const whole = {
  ...BUILTIN_PET,
  manifest: { ...BUILTIN_PET.manifest, eyeTrackingByDefault: false, rig: { ...BUILTIN_PET.manifest.rig, frameMode: 'whole' as const } }
}
function render(resource: typeof BUILTIN_PET, pose: PetPose, walking: boolean) {
  return renderToStaticMarkup(createElement(PetSprite, { resource, pose, walking, lookX: 1, lookY: 0, reduced: false }))
}

describe('whole pet frames', () => {
  it('replaces only stationary idle and sit with rest clips, preserving reduced motion and edge poses', () => {
    const idle = { start: 0, frames: 40, frameMs: 80 }
    const resource = { ...whole, rest: 'rest-atlas', manifest: { ...whole.manifest, rig: { ...whole.manifest.rig,
      peekMode: 'whole' as const, rest: { columns: 10, rows: 16, idle, sit: { ...idle, start: 40 }, performances: [] }
    } } }
    expect(render(resource, 'idle', false)).toContain('data-rest-clip="idle"')
    expect(render(resource, 'sit', false)).toContain('data-rest-clip="sit"')
    expect(render(resource, 'peek', false)).not.toContain('rest-atlas')
    expect(render(resource, 'idle', true)).not.toContain('rest-atlas')
    expect(renderToStaticMarkup(createElement(PetSprite, { resource, pose: 'sit', walking: false, reduced: true, lookX: 0, lookY: 0 }))).not.toContain('rest-atlas')
  })
  it('plays the walk atlas without a separate head, eye overlay or per-frame registration', () => {
    const markup = render(whole, 'idle', true)
    expect(markup).toContain(whole.walk)
    expect(markup).not.toMatch(/pet-head-frame|pet-eyes|data-rigged|--pet-step-0/)
    expect(render(BUILTIN_PET, 'idle', true)).toMatch(/pet-head-frame/)
  })

  it('keeps the original idle eyes and crops the head for a peek', () => {
    expect(render(whole, 'idle', false)).not.toMatch(/pet-head-frame|pet-eyes/)
    expect(render(whole, 'peek', false)).toContain('pet-head-frame')
    expect(render(BUILTIN_PET, 'idle', false)).toContain('pet-eyes')
  })

  it('shows the standing frame at the edge for a pet that opts out of head-only peeks', () => {
    const resource = { ...whole, manifest: { ...whole.manifest, rig: { ...whole.manifest.rig, peekMode: 'whole' as const } } }
    expect(render(resource, 'peek', false)).toBe(render(resource, 'idle', false))
    expect(petSkin(resource, 80).head).toBeUndefined()
    expect(petSkin(whole, 80).head).toBeDefined()
  })

  it('uses the measured sitting sole for rendering and stage placement', () => {
    const layout = { ...whole.manifest.rig.layout, idleFloor: 248, sitFloor: 238 }
    const resource = { ...whole, manifest: { ...whole.manifest, rig: { ...whole.manifest.rig, layout } } }
    expect(render(resource, 'sit', false)).toContain('--pet-rest-offset:3.90625%')
    expect(petSkin(resource, 192).sitOffsetRatio).toBe(10 / 256)
    expect(render(whole, 'sit', false)).toContain('--pet-rest-offset:22%')
    expect(render(resource, 'nap', false)).toContain('--pet-rest-offset:22%')
  })

  it('uses the authored edge frame and scales its grip point with the regular pet size', () => {
    const layout = { ...whole.manifest.rig.layout, edgeGripX: 105 }
    const resource = { ...whole, manifest: { ...whole.manifest, rig: { ...whole.manifest.rig, layout } } }
    for (const size of [60, 80, 192]) {
      const grip = petSkin(resource, size).edgeGrip
      expect(grip?.x).toBe(105 * size / 256)
      const markup = renderToStaticMarkup(grip?.render())
      expect(markup).toContain('data-pose="edge-grip"')
      expect(markup).toContain(`background-position:${200 / 3}% ${200 / 3}%`)
    }
    expect(petSkin(whole, 80).edgeGrip).toBeUndefined()
  })
})
