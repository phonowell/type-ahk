import { callHost, expose } from './type-ahk-webview.js'

const search = document.querySelector('#search')
const list = document.querySelector('#workspaces')
const status = document.querySelector('#status')
let matches = []
let selected = 0
let revision = 0
let launching = false
let latestSearch = Promise.resolve()

function select(index) {
  selected = Math.min(Math.max(index, 0), Math.max(matches.length - 1, 0))
  for (const [position, button] of [...list.querySelectorAll('button')].entries()) {
    button.setAttribute('aria-current', String(position === selected))
    if (position === selected) button.scrollIntoView({ block: 'nearest' })
  }
}

async function update() {
  const current = ++revision
  try {
    const entries = await callHost('search', search.value)
    if (current !== revision) return
    matches = entries
    list.replaceChildren(...entries.map(({ id, label }) => {
      const item = document.createElement('li')
      const button = document.createElement('button')
      button.type = 'button'
      button.textContent = label
      button.addEventListener('click', () => launch(id))
      item.append(button)
      return item
    }))
    status.textContent = entries.length ? '' : 'No matching workspaces'
    select(0)
  } catch (error) {
    if (current === revision) {
      matches = []
      list.replaceChildren()
      status.textContent = error.message
    }
  }
}

async function launch(id) {
  if (launching) return
  launching = true
  try {
    status.textContent = (await callHost('launch', id)).join(' · ')
  } catch (error) {
    status.textContent = error.message
  } finally {
    launching = false
  }
}

function refresh() {
  latestSearch = update()
  return latestSearch
}

search.addEventListener('input', refresh)
document.addEventListener('keydown', event => {
  if (event.isComposing || event.keyCode === 229) return
  if (event.key === 'Escape') {
    event.preventDefault()
    callHost('hide').catch(error => { status.textContent = error.message })
  }
  if (event.target !== search) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    select(selected + (event.key === 'ArrowDown' ? 1 : -1))
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    const current = revision
    latestSearch.then(() => {
      if (current === revision && matches[selected]) launch(matches[selected].id)
    })
  }
})
expose('focusSearch', () => {
  search.value = ''
  search.focus()
  return refresh()
})
