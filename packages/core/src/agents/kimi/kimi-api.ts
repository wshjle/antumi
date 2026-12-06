import { execFile, spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { Client } from 'undici'
import { z } from 'zod'
import { launchFile } from '@antumi/protocol/node'
import { buildActiveAgentChildEnv, refreshActiveAgentProxy } from '../../agent-proxy'

type Route = 'auth' | 'oauth/usage' | 'oauth/userinfo' | 'models' | 'config'
type KimiApi = (route: Route) => Promise<unknown>
const Envelope = z.object({ code: z.literal(0), data: z.unknown() })

// The CLI owns OAuth and its refresh. A short-lived local API works with the desktop closed,
// without reading credentials or creating an ACP session to inspect configuration.
function openKimiApi(command: string) {
  const env = buildActiveAgentChildEnv('kimi', { NO_COLOR: '1', FORCE_COLOR: '0' })
  const launch = launchFile(command, ['web', '--no-open', '--host', '127.0.0.1', '--port', '0'], env)
  const child = spawn(launch.file, launch.args, { cwd: tmpdir(), env: launch.env, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })
  let client: Client | undefined
  const kill = () => {
    if (child.exitCode !== null || child.signalCode !== null) return
    if (process.platform === 'win32' && child.pid) {
      execFile('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, timeout: 3000 }, (error) => { if (error) child.kill() })
    } else child.kill('SIGKILL')
  }
  process.once('exit', kill)
  const closed = new Promise<void>((resolve) => child.once('close', () => {
    process.off('exit', kill)
    resolve()
  }))
  const ready = new Promise<KimiApi>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Kimi API startup timed out')), 10_000)
    child.once('error', reject)
    void closed.then(() => {
      clearTimeout(timer)
      reject(new Error('Kimi API closed'))
    })
    let banner = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      if (client) return
      banner += chunk
      if (banner.length > 32_768) { reject(new Error('Unexpected Kimi API banner')); return }
      const address = /http:\/\/127\.0\.0\.1:(\d+)\/#token=([\w-]+)(?=\s)/.exec(banner)
      if (!address) return
      clearTimeout(timer)
      const port = Number(address[1])
      if (!Number.isInteger(port) || port < 1 || port > 65535) { reject(new Error('Invalid Kimi API port')); return }
      const local = new Client(`http://127.0.0.1:${port}`)
      client = local
      const authorization = `Bearer ${address[2]}`
      banner = ''
      resolve(async (route) => {
        const { body, statusCode } = await local.request({ method: 'GET', path: `/api/v1/${route}`, headers: { authorization }, signal: AbortSignal.timeout(12_000) })
        if (statusCode !== 200) { await body.dump(); throw new Error(`Kimi local API returned ${statusCode}`) }
        return Envelope.parse(await body.json()).data
      })
    })
  })
  return {
    ready, readers: 0,
    async close() {
      await client?.destroy()
      if (process.platform === 'win32') kill()
      else child.kill()
      const force = setTimeout(kill, 1500)
      try { await closed } finally { clearTimeout(force) }
    }
  }
}

const probes = new Map<string, ReturnType<typeof openKimiApi>>()

export async function withKimiApi<T>(command: string, read: (get: KimiApi) => Promise<T>): Promise<T> {
  await refreshActiveAgentProxy()
  const server = probes.get(command) ?? openKimiApi(command)
  probes.set(command, server)
  server.readers++
  try {
    return await read(await server.ready)
  } finally {
    if (--server.readers === 0) {
      probes.delete(command)
      await server.close()
    }
  }
}
