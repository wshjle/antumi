import { expect, it } from 'vitest'
import { requireAvatarImage } from './avatar-image'

it.each([
  [160, 'UklGRiIAAABXRUJQVlA4TBUAAAAvn8AnAAcQ/Y/+BwAU6f9/iuh/6gcA'],
  [256, 'UklGRiQAAABXRUJQVlA4TBgAAAAv/8A/AAfQzF71uP8BAEX6/58i+p/6338=']
])('accepts square %i px avatars', (_size, data) => {
  expect(() => requireAvatarImage({ kind: 'upload', src: `data:image/webp;base64,${data}` })).not.toThrow()
})

it('rejects a non-square avatar at the larger resolution', () => {
  expect(() => requireAvatarImage({ kind: 'upload', src: 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4TBgAAAAv/sA/AAfQzF71uP8BAEX6/58i+p/6338=' }))
    .toThrow(expect.objectContaining({ reason: 'avatar-image-invalid' }))
})
