const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message) => report('FAIL ' + message)
window.onunhandledrejection = (e) => report('FAIL ' + String(e.reason))
window.addEventListener('load', async () => {
  const el = (id) => document.getElementById(id)
  const check = (v, msg) => {
    if (!v) throw Error(msg)
  }
  while (!el('busy').hidden) await new Promise(requestAnimationFrame)
  check(innerWidth <= 880 && el('showTrees').offsetWidth, 'Missing mobile controls')
  el('export').click()
  const menu = el('exportMenu')
  check(menu.scrollWidth <= menu.clientWidth, 'Export menu overflow')
  menu.scrollTop = menu.scrollHeight
  const link = menu.querySelector('a')
  const bottom = link.getBoundingClientRect()
  check(
    link.contains(document.elementFromPoint(bottom.left + 12, bottom.bottom - 4)),
    'Export actions behind footer',
  )
  el('exportSettings').click()
  check(
    el('preferences').open && el('preferences').scrollWidth <= el('preferences').clientWidth,
    'Foliage settings overflow',
  )
  el('cancelPreferences').click()
  el('theme').click()
  const themes = el('themePicker').getBoundingClientRect()
  check(
    themes.width > 0 && themes.left >= 0 && themes.right <= innerWidth && themes.bottom <= innerHeight,
    'Theme picker outside viewport',
  )
  el('themeGrid').querySelector('[data-choice="midnight"]').click()
  check(document.documentElement.dataset.theme === 'midnight', 'Touch theme choice')
  const scale = el('viewScale')
  check(
    scale.offsetWidth > 0 &&
      scale.getBoundingClientRect().right <= el('showControls').getBoundingClientRect().left,
    'Scale overlaps controls',
  )
  check(
    [...scale.options].map((o) => o.value).join(',') === 'custom,0,0.15,0.75,2,4,10,25,60',
    'Missing scale options',
  )
  el('effects').click()
  document.querySelector('[data-effect="snow"]').click()
  const tray = el('effectMenu').getBoundingClientRect()
  check(tray.width > 0 && tray.left >= 0 && tray.right <= innerWidth, 'Mobile effects dropdown')
  check(
    el('showControls').getBoundingClientRect().right <= innerWidth,
    'Effects pushed inspector off screen',
  )
  el('effectSplit').click()
  check(!el('effectDivider').hidden && el('effectMenu').hidden, 'Mobile effects split')
  el('effectClear').click()
  await el('compare').onclick()
  await new Promise(requestAnimationFrame)
  const rect = el('trueScale').getBoundingClientRect()
  check(
    document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) ===
      el('trueScale'),
    'Hidden comparison controls',
  )
  el('closeCompare').click()
  el('showTrees').click()
  el('detailView').click()
  el('detailHead').querySelector('[data-key=updated]').click()
  check(
    el('sortSpecies').value === 'updated' && el('trees').querySelectorAll('time').length === 2 * 1441,
    'Mobile date sort',
  )
  el('sortSpecies').value = 'mobile-desc'
  el('sortSpecies').onchange()
  const mobileCounts = Array.from(el('trees').querySelectorAll('.mobile'), (cell) =>
    Number(cell.textContent.replace(/\D/g, '')),
  )
  check(
    mobileCounts.length === 1441 &&
      mobileCounts[0] > mobileCounts.at(-1) &&
      mobileCounts.every((n, i) => n > 0 && (!i || n <= mobileCounts[i - 1])),
    'Mobile sort',
  )
  check(el('trees').scrollWidth <= el('trees').clientWidth, 'Horizontal overflow')
  const drawer = el('library')
  const w = drawer.offsetWidth
  drawer
    .querySelector('[role=separator]')
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))
  check(drawer.offsetWidth < w, 'Drawer resize')
  el('filterToggle').click()
  el('plantKind').value = 'fern'
  el('plantKind').onchange()
  check(el('trees').children.length === 16, 'Mobile fern filter')
  el('plantKind').value = 'flower'
  el('plantKind').onchange()
  check(el('trees').children.length === 92, 'Mobile filter')
  el('category').closest('.choiceFace').click()
  const popup = el('choicePopup')
  const bounds = popup.getBoundingClientRect()
  check(
    popup.open && bounds.left >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight,
    'Search picker overflow',
  )
  const input = popup.querySelector('input')
  input.value = 'landscapes'
  input.dispatchEvent(new Event('input'))
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  check(!popup.open && el('category').value === 'landscapes', 'Searchable category choice')
  check(
    el('trees').children.length === 6 && el('trees').scrollWidth <= el('trees').clientWidth,
    'Mobile landscapes',
  )
  el('filterToggle').click()
  const chips = el('activeTags').querySelectorAll('.filterSummary')
  check(chips.length === 2 && chips[1].offsetWidth, 'Hidden active mobile filters')
  chips[1].click()
  check(
    el('category').value === '' &&
      el('category').parentElement.ariaLabel.endsWith('All categories') &&
      el('plantKind').value === 'flower' &&
      el('trees').children.length === 92,
    'Removing the collection should keep the other filters',
  )
  el('libraryClose').click()
  el('showControls').click()
  check(!drawer.offsetWidth && el('scroll').clientWidth > 0, 'Mobile inspector')
  el('inspectorClose').click()
  check(
    el('stage').clientWidth === innerWidth && !el('inspector').offsetWidth,
    'Viewport was not restored',
  )
  report('PASS mobile library, detailed stats, sorting, filters, resizing and inspector')
})
