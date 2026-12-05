import { AVATAR_SIZE, LEGACY_AVATAR_SIZE, type UploadedAvatar } from '@antumi/protocol'
import { inspectImage } from './image-file'
import { Rejection } from './rejection'

export function requireAvatarImage({ src }: UploadedAvatar): void {
  const invalid = () => new Rejection('avatar-image-invalid', '头像需要是一张裁剪后的 WebP 图片')
  let image
  try {
    image = inspectImage(Buffer.from(src.slice(src.indexOf(',') + 1), 'base64'))
  } catch {
    throw invalid()
  }
  if (image.format !== 'webp' || image.width !== image.height || ![AVATAR_SIZE, LEGACY_AVATAR_SIZE].includes(image.width)) throw invalid()
}
