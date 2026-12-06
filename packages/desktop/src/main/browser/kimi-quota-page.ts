import { access, writeFile } from 'node:fs/promises'
import { WebContentsView } from 'electron'
import { BROWSER_VIEWPORT, KIMI_SUBSCRIPTION_URL } from '@antumi/protocol'
import { SubscriptionPageReading } from '@antumi/protocol/node'
import { readKimiQuotaDocument } from './kimi-quota-document.js'

export const KIMI_QUOTA_PARTITION = 'persist:antumi-kimi-quota'

// A fresh document per poll keeps an old, open subscription tab from reporting stale numbers.
export class KimiQuotaPage {
  private reader: WebContentsView | null = null
  private pending: Promise<SubscriptionPageReading | null> | null = null
  private closed = false

  constructor(private readonly enabledFile: string) {}

  async enable(): Promise<void> {
    await writeFile(this.enabledFile, '1', { mode: 0o600 })
  }

  read(): Promise<SubscriptionPageReading | null> {
    this.pending ??= this.load().catch(() => null).finally(() => { this.pending = null })
    return this.pending
  }

  close(): void {
    this.closed = true
    this.reader?.webContents.close()
  }

  private async load(): Promise<SubscriptionPageReading | null> {
    await access(this.enabledFile)
    if (this.closed) return null
    const view = new WebContentsView({ webPreferences: { partition: KIMI_QUOTA_PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false } })
    view.setBounds({ x: 0, y: 0, ...BROWSER_VIEWPORT })
    this.reader = view
    const contents = view.webContents
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    const origin = new URL(KIMI_SUBSCRIPTION_URL).origin
    contents.on('will-redirect', (event) => { if (event.isMainFrame && new URL(event.url).origin !== origin) event.preventDefault() })
    let timer: ReturnType<typeof setTimeout> | undefined
    const read = async () => {
      await contents.loadURL(KIMI_SUBSCRIPTION_URL)
      const raw: unknown = await contents.executeJavaScriptInIsolatedWorld(1001, [{ code: `(${readKimiQuotaDocument.toString()})()` }])
      return SubscriptionPageReading.nullable().parse(raw)
    }
    try {
      return await Promise.race([read(), new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 14_000) })])
    } finally {
      clearTimeout(timer)
      if (!contents.isDestroyed()) contents.close()
      this.reader = null
    }
  }
}
