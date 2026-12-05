import { t } from '../i18n'
import { AvatarGallery, type AvatarGalleryProps } from './AvatarGallery'

// Keep the preset bytes in the gallery chunk until the dialog opens.
const images = import.meta.glob<string>('../assets/agent-avatars/*/*.webp', { eager: true, import: 'default', query: '?inline' })
const sets = new Map<string, string[]>()
for (const [path, src] of Object.entries(images).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) {
  const name = path.split('/').at(-2)
  if (!name) continue
  const group = sets.get(name) ?? []
  group.push(src)
  sets.set(name, group)
}

export default function AgentAvatarGallery(props: AvatarGalleryProps) {
  const groups = [...sets].map(([group, sources]) => ({
    label: t('AgentAvatar.galleryGroup', { group }),
    avatars: sources.map((src, index) => ({ src, label: t('AgentAvatar.galleryChoice', { group, number: index + 1 }) }))
  }))
  return <AvatarGallery {...props} groups={groups} />
}
