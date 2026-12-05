import { useCore } from '../core-store'
import { SquadIcon } from './icons'

export function SquadAvatar({ id }: { id: string }) {
  const avatar = useCore((state) => state.squadAvatars[id]?.avatar)
  return avatar ? <img className="squad-avatar" src={avatar.src} alt="" draggable={false} /> : <SquadIcon />
}
