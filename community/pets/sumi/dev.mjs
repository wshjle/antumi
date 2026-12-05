import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = new URL('../../../', import.meta.url)
const result = spawnSync(process.execPath, ['--run', 'dev'], {
  cwd: fileURLToPath(root),
  stdio: 'inherit',
  env: {
    ...process.env,
    ANTUMI_HOME: fileURLToPath(new URL('work/sumi-demo/', root)),
    ANTUMI_PET_DIRECTORY: fileURLToPath(new URL('.', import.meta.url))
  }
})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
