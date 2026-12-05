import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BUILTIN_PET } from '../pet-library'
import { PetSprite } from './PetSprite'
import type { PetPose } from './pet-skin'

const whole = {
  ...BUILTIN_PET,
  manifest: { ...BUILTIN_PET.manifest, eyeTrackingByDefault: false, rig: { ...BUILTIN_PET.manifest.rig, frameMode: 'whole' as const } }
}
function render(resource: typeof BUILTIN_PET, pose: PetPose, walking: boolean) {
  return renderToStaticMarkup(createElement(PetSprite, { resource, pose, walking, lookX: 1, lookY: 0, reduced: false }))
}

describe('whole pet frames', () => {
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
})
