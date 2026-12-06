import { describe, expect, it } from 'vitest'
import { PET_FILES, petAssetFiles, PetManifest, PetPoseLoop, PetResourceData, PetRest, PetTyping } from './pet'
import manifest from '../../desktop/src/renderer/src/assets/pets/clay-manifest.json'

it('accepts optional interaction dimensions and limits the outline to hex colors', () => {
  const interaction = { width: 52, height: 96, outlineColor: '#ffffff' }
  expect(PetManifest.parse({ ...manifest, interaction }).interaction).toEqual(interaction)
  expect(PetManifest.parse(manifest).interaction).toBeUndefined()
  for (const patch of [{ width: 0 }, { height: 101 }, { outlineColor: 'url(x)' }]) {
    expect(PetManifest.safeParse({ ...manifest, interaction: { ...interaction, ...patch } }).success).toBe(false)
  }
})

it('bounds pose grids, their cropped cells and optional eye registration', () => {
  const loop = { ...manifest.assets['walk.webp'], columns: 8, frames: 40, frameMs: 80, crop: { x: 20, y: 10, width: 170, height: 242 } }
  expect(PetPoseLoop.safeParse(loop).success).toBe(true)
  for (const change of [{ columns: 1 }, { frameMs: 0 }, { crop: { ...loop.crop, x: 100 } }, { eyeOffsets: [null] }]) {
    expect(PetPoseLoop.safeParse({ ...loop, ...change }).success).toBe(false)
  }
  const performances = { ...manifest.assets['walk.webp'], columns: 2, rows: 2, crop: loop.crop, clips: [{ start: 2, frames: 2, frameMs: 80 }] }
  expect(PetPoseLoop.safeParse({ ...loop, performances }).success).toBe(true)
  expect(PetPoseLoop.safeParse({ ...loop, performances: { ...performances, rows: 1 } }).success).toBe(false)
  expect(PetManifest.safeParse({ ...manifest, poseLoops: { '../other': loop } }).success).toBe(false)
})

it('requires declared rest images and keeps all clips and eye offsets inside their grid', () => {
  const idle = { start: 0, frames: 2, frameMs: 80 }
  const rest = { columns: 2, rows: 2, idle, sit: idle, performances: [{ ...idle, start: 2 }] }
  const rig = { ...manifest.rig, rest }
  const assets = { ...manifest.assets, 'rest.webp': manifest.assets['poses.webp'] }
  expect(petAssetFiles(PetManifest.parse({ ...manifest, rig, assets }))).toContain('rest.webp')
  expect(PetManifest.safeParse({ ...manifest, rig }).success).toBe(false)
  expect(PetManifest.safeParse({ ...manifest, assets }).success).toBe(false)
  expect(PetRest.safeParse({ ...rest, performances: [{ ...idle, start: 3 }] }).success).toBe(false)
  expect(PetRest.safeParse({ ...rest, idle: { ...idle, eyeOffsets: [[0, 0]] } }).success).toBe(false)
})

describe('optional pet typing animation', () => {
  it('requires both images and their rig together, leaving legacy packs valid', () => {
    expect(petAssetFiles(PetManifest.parse(manifest))).toEqual([...PET_FILES, 'typing.webp', 'typing-base.webp'])
    const assets = { 'poses.webp': manifest.assets['poses.webp'], 'walk.webp': manifest.assets['walk.webp'], 'face.webp': manifest.assets['face.webp'] }
    const legacy = { ...manifest, assets, rig: { ...manifest.rig, typing: undefined } }
    expect(petAssetFiles(PetManifest.parse(legacy))).toEqual([...PET_FILES])
    expect(PetManifest.safeParse({ ...manifest, assets }).success).toBe(false)
    expect(PetManifest.safeParse({ ...legacy, assets: manifest.assets }).success).toBe(false)
    expect(PetManifest.safeParse({ ...manifest, assets: { ...manifest.assets, 'typing-base.webp': undefined } }).success).toBe(false)
    const encoded = { 'poses.webp': 'YQ==', 'walk.webp': 'YQ==', 'face.webp': 'YQ==', 'typing.webp': 'YQ==', 'typing-base.webp': 'YQ==' }
    expect(PetResourceData.safeParse({ manifest, assets: encoded }).success).toBe(true)
    expect(PetResourceData.safeParse({ manifest, assets: { ...encoded, 'typing-base.webp': undefined } }).success).toBe(false)
    expect(PetResourceData.safeParse({ manifest: legacy, assets: encoded }).success).toBe(false)
  })

  it('bounds animation geometry, duration and clip syntax', () => {
    const rig = manifest.rig.typing
    expect(PetTyping.safeParse(rig).success).toBe(true)
    expect(PetTyping.safeParse({ ...rig, scale: undefined }).success).toBe(true)
    for (const patch of [{ scale: 0 }, { scale: 2.1 }, { cycleMs: 0 }, { cycleMs: 100_000 }, { offsetY: 300 }, { near: { ...rig.near, pivot: { x: -1, y: 0 } } }, { far: { ...rig.far, lift: 90 } }, { near: { ...rig.near, clip: '<script>alert(1)</script>' } }]) {
      expect(PetTyping.safeParse({ ...rig, ...patch }).success).toBe(false)
    }
  })
})
