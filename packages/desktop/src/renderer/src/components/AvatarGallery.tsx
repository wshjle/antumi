import { useId, useLayoutEffect, useRef } from 'react'
import { t } from '../i18n'
import { CheckIcon } from './icons'

export type AvatarGalleryProps = {
  selected?: string; onSelect: (src: string) => void; disabled: boolean
}

type Group = { label: string; avatars: { src: string; label: string }[] }

export function AvatarGallery({ groups, showLabels, selected, onSelect, disabled }: AvatarGalleryProps & { groups: Group[]; showLabels?: boolean }) {
  const name = useId()
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const container = list.current
    const active = container?.querySelector<HTMLInputElement>('input:checked')?.closest('label')
    if (container && active && active.offsetTop + active.offsetHeight > container.clientHeight) container.scrollTop = active.offsetTop
  }, [])
  return <fieldset className="avatar-gallery" disabled={disabled}>
    <legend>{t('AgentAvatar.gallery')}</legend>
    <div ref={list} className="avatar-gallery-list" data-themes={showLabels || undefined}>
      {groups.map((group) => <div key={group.label} className="avatar-gallery-group" role="group" aria-label={group.label}>
        {showLabels && <span className="avatar-gallery-group-title">{group.label}</span>}
        {group.avatars.map(({ src, label }) => <label key={label} className="avatar-gallery-choice" title={label}>
          <input type="radio" className="visually-hidden" name={name} checked={selected === src}
            aria-label={label} onChange={() => onSelect(src)} />
          <img className="agent-avatar" src={src} alt="" draggable={false} />
          {selected === src && <span className="avatar-gallery-check" aria-hidden="true"><CheckIcon /></span>}
        </label>)}
      </div>)}
    </div>
  </fieldset>
}
