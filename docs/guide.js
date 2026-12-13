const nav = document.querySelector('nav')
const links = [...nav.querySelectorAll('a')]
const panels = links.map((link) => document.querySelector(link.hash))

function highlight() {
  const edge = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 25
  let index = Math.max(
    0,
    panels.findLastIndex((section) => section.getBoundingClientRect().top <= edge),
  )
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2)
    index = panels.length - 1
  const current = links[index]
  if (current.hasAttribute('aria-current')) return
  for (const link of links) link.removeAttribute('aria-current')
  current.setAttribute('aria-current', 'location')
  if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = current.offsetLeft - 24
  else if (
    current.offsetTop < nav.scrollTop ||
    current.offsetTop + current.offsetHeight > nav.scrollTop + nav.clientHeight
  )
    nav.scrollTop = current.offsetTop - nav.clientHeight / 2
}
window.addEventListener('scroll', highlight, { passive: true })
window.addEventListener('resize', highlight)
window.addEventListener('load', highlight)

const descriptions = {
  studio: 'English Oak with the Shape inspector open',
  levels: 'Game preset and three mesh levels in the LOD inspector',
  export: 'Studio export menu with Engine plugins and Unreal Nanite',
}
for (const button of document.querySelectorAll('[data-shot]'))
  button.onclick = () => {
    const shot = button.dataset.shot
    const image = document.querySelector('#studio-shot')
    for (const other of document.querySelectorAll('[data-shot]'))
      other.setAttribute('aria-pressed', other === button)
    image.src = 'screens/' + shot + '.png'
    image.alt = descriptions[shot]
    document.querySelector('#enlarge').href = image.src
  }
const slider = document.querySelector('input[type=range]')
slider.oninput = () => slider.parentNode.style.setProperty('--cut', slider.value + '%')
slider.oninput()

for (const button of document.querySelectorAll('[data-wind]')) {
  const image = button.parentNode.querySelector('img')
  const still = image.src,
    alt = image.alt
  button.onclick = () => {
    const wind = button.getAttribute('aria-pressed') === 'false'
    image.src = wind ? button.dataset.wind : still
    image.alt = alt + (wind ? ' with wind' : ' at rest')
    button.setAttribute('aria-pressed', wind)
    button.textContent = wind ? 'Show still frame' : 'Show wind frame'
  }
}

const examples = {
  state: '{}',
  edit: '{height:9.3}',
  wind: '{strength:0.6,flutterHz:3,enabled:true}',
  lod: "{profile:'game',count:3,collision:'branches'}",
  list: '{}',
}
const engine = document.querySelector('#channel')
const command = document.querySelector('#command')
function updateCall() {
  const url = 'http://127.0.0.1:47831/' + engine.value + '/call'
  const body = "{name:'treegen_" + command.value + "',args:" + examples[command.value] + '}'
  document.querySelector('#example').textContent =
    `node -e "fetch('${url}',{method:'POST',headers:{'X-TreeGen':'1'},body:JSON.stringify(${body})}).then(r=>r.text()).then(console.log)"`
}
engine.onchange = command.onchange = updateCall
updateCall()
for (const button of document.querySelectorAll('[data-copy]'))
  button.onclick = async () => {
    const block = button.parentNode.querySelector('code')
    try {
      await navigator.clipboard.writeText(block.textContent)
      button.textContent = 'Copied'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(block)
      const selected = window.getSelection()
      selected.removeAllRanges()
      selected.addRange(range)
      button.textContent = 'Text selected'
    }
    setTimeout(() => (button.textContent = 'Copy'), 1700)
  }
