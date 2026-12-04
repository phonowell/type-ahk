import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { record, run } from './report.js'

async function measureEdits(count) {
  const status = document.querySelector('#status')
  const output = document.querySelector('#output')
  const examples = document.querySelector('#example')
  function update(input, expectedStatus, expectedText) {
    return new Promise((resolve, reject) => {
      const observer = new MutationObserver(() => {
        if (status.textContent !== expectedStatus || !output.value.includes(expectedText)) return
        observer.disconnect()
        clearTimeout(timeout)
        resolve(performance.now() - start)
      })
      const timeout = setTimeout(() => {
        observer.disconnect()
        reject(new Error('Waiting for ' + expectedStatus + ' with ' + expectedText + ', got ' + output.value.slice(0, 100)))
      }, 5000)
      observer.observe(status, { childList: true })
      const start = performance.now()
      if (input() === false) {
        clearTimeout(timeout)
        observer.disconnect()
        reject(new Error('Editor did not accept insertion'))
      }
    })
  }
  await update(() => {
    examples.value = 'workspace'
    examples.dispatchEvent(new Event('change', { bubbles: true }))
  }, 'Compiled', 'PaletteInit')

  function insert(line) {
    const editor = document.querySelector('#source .cm-content')
    const last = editor.querySelector('.cm-line:last-child')
    editor.focus()
    document.getSelection().collapse(last, last.childNodes.length)
    return document.execCommand('insertText', false, '\n' + line)
  }

  const compiled = [], diagnostics = []
  for (let index = 0; index < count; index++) {
    const marker = 'benchmarkEdit' + index
    compiled.push(await update(() => insert('const ' + marker + ' = ' + index), 'Compiled', marker))
    diagnostics.push(await update(() => insert('const benchmarkInvalid: string = 42'), 'Compilation failed', 'TS2322'))
    await update(() => document.execCommand('undo'), 'Compiled', marker)
  }
  return { userAgent: navigator.userAgent, compiled, diagnostics }
}

export function benchmarkBrowser({ report, playground, samples, warmups }) {
  const args = ['--session', 'type-ahk-bench-' + randomUUID()]
  const browser = (command, options) => run('agent-browser', [...args, ...command], options)
  console.log('Measure Playground edits in Chromium')
  try {
    browser(['open', pathToFileURL(playground).href])
    browser(['wait', '--text', 'Compiled'])
    const result = JSON.parse(browser(['eval', '(' + measureEdits.toString() + ')(' + (samples + warmups) + ')'],
      { timeout: 6000 * (samples + warmups) + 10_000 }))
    report.environment.browser = result.userAgent
    record(report, 'playground', 'edit-to-output', 'ms', result.compiled.slice(warmups))
    record(report, 'playground', 'edit-to-diagnostic', 'ms', result.diagnostics.slice(warmups))
  } finally {
    browser(['close'])
  }
}
