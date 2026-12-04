import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { record, run } from './report.js'

async function measureEdits(offset, count) {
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
  if (examples.value !== 'workspace') {
    await update(() => {
      examples.value = 'workspace'
      examples.dispatchEvent(new Event('change', { bubbles: true }))
    }, 'Compiled', 'PaletteInit')
  }

  const workspace = JSON.parse(document.querySelector('#workspace-example').textContent)
  const source = workspace.files[workspace.entry].trimEnd()
  function edit(line) {
    const editor = document.querySelector('#source .cm-content')
    const first = editor.querySelector('.cm-line')
    const last = editor.querySelector('.cm-line:last-child')
    editor.focus()
    document.getSelection().setBaseAndExtent(first, 0, last, last.childNodes.length)
    return document.execCommand('insertText', false, source + '\n' + line)
  }

  const compiled = [], diagnostics = []
  for (let index = offset; index < offset + count; index++) {
    const marker = 'benchmarkEdit' + index
    compiled.push(await update(() => edit('const ' + marker + ' = ' + index), 'Compiled', marker))
    diagnostics.push(await update(() => edit('const benchmarkInvalid: string = 42'), 'Compilation failed', 'TS2322'))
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
    const compiled = [], diagnostics = []
    for (let offset = 0; offset < samples + warmups; offset += 5) {
      const count = Math.min(5, samples + warmups - offset)
      const expression = '(' + measureEdits.toString() + ')(' + offset + ', ' + count + ')'
      const result = JSON.parse(browser(['eval', expression]))
      report.environment.browser = result.userAgent
      compiled.push(...result.compiled)
      diagnostics.push(...result.diagnostics)
    }
    record(report, 'playground', 'edit-to-output', 'ms', compiled.slice(warmups))
    record(report, 'playground', 'edit-to-diagnostic', 'ms', diagnostics.slice(warmups))
  } finally {
    browser(['close'])
  }
}
