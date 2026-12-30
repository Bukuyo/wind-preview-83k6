'use strict'
const $ = (s) => document.querySelector(s),
  modal = $('dialog'),
  input = $('main input'),
  pass = $('#pass')
let rows = [],
  timer,
  epoch = 0,
  busy = false,
  deadline = 0
function message(text, error = false) {
  $('#info').textContent = text
  $('#info').classList.toggle('error', error)
}
function resetField() {
  pass.value = ''
  pass.type = 'password'
  $('#show').textContent = '显示'
}
function lock() {
  epoch++
  clearTimeout(timer)
  busy = false
  $('#unlock').disabled = false
  modal.close()
  $('#demo').replaceChildren()
  $('h2').textContent = ''
  $('#note').textContent = ''
  rows = []
  $('article').replaceChildren()
  input.value = ''
  $('#empty').hidden = true
  resetField()
  $('main').hidden = true
  $('#lock').hidden = true
  $('#gate').hidden = false
  document.body.classList.add('closed')
  message('密码仅在本机使用，闲置 10 分钟后自动锁定。')
}
function activity() {
  if (!rows.length) return
  clearTimeout(timer)
  deadline = Date.now() + 600000
  timer = setTimeout(lock, 600000)
}
for (const name of ['pointerdown', 'keydown', 'input'])
  document.addEventListener(name, activity)
window.addEventListener('pagehide', lock)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && rows.length && Date.now() >= deadline) lock()
})
$('#lock').onclick = lock
$('#show').onclick = () => {
  pass.type = pass.type === 'text' ? 'password' : 'text'
  $('#show').textContent = pass.type === 'text' ? '隐藏' : '显示'
}
$('#access').onsubmit = async (e) => {
  e.preventDefault()
  if (busy) return
  if (!window.crypto?.subtle) {
    message('请用支持加密的浏览器通过 HTTPS 打开。', true)
    return
  }
  const id = ++epoch
  busy = true
  $('#unlock').disabled = true
  message('正在解锁…')
  const bytes = new TextEncoder().encode(pass.value.trim())
  resetField()
  let loaded = false
  const request = new AbortController(),
    timeout = setTimeout(() => request.abort(), 15000)
  try {
    const r = await fetch('./sample.bin', {
      cache: 'no-store',
      signal: request.signal,
    })
    if (!r.ok) throw Error()
    const data = new Uint8Array(await r.arrayBuffer())
    if (data.length < 45) throw Error()
    loaded = true
    const key = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, [
      'deriveKey',
    ])
    bytes.fill(0)
    const aes = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: data.slice(0, 16),
        iterations: 600000,
        hash: 'SHA-256',
      },
      key,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    )
    const plain = new Uint8Array(
      await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: data.slice(16, 28) },
        aes,
        data.slice(28),
      ),
    )
    if (id !== epoch) {
      plain.fill(0)
      return
    }
    rows = JSON.parse(new TextDecoder().decode(plain))
    plain.fill(0)
    render()
    $('#gate').hidden = true
    $('main').hidden = false
    $('#lock').hidden = false
    document.body.classList.remove('closed')
    activity()
  } catch {
    if (id === epoch) {
      lock()
      message(
        loaded
          ? '密码不正确或样本已损坏，请重试。'
          : '样本加载失败，请检查网络后重试。',
        true,
      )
    }
  } finally {
    clearTimeout(timeout)
    bytes.fill(0)
    if (id === epoch) {
      busy = false
      $('#unlock').disabled = false
    }
  }
}
$('#close').onclick = () => modal.close()
function openDemo(i) {
  const [title, , text, pages] = rows[i]
  $('h2').textContent = title
  $('#demo').textContent = pages ? '' : text
  $('#note').textContent = pages ? text : '仅演示界面，未载入真实资料。'
  if (pages) {
    $('#demo').innerHTML =
      '<output></output><nav><button>上一页</button><button>下一页</button><button>英</button></nav>'
    let n = 0,
      en = false
    const [prev, next, lang] = $('nav').children
    function draw() {
      $('output').textContent =
        (en ? 'DEMO' : '模拟屏显') +
        '    ' +
        (n + 1) +
        ' / ' +
        pages.length +
        '\n' +
        pages[n][Number(en)]
      lang.textContent = en ? '中' : '英'
    }
    prev.onclick = () => {
      n = (n + pages.length - 1) % pages.length
      draw()
    }
    next.onclick = () => {
      n = (n + 1) % pages.length
      draw()
    }
    lang.onclick = () => {
      en = !en
      draw()
    }
    draw()
  }
  modal.showModal()
}
function render() {
  rows.forEach(([name, sub], i) => {
    const b = document.createElement('button')
    b.innerHTML = '<b></b><small></small><i></i>'
    b.firstChild.textContent = name
    b.children[1].textContent = sub
    b.lastChild.style.setProperty('--x', i * 25 + '%')
    b.onclick = () => openDemo(i)
    $('article').append(b)
  })
}
function filter() {
  let count = 0
  ;[...$('article').children].forEach((b, i) => {
    b.hidden = !rows[i]
      .flat(2)
      .join(' ')
      .toLowerCase()
      .includes(input.value.trim().toLowerCase())
    if (!b.hidden) count++
  })
  $('#empty').hidden = count > 0
}
input.oninput = filter
$('main form').onsubmit = (e) => {
  e.preventDefault()
  filter()
  input.blur()
}
function theme(dark) {
  document.body.classList.toggle('night', dark)
  $('#theme').textContent = dark ? '☀' : '☾'
}
theme(matchMedia('(prefers-color-scheme:dark)').matches)
$('#theme').onclick = () => theme(!document.body.classList.contains('night'))
async function check() {
  let start = performance.now()
  let s = $('#state')
  s.className = ''
  s.textContent = '正在检查连接'
  $('#retry').disabled = true
  const c = new AbortController(),
    timeout = setTimeout(() => c.abort(), 10000)
  try {
    const r = await fetch('./logo.svg?t=' + Date.now(), {
      cache: 'no-store',
      signal: c.signal,
    })
    if (!r.ok || !(await r.text()).includes('<svg')) throw Error()
    s.textContent =
      '站点连接正常 · ' + Math.round(performance.now() - start) + ' 毫秒'
    s.className = 'ok'
  } catch {
    s.textContent = '连接失败，请刷新重试'
  } finally {
    clearTimeout(timeout)
    $('#retry').disabled = false
  }
}
$('#retry').onclick = check
check()
