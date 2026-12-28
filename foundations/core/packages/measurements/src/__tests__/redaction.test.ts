import { consoleLogger } from '../context'
import { redactForLog, redactText } from '../redaction'

const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJhY2NvdW50IjoiMSJ9.c2lnbmF0dXJl'

describe('redactText', () => {
  it.each([
    ['GET /api/v1/statistics?token=abc.def&name=x 200', 'GET /api/v1/statistics?token=[REDACTED]&name=x 200'],
    ['/files?file=1&access_token=abc', '/files?file=1&access_token=[REDACTED]'],
    ['/login?code=123456#top', '/login?code=[REDACTED]#top'],
    [
      '/details?q=https%3A%2F%2Fa.b%2F%3Ftoken%3Dabc%26x%3D1',
      '/details?q=https%3A%2F%2Fa.b%2F%3Ftoken%3D[REDACTED]%26x%3D1'
    ],
    [
      'minio|minio:9000?accessKey=me&secretKey=pass&region=eu',
      'minio|minio:9000?accessKey=[REDACTED]&secretKey=[REDACTED]&region=eu'
    ],
    ['postgresql://root:p@ss@db:26257/x', 'postgresql://[REDACTED]@db:26257/x'],
    [`ws://localhost:3333/${jwt}?sessionId=1`, 'ws://localhost:3333/[REDACTED]?sessionId=1'],
    ['Authorization: Bearer abcdefgh123', 'Authorization: Bearer [REDACTED]']
  ])('masks the credentials in %s', (text, expected) => {
    expect(redactText(text)).toBe(expected)
  })

  it.each(['Password changed for a@b.c', 'https://a.b/tokens/list?page=2&author=x', 'mail to a@b.c via https://a.b/c'])(
    'keeps %s',
    (text) => {
      expect(redactText(text)).toBe(text)
    }
  )
})

describe('redactForLog', () => {
  it('masks texts by the name of their key at any depth', () => {
    expect(
      redactForLog({
        config: { Secret: 'a', port: 1, 'x-api-key': 'b', nested: [{ clientSecret: 'c' }] },
        tokens: ['d'],
        promptTokens: 12,
        hasPassword: true,
        workspace: 'w'
      })
    ).toEqual({
      config: { Secret: '[REDACTED]', port: 1, 'x-api-key': '[REDACTED]', nested: [{ clientSecret: '[REDACTED]' }] },
      tokens: ['[REDACTED]'],
      promptTokens: 12,
      hasPassword: true,
      workspace: 'w'
    })
  })

  it('keeps the fingerprint of a token, but not a token', () => {
    expect(redactForLog({ token: '0123456789abcdef' })).toEqual({ token: '0123456789abcdef' })
    expect(redactForLog({ token: jwt })).toEqual({ token: '[REDACTED]' })
  })

  it('keeps an error readable without the request it belongs to', () => {
    const err = Object.assign(new Error('GET https://a.b/?token=abc failed'), {
      code: 'ERR_BAD_REQUEST',
      config: { headers: { Authorization: 'Bearer private' } },
      response: { status: 401, data: 'private' },
      cause: new Error('Bearer private-token')
    })
    const result = redactForLog({ err }) as any
    expect(result.err).toMatchObject({
      message: 'GET https://a.b/?token=[REDACTED] failed',
      code: 'ERR_BAD_REQUEST',
      status: 401,
      cause: { message: 'Bearer [REDACTED]' }
    })
    expect(result.err.stack).toContain('redaction.test')
    expect(JSON.stringify(result)).not.toMatch(/private|abc/)
  })

  it('copes with circular values, dates and binary data', () => {
    const value: any = { date: new Date(0), data: new Uint8Array(7) }
    value.self = value
    expect(redactForLog(value)).toEqual({
      date: '1970-01-01T00:00:00.000Z',
      data: '[7 bytes]',
      self: '[Circular]'
    })
  })
})

describe('consoleLogger', () => {
  it('writes no credentials', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    consoleLogger({ password: 'private' }).error('failed at /x?token=private', {
      token: 'private',
      url: '/a?token=private'
    })
    expect(log).toHaveBeenCalledWith(
      'failed at /x?token=[REDACTED]',
      'token="[REDACTED]"',
      'url="/a?token=[REDACTED]"',
      'password="[REDACTED]"'
    )
    log.mockRestore()
  })

  it('accepts an error instead of a message', () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {})
    consoleLogger({}).error(new Error('failed at /x?token=private') as any)
    expect(log).toHaveBeenCalledWith(expect.objectContaining({ message: 'failed at /x?token=[REDACTED]' }))
    log.mockRestore()
  })
})
