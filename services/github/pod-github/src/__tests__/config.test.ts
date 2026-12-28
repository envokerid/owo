describe('config', () => {
  const env = process.env

  beforeEach(() => {
    jest.resetModules()
    process.env = {
      ...env,
      ACCOUNTS_URL: 'http://localhost:3000',
      SERVER_SECRET: 'test-only-secret',
      APP_ID: '1',
      CLIENT_ID: 'id',
      CLIENT_SECRET: 'client-secret',
      PRIVATE_KEY: 'key',
      COLLABORATOR_URL: 'ws://localhost:3078',
      WEBHOOK_SECRET: 'test-only-webhook-secret'
    }
  })

  afterEach(() => {
    process.env = env
  })

  it('uses the given webhook secret', async () => {
    expect((await import('../config')).default.WebhookSecret).toBe('test-only-webhook-secret')
  })

  it.each([undefined, '', ' '])('refuses to start with the webhook secret %p', async (value) => {
    if (value === undefined) delete process.env.WEBHOOK_SECRET
    else process.env.WEBHOOK_SECRET = value
    await expect(import('../config')).rejects.toThrow('Missing env variables: WEBHOOK_SECRET')
  })
})
