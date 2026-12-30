/** The shop on /display/player: goods on a shelf under its sign, and the counter beside them while there's a trade */
export const SHOP_CSS = `
#shop { position: absolute; inset: 0; opacity: 0; transition: opacity .35s; font-family: 'Inter', 'Segoe UI', system-ui, sans-serif; color: #2b1c10; --u: min(1vh, .62vw); }
#shop.on { opacity: 1; }
.shop__in { position: absolute; inset: 0; display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr) 0; padding: calc(var(--u) * 2.6) calc(var(--u) * 3); transition: grid-template-columns .45s cubic-bezier(.3,.8,.3,1); box-sizing: border-box; }
.trading .shop__in { grid-template-columns: minmax(0, 1fr) 43%; }
.sign { grid-column: 1 / -1; justify-self: center; margin-bottom: calc(var(--u) * 2.4); padding: calc(var(--u) * 1.3) calc(var(--u) * 5); font: 700 calc(var(--u) * 5.2)/1.1 Georgia, 'Times New Roman', serif; color: #f8e6bd; text-align: center; text-shadow: 0 .06em .1em rgba(0,0,0,.7); background: linear-gradient(180deg, #7b4c27, #57331a); border: calc(var(--u) * .45) solid #c9963f; border-radius: calc(var(--u) * 1.4); box-shadow: 0 calc(var(--u) * .9) calc(var(--u) * 2.4) rgba(0,0,0,.55), inset 0 0 calc(var(--u) * 2) rgba(0,0,0,.4); }
.sign:empty { display: none; }
.goods { position: relative; display: grid; align-content: center; justify-content: center; min-height: 0; transition: opacity .3s; }
.goods.turn { opacity: 0; }
.ware { position: relative; display: flex; flex-direction: column; align-items: center; box-sizing: border-box; overflow: hidden; padding: .5em; font-size: var(--f); text-align: center; background: #f5ead2; border-radius: .6em; box-shadow: 0 .25em .7em rgba(0,0,0,.5); }
.art { position: relative; display: grid; place-items: center; overflow: hidden; flex: none; border-radius: .4em; background: radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--t) 34%, #fff6e2), color-mix(in srgb, var(--t) 16%, #e2cfa6)); }
.art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.art svg { width: 68%; height: 68%; fill: color-mix(in srgb, var(--t) 45%, #2b1c10); }
.ware .art { width: 100%; height: 57%; }
.ware b { display: -webkit-box; flex: 1; align-content: center; overflow: hidden; margin: .3em 0 .2em; font-weight: 700; line-height: 1.14; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.coins { display: inline-flex; flex-wrap: wrap; gap: .1em .5em; align-items: center; justify-content: center; font-weight: 800; white-space: nowrap; }
.coin { display: inline-flex; gap: .26em; align-items: center; }
.coin i { width: .82em; height: .82em; border-radius: 50%; background: radial-gradient(circle at 34% 30%, color-mix(in srgb, var(--c) 40%, #fff), var(--c) 58%, color-mix(in srgb, var(--c) 66%, #000)); box-shadow: 0 .06em .12em rgba(0,0,0,.45); }
.coin small { font-size: .74em; font-weight: 700; opacity: .75; }
.ware .coins { font-size: 1.12em; }
.per { font-size: .74em; line-height: 1.1; opacity: .75; }
.out .art, .out .coins { filter: grayscale(1); opacity: .45; }
.out::after { content: 'SOLD OUT'; position: absolute; top: 25%; left: 50%; padding: .12em .5em; font-size: 1.15em; font-weight: 900; letter-spacing: .06em; white-space: nowrap; color: #b02a1c; background: rgba(245,234,210,.88); border: .14em solid; border-radius: .25em; transform: translate(-50%, -50%) rotate(-11deg); }
.dots { position: absolute; bottom: calc(var(--u) * -1.6); left: 0; right: 0; display: flex; gap: calc(var(--u) * 1); justify-content: center; }
.dots i { width: calc(var(--u) * 1); height: calc(var(--u) * 1); border-radius: 50%; background: rgba(255,240,205,.35); }
.dots i.now { background: #ffe9b8; }
.counter { min-width: 0; min-height: 0; overflow: hidden; opacity: 0; transition: opacity .35s .1s; }
.trading .counter { opacity: 1; }
.deal { position: relative; display: grid; grid-template-rows: minmax(0, 1fr) auto; box-sizing: border-box; height: 100%; margin-left: calc(var(--u) * 2.4); padding: calc(var(--u) * 2.4); font-size: calc(var(--u) * 2.7); background: #f1e2c0; border-radius: calc(var(--u) * 1.6); box-shadow: inset 0 0 calc(var(--u) * 5) rgba(120,76,24,.32); }
.sides { display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u) * 2.4); min-height: 0; }
.side { display: flex; flex-direction: column; min-width: 0; min-height: 0; }
.side + .side { padding-left: calc(var(--u) * 2.4); border-left: calc(var(--u) * .25) dashed rgba(90,56,22,.4); }
.side h3 { display: flex; gap: .45em; align-items: center; margin: 0 0 .6em; font-size: 1.12em; line-height: 1.1; }
.face { display: grid; place-items: center; flex: none; width: 2.5em; height: 2.5em; overflow: hidden; font-weight: 800; color: #f8e6bd; background: #6b4122; border-radius: 50%; box-shadow: 0 0 0 .12em #c9963f; }
.face img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.face svg { width: 60%; fill: currentColor; }
.line { display: grid; grid-template-columns: 2.6em minmax(0, 1fr); gap: .1em .5em; align-items: center; margin-bottom: .5em; line-height: 1.12; }
.line .art { width: 2.6em; height: 2.6em; }
.line b { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.line .coins { font-size: .86em; }
.line .coins { justify-content: flex-start; }
.line.coinage { font-size: 1.05em; }
.lines { flex: 1; min-height: 0; }
.scale { padding-top: calc(var(--u) * 1.6); }
.scale__sums { display: grid; grid-template-columns: 1fr 1fr; gap: calc(var(--u) * 4.8); font-size: 1.3em; }
.scale__sums .coins { justify-content: flex-start; }
.beam { position: relative; height: calc(var(--u) * 1.9); margin: calc(var(--u) * 1.1) 0 calc(var(--u) * .4); overflow: hidden; background: #4f82a8; border-radius: 99px; }
.beam i { position: absolute; inset: 0 auto 0 0; background: #c98a2b; transition: width .5s cubic-bezier(.3,.8,.3,1); }
.beam::after { content: ''; position: absolute; top: 0; bottom: 0; left: calc(50% - .1em); width: .2em; background: #2b1c10; }
.stamp { position: absolute; top: 44%; left: 50%; padding: .1em .45em; font: 900 calc(var(--u) * 9)/1 Georgia, serif; letter-spacing: .04em; white-space: nowrap; background: rgba(241,226,192,.94); border: .07em solid; border-radius: .14em; transform: translate(-50%, -50%) rotate(-9deg); animation: stamp .35s cubic-bezier(.2,1.6,.4,1); }
.stamp--deal { color: #2f7d3b; }
.stamp--no { color: #b02a1c; }
@keyframes stamp { from { opacity: 0; transform: translate(-50%, -50%) rotate(-9deg) scale(1.8); } }
.sold { display: flex; gap: .7em; align-items: center; justify-self: center; grid-column: 1 / -1; height: 0; font-size: calc(var(--u) * 3.1); opacity: 0; transition: height .35s, opacity .35s, margin .35s; color: #f8e6bd; }
.sold.on { height: calc(var(--u) * 7); margin-top: calc(var(--u) * 1.6); opacity: 1; }
.sold .face { width: 2em; height: 2em; }
`

/** Runs in the page: $ and esc are there already */
export const SHOP_JS = `
  const COIN = ['#a9dbe3', '#e3ab33', '#b9c2cf', '#c4713f']
  const coins = (list, free) => free && list && list.length === 1 && list[0].n === '0' ? '<span class="coins">Free</span>' : list ? '<span class="coins">' + list.map(c => '<span class="coin" style="--c:' + COIN[c.kind] + '"><i></i>' + esc(c.n) + '<small>' + esc(c.code) + '</small></span>').join('') + '</span>' : '<span class="coins">Ask</span>'
  const art = t => '<span class="art" style="--t:' + esc(t.tint) + '"><svg viewBox="0 0 512 512">' + t.icon + '</svg>' + (t.image ? '<img alt="" src="' + esc(t.image) + '" onerror="this.remove()">' : '') + '</span>'
  const face = p => '<span class="face">' + (p.image ? '<img alt="" src="' + esc(p.image) + '">' : esc(p.name[0])) + '</span>'
  const STALL = '<span class="face"><svg viewBox="0 0 24 24"><path d="M12 18H6V14H12M21 14V12L20 7H4L3 12V14H4V20H14V14H18V20H20V14M20 4H4V6H20V4Z"/></svg></span>'
  let shop = null, sheet = 0, sheets = 1, flip
  // As big as they'll go: more goods than fit in readable cards take turns
  function plan(n) {
    const box = $('goods').getBoundingClientRect(), gap = innerHeight * .016
    const small = Math.max(90, Math.min(innerWidth * .1, innerHeight * .17))
    for (let k = n; k > 0; k--) {
      let best = { w: 0 }
      for (let c = 1; c <= k; c++) {
        const r = Math.ceil(k / c)
        const w = Math.min((box.width - gap * (c - 1)) / c, (box.height - gap * (r + 1)) / r / 1.24, innerHeight * .3)
        if (w > best.w) best = { w, c, r }
      }
      if (best.w >= small || k <= 4) return { ...best, k: best.c * best.r >= k ? k : best.c * best.r, gap }
    }
  }
  function lay() {
    if (!shop) return
    const goods = shop.goods
    if (!goods.length) { $('goods').innerHTML = ''; return }
    const p = plan(goods.length)
    sheets = Math.ceil(goods.length / p.k)
    sheet %= sheets
    Object.assign($('goods').style, { gridTemplateColumns: 'repeat(' + p.c + ',' + p.w + 'px)', gridAutoRows: p.w * 1.24 + 'px', gap: p.gap + 'px' })
    const html = goods.slice(sheet * p.k, (sheet + 1) * p.k).map(g => '<div class="ware' + (g.out ? ' out' : '') + '" style="--f:' + p.w * .092 + 'px">' + art(g) + '<b>' + esc(g.name) + '</b>' + coins(g.price, true) + (g.per ? '<span class="per">' + esc(g.per) + '</span>' : '') + '</div>').join('')
      + (sheets > 1 ? '<div class="dots">' + Array.from({ length: sheets }, (_, i) => '<i' + (i === sheet ? ' class="now"' : '') + '></i>').join('') + '</div>' : '')
    if ($('goods').innerHTML !== html) $('goods').innerHTML = html
  }
  setInterval(() => {
    if (!shop || sheets < 2) return
    $('goods').classList.add('turn')
    setTimeout(() => { sheet++; lay(); $('goods').classList.remove('turn') }, 300)
  }, 9000)
  function fitTrade() {
    const deal = document.querySelector('.deal')
    if (!deal) return
    deal.style.fontSize = ''
    let size = parseFloat(getComputedStyle(deal).fontSize)
    const over = () => [...deal.querySelectorAll('.lines')].some(l => l.scrollHeight > l.clientHeight + 1)
    for (let i = 0; i < 24 && over(); i++) deal.style.fontSize = (size *= .95) + 'px'
  }
  const side = (who, name, things, money, cls) => '<div class="side"><h3>' + who + '<span>' + esc(name) + '</span></h3><div class="lines">' + things.map(t => '<div class="line">' + art(t) + '<div><b>' + esc(t.name) + (t.n > 1 ? ' ×' + t.n : '') + '</b>' + (t.worth ? coins(t.worth) : '') + '</div></div>').join('') + (money ? '<div class="line coinage"><span class="art" style="--t:#e3ab33"><svg viewBox="0 0 24 24"><path d="M12 3C7 3 3 5 3 7.500S7 12 12 12s9-2 9-4.500S17 3 12 3M3 10v3c0 2.500 4 4.500 9 4.500s9-2 9-4.500v-3c0 2.500-4 4.500-9 4.500S3 12.500 3 10m0 5.500V18c0 2 4 4 9 4s9-2 9-4v-2.500c0 2-4 4-9 4s-9-2-9-4"/></svg></span>' + coins(money) + '</div>' : '') + '</div></div>'
  let traded = ''
  function trade(t) {
    const was = $('shop').classList.contains('trading')
    $('shop').classList.toggle('trading', !!t)
    if (t) {
      const html = '<div class="deal"><div class="sides">' + side(face(t.who), t.who.name + ' gives', t.give, t.give_coins) + side(STALL, 'The shop gives', t.get, t.get_coins) + '</div><div class="scale"><div class="scale__sums">' + coins(t.give_worth) + coins(t.get_worth) + '</div><div class="beam"><i style="width:' + t.tip + '%"></i></div></div>'
        + (t.done ? '<div class="stamp stamp--' + (t.done === 'deal' ? 'deal">DEAL' : 'no">NO DEAL') + '</div>' : '') + '</div>'
      if (html !== traded) {
        const before = document.querySelector('.beam i')?.style.width
        $('counter').innerHTML = traded = html
        fitTrade()
        const beam = document.querySelector('.beam i')
        if (before && beam) { const to = beam.style.width; beam.style.width = before; requestAnimationFrame(() => requestAnimationFrame(() => { beam.style.width = to })) }
      }
    }
    if (was !== !!t) setTimeout(() => { lay(); fitTrade() }, 480)
  }
  function drawShop(s) {
    $('shop').classList.toggle('on', !!s)
    if (!s) { shop = null; return }
    if (shop?.id !== s.id) sheet = 0
    shop = s
    $('sign').textContent = s.name
    trade(s.trade)
    $('sold').classList.toggle('on', !!s.sold)
    if (s.sold) $('sold').innerHTML = face(s.sold.who) + '<b>' + esc(s.sold.who.name) + '</b><span>bought ' + esc(s.sold.what) + (s.sold.n > 1 ? ' ×' + s.sold.n : '') + '</span>' + (s.sold.paid ? coins(s.sold.paid) : '')
    lay()
    clearTimeout(flip)
    flip = setTimeout(lay, 420)
  }
  addEventListener('resize', () => { lay(); fitTrade() })
`
