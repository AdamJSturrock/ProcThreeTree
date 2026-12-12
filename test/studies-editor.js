// Run against the built offline editor on desktop and mobile.
const report = (body) => fetch('/result', { method: 'POST', body })
window.onerror = (message) => report('FAIL ' + message)
window.onunhandledrejection = (e) => report('FAIL ' + String(e.reason) + ' ' + e.reason?.stack)
console.error = (...args) => report('FAIL ' + args.join(' '))
window.addEventListener('load', async () => {
  const $ = (s) => document.querySelector(s)
  const wait = async (test) => {
    const start = performance.now()
    while (!test()) {
      if (performance.now() - start > 40000)
        throw Error('Timeout ' + test + ' ' + $('#toast')?.textContent)
      await new Promise(requestAnimationFrame)
    }
  }
  const check = (ok, why) => {
    if (!ok) throw Error(why)
  }
  const call = (short, input = {}) => window.treeGenStudio.call('treegen_' + short, input)
  const ready = () => wait(() => $('#busy').hidden && !$('#studyReview'))
  await ready()
  await call('select', { id: 0 })
  const { model, study } = await call('state', { study: true })
  check(
    study.changes.includes('radius') && study.before.diameter > study.after.diameter,
    'Expected diameter trial',
  )
  async function inspect() {
    $('#fieldReview').click()
    await wait(() => $('#studyReview canvas') && $('.studyFoot span').textContent !== 'Measuring…')
    const el = $('#studyReview')
    const { left, right, bottom, top } = el.getBoundingClientRect()
    check(
      left >= 0 && top >= 0 && right <= innerWidth + 1 && bottom <= innerHeight + 1,
      'Dialog beyond screen',
    )
    check(
      el.scrollWidth <= el.clientWidth + 1 &&
        $('.studyFacts').scrollWidth <= $('.studyFacts').clientWidth + 1,
      'Horizontal overflow',
    )
    check($('.studyHost canvas').width > 200, 'No canvas')
    $('.studyViewport button').click()
  }
  await inspect()
  check(
    $('.studyFacts a').href.includes('doi.org') &&
      $('.studyViewport.paired') &&
      !$('#studyReview .primary').disabled,
    'No comparison',
  )
  $('.studyCancel').click()
  await ready()
  check((await call('state')).model.radius === model.radius, 'Cancel changed the recipe')
  await inspect()
  $('#studyReview .primary').click()
  await ready()
  check((await call('state')).model.radius === study.recipe.radius, 'Apply failed')
  const restored = (await call('history', { action: 'undo' })).model
  check(
    study.changes.every((k) => model[k] === restored[k]),
    'Undo did not restore the original model',
  )
  await call('wind', { flutterHz: 6 })
  check((await call('state')).wind.flutterHz === 6, 'Flutter frequency')
  await call('wind', { enabled: false })
  await call('forest', { count: 4, variants: 1, study: true })
  await wait(() => $('#forestStudy')?.textContent.includes('models adjusted') && $('#busy').hidden)
  check($('#forestStudy').textContent.startsWith('1 of 1'), $('#forestStudy').textContent)
  check((await call('project')).project.config.study === true, 'Forest project lost the opt-in')
  await call('preview', { view: 'mesh' })
  await call('grass', { preset: 'lawn', height: 0.05, quality: 'mobile', wind: 0 })
  check($('.grassStudy button'), 'Missing lawn comparison')
  $('.grassStudy button').click()
  check((await call('state')).grass.settings.height === 0.1, 'Turf height not applied')
  await call('preview', { view: 'mesh' })
  const unmatched = await call('search', { search: 'Sandstone Cliff Face' })
  await call('select', { id: unmatched.assets.find((x) => x.reference === 'none').id })
  await inspect()
  check(
    $('#studyReview .primary').hidden &&
      !$('.studyFacts a') &&
      $('.studyFacts').textContent.includes('No matching reference'),
    'Unmatched data leaked',
  )
  $('.studyCancel').click()
  await ready()
  report(
    'PASS field review, apply, cancel, undo, shader frequency, forest, turf and unmatched asset at ' +
      innerWidth +
      'px',
  )
})
