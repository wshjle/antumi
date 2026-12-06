import { z } from 'zod'

export const PetId = z.string().max(64).regex(/^[a-z][a-z0-9-]*$/)
export const PetVersion = z.string().max(32).regex(/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/)
export function comparePetVersions(left: string, right: string): number {
  const a = left.split('.').map(Number), b = right.split('.').map(Number)
  for (const index of [0, 1, 2]) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference) return difference
  }
  return 0
}
export const PetPose = z.enum(['idle', 'waiting', 'running', 'review', 'failed', 'waving', 'jumping', 'sit', 'nap', 'hang', 'peek', 'sprint'])
export type PetPose = z.infer<typeof PetPose>
const Coordinate = z.number().min(0).max(256)
const Point = z.object({ x: Coordinate, y: Coordinate })
const Tone = z.tuple([z.number().min(-255).max(255), z.number().min(-255).max(255), z.number().min(-255).max(255)])
export const PetEye = z.object({ x: Coordinate, y: Coordinate, rx: z.number().positive().max(64), ry: z.number().positive().max(64), angle: z.number().min(-180).max(180) })
export type PetEye = z.infer<typeof PetEye>
const Face = z.object({ neck: Point, eyes: z.array(PetEye).min(1).max(2).optional(), tones: z.array(Tone).max(2).optional() })
const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const TypingArm = z.object({
  pivot: Point,
  clip: z.string().min(1).max(4096).regex(/^[MmLlHhVvCcSsQqTtAaZz0-9\s.,+\-]+$/),
  lift: z.number().min(1).max(20)
})
export const PetTyping = z.object({
  offsetY: z.number().min(-64).max(64),
  scale: z.number().min(0.5).max(2).optional(),
  cycleMs: z.number().int().min(600).max(6000),
  near: TypingArm, far: TypingArm
})
export type PetTyping = z.infer<typeof PetTyping>
const EyeOffset = z.tuple([z.number().min(-32).max(32), z.number().min(-32).max(32)])
const RestClip = z.object({
  start: z.number().int().nonnegative(), frames: z.number().int().min(1).max(256),
  frameMs: z.number().int().min(40).max(1000),
  eyeOffsets: z.array(EyeOffset).max(256).optional()
}).refine((clip) => !clip.eyeOffsets || clip.eyeOffsets.length === clip.frames)
const RestGrid = z.number().int().min(1).max(16)
export const PetRest = z.object({
  columns: RestGrid, rows: RestGrid, idle: RestClip, sit: RestClip,
  performances: z.array(RestClip).max(32)
}).refine((rest) => [rest.idle, rest.sit, ...rest.performances].every((clip) => clip.start + clip.frames <= rest.columns * rest.rows))
export type PetRest = z.infer<typeof PetRest>
export const PetRig = z.object({
  rest: PetRest.optional(),
  frameMode: z.enum(['rigged', 'whole']).optional(),
  peekMode: z.enum(['head', 'whole']).optional(),
  layout: z.object({
    edgeGripX: Coordinate.optional(),
    head: z.object({ left: Coordinate, top: Coordinate, right: Coordinate, bottom: Coordinate }),
    idleNeck: Point, idleFloor: Coordinate, walkFloor: Coordinate, sitFloor: Coordinate.optional(),
    walkNecks: z.array(Point).length(12)
  }).refine((v) => v.idleFloor > v.idleNeck.y && v.walkNecks.every((p) => p.y < v.walkFloor) && v.head.left < v.head.right && v.head.top < v.head.bottom),
  faces: z.object({ idle: Face, waiting: Face.optional(), running: Face.optional(), review: Face.optional(), failed: Face.optional(), waving: Face.optional(), jumping: Face.optional(), sit: Face.optional(), nap: Face.optional(), hang: Face.optional(), peek: Face.optional(), sprint: Face.optional() }),
  eyes: z.object({ model: z.enum(['textured', 'stitched', 'ink']), white: Color, ink: Color, texture: z.object({ column: z.number().int().min(0).max(2), x: Coordinate, y: Coordinate }) }),
  armEdge: z.number().min(0).max(100),
  typing: PetTyping.optional()
})
export type PetRig = z.infer<typeof PetRig>
const Localized = z.object({ zh: z.string().min(1).max(160), en: z.string().min(1).max(160) })
export const MIN_PET_HIT_PERCENT = 10
const HitPercent = z.number().int().min(MIN_PET_HIT_PERCENT).max(100)
export const PetInteraction = z.object({
  width: HitPercent.optional(), height: HitPercent.optional(), outlineColor: Color.optional()
})
export type PetInteraction = z.infer<typeof PetInteraction>
export const PetMetadata = z.object({ id: PetId, version: PetVersion, name: Localized, description: Localized, interaction: PetInteraction.optional(), eyeTrackingByDefault: z.boolean().optional() })
const Digest = z.string().regex(/^[a-f0-9]{64}$/)
export const MAX_PET_PACKAGE_BYTES = 40 * 1024 * 1024
const MAX_PET_IMAGE_BYTES = 2 * 1024 * 1024
const MAX_PET_REST_BYTES = 6 * 1024 * 1024
const MAX_PET_LOOP_BYTES = 4 * 1024 * 1024
const MAX_PET_PERFORMANCE_BYTES = 10 * 1024 * 1024
export const PetLoopPose = z.enum(['waiting', 'running', 'review', 'failed', 'nap', 'hang', 'edge-grip'])
export type PetLoopPose = z.infer<typeof PetLoopPose>
export const petLoopFile = (pose: PetLoopPose) => `loop-${pose}.webp`
export const PET_LOOP_FILES = PetLoopPose.options.map(petLoopFile)
export const petPerformanceFile = (pose: PetLoopPose) => `performances-${pose}.webp`
export const PET_PERFORMANCE_FILES = PetLoopPose.options.map(petPerformanceFile)
export const petImageByteLimit = (name: string): number => {
  if (PET_PERFORMANCE_FILES.includes(name)) return MAX_PET_PERFORMANCE_BYTES
  if (PET_LOOP_FILES.includes(name)) return MAX_PET_LOOP_BYTES
  return name === 'rest.webp' ? MAX_PET_REST_BYTES : MAX_PET_IMAGE_BYTES
}
const asset = (limit: number) => z.object({ size: z.number().int().positive().max(limit), sha256: Digest })
const Asset = asset(MAX_PET_IMAGE_BYTES)
const CellSide = z.number().int().min(1).max(256)
const FrameCrop = z.object({ x: Coordinate.int(), y: Coordinate.int(), width: CellSide, height: CellSide })
  .refine((c) => c.x + c.width <= 256 && c.y + c.height <= 256)
const PetPerformanceAtlas = asset(MAX_PET_PERFORMANCE_BYTES).extend({
  columns: RestGrid, rows: RestGrid, crop: FrameCrop, clips: z.array(RestClip).min(1).max(32)
}).refine((atlas) => atlas.clips.every((c) => c.start + c.frames <= atlas.columns * atlas.rows))
export type PetPerformanceAtlas = z.infer<typeof PetPerformanceAtlas>
export const PetPoseLoop = asset(MAX_PET_LOOP_BYTES).extend({
  columns: RestGrid, frames: z.number().int().min(1).max(256), frameMs: z.number().int().min(40).max(1000),
  crop: FrameCrop, performances: PetPerformanceAtlas.optional(),
  eyeOffsets: z.array(EyeOffset.nullable()).max(256).optional()
}).refine((loop) => Math.ceil(loop.frames / loop.columns) <= 16 && (!loop.eyeOffsets || loop.eyeOffsets.length === loop.frames))
export type PetPoseLoop = z.infer<typeof PetPoseLoop>
export const PET_FILES = ['poses.webp', 'walk.webp', 'face.webp'] as const
export const PET_TYPING_FILES = ['typing.webp', 'typing-base.webp'] as const
export const PetManifest = PetMetadata.extend({ format: z.literal(1), atlasScale: z.union([z.literal(1), z.literal(2)]).optional(), rig: PetRig,
  poseLoops: z.partialRecord(PetLoopPose, PetPoseLoop).optional(), assets: z.object({
  'poses.webp': Asset, 'walk.webp': Asset, 'face.webp': Asset,
  'typing.webp': Asset.optional(), 'typing-base.webp': Asset.optional(), 'rest.webp': asset(MAX_PET_REST_BYTES).optional()
}) }).superRefine((manifest, ctx) => {
  if (Boolean(manifest.rig.rest) !== Boolean(manifest.assets['rest.webp'])) {
    ctx.addIssue({ code: 'custom', message: 'Rest animations require a rig and atlas' })
  }
  const typing = Boolean(manifest.rig.typing)
  if (Boolean(manifest.assets['typing.webp']) !== typing || Boolean(manifest.assets['typing-base.webp']) !== typing) {
    ctx.addIssue({ code: 'custom', message: 'Typing requires its rig and both image assets' })
  }
})
export type PetManifest = z.infer<typeof PetManifest>
export function petAssetFiles(manifest: PetManifest): Array<keyof PetManifest['assets']> {
  const files: Array<keyof PetManifest['assets']> = [...PET_FILES]
  if (manifest.rig.typing) files.push(...PET_TYPING_FILES)
  if (manifest.rig.rest) files.push('rest.webp')
  return files
}
export const PetCatalogEntry = PetMetadata.extend({
  size: z.number().int().positive().max(MAX_PET_PACKAGE_BYTES), sha256: Digest,
  url: z.string().url().startsWith('https://'),
  preview: z.string().max(48_000).regex(/^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+=*$/)
})
export type PetCatalogEntry = z.infer<typeof PetCatalogEntry>
export const PetCatalog = z.object({ format: z.literal(1), pets: z.array(PetCatalogEntry).max(100) }).refine((v) => new Set(v.pets.map((p) => p.id)).size === v.pets.length)
export type PetCatalog = z.infer<typeof PetCatalog>
export const PetLibraryState = z.object({
  catalog: z.array(PetCatalogEntry), installed: z.array(PetMetadata),
  bundled: z.array(PetId).optional(),
  downloads: z.array(z.object({ id: PetId, received: z.number().nonnegative(), total: z.number().nonnegative() }))
})
export type PetLibraryState = z.infer<typeof PetLibraryState>
const encodedAsset = (limit: number) => z.string().max(4 * Math.ceil(limit / 3)).regex(/^[A-Za-z0-9+/]+=*$/)
export const PetAssetData = encodedAsset(MAX_PET_IMAGE_BYTES)
export const PetLoopData = encodedAsset(MAX_PET_LOOP_BYTES)
export const PetPerformanceData = encodedAsset(MAX_PET_PERFORMANCE_BYTES)
export const PetResourceData = z.object({ manifest: PetManifest, assets: z.object({ 'poses.webp': PetAssetData, 'walk.webp': PetAssetData, 'face.webp': PetAssetData, 'typing.webp': PetAssetData.optional(), 'typing-base.webp': PetAssetData.optional(), 'rest.webp': encodedAsset(MAX_PET_REST_BYTES).optional() }) }).superRefine((resource, ctx) => {
  if (Boolean(resource.manifest.rig.rest) !== Boolean(resource.assets['rest.webp'])) {
    ctx.addIssue({ code: 'custom', message: 'Missing or undeclared rest animation data' })
  }
  const typing = Boolean(resource.manifest.rig.typing)
  if (Boolean(resource.assets['typing.webp']) !== typing || Boolean(resource.assets['typing-base.webp']) !== typing) {
    ctx.addIssue({ code: 'custom', message: 'Typing resource data requires both image assets' })
  }
})
export type PetResourceData = z.infer<typeof PetResourceData>
