import { useState } from 'react'
import { agentDescriptor, type AgentUsage } from '@antumi/protocol'
import { t } from '../i18n'
import { perform, setSettingsOpen, showBrowserTab, useCore } from '../core-store'

export function MonthlyQuotaLink({ usage }: { usage: AgentUsage }) {
  const canConnect = useCore((s) => s.rpc?.features.includes('subscription-quota-page'))
  const [opening, setOpening] = useState(false)
  const page = agentDescriptor(usage.agent).monthlyQuotaPage
  const monthly = usage.windows.find((window) => window.kind === 'monthly' && window.model === null)
  if (!page || (monthly && monthly.source !== 'subscription-page')) return null
  if (canConnect) {
    const open = async () => {
      setOpening(true)
      try {
        const tab = await perform((rpc) => rpc.call(page.connect, {}))
        if (tab) {
          setSettingsOpen(false)
          showBrowserTab(tab.tabId)
        }
      } finally { setOpening(false) }
    }
    return <span>
      {usage.subscriptionAccountMismatch && <span className="muted">{t('UsageBar.subscriptionAccountMismatch')} </span>}
      <button type="button" disabled={opening} className="link-button settings-link" onClick={() => void open()} title={t('UsageBar.connectSubscriptionHint')}>
        {t(monthly ? 'UsageBar.viewMonthlyQuota' : 'UsageBar.connectSubscription')}
      </button>
    </span>
  }
  return <a className="link-button settings-link" href={page.url} target="_blank" rel="noreferrer">{t('UsageBar.viewMonthlyQuota')}</a>
}
