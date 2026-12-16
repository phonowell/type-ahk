import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { revision } from '../test/test262-scope.js'

const target = resolve(process.argv[2] ?? '.cache/test262')
function git(args, options = {}) {
  const result = spawnSync('git', args, {
    cwd: options.cwd ?? process.cwd(), encoding: 'utf8', stdio: options.inherit ? 'inherit' : 'pipe',
  })
  if (result.status !== 0) throw new Error(result.stderr?.trim() || result.stdout?.trim() || 'git ' + args.join(' ') + ' failed')
  return result.stdout?.trim()
}

if (existsSync(join(target, '.git'))) {
  const current = git(['rev-parse', 'HEAD'], { cwd: target })
  if (current !== revision) throw new Error(target + ' is not the pinned Test262 revision ' + revision)
  console.log('Test262 ' + revision + ' is already available at ' + target)
} else {
  mkdirSync(target, { recursive: true })
  git(['init', '-q'], { cwd: target })
  git(['remote', 'add', 'origin', 'https://github.com/tc39/test262.git'], { cwd: target })
  git(['fetch', '--depth', '1', 'origin', revision], { cwd: target, inherit: true })
  git(['checkout', '-q', 'FETCH_HEAD'], { cwd: target })
  console.log('Fetched Test262 ' + revision + ' into ' + target)
}
