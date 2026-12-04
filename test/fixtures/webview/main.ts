import { ExitApp, FileAppend, openWebView } from 'type-ahk/ahk'

try {
  const window = await openWebView('./ui/index.html', {
    title: 'type-ahk WebView2 acceptance',
    width: 480,
    height: 360,
    actions: {
      echo(text: string) { return { greeting: text + ' 日本語 한글' } },
      broken() { throw new Error('host failure') },
    },
  })
  const first = await window.call('exercise')
  if (first !== '中文 日本語 한글|host failure|rgb(17, 34, 51)') throw new Error('Bridge result: ' + first)
  let error = ''
  try { await window.call('broken') } catch (failure) {
    if (failure instanceof Error) error = failure.message
  }
  if (error !== 'page failure') throw new Error('Page error: ' + error)
  window.hide()
  window.show()
  window.maximize()
  window.restore()
  window.setSize(640, 420)
  if (await window.call('width') !== 640) throw new Error('Page did not resize with the window')
  await window.call('installInput')
  if (await window.call('input') !== '输入日本語한글') throw new Error('Unicode input did not survive')
  window.close()
  FileAppend('webview ok\n', '*', 'UTF-8-RAW')
  ExitApp(0)
} catch (failure) {
  FileAppend((failure instanceof Error ? failure.message : 'unknown failure') + '\n', '**', 'UTF-8-RAW')
  ExitApp(1)
}
