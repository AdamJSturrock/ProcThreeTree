import { svg } from './icons.js'

// The order in each row matches the four components of the shader uniform.
export const effectRows = [
  ['Season', ['Spring', 'Summer', 'Autumn', 'Winter']],
  ['Environment', ['Rain', 'Snow', 'Mist', 'Moss'], ['CloudRain', 'Snowflake', 'CloudFog', 'Sprout']],
  ['Damage', ['Drought', 'Insects', 'Storm', 'Fire'], ['Sun', 'Bug', 'Wind', 'Flame']],
]

// Tiny seasonal swatches use the same silhouette so the colour and
// foliage changes are readable even when the panel is narrow.
function seasonArt(index) {
  const [sky, ground, shade, mid, light] = [
    ['#d5ebef', '#a7c686', '#ab5264', '#ed91a2', '#ffe0df'],
    ['#c9e6ec', '#8bb55e', '#245738', '#4d8841', '#a1c954'],
    ['#fbe4bd', '#c09254', '#9c3b22', '#df6524', '#ffb637'],
    ['#adcadf', '#eef6ff', '#7993ab', '#b6ccdc', '#f9fcff'],
  ][index]
  const winter = index === 3
  const leaves = [
    [10, 19, 6],
    [15, 13, 7],
    [23, 10, 7],
    [32, 12, 6],
    [38, 18, 7],
    [22, 18, 9],
    [30, 19, 8],
  ]
  return `<svg viewBox="0 0 48 35" aria-hidden="true">
    <path fill="${sky}" d="M0 0h48v35H0z"/><circle fill="#fffce3" cx="39" cy="7" r="4"/>
    <path fill="${ground}" d="M0 30Q17 25 48 29v6H0Z"/>
    <ellipse cx="26" cy="31" rx="13" ry="1.4" fill="#2d3833" opacity=".19"/>
    ${winter ? '' : `<ellipse cx="24" cy="17" rx="17" ry="9" fill="${shade}"/>`}
    <path fill="#614533" d="M20 31l3-4-1-8-8-4 9 2 1-10 1 13 10-7-9 9 1 6 3 3Z"/>
    <path d="M24 25 13 19 9 13m7 7-1-9m9 4 6-8m-6 3-5-5m6 18 11-3 4-6m-8 6-1-11" fill="none" stroke="#604331" stroke-width="1"/>
    ${leaves
      .map(
        ([x, y, r], i) => `<g transform="translate(${x} ${y}) scale(1 ${winter ? 0.28 : 1})">
      <circle fill="${shade}" r="${r}"/><circle fill="${mid}" r="${r * 0.92}" cx="-1" cy="-2"/>
      <circle fill="${light}" r="${r * 0.6}" cx="-2" cy="-4"/>
      <circle fill="${i % 2 ? light : mid}" r="${r * 0.48}" cx="2" cy="-4"/></g>`,
      )
      .join('')}
    </svg>`
}

const tips = {
  Spring: 'Fresh growth, blossoms and drifting petals',
  Summer: 'Deep green foliage and floating pollen',
  Autumn: 'Changing pigments, falling leaves and ground litter',
  Winter: 'Leaf loss on deciduous trees, frost and light snowfall',
  Rain: 'Wet surfaces, slanting drops and ripples',
  Snow: 'Snowfall and powder on exposed surfaces',
  Mist: 'Low fog that thins with height',
  Moss: 'Moss on sheltered surfaces near the ground',
  Drought: 'Dry pigment, thinning leaves and dust',
  Insects: 'Bite holes, yellow margins and flying insects',
  Storm: 'Windward leaf loss, flex and airborne debris',
  Fire: 'Charred surfaces, glowing fissures, smoke and embers',
}

const $ = (id) => document.getElementById(id)
export function effectControls(uniforms, redraw) {
  const dock = $('effectDock'),
    menu = $('effectMenu'),
    trigger = $('effects')
  const divider = $('effectDivider'),
    sky = $('effectSky'),
    peek = $('effectPeek')
  const motion = $('effectMotion'),
    split = $('effectSplit'),
    clear = $('effectClear')
  let original = false,
    divided = false,
    percent = 50
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const groups = effectRows.map(([label, options, icons], row) => {
    const section = document.createElement('section')
    section.className = 'effectGroup'
    section.innerHTML = `<div class="effectRow"><strong>${label}</strong>
      <input type="range" min="1" max="100" value="${[88, 78, 76][row]}" aria-label="${label} strength">
      <output></output></div>
      <div class="effectTiles" role="group" aria-label="${label}">${options
        .map(
          (name, i) =>
            `<button data-effect="${name.toLowerCase()}" title="${tips[name]}">${icons ? svg(icons[i]) : seasonArt(i)}${name}</button>`,
        )
        .join('')}</div>`
    $('effectGroups').append(section)
    const slider = section.querySelector('input'),
      output = section.querySelector('output')
    const buttons = [...section.querySelectorAll('button')]
    let selection = -1
    const update = () => {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === selection)))
      const value = Number(slider.value)
      slider.disabled = selection === -1
      slider.style.setProperty('--pct', value + '%')
      output.value = slider.disabled ? 'Off' : value + '%'
      const vector = uniforms[row].value
      vector.setScalar(0)
      if (selection !== -1) vector.setComponent(selection, value / 100)
    }
    buttons.forEach(
      (button, i) =>
        (button.onclick = () => {
          selection = selection === i ? -1 : i
          update()
          refresh()
        }),
    )
    slider.oninput = () => {
      update()
      refresh()
    }
    update()
    return {
      get name() {
        return options[selection]
      },
      reset() {
        selection = -1
        slider.value = slider.defaultValue
        update()
      },
    }
  })
  function open(flag) {
    menu.hidden = !flag
    trigger.setAttribute('aria-expanded', String(flag))
  }
  function position(x, updateShadows = false) {
    percent = Math.max(5, Math.min(95, Math.round(x)))
    divider.setAttribute('aria-valuenow', percent)
    divider.setAttribute('aria-valuetext', percent + '% original')
    divider.style.left = percent + '%'
    sky.style.clipPath = divided ? 'inset(0 0 0 ' + percent + '%)' : 'none'
    redraw(updateShadows)
  }
  function refresh(restore = true) {
    const names = groups.map((group) => group.name).filter(Boolean)
    if (restore || !names.length) original = false
    if (!names.length) divided = false
    const visible = !dock.hidden && names.length && !original
    peek.hidden = !names.length
    peek.title = original ? 'Show effects' : 'Show original'
    peek.setAttribute('aria-label', peek.title)
    peek.innerHTML = svg(original ? 'EyeOff' : 'Eye')
    trigger.classList.toggle('lit', !!visible)
    trigger.title = names.length
      ? names.join(' · ') + ' · sprite export'
      : 'Model effects · preview and sprite export'
    const count = trigger.querySelector('b')
    count.hidden = !names.length
    count.textContent = names.length
    motion.innerHTML = playing ? svg('Pause') + ' Pause' : svg('Play') + ' Play'
    motion.title = playing ? 'Pause effect motion' : 'Play effect motion'
    split.setAttribute('aria-pressed', String(divided))
    clear.disabled = motion.disabled = split.disabled = !names.length
    sky.hidden = !visible
    divider.hidden = !visible || !divided
    sky.dataset.season = groups[0].name || ''
    sky.dataset.air = groups[1].name || ''
    sky.dataset.damage = groups[2].name || ''
    uniforms.forEach(({ value }, i) => sky.style.setProperty('--fx' + i, Math.max(...value.toArray())))
    position(percent, true)
  }
  trigger.onclick = () => open(menu.hidden)
  trigger.onkeydown = (e) => {
    if (e.key !== 'ArrowDown') return
    e.preventDefault()
    open(true)
    const first =
      menu.querySelector('[data-effect][aria-pressed="true"]') ?? menu.querySelector('[data-effect]')
    first.focus()
  }
  peek.onclick = () => {
    original = !original
    refresh(false)
  }
  clear.onclick = () => {
    groups.forEach((g) => g.reset())
    percent = 50
    refresh()
  }
  motion.onclick = () => {
    playing = !playing
    refresh()
  }
  split.onclick = () => {
    divided = !divided
    refresh()
    open(false)
    if (divided) divider.focus({ preventScroll: true })
  }
  const drag = (e) => {
    const box = $('viewport').getBoundingClientRect()
    position(((e.clientX - box.left) * 100) / box.width)
  }
  divider.onpointerdown = (e) => {
    divider.setPointerCapture(e.pointerId)
    drag(e)
  }
  divider.onpointermove = (e) => {
    if (divider.hasPointerCapture(e.pointerId)) drag(e)
  }
  divider.onkeydown = (e) => {
    const next = { ArrowLeft: percent - 2, ArrowRight: percent + 2, Home: 5, End: 95 }
    if (Object.hasOwn(next, e.key)) {
      e.preventDefault()
      position(next[e.key])
    }
    if (e.key === 'Escape') {
      split.click()
      trigger.focus()
    }
  }
  document.addEventListener('pointerdown', (e) => {
    if (!menu.contains(e.target) && !dock.contains(e.target)) open(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) {
      open(false)
      trigger.focus()
    }
  })
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget) && !dock.contains(e.relatedTarget))
      open(false)
  })
  refresh()
  return {
    enable(enabled) {
      if (dock.hidden === !enabled) return
      dock.hidden = !enabled
      if (!enabled) open(false)
      refresh(false)
    },
    get selected() {
      return !clear.disabled
    },
    get active() {
      return !sky.hidden
    },
    get paused() {
      return !playing
    },
    get split() {
      return divided ? percent / 100 : 0
    },
  }
}
