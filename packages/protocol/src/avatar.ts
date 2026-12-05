import { z } from 'zod'

export const AVATAR_SIZE = 256
export const LEGACY_AVATAR_SIZE = 160
export const UploadedAvatar = z.object({
  kind: z.literal('upload'),
  src: z.string().max(96_000).regex(/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/)
})
export type UploadedAvatar = z.infer<typeof UploadedAvatar>
