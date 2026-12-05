import { AVATAR_SIZE, UploadedAvatar } from '@antumi/protocol'

export function encodeCroppedAvatar(canvas: HTMLCanvasElement): UploadedAvatar | undefined {
  for (const quality of [0.92, 0.8, 0.6, 0.4, 0.2, 0]) {
    const encoded = UploadedAvatar.safeParse({ kind: 'upload', src: canvas.toDataURL('image/webp', quality) })
    if (encoded.success) return encoded.data
  }
}

export async function encodePresetAvatar(src: string, size: number): Promise<UploadedAvatar | undefined> {
  if (size === AVATAR_SIZE) return UploadedAvatar.parse({ kind: 'upload', src })
  const image = new Image()
  image.src = src
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) return
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, size, size)
  return encodeCroppedAvatar(canvas)
}
