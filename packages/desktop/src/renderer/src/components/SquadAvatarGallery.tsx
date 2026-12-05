import { t } from '../i18n'
import { AvatarGallery, type AvatarGalleryProps } from './AvatarGallery'
import dawn from '../assets/squad-avatars/ensemble/dawn.webp?inline'
import stage from '../assets/squad-avatars/ensemble/stage.webp?inline'
import sakura from '../assets/squad-avatars/ensemble/sakura.webp?inline'
import arcade from '../assets/squad-avatars/game/arcade.webp?inline'
import level from '../assets/squad-avatars/game/level.webp?inline'
import terminal from '../assets/squad-avatars/software/terminal.webp?inline'
import modules from '../assets/squad-avatars/software/modules.webp?inline'
import layout from '../assets/squad-avatars/web/layout.webp?inline'
import orbit from '../assets/squad-avatars/web/orbit.webp?inline'
import library from '../assets/squad-avatars/school/library.webp?inline'
import campus from '../assets/squad-avatars/school/campus.webp?inline'
import towers from '../assets/squad-avatars/company/towers.webp?inline'
import briefcase from '../assets/squad-avatars/company/briefcase.webp?inline'

export default function SquadAvatarGallery(props: AvatarGalleryProps) {
  const groups = [
    { label: t('SquadAvatar.ensemble'), avatars: [
      { src: dawn, label: t('SquadAvatar.dawn') },
      { src: stage, label: t('SquadAvatar.stage') },
      { src: sakura, label: t('SquadAvatar.sakura') }
    ] },
    { label: t('SquadAvatar.game'), avatars: [
      { src: arcade, label: t('SquadAvatar.arcade') },
      { src: level, label: t('SquadAvatar.level') }
    ] },
    { label: t('SquadAvatar.software'), avatars: [
      { src: terminal, label: t('SquadAvatar.terminal') },
      { src: modules, label: t('SquadAvatar.modules') }
    ] },
    { label: t('SquadAvatar.web'), avatars: [
      { src: layout, label: t('SquadAvatar.layout') },
      { src: orbit, label: t('SquadAvatar.orbit') }
    ] },
    { label: t('SquadAvatar.school'), avatars: [
      { src: library, label: t('SquadAvatar.library') },
      { src: campus, label: t('SquadAvatar.campus') }
    ] },
    { label: t('SquadAvatar.company'), avatars: [
      { src: towers, label: t('SquadAvatar.towers') },
      { src: briefcase, label: t('SquadAvatar.briefcase') }
    ] }
  ]
  return <AvatarGallery {...props} groups={groups} showLabels />
}
