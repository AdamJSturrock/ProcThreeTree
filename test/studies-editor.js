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
  check(!study.edited && study.current.diameter === study.baseline.diameter, 'Preset was altered')
  check(!('changes' in study), 'Unexpected study adjustments')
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
  check($('.studyFacts a').href.includes('doi.org') && !$('.studyViewport.paired'), 'Unedited model')
  check(!$('#studyReview').textContent.includes('Apply trial'), 'Unexpected action')
  $('.studyCancel').click()
  await ready()
  await call('edit', { radius: 0.19 })
  const modified = await call('state', { study: true })
  check(
    modified.study.edited &&
      modified.study.current.diameter < study.current.diameter &&
      modified.study.preset.seed === model.seed,
    'Edited model',
  )
  await inspect()
  check(
    $('.studyViewport.paired') && $('.studyFacts th:nth-child(3)').textContent === 'Preset',
    'Missing comparison',
  )
  $('.studyCancel').click()
  await ready()
  check((await call('state')).model.radius === 0.19, 'Inspection changed the model')
  check(
    (await call('history', { action: 'undo' })).model.radius === model.radius,
    'Inspection changed history',
  )
  await call('wind', { flutterHz: 6 })
  check((await call('state')).wind.flutterHz === 6, 'Flutter frequency')
  await call('wind', { enabled: false })
  await call('grass', { preset: 'lawn', height: 0.05, quality: 'mobile', wind: 0 })
  check($('.grassStudy a') && !$('.grassStudy button'), 'Expected a read-only lawn reference')
  check((await call('state')).grass.settings.height === 0.05, 'Turf height changed')
  await call('preview', { view: 'mesh' })
  const unmatched = await call('search', { search: 'Sandstone Cliff Face' })
  await call('select', { id: unmatched.assets.find((x) => x.reference === 'none').id })
  await inspect()
  check(
    !$('.studyViewport.paired') &&
      !$('.studyFacts a') &&
      $('.studyFacts').textContent.includes('No matching reference'),
    'Unmatched data leaked',
  )
  $('.studyCancel').click()
  await ready()
  report(
    'PASS read-only field review, preset comparison, undo, shader frequency, turf and unmatched asset at ' +
      innerWidth +
      'px',
  )
})
