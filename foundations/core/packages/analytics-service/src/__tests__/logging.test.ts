import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { SplitLogger } from '../logging'

describe('SplitLogger', () => {
  it('writes no credentials to any log file', async () => {
    const root = mkdtempSync(join(tmpdir(), 'split-logger-'))
    try {
      const logger = new SplitLogger('test', { root })
      const requests = logger.childLogger('requests', { enableConsole: 'true' })
      requests.info('GET /api/v1/statistics?token=private 200')
      logger.error('failed', {
        config: { Secret: 'private', port: 3078 },
        err: Object.assign(new Error('refused'), { config: { headers: { Authorization: 'private' } } })
      })
      logger.error(new Error('unreachable /x?token=private') as any)
      await new Promise((resolve) => setTimeout(resolve, 500))
      await requests.close?.()
      await logger.close()

      const logs = readdirSync(root)
        .filter((it) => it.endsWith('.log') && !it.includes('audit'))
        .map((it) => readFileSync(join(root, it), 'utf8'))
      expect(logs.length).toBeGreaterThanOrEqual(2)
      expect(logs.join()).not.toContain('private')
      expect(logs.join()).toContain('statistics?token=[REDACTED] 200')
      expect(logs.join()).toContain('unreachable /x?token=[REDACTED]')
      expect(logs.filter((it) => it.includes('refused') && it.includes('3078'))).toHaveLength(2)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
