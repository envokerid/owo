const REDACTED = '[REDACTED]'

const secretName =
  '(?:token|secret|password|passwd|authorization|cookie|api[-_.]?key|private[-_.]?key|access[-_.]?key|secret[-_.]?key|credentials?|jwt)'

const secretKey = new RegExp(`${secretName}s?$`, 'i')

// Query parameters, also inside an encoded address. Login codes and invites give access as well.
const secretParam = new RegExp(
  `((?:[?&]|%3F|%26)(?:[\\w.-]*${secretName}|code|otp|inviteid|signature|sig|x-amz-signature)(?:=|%3D))(?:[^&\\s#"'%]|%(?!26|23))+`,
  'gi'
)
const userInfo = /:\/\/[^\s/?#"']*@/g
const bearer = /\bBearer [\w.~+/=-]{8,}/g
const jwt = /\beyJ[\w-]+\.[\w-]+\.[\w-]*/g

// The account service logs this short keyed hash of a token, so that failures of one token can be matched.
const tokenFingerprint = /^[0-9a-f]{16}$/

// Parts of an HTTP client error that hold the request headers or the response body.
const requestDetails = new Set(['config', 'request', 'response', 'headers', 'options'])

/**
 * Removes tokens, passwords and other credentials from a text, such as an address or an error message.
 * @public
 */
export function redactText (text: string): string {
  return text
    .replace(jwt, REDACTED)
    .replace(secretParam, `$1${REDACTED}`)
    .replace(userInfo, `://${REDACTED}@`)
    .replace(bearer, `Bearer ${REDACTED}`)
}

/**
 * Returns a copy of a value that is safe to log. Texts under a key such as `token` or `clientSecret` are masked,
 * and errors keep their message and stack but not the request they belong to.
 * @public
 */
export function redactForLog (value: unknown, key: string = '', parents: object[] = []): unknown {
  if (typeof value === 'string') {
    if (value === '' || !secretKey.test(key)) return redactText(value)
    return key === 'token' && tokenFingerprint.test(value) ? value : REDACTED
  }
  if (value === null || typeof value !== 'object') return value
  if (parents.includes(value)) return '[Circular]'
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return `[${value.byteLength} bytes]`

  const path = [...parents, value]
  if (Array.isArray(value)) return value.map((it) => redactForLog(it, key, path))

  const result: Record<string, unknown> = {}
  if (value instanceof Error) {
    result.message = redactText(value.message)
    result.stack = redactText(value.stack ?? '')
    if (value.cause !== undefined) result.cause = redactForLog(value.cause, 'cause', path)
    const status = (value as { response?: { status?: unknown } }).response?.status
    if (status !== undefined) result.status = status
  } else if (typeof (value as { toJSON?: unknown }).toJSON === 'function') {
    return redactForLog((value as { toJSON: () => unknown }).toJSON(), key, path)
  }
  for (const [k, v] of Object.entries(value)) {
    if (value instanceof Error && (requestDetails.has(k) || k in result)) continue
    result[k] = redactForLog(v, k, path)
  }
  return result
}
