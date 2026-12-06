import type { CSSProperties } from 'react'
import type { PetInteraction } from '@antumi/protocol'
import { usePetLibraryStore } from './pet-library'
import { setPreference, usePreferences } from './preferences'

export function usePetInteraction(id: string) {
  const installed = usePetLibraryStore((s) => s.state.installed.find((pet) => pet.id === id)?.interaction)
  const catalog = usePetLibraryStore((s) => s.state.catalog.find((pet) => pet.id === id)?.interaction)
  const override = usePreferences((s) => s.petInteraction[id])
  return { width: 100, height: 100, ...catalog, ...installed, ...override }
}

export function setPetInteraction(id: string, patch?: PetInteraction) {
  const saved = { ...usePreferences.getState().petInteraction }
  if (patch) saved[id] = { ...saved[id], ...patch }
  else delete saved[id]
  setPreference('petInteraction', saved)
}

type PetInteractionStyle = CSSProperties & Record<`--pet-${string}`, string | undefined>

export function petInteractionStyle(interaction: ReturnType<typeof usePetInteraction>): PetInteractionStyle {
  return {
    '--pet-hit-width': `${interaction.width}%`,
    '--pet-hit-height': `${interaction.height}%`,
    '--pet-outline': interaction.outlineColor
  }
}
