import { svg } from './icons.js'
import './workspace.css'

const $ = (id) => document.getElementById(id)
const mobile = matchMedia('(max-width: 880px)')
const key = 'treegen.workspace.v1'
const clamp = (v, lo, hi) => Math.max(Math.min(lo, hi), Math.min(v, hi))
const sides = ['left', 'right']
const names = ['library', 'inspector']
const other = (name) => names[1 - names.indexOf(name)]
const opposite = (side) => (side === 'left' ? 'right' : 'left')
const minWidth = { library: 254, inspector: 304 }
const defaults = () => ({ library: { side: 'left' }, inspector: { side: 'right' } })
function restore() {
  const state = defaults()
  try {
    const stored = JSON.parse(localStorage.getItem(key))
    for (const name of names) {
      const saved = stored?.[name]
      if (!sides.includes(saved?.side)) continue
      const panel = state[name]
      panel.side = saved.side
      for (const field of ['x', 'y', 'width', 'height', 'drawer'])
        if (Number.isFinite(saved[field])) panel[field] = saved[field]
      panel.floating = saved.floating === true
      panel.closed = saved.closed === true
    }
    state.inspector.side = opposite(state.library.side)
  } catch {}
  return state
}
function button(parent, id, title, icon) {
  const btn = document.createElement('button')
  btn.id = id
  btn.title = title
  btn.setAttribute('aria-label', title)
  btn.innerHTML = svg(icon)
  parent.append(btn)
  return btn
}

export function setupWorkspace(main, library) {
  let state = restore(),
    drag
  const menu = $('workspaceMenu')
  const target = document.createElement('div')
  target.id = 'dockTarget'
  target.hidden = true
  main.append(target)
  const ui = {}
  const isDocked = (panel) => !panel.closed && !panel.floating
  const width = () => main.clientWidth
  const height = () => main.clientHeight
  const standard = (name) =>
    name === 'library' ? clamp(width() * 0.21, 268, 336) : clamp(width() * 0.245, 314, 398)
  const dockBudget = () => width() - Math.min(410, Math.max(306, width() * 0.31))
  function maxWidth(name) {
    if (mobile.matches || state[name].floating) return width() - 12
    const sibling = other(name)
    return dockBudget() - (isDocked(state[sibling]) ? minWidth[sibling] : 0)
  }
  function size(name) {
    const panel = state[name]
    if (mobile.matches)
      return clamp(panel.drawer ?? Math.min(404, width() - 22), minWidth[name], width() - 12)
    return clamp(panel.width ?? standard(name), minWidth[name], maxWidth(name))
  }
  function layout() {
    let available = dockBudget()
    const widths = { left: 0, right: 0 }
    // The actively resized panel takes priority, with the other kept usable.
    const first = drag?.name ?? 'library'
    for (const name of [first, other(first)]) {
      const panel = state[name],
        el = $(name)
      const { grip, float, close, reopen, corner } = ui[name]
      const side = mobile.matches ? defaults()[name].side : panel.side
      const free = !mobile.matches && panel.floating
      const hidden = !mobile.matches && panel.closed
      const docked = !mobile.matches && isDocked(panel)
      let w = size(name)
      if (docked) {
        w = Math.min(w, available)
        widths[side] = w
        available -= w
      }
      const h = clamp(panel.height ?? height() - 40, Math.min(430, height() - 12), height() - 12)
      const x = clamp(panel.x ?? (side === 'left' ? 24 : width() - w - 24), 6, width() - w - 6)
      const y = clamp(panel.y ?? 20, 6, height() - h - 6)
      el.classList.toggle('isFloating', !!free)
      el.classList.toggle('isClosed', !!hidden)
      el.dataset.side = side
      el.style.setProperty('--panel-width', Math.round(w) + 'px')
      el.style.setProperty('--panel-height', Math.round(h) + 'px')
      el.style.setProperty('--x', Math.round(x) + 'px')
      el.style.setProperty('--y', Math.round(y) + 'px')
      el.querySelector('.panelBar').title = mobile.matches
        ? 'Swipe out to close · Double-tap to reset width'
        : 'Drag to move · Double-click to dock or float'
      grip.setAttribute('aria-valuenow', Math.round(w))
      grip.setAttribute('aria-valuemin', Math.min(minWidth[name], Math.round(w)))
      grip.setAttribute('aria-valuemax', Math.round(maxWidth(name)))
      corner.hidden = !free
      reopen.hidden = !hidden
      reopen.dataset.side = side
      const title = free ? 'Dock panel' : 'Float panel'
      if (float.title !== title) {
        float.title = title
        float.setAttribute('aria-label', title)
        float.innerHTML = svg(free ? 'Pin' : 'AppWindow')
      }
      if (close.dataset.side !== side || close.dataset.mobile !== String(mobile.matches)) {
        close.dataset.side = side
        close.dataset.mobile = String(mobile.matches)
        close.innerHTML = svg(
          mobile.matches ? 'X' : side === 'left' ? 'PanelLeftClose' : 'PanelRightClose',
        )
        reopen.innerHTML = svg(side === 'left' ? 'PanelLeftOpen' : 'PanelRightOpen')
      }
      ui[name].toggle.setAttribute('aria-pressed', String(!hidden))
    }
    for (const side of sides) main.style.setProperty('--dock-' + side, Math.round(widths[side]) + 'px')
  }
  function save() {
    layout()
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {}
  }
  function front(name) {
    for (const id of names) $(id).classList.toggle('front', name === id)
  }
  function dock(name, side) {
    const panel = state[name]
    panel.floating = false
    panel.side = side
    state[other(name)].side = opposite(side)
  }
  function togglePanel(name) {
    if (mobile.matches) {
      $(name).classList.remove('open')
      return
    }
    const panel = state[name]
    panel.closed = !panel.closed
    main.classList.remove('clean')
    save()
    if (panel.closed) ui[name].reopen.focus({ preventScroll: true })
    else ui[name].close.focus({ preventScroll: true })
  }
  function resize(name, delta) {
    const panel = state[name]
    const field = mobile.matches ? 'drawer' : 'width'
    panel[field] = $(name).offsetWidth + delta
    panel[field] = size(name)
    if (!mobile.matches && panel.floating) {
      panel.x = drag?.left ?? $(name).offsetLeft
      panel.width = Math.min(panel.width, width() - panel.x - 6)
    }
    if (!mobile.matches && isDocked(panel)) {
      const sibling = other(name)
      if (isDocked(state[sibling]) && panel.width + size(sibling) > dockBudget())
        state[sibling].width = dockBudget() - panel.width
    }
  }
  function start(event, name, mode) {
    if (drag || event.button !== 0 || !event.isPrimary || event.target.closest('button')) return
    const rect = $(name).getBoundingClientRect()
    const bounds = main.getBoundingClientRect()
    drag = {
      name,
      mode,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      left: rect.left - bounds.left,
      top: rect.top - bounds.top,
      w: rect.width,
      h: rect.height,
      original: structuredClone(state),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.preventDefault()
  }
  function move(event) {
    if (!drag || event.pointerId !== drag.id) return
    const { name, mode } = drag,
      panel = state[name]
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 4) return
    drag.moved = true
    main.dataset.drag = mode
    if (mode === 'move') {
      if (mobile.matches) {
        const distance = name === 'library' ? Math.min(0, dx) : Math.max(0, dx)
        $(name).style.translate = distance + 'px'
        drag.dismiss = Math.abs(distance) > Math.min(90, drag.w * 0.3)
        return
      }
      panel.floating = true
      panel.width = drag.w
      panel.height = drag.original[name].floating
        ? drag.h
        : Math.min(drag.h, Math.max(445, height() * 0.78))
      panel.x = drag.left + dx
      panel.y = drag.top + dy
      drag.side = event.clientX < 48 ? 'left' : event.clientX > width() - 48 ? 'right' : null
      target.hidden = !drag.side
      if (drag.side) {
        target.dataset.side = drag.side
        target.textContent = 'Dock ' + drag.side
      }
    } else {
      const sign = $(name).dataset.side === 'left' || (panel.floating && !mobile.matches) ? 1 : -1
      resize(name, drag.w + dx * sign - $(name).offsetWidth)
      if (mode === 'corner') panel.y = drag.top
      if (mode === 'corner') panel.height = clamp(drag.h + dy, 430, height() - drag.top - 6)
    }
    layout()
  }
  function finish(cancel = false) {
    if (!drag) return
    const { name, side, dismiss, moved, original } = drag
    drag = null
    target.hidden = true
    delete main.dataset.drag
    $(name).style.translate = ''
    if (!moved) return
    if (cancel) state = original
    else if (dismiss) $(name).classList.remove('open')
    else if (side) dock(name, side)
    save()
  }
  for (const name of names) {
    const el = $(name),
      bar = el.querySelector('.panelBar')
    const label = name === 'library' ? 'asset library' : 'inspector'
    const float = button(bar, name + 'Float', 'Float panel', 'AppWindow')
    const close = button(bar, name + 'Close', 'Close ' + label, 'X')
    const reopen = button(main, name + 'Open', 'Show ' + label, 'PanelLeftOpen')
    reopen.className = 'reopen'
    float.onclick = () => {
      const panel = state[name]
      panel.floating = !panel.floating
      front(name)
      save()
    }
    bar.ondblclick = (e) => {
      if (e.target.closest('button')) return
      if (mobile.matches) {
        delete state[name].drawer
        save()
      } else float.click()
    }
    close.onclick = reopen.onclick = () => togglePanel(name)
    const grip = document.createElement('div'),
      corner = document.createElement('div')
    grip.className = 'resizeGrip'
    grip.setAttribute('role', 'separator')
    grip.setAttribute('aria-orientation', 'vertical')
    grip.setAttribute('aria-label', 'Resize ' + label)
    grip.title = 'Drag to resize · Double-click to reset width'
    grip.tabIndex = 0
    grip.onkeydown = (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
      event.preventDefault()
      const sign = el.dataset.side === 'left' || el.classList.contains('isFloating') ? 1 : -1
      resize(name, (event.key === 'ArrowRight' ? 1 : -1) * sign * (event.shiftKey ? 40 : 12))
      save()
    }
    grip.ondblclick = () => {
      delete state[name][mobile.matches ? 'drawer' : 'width']
      save()
    }
    corner.className = 'resizeGrip corner'
    corner.title = 'Resize floating panel'
    el.append(grip, corner)
    el.addEventListener('pointerdown', () => front(name))
    for (const [handle, mode] of [
      [bar, 'move'],
      [grip, 'resize'],
      [corner, 'corner'],
    ]) {
      handle.onpointerdown = (e) => start(e, name, mode)
      handle.onpointermove = move
      handle.onpointerup = (e) => {
        if (e.pointerId === drag?.id) finish()
      }
      handle.onlostpointercapture = (e) => {
        if (e.pointerId === drag?.id) finish(true)
      }
    }
    const toggle = $(name === 'library' ? 'toggleLibrary' : 'toggleInspector')
    toggle.onclick = () => togglePanel(name)
    ui[name] = { grip, corner, close, reopen, float, toggle }
  }
  const setMenu = (open) => {
    menu.hidden = !open
    $('workspaceButton').setAttribute('aria-expanded', String(open))
  }
  $('workspaceButton').onclick = () => setMenu(menu.hidden)
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.workspace')) setMenu(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      finish(true)
      setMenu(false)
    }
  })
  menu.onclick = () => setMenu(false)
  $('focusLayout').onclick = () => $('full').click()
  $('resetLayout').onclick = () => {
    main.classList.remove('clean')
    state = defaults()
    save()
  }
  $('swapLayout').onclick = () => {
    main.classList.remove('clean')
    for (const name of names) {
      state[name].side = opposite(state[name].side)
      state[name].floating = false
    }
    save()
  }
  $('compareLayout').onclick = () => {
    main.classList.remove('clean')
    state.library = { side: state.library.side, width: Math.min(780, dockBudget()) }
    state.inspector.closed = true
    library.show('details')
    save()
  }
  mobile.addEventListener('change', () => {
    finish(true)
    setMenu(false)
    for (const name of names) $(name).classList.remove('open')
    layout()
  })
  new ResizeObserver(layout).observe(main)
  layout()
}
