import { callHost, expose } from './type-ahk-webview.js'

expose('exercise', async () => {
  const result = await callHost('echo', '中文')
  let message
  try { await callHost('broken') } catch (error) { message = error.message }
  return [result.greeting, message, getComputedStyle(document.body).backgroundColor].join('|')
})
expose('broken', () => { throw new Error('page failure') })
expose('width', () => innerWidth)
expose('installInput', () => {
  const input = document.querySelector('input')
  input.focus()
  input.value = '输入日本語한글'
})
expose('input', () => document.querySelector('input').value)
