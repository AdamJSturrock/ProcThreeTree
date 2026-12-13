// Active only on the dedicated loopback server, never Pages or file://.
export function connectEngine(pack) {
  const channel = location.pathname
  if (location.origin !== 'http://127.0.0.1:47831' || !/^\/(unity|unreal|godot|blender)$/.test(channel))
    return
  const post = (route, body, headers) =>
    fetch(channel + '/' + route, {
      method: 'POST',
      headers: { 'X-TreeGen': '1', ...headers },
      body,
      redirect: 'error',
    })
  document.title = 'TreeGen · ' + channel.slice(1)
  async function run() {
    for (;;) {
      try {
        const response = await post('poll')
        if (response.status === 204) continue
        if (!response.ok) throw Error('Bridge unavailable')
        const { id, name, args } = await response.json()
        const headers = { 'X-Request': id }
        let data
        try {
          if (name === 'treegen_pack' || name === 'treegen_nanite')
            data = await pack(name === 'treegen_nanite')
          else
            data = JSON.stringify(
              name === 'treegen_list'
                ? window.treeGenStudio.list()
                : await window.treeGenStudio.call(name, args),
            )
        } catch (error) {
          headers['X-Error'] = '1'
          data = error.message
        }
        await post('result', data, headers)
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 1500))
      }
    }
  }
  run()
}
