const { execFile } = require('child_process')
const { dirname, join, resolve } = require('path')

const tsrsBin = join(dirname(require.resolve('tsrs/package.json')), 'bin', 'tsrs')

// The tsconfig files are shared with tools that still run on TypeScript 5.9 (ts-jest, svelte-check, ts-node, eslint).
// TypeScript 7 removed "moduleResolution": "node", and "bundler" is not accepted by 5.9 together with "module": "commonjs",
// so the module settings for tsrs are passed here. "preserve" matches how the code is built: by esbuild and webpack.
const moduleArgs = ['--module', 'preserve', '--moduleResolution', 'bundler']

// Only affects emitted JavaScript, which comes from esbuild, not tsrs. With ES modules it also makes tsrs reject
// decorated methods whose parameter types are imported without "type".
const emitArgs = ['--emitDecoratorMetadata', 'false']

/**
 * Type checks the project in cwd. Resolves to a list of errors, empty when the check passed.
 */
function runTsrs(args, { cwd = process.cwd(), signal } = {}) {
  const tsrsArgs = [tsrsBin, '-p', 'tsconfig.json', '--pretty', 'false', '--incremental', 'false', ...moduleArgs, ...emitArgs, ...args]
  return new Promise((resolvePromise) => {
    execFile(process.execPath, tsrsArgs, { cwd, signal, maxBuffer: Infinity }, (error, stdout, stderr) => {
      if (error == null) {
        resolvePromise([])
        return
      }
      const errors = stdout
        .split(/\r?\n(?=\S)/)
        .map((it) => it.trimEnd())
        .filter((it) => it !== '')
        .map((it) => it.replace(/^(.+?)(?=\(\d+,\d+\): )/, (file) => resolve(cwd, file)))
      if (errors.length === 0) {
        errors.push(`tsrs failed: ${stderr.trim() || error.message}`)
      }
      resolvePromise(errors)
    })
  })
}

module.exports = { runTsrs }
