import { t, tr } from '../i18n'

export function TaskWorktreeChoice({ checked, onChange, disabled }: { checked: boolean; onChange: (checked: boolean) => void; disabled: boolean }) {
  return <label className="chat-draft-worktree" title={t('NewTaskDialog.worktreeHint')}>
    {tr('ConversationDraft.newWorktree', { value1: <input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /> })}
  </label>
}
