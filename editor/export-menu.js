const $ = (id) => document.getElementById(id)

export function closeExportMenu() {
  const menu = $('exportMenu')
  if (menu.hidden) return
  if (menu.contains(document.activeElement)) $('export').focus({ preventScroll: true })
  menu.hidden = true
  $('export').setAttribute('aria-expanded', 'false')
}

export function setupExportMenu() {
  const button = $('export')
  const menu = $('exportMenu')
  const misc = $('exportMisc')
  function open() {
    misc.open = false
    menu.hidden = false
    menu.scrollTop = 0
    button.setAttribute('aria-expanded', 'true')
  }
  button.onclick = () => (menu.hidden ? open() : closeExportMenu())
  misc.ontoggle = () => {
    if (misc.open) misc.scrollIntoView({ block: 'nearest' })
  }
  const dismissOutside = (event) => {
    if (!menu.hidden && !menu.contains(event.target) && !button.contains(event.target)) closeExportMenu()
  }
  document.addEventListener('pointerdown', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && !menu.hidden) {
        event.stopPropagation()
        closeExportMenu()
        button.focus()
      }
    },
    true,
  )
  button.onkeydown = menu.onkeydown = (event) => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
    event.preventDefault()
    if (menu.hidden) open()
    const actions = [...menu.querySelectorAll('button:enabled, summary, a')].filter(
      (el) => el.offsetWidth,
    )
    const index = actions.indexOf(document.activeElement)
    const next = event.key === 'ArrowDown' ? index + 1 : index <= 0 ? actions.length - 1 : index - 1
    actions[next % actions.length]?.focus()
  }
}
