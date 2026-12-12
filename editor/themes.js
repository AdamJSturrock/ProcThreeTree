// Keep appearance preferences out of recipes, undo and the renderer.
import { svg } from './icons.js'
import './themes.css'

const choices = [
  ['light', 'Grove', 'light'],
  ['dark', 'Pine', 'dark'],
  ['coast', 'Coast', 'light'],
  ['midnight', 'Midnight', 'dark'],
  ['sandstone', 'Sandstone', 'light'],
  ['graphite', 'Graphite', 'dark'],
  ['plum', 'Plum', 'dark'],
  ['alpine', 'Alpine', 'light'],
  ['ember', 'Ember', 'dark'],
  ['lagoon', 'Lagoon', 'dark'],
  ['orchid', 'Orchid', 'light'],
  ['contrast', 'High contrast', 'dark'],
]
const valid = (id) => id === 'system' || choices.some(([value]) => value === id)
const storageKey = 'tree-theme'

export function setupThemes() {
  const root = document.documentElement
  const launcher = document.getElementById('theme')
  const picker = document.getElementById('themePicker')
  const grid = document.getElementById('themeGrid')
  const media = matchMedia('(prefers-color-scheme: dark)')
  const urlTheme = new URLSearchParams(location.search).get('theme')
  let saved
  try {
    saved = localStorage.getItem(storageKey)
  } catch {}
  let selected = valid(urlTheme) ? urlTheme : valid(saved) ? saved : 'system'
  let preview = null

  for (const [id, name] of choices) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.choice = id
    button.innerHTML = `
      <span aria-hidden="true" class="themeSample" data-theme="${id}">
        <span></span>${svg('TreePine')}<span></span>
      </span>
      <span class="themeName">${name}${svg('Check')}</span>`
    grid.append(button)
  }
  const buttons = [...picker.querySelectorAll('[data-choice]')]
  const system = () => (media.matches ? 'dark' : 'light')
  const resolve = (id) => choices.find(([value]) => value === (id === 'system' ? system() : id))
  function render() {
    const [id, , scheme] = resolve(preview || selected)
    root.dataset.theme = id
    root.classList.toggle('dark', scheme === 'dark')
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.choice === selected))
    }
    document.getElementById('systemTheme').textContent = resolve('system')[1]
    launcher.title = 'Editor theme · ' + (selected === 'system' ? 'System' : resolve(selected)[1])
  }
  function show(id) {
    preview = id
    render()
  }
  function position() {
    const rect = launcher.getBoundingClientRect()
    const left = Math.max(8, Math.min(rect.x + rect.width / 2 - 172, innerWidth - 352))
    picker.style.left = left + 'px'
    picker.style.top = rect.bottom + 7 + 'px'
  }
  function commit(id, restoreFocus = true) {
    if (!valid(id)) throw RangeError('Unknown theme')
    selected = id
    try {
      localStorage.setItem(storageKey, id)
    } catch {}
    // A shared link can preview a theme. An explicit choice takes precedence on reload.
    if (urlTheme !== null) {
      try {
        const url = new URL(location.href)
        url.searchParams.delete('theme')
        history.replaceState(history.state, '', url)
      } catch {}
    }
    show(null)
    picker.hidePopover()
    if (restoreFocus) launcher.focus({ preventScroll: true })
  }
  for (const button of buttons) {
    const id = button.dataset.choice
    button.onclick = () => commit(id)
    button.onpointerenter = (e) => {
      if (e.pointerType === 'mouse') show(id)
    }
    button.onpointerleave = () => show(null)
    button.onfocus = () => {
      if (button.matches(':focus-visible')) show(id)
    }
    button.onblur = () => show(null)
  }
  picker.addEventListener('beforetoggle', (e) => {
    const opening = e.newState === 'open'
    launcher.setAttribute('aria-expanded', String(opening))
    if (opening) position()
    else show(null)
  })
  window.addEventListener('resize', () => {
    if (picker.matches(':popover-open')) position()
  })
  picker.addEventListener('keydown', (e) => {
    e.stopPropagation()
    const index = buttons.indexOf(e.target)
    if (index < 0) return
    const next = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      ArrowUp: index - 2,
      ArrowDown: index === 0 ? 1 : index + 2,
      Home: 0,
      End: buttons.length - 1,
    }[e.key]
    if (typeof next !== 'number') return
    e.preventDefault()
    buttons[Math.max(0, Math.min(buttons.length - 1, next))].focus()
  })
  media.addEventListener('change', render)
  render()
  return {
    state: () => ({
      selected,
      active: resolve(selected)[0],
      choices: [['system', 'Follow system', 'auto'], ...choices].map(([id, name, mode]) => ({
        id,
        name,
        mode,
      })),
    }),
    select: (id) => commit(id, false),
  }
}
