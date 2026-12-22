import { execFileSync } from 'node:child_process'
import { existsSync, renameSync, rmSync } from 'node:fs'
import { ENV, VERSIONS, buildDir } from './app'

const BACKUP = '.next-before-e2e'

/**
 * Builds the app twice, as two versions of it, pointed at the fake Supabase. Your own
 * .next is put back at the end. E2E_REUSE=1 skips building when both builds exist.
 */
export default function setup() {
  if (existsSync('.next') && !existsSync(BACKUP)) renameSync('.next', BACKUP)
  if (!process.env.E2E_REUSE || !VERSIONS.every(v => existsSync(buildDir(v)))) {
    for (const version of VERSIONS) {
      rmSync(buildDir(version), { recursive: true, force: true })
      execFileSync('npx', ['next', 'build'], { stdio: 'inherit', env: { ...process.env, ...ENV, NODE_ENV: 'production', NORTE_BUILD_ID: version } })
      renameSync('.next', buildDir(version))
    }
  }
  return () => {
    // A test that crashed while the app was running leaves its build in .next
    const missing = VERSIONS.find(version => !existsSync(buildDir(version)))
    if (missing && existsSync('.next')) renameSync('.next', buildDir(missing))
    if (!existsSync(BACKUP)) return
    // A server that is shutting down can write a few last files there
    rmSync('.next', { recursive: true, force: true })
    renameSync(BACKUP, '.next')
  }
}
