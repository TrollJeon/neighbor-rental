import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

type PackageManifest = {
  scripts: Record<string, string>
}

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'),
) as PackageManifest

describe('CI 실행 스크립트', () => {
  it('[CI-BUILD-001] lint, type-check, test, build 명령이 선언되어 있다', () => {
    expect(manifest.scripts.lint).toBe('oxlint')
    expect(manifest.scripts.test).toBe('vitest run')
    expect(manifest.scripts.build).toContain('tsc -b')
    expect(manifest.scripts.build).toContain('vite build')
  })
})
