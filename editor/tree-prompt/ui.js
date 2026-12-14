import modelURL from './english.bin?url&inline'
import { rules } from '../../src/rules.js'
import { loadEncoder } from './encoder.js'
import { describeTree } from './recipe.js'
import { displayKey } from './settings.js'
import './style.css'

const $ = (id) => document.getElementById(id)
const roleNames = {
  base: 'Shape',
  leaf: 'Leaves',
  bark: 'Bark',
  trunk: 'Trunk',
  branches: 'Branches',
  crown: 'Crown',
  roots: 'Roots',
}

function decodeModel(url) {
  const encoded = url.slice(url.indexOf(',') + 1)
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded)
  const raw = atob(encoded)
  const data = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i)
  return data
}

function preview(target, { recipe, sources, patch }) {
  const full = rules(recipe)
  const list = document.createElement('dl')
  function row(label, value, colour) {
    const key = document.createElement('dt')
    key.textContent = label
    const content = document.createElement('dd')
    content.textContent = value
    if (colour) content.style.setProperty('--colour', colour)
    list.append(key, content)
  }
  row('Shape', sources.base)
  for (const part of ['trunk', 'branches', 'crown', 'roots']) {
    if (sources[part]) row(roleNames[part], sources[part])
  }
  row('Bark', (sources.bark ?? full.species) + ' · ' + full.barkType, full.bark)
  row('Leaves', (sources.leaf ?? full.species) + ' · ' + full.shape, full.leaf)
  row('Settings', full.height + ' m · ' + full.branches + ' branches · seed ' + full.seed)
  const edits = []
  for (const [key, value] of Object.entries(patch)) {
    if (['height', 'branches', 'seed', 'barkType'].includes(key)) continue
    if (typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) edits.push(displayKey(key + '.' + k) + ' ' + v)
    } else edits.push(displayKey(key) + ' ' + value)
  }
  if (edits.length) row('Edits', edits.join(' · '))
  target.replaceChildren(list)
}

export function setupTreePrompt(generate) {
  const dialog = $('treePrompt')
  const input = $('treeDescription')
  const submit = $('generateTree')
  const output = $('treeInterpretation')
  let encoder, draft, timer
  function refresh() {
    clearTimeout(timer)
    submit.disabled = true
    draft = null
    if (!input.value.trim()) {
      output.textContent =
        'Try an example or combine a description with exact values like “seed 42”, “18 branches” or “leafCurl=0.2”.'
      return
    }
    try {
      const result = describeTree(input.value, encoder)
      preview(output, result)
      draft = result.recipe
      submit.disabled = false
    } catch (error) {
      output.textContent = error.message
    }
  }
  $('describeTree').onclick = async () => {
    dialog.showModal()
    input.focus()
    if (!encoder) {
      output.textContent = 'Loading local English model…'
      try {
        // Vite embeds the model in the standalone HTML. Dev mode may use
        // a local file URL. No remote model or inference request is needed.
        const data = modelURL.startsWith('data:')
          ? decodeModel(modelURL)
          : new Uint8Array(await (await fetch(modelURL)).arrayBuffer())
        encoder = loadEncoder(data)
      } catch {
        output.textContent = 'The local model could not load. Reopen the editor and try again.'
        return
      }
    }
    refresh()
  }
  input.oninput = () => {
    clearTimeout(timer)
    draft = null
    submit.disabled = true
    if (encoder) timer = setTimeout(refresh, 160)
  }
  input.onkeydown = (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && encoder) {
      event.preventDefault()
      refresh()
      if (draft) $('treePromptForm').requestSubmit()
    }
  }
  for (const button of $('treeExamples').children)
    button.onclick = () => {
      input.value = button.dataset.example
      input.focus()
      if (encoder) refresh()
    }
  $('treePromptForm').onsubmit = (event) => {
    event.preventDefault()
    if (!draft) return
    dialog.close()
    generate(draft)
  }
  $('cancelTreePrompt').onclick = $('closeTreePrompt').onclick = () => dialog.close()
  dialog.onclose = () => clearTimeout(timer)
}
