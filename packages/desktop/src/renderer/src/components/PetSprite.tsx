import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { PetLoopPose } from '@antumi/protocol'
import { PetFrames } from './PetFrames'
import type { PerformanceClock } from '../pet-rest-playback'
import { BUILTIN_PET, usePetResource } from '../pet-library'
import type { PetLoopImages, PetResource } from '../pet-resource-cache'
import { PET_FRAME_SIZE, petRestOffsetRatio, petSitOffsetRatio, petWalkLayout } from '../pet-art-layout'
import { petGait } from '../pet-gait'
import { petFace } from '../pet-face'
import { usePetEyeTracking } from '../preferences'
import type { PetPose, PetSkin, PetSkinProps } from './pet-skin'
import { PetEyes } from './PetEyes'
import { PetWorkstation } from './PetWorkstation'
import './pet-sprite.css'

type RegisteredFrames = CSSProperties & { [name: `--pet-step-${number}`]: string }
const FRAME: Record<PetPose, number> = {
  idle: 0, waiting: 1, running: 2, review: 3, failed: 4, waving: 5,
  jumping: 6, sit: 7, nap: 8, hang: 9, peek: 0, sprint: 11
}

function usePoseImage(images: PetLoopImages | undefined, pose: PetLoopPose | undefined) {
  const [loaded, setLoaded] = useState<{ images: PetLoopImages; pose: PetLoopPose; url: string } | null>(null)
  useEffect(() => {
    if (!pose || !images) return
    let live = true
    void images.get(pose).then(async (url) => {
      if (!live) return
      const image = new Image(); image.src = url
      await image.decode()
      if (live) setLoaded({ images, pose, url })
    }).catch(() => { /* Keep the static pose when a loop is unavailable. */ })
    return () => { live = false }
  }, [images, pose])
  return loaded && loaded.images === images && loaded.pose === pose ? loaded.url : undefined
}

export function PetSprite({ resource = BUILTIN_PET, pose: requestedPose, walking, lookX, lookY, reduced, paused = false, allowIdleShow = true, onIdleShowEnd, size = 80 }:
  Omit<PetSkinProps, 'pose'> & { pose: PetPose | 'edge-grip'; resource?: PetResource; size?: number }) {
  const { manifest, atlas, walk } = resource
  const { rig, id: style } = manifest
  const edge = requestedPose === 'edge-grip'
  const pose = edge || (requestedPose === 'peek' && rig.peekMode === 'whole') ? 'idle' : requestedPose
  const loopPose = !reduced && !walking && manifest.poseLoops ? PetLoopPose.options.find((p) => p === requestedPose && manifest.poseLoops?.[p]) : undefined
  const loop = loopPose && manifest.poseLoops?.[loopPose]
  const loopImage = usePoseImage(resource.loops, loopPose)
  const showAtlas = allowIdleShow && loop ? loop.performances : undefined
  const showImage = usePoseImage(resource.performances, showAtlas ? loopPose : undefined)
  const whole = rig.frameMode === 'whole'
  const eyeTracking = usePetEyeTracking(style, manifest.eyeTrackingByDefault)
  const poseClocks = useMemo(() => new Map(PetLoopPose.options.map((p) => [p, {}] as const)), [resource])
  const standingClock = useMemo<PerformanceClock>(() => ({}), [resource])
  useEffect(() => {
    if (reduced) return
    const image = new Image(); image.src = walk
    void image.decode().catch(() => {})
  }, [walk, reduced])
  const registration = useMemo(() => {
    const result: RegisteredFrames = {}
    if (whole) return result
    for (const frame of rig.layout.walkNecks.keys()) {
      const placement = petWalkLayout(rig.layout, frame)
      result[`--pet-step-${frame}`] = `translate(${placement.x / PET_FRAME_SIZE * 100}%, ${placement.y / PET_FRAME_SIZE * 100}%) scaleY(${placement.scaleY})`
    }
    return result
  }, [rig, whole])
  const frame = edge ? 10 : FRAME[pose]
  const work = pose === 'running' && !walking && rig.typing && resource.typing ? <PetWorkstation images={resource.typing} rig={rig.typing} /> : null
  const face = edge || (whole && walking) ? undefined : petFace(rig, pose, walking)
  const restPose = !reduced && !walking && resource.rest && rig.rest && (requestedPose === 'idle' || requestedPose === 'sit') ? requestedPose : undefined
  const splitHead = !loopImage && !restPose && face && (!whole || pose === 'peek')
  const neck = face?.neck ?? rig.layout.idleNeck
  const lean = Math.max(-2.5, Math.min(2.5, lookX - lookY * 2))
  // Keep the whole join fixed, including arms crossing it; a rotated crop opens a wedge there.
  const look: CSSProperties = { transform: reduced ? 'none' : pose === 'peek' ? `rotate(${7 + lookX * 2 - lookY * 2}deg)` : `skewX(${-lean}deg)` }
  const sprite: RegisteredFrames = {
    ...registration,
    backgroundImage: `url(${walking ? walk : atlas})`,
    backgroundPosition: walking ? '0% 0%' : `${(frame % 4) * 100 / 3}% ${Math.floor(frame / 4) * 100 / 3}%`,
    transform: walking ? registration['--pet-step-0'] : undefined
  }
  const timing: CSSProperties & { '--pet-stride-duration': string; '--pet-neck': string; '--pet-neck-x': string; '--pet-arm-edge': string; '--pet-rest-offset': string } = {
    '--pet-rest-offset': `${petRestOffsetRatio(pose, petSitOffsetRatio(rig.layout)) * 100}%`,
    '--pet-arm-edge': `${rig.armEdge}%`,
    '--pet-stride-duration': `${petGait(size, pose === 'sprint').cycleMs}ms`,
    '--pet-neck': `${neck.y / PET_FRAME_SIZE * 100}%`,
    '--pet-neck-x': `${neck.x / PET_FRAME_SIZE * 100}%`
  }
  const eyes = eyeTracking && face?.eyes && <PetEyes rig={rig} texture={resource.texture} eyes={face.eyes} tones={face.tones} atlas={atlas} frame={walking ? 0 : frame} lookX={reduced ? 0 : lookX} lookY={reduced ? 0 : lookY} reduced={reduced} />
  const head = splitHead ? <span className="pet-head" style={look}>
    <span className="pet-head-frame" style={{ backgroundImage: `url(${atlas})`, backgroundPosition: walking ? '0% 0%' : sprite.backgroundPosition }} />
    {eyes}
  </span> : eyes
  const body = <span className="pet-art-body"><span className="pet-art-frame" style={sprite} /></span>
  const rest = restPose && rig.rest && resource.rest && <PetFrames key={restPose} columns={rig.rest.columns} rows={rig.rest.rows}
    clip={rig.rest[restPose]} image={resource.rest} pose={restPose} clock={standingClock} paused={paused}
    shows={restPose === 'idle' && allowIdleShow ? rig.rest.performances : undefined} onShowEnd={onIdleShowEnd}>{eyes}</PetFrames>
  const cycle = loop && loopImage && <PetFrames key={loopPose} columns={loop.columns} rows={Math.ceil(loop.frames / loop.columns)}
    clip={loop} crop={loop.crop} image={loopImage} pose={requestedPose} paused={paused} clock={loopPose ? poseClocks.get(loopPose) : undefined}
    shows={showImage ? showAtlas?.clips : undefined} showAtlas={showAtlas} showImage={showImage}>{eyes}</PetFrames>
  return (
    <span className="pet-art" style={timing} data-style={style} data-pose={edge ? requestedPose : pose} data-pose-loop={loopImage ? loopPose : undefined} data-working={work ? true : undefined} data-walking={walking || undefined} data-rigged={splitHead || undefined} data-reduced={reduced || undefined} aria-hidden="true">
      {cycle ?? work ?? rest ?? <>{body}{head}</>}
    </span>
  )
}

export function petSkin(resource: PetResource, size: number): PetSkin {
  const { rig, id } = resource.manifest
  const { head, idleNeck } = rig.layout, scale = size / PET_FRAME_SIZE
  const eyes = rig.faces.idle.eyes ?? []
  return {
    id, width: size, height: size,
    sitOffsetRatio: petSitOffsetRatio(rig.layout),
    hasIdleShows: Boolean(resource.rest && rig.rest?.performances.length),
    edgeGrip: rig.layout.edgeGripX === undefined ? undefined : {
      x: rig.layout.edgeGripX * scale,
      render: (reduced = false) => <PetSprite pose="edge-grip" resource={resource} size={size} walking={false} lookX={0} lookY={0} reduced={reduced} />
    },
    gazeOrigin: eyes.length ? { x: eyes.reduce((sum, eye) => sum + eye.x, 0) / eyes.length * scale, y: eyes.reduce((sum, eye) => sum + eye.y, 0) / eyes.length * scale } : undefined,
    head: rig.peekMode === 'whole' ? undefined : { bounds: { left: head.left * scale, top: head.top * scale, right: head.right * scale, bottom: head.bottom * scale }, neck: { x: idleNeck.x * scale, y: idleNeck.y * scale } },
    render: (props) => <PetSprite {...props} resource={resource} size={size} />
  }
}

export function usePetSkin(id: string, size: number, disabled = false): PetSkin {
  const resource = usePetResource(id, disabled)
  return useMemo(() => petSkin(resource, size), [resource, size])
}
