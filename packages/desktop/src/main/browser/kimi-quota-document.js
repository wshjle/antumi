// Runs in an isolated world on the subscription page. Keep the function self-contained.
export async function readKimiQuotaDocument() {
  const deadline = Date.now() + 8000
  do {
    if (location.origin !== 'https://www.kimi.com' || location.pathname !== '/membership/subscription') return null
    const titles = Array.from(document.querySelectorAll('.usage-section-title'))
    const totals = titles.filter((title) => /^(总使用量|total usage)$/i.test(title.firstElementChild?.textContent.trim() ?? ''))
    if (totals.length === 1) {
      const title = totals[0]
      const percent = /^(\d{1,3}(?:\.\d+)?)\s*%$/.exec(title.children[1]?.textContent.trim() ?? '')
      // Kimi sets this to user.globalId on sign-in and clears it on sign-out.
      const globalId = localStorage.getItem('msh_apm_global_user_id')
      if (globalId && percent && Number(percent[1]) <= 100) {
        const section = title.closest('.usage-section')?.innerText ?? ''
        const date = /\b(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\b/.exec(section)
        const reset = date ? Date.parse(date[1] + 'T' + date[2]) : NaN
        return { globalId, usedPercent: Number(percent[1]), resetsAt: Number.isFinite(reset) ? reset : null }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  } while (Date.now() < deadline)
  return null
}
