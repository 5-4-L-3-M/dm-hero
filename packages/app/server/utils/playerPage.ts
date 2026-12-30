import { SHOP_CSS, SHOP_JS } from './shopPage'
import { cardClass, cardTop, stringPath } from '../../types/player-board'
import { BOARD_CSS, COINS, noteSize, PAGE_CSS, pageSize, SHAPES } from '../../types/player-board-look'

/**
 * /display/player: lies over the map in OBS. See-through while the map is on, the board when one is.
 * Cards keep their element, so moving one glides instead of blinking.
 */
export const PLAYER_PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Player board</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: transparent; }
  #wall { position: absolute; inset: 0; opacity: 0; transition: opacity .35s; }
  #wall.on { opacity: 1; }
  /* In OBS the board has the shape of the page; a window of another shape gets more cork around it */
  .pb-stage { inset: 0; margin: auto; width: min(100vw, 100vh * var(--ratio, 1.778)); height: min(100vh, 100vw / var(--ratio, 1.778)); }
  .pb-card { transition: left .3s, top .3s, width .3s, transform .3s, opacity .3s; }
  .pb-card.new { opacity: 0; }
  #quest { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; opacity: 0; transition: opacity .35s; }
  #quest.on { opacity: 1; }
${SHOP_CSS}
${PAGE_CSS}
${BOARD_CSS}
</style>
</head>
<body>
<div id="wall"><div class="pb" id="bg"></div><div class="pb-stage"><div id="cards"></div><svg class="pb-strings" id="strings" preserveAspectRatio="none"></svg></div></div>
<iframe id="quest" title="" scrolling="no"></iframe>
<div id="shop"><div class="pb pb--wood"></div><div class="shop__in"><div class="sign" id="sign"></div><div class="goods" id="goods"></div><div class="counter" id="counter"></div><div class="sold" id="sold"></div></div></div>
<div id="held"><div class="page"><div class="page__paper"></div><div class="page__words"></div></div></div>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="torn" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="4"/><feDisplacementMap in="SourceGraphic" scale="11" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
<script>
  const params = new URLSearchParams(location.search)
  const q = new URLSearchParams()
  for (const k of ['campaign', 'board', 'page', 'shop']) if (params.get(k)) q.set(k, params.get(k))
  const $ = id => document.getElementById(id)
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
${SHOP_JS}
  const noteSize = ${noteSize.toString()}
  const pageSize = ${pageSize.toString()}
  const cardClass = ${cardClass.toString()}
  const cardTop = ${cardTop.toString()}
  const stringPath = ${stringPath.toString()}
  const SHAPES = ${JSON.stringify(SHAPES)}
  const pic = c => c.picture ? '<img class="pb-pic" alt="" src="' + esc(c.picture) + '" onerror="this.outerHTML=SHAPES[' + "'" + c.shape + "'" + ']">' : SHAPES[c.shape]
  const line = (cls, text) => text ? '<div class="' + cls + '">' + esc(text) + '</div>' : ''
  const labeled = (cls, label, text) => text ? '<div class="' + cls + '"><span class="pb-label">' + label + '</span>' + esc(text) + '</div>' : ''
  const inside = c => '<div class="pb-paper"' + (c.color && !(c.kind === 'photo' && c.no_paper) ? ' style="background:' + esc(c.color) + '"' : '') + '>'
    + (c.kind === 'page' ? '<div class="pb-words ' + pageSize(c.html) + '">' + c.html + '</div>' : c.kind === 'note' ? line('pb-name ' + noteSize(c.name), c.name)
      : line('pb-head', c.head) + (c.kind === 'money' ? ${JSON.stringify(COINS)} : pic(c)) + line('pb-name', c.name) + line('pb-caption', c.caption) + (c.kind === 'missing' ? labeled('pb-info', 'LAST SEEN', c.info) + labeled('pb-amount', 'REWARD', c.amount) : line('pb-amount', c.amount) + line('pb-info', c.info)) + line('pb-stamp', c.stamp)) + '</div>'
  // As big as the words can be: a letter gets a tall sheet, a line or two a small one, a long page an open spread
  const words = document.querySelector('.page__words')
  function fit() {
    const page = document.querySelector('.page')
    const n = words.textContent.length
    const tall = innerHeight * .93
    page.classList.toggle('page--short', n < 160)
    for (const shape of [n < 160 ? 1.25 : .82, 1.1, 1.5]) {
      const w = Math.min(innerWidth * .94, tall * shape)
      page.style.width = w + 'px'
      for (let size = n < 160 ? 7 : 5.6; size >= (shape === 1.5 ? 1.8 : 3.7); size -= .1) {
        page.style.fontSize = innerHeight * size / 100 + 'px'
        if (page.offsetHeight <= tall && words.scrollWidth <= words.clientWidth + 1) return
      }
    }
  }
  let held = ''
  function hold(p) {
    $('held').classList.toggle('on', !!p)
    if (!p || p.html === held) return
    words.innerHTML = held = p.html
    fit()
    document.fonts.ready.then(fit)
  }
  addEventListener('resize', () => held && fit())
  const cards = new Map()
  let last = ''
  function draw(d) {
    hold(d.page)
    $('wall').classList.toggle('on', d.show === 'board')
    drawShop(d.show === 'shop' ? d.shop : null)
    $('quest').classList.toggle('on', d.show === 'quest')
    if (d.show === 'quest') {
      const src = '/display/board?' + new URLSearchParams({ campaign: params.get('campaign') ?? '', board: d.quest })
      if ($('quest').getAttribute('src') !== src) $('quest').src = src
    }
    if (d.show !== 'board') return
    $('bg').className = 'pb pb--' + d.look
    $('bg').style.background = d.backdrop ? 'url("' + d.backdrop + '") center / cover' : ''
    const ratio = d.ratio
    document.body.style.setProperty('--ratio', ratio)
    $('strings').setAttribute('viewBox', '0 0 100 ' + 100 / ratio)
    const there = new Set(d.cards.map(c => c.id))
    for (const [id, c] of cards) if (!there.has(id)) { c.el.remove(); cards.delete(id) }
    for (const c of d.cards) {
      let card = cards.get(c.id)
      if (!card) {
        const el = document.createElement('div')
        el.className = 'new'
        $('cards').append(el)
        cards.set(c.id, card = { el, html: '' })
      }
      const html = inside(c)
      if (card.html !== html) card.el.innerHTML = card.html = html
      Object.assign(card.el.style, { left: c.x + '%', top: cardTop(c, ratio) + '%', width: c.w + '%', zIndex: c.z, transform: 'rotate(' + c.turn + 'deg)' })
      card.el.style.setProperty('--pin', c.pin || '')
      const fresh = card.el.className === 'new'
      card.el.className = cardClass(c) + (fresh ? ' new' : '')
      if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => card.el.classList.remove('new')))
    }
    const at = new Map(d.cards.map(c => [c.id, { ...c, y: cardTop(c, ratio) }]))
    $('strings').innerHTML = d.strings.map(s => '<path d="' + stringPath(at.get(s.a), at.get(s.b), ratio) + '"' + (s.color ? ' style="stroke:' + esc(s.color) + '"' : '') + '/>').join('')
    $('strings').style.zIndex = 1e6
  }
  async function tick() {
    try {
      const text = await (await fetch('/display/player.json?' + q, { cache: 'no-store' })).text()
      if (text !== last) draw(JSON.parse(last = text))
    }
    catch { /* DM Hero is closed or restarting: keep what's there */ }
    setTimeout(tick, 600)
  }
  // Only OBS says how big it is: a look in a browser changes nothing
  let told
  function tell() {
    clearTimeout(told)
    if (window.obsstudio && innerWidth > 40 && innerHeight > 40) told = setTimeout(() => fetch('/display/player-size?' + new URLSearchParams({ campaign: params.get('campaign') ?? '', ratio: innerWidth / innerHeight }), { method: 'POST' }).catch(() => { told = setTimeout(tell, 5000) }), 300)
  }
  addEventListener('resize', tell)
  tell()
  tick()
</script>
</body>
</html>`
