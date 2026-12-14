import { svg } from './icons.js'
import './picker.css'

const fold = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, '')
const titleFor = (s) =>
  s.getAttribute('aria-label') ||
  s.closest('label')?.firstChild?.textContent.trim() ||
  'Choose an option'

// Changing a select's value from code does not dispatch a change event.
export function syncPicker(s) {
  if (!s) return
  const box = s.parentElement
  if (!box?.classList.contains('choiceFace')) return
  box.tabIndex = s.disabled ? -1 : 0
  box.setAttribute('aria-disabled', String(s.disabled))
  box.setAttribute('aria-label', titleFor(s) + ' · ' + (s.selectedOptions[0]?.label ?? ''))
}

// Keep a single source of truth for changes made by undo, imported recipes,
// dynamically added options and the inspector. Native pickers stay inert.
export function setupPickers() {
  const popup = document.createElement('dialog')
  popup.id = 'choicePopup'
  popup.setAttribute('aria-labelledby', 'choiceTitle')
  popup.innerHTML = `<div class="choiceBar"><strong id="choiceTitle"></strong><small aria-live="polite"></small>
 <button aria-label="Close choices">${svg('X')}</button></div>
 <label class="choiceSearch">${svg('Search')}<input type="search" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Search options" placeholder="Search options…" role="combobox" aria-controls="choiceList" aria-expanded="true" aria-autocomplete="list"></label>
 <div id="choiceList" role="listbox" aria-labelledby="choiceTitle"></div>`
  document.body.append(popup)
  const input = popup.querySelector('input'),
    list = popup.querySelector('#choiceList'),
    count = popup.querySelector('small')
  let current, options, rows, highlight, trigger
  function position() {
    if (!current || !popup.open) return
    const vp = window.visualViewport
    const w = vp?.width ?? innerWidth,
      h = vp?.height ?? innerHeight
    const ox = vp?.offsetLeft ?? 0,
      oy = vp?.offsetTop ?? 0
    const rect = trigger.getBoundingClientRect()
    const mobile = w < 660 || h < 455
    const width = mobile ? Math.min(w - 12, 520) : Math.min(w - 24, Math.max(rect.width, 324))
    const top = rect.top - oy,
      bottom = rect.bottom - oy
    const above = top > h - bottom
    const room = mobile ? h - 14 : (above ? top : h - bottom) - 14
    popup.style.width = width + 'px'
    popup.style.maxHeight = Math.min(mobile ? 580 : 438, Math.max(130, room)) + 'px'
    popup.style.left =
      ox +
      (mobile ? (w - width) / 2 : Math.max(10, Math.min(rect.right - ox - width, w - width - 10))) +
      'px'
    popup.style.top =
      oy +
      (mobile ? h - popup.offsetHeight - 6 : above ? top - popup.offsetHeight - 5 : bottom + 5) +
      'px'
  }
  function mark(index) {
    rows[highlight]?.classList.remove('pointed')
    highlight = index
    const row = rows[index]
    if (!row) {
      input.removeAttribute('aria-activedescendant')
      return
    }
    row.classList.add('pointed')
    input.setAttribute('aria-activedescendant', row.id)
    const dy = row.getBoundingClientRect().top - list.getBoundingClientRect().top
    if (dy < 0) list.scrollTop += dy
    else if (dy + row.offsetHeight > list.clientHeight)
      list.scrollTop += dy + row.offsetHeight - list.clientHeight
  }
  function filter() {
    if (!current) return
    const words = fold(input.value).trim().split(/\s+/)
    const fragment = document.createDocumentFragment()
    rows = []
    let group,
      idx = -1
    for (const item of options) {
      if (!words.every((w) => item.search.includes(w))) continue
      if (item.group && group !== item.group) {
        const label = document.createElement('div')
        label.className = 'choiceGroup'
        label.textContent = item.group
        fragment.append(label)
      }
      group = item.group
      const row = document.createElement('div')
      row.setAttribute('role', 'option')
      row.id = 'opt-' + item.index
      row.textContent = item.label
      row.dataset.index = item.index
      const selected = item.index === current.selectedIndex
      row.setAttribute('aria-selected', String(selected))
      if (selected) row.insertAdjacentHTML('beforeend', svg('Check'))
      if (item.disabled) row.setAttribute('aria-disabled', 'true')
      else {
        if (selected) idx = rows.length
        rows.push(row)
      }
      fragment.append(row)
    }
    if (!rows.length) {
      const empty = document.createElement('p')
      empty.textContent = 'No matching options'
      fragment.append(empty)
    }
    count.textContent = rows.length + ' of ' + options.length
    list.replaceChildren(fragment)
    list.scrollTop = 0
    position()
    mark(idx === -1 ? 0 : idx)
  }
  function close() {
    if (!current) return
    trigger.setAttribute('aria-expanded', 'false')
    const old = trigger
    current = trigger = null
    options = rows = []
    popup.close()
    list.replaceChildren()
    if (old.isConnected) old.focus({ preventScroll: true })
  }
  function choose(row) {
    if (!row || !current || row.hasAttribute('aria-disabled')) return
    const index = Number(row.dataset.index),
      s = current
    close()
    if (!s.isConnected || s.disabled || s.selectedIndex === index) return
    s.selectedIndex = index
    s.dispatchEvent(new Event('input', { bubbles: true }))
    s.dispatchEvent(new Event('change', { bubbles: true }))
    syncPicker(s)
    if (!s.isConnected) {
      const next = [...document.querySelectorAll('select')].find((el) => titleFor(el) === titleFor(s))
      queueMicrotask(() => next?.parentElement?.focus({ preventScroll: true }))
    }
  }
  function show(s, initial = '') {
    if (s.disabled || popup.open) return
    syncPicker(s)
    current = s
    trigger = s.parentElement
    trigger.setAttribute('aria-expanded', 'true')
    popup.querySelector('strong').textContent = titleFor(s)
    options = Array.from(s.options)
      .filter((o) => !o.hidden && !o.parentElement.hidden)
      .map((o) => {
        const group = o.parentElement.label || ''
        return {
          group,
          label: o.label,
          index: o.index,
          disabled: o.disabled || o.parentElement.disabled,
          search: fold(group + ' ' + o.label + ' ' + o.value),
        }
      })
    input.value = initial
    popup.showModal()
    filter()
    input.focus({ preventScroll: true })
    if (initial) input.setSelectionRange(initial.length, initial.length)
  }
  popup.querySelector('button').onclick = close
  popup.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  popup.onclick = (e) => {
    if (e.target !== popup) return
    const b = popup.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close()
  }
  input.oninput = filter
  list.onclick = (e) => choose(e.target.closest('[role=option]'))
  popup.onkeydown = (e) => {
    e.stopPropagation()
    if (e.isComposing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
      return
    }
    if (e.target !== input) return
    if (e.key === 'Enter') {
      e.preventDefault()
      choose(rows[highlight])
      return
    }
    const delta = { ArrowDown: 1, ArrowUp: -1, PageUp: -7, PageDown: 7 }[e.key]
    if (delta) {
      e.preventDefault()
      mark(Math.min(rows.length - 1, Math.max(0, highlight + delta)))
    }
  }
  const reposition = () => {
    if (current) {
      position()
      mark(highlight)
    }
  }
  window.addEventListener('resize', reposition)
  window.visualViewport?.addEventListener('resize', reposition)
  window.visualViewport?.addEventListener('scroll', reposition)
  function enhance(s) {
    if (s.parentElement?.classList.contains('choiceFace')) return
    const box = document.createElement('span')
    box.className = 'choiceFace'
    box.setAttribute('role', 'button')
    box.setAttribute('aria-haspopup', 'dialog')
    box.setAttribute('aria-controls', popup.id)
    box.setAttribute('aria-expanded', 'false')
    s.before(box)
    s.inert = true
    box.append(s)
    syncPicker(s)
    box.onfocus = () => syncPicker(s)
    box.onclick = (e) => {
      e.preventDefault()
      show(s)
    }
    box.onkeydown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ([' ', 'Enter', 'ArrowUp', 'ArrowDown'].includes(e.key) || e.key.length === 1) {
        e.preventDefault()
        e.stopPropagation()
        show(s, e.key.length === 1 ? e.key.trim() : '')
      }
    }
  }
  function scan(node) {
    if (node.nodeType !== 1 || !node.isConnected || popup.contains(node)) return
    if (node.matches('select')) enhance(node)
    else node.querySelectorAll('select').forEach(enhance)
  }
  scan(document.body)
  new MutationObserver((changes) => {
    const changed = new Set()
    for (const change of changes) {
      if (popup.contains(change.target)) continue
      if (change.target.matches?.('select,option,optgroup')) {
        changed.add(change.target.closest('select'))
        continue
      }
      for (const child of change.addedNodes) scan(child)
    }
    for (const select of changed) syncPicker(select)
    if (current && (!current.isConnected || current.disabled)) close()
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['disabled', 'selected'],
  })
}
