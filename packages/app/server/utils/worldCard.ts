/**
 * "Where & when" on stream: the sun travels along an arc over the place's name.
 * Shared by the log page (between fights) and /display/world. Drawn at 563 x 422
 * and scaled as one piece to whatever size the OBS source has.
 */
export const WORLD_CSS = `
  @font-face { font-family: 'Cinzel'; font-weight: 700; src: url(/fonts/cinzel-700.woff2) format('woff2'); }
  @font-face { font-family: 'Cinzel'; font-weight: 900; src: url(/fonts/cinzel-900.woff2) format('woff2'); }
  @font-face { font-family: 'Alegreya Sans'; font-weight: 500; src: url(/fonts/alegreya-sans-500.woff2) format('woff2'); }
  @font-face { font-family: 'Alegreya Sans'; font-weight: 700; src: url(/fonts/alegreya-sans-700.woff2) format('woff2'); }
  .w-card { position: absolute; left: 50%; top: 50%; width: 563px; height: 422px; margin: -211px 0 0 -281.5px; font-family: 'Alegreya Sans', 'Segoe UI', sans-serif; font-variant-numeric: lining-nums; color: #f4ead2; text-align: center; }
  .w-card > svg { position: absolute; inset: 0; }
  .w-gold { font-family: 'Cinzel', Georgia, serif; font-weight: 900; line-height: 1.02; background: linear-gradient(180deg, #fff0bd 8%, #eec978 40%, #b98435 78%, #e3b763 96%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 2px 2px rgba(0,0,0,.85)); }
  .w-top { position: absolute; left: 0; right: 0; top: 84px; height: 132px; display: flex; flex-direction: column; align-items: center; }
  .w-top.still { top: 24px; height: 192px; justify-content: center; }
  .w-time { font-size: 27px; line-height: 1.15; font-weight: 700; color: #ffdf8c; }
  .w-name { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .w-place { font-size: 43px; white-space: nowrap; }
  .w-place.two { white-space: normal; max-width: 300px; text-wrap: balance; }
  .w-parent { font-family: 'Cinzel', Georgia, serif; font-weight: 700; font-size: 20px; letter-spacing: 4px; line-height: 1.15; margin: 4px -4px 0 0; text-transform: uppercase; white-space: nowrap; color: #8fd8cd; text-shadow: 0 1px 3px #000; }
  /* The season sits in the line between the place and the facts */
  .w-season { position: absolute; left: 31px; right: 31px; top: 218px; height: 32px; display: flex; align-items: center; gap: 12px; white-space: nowrap; }
  .w-season::before, .w-season::after { content: ''; flex: 1; height: 2px; background: linear-gradient(90deg, transparent, #d9a955); }
  .w-season::after { transform: scaleX(-1); }
  .w-season svg { flex: none; filter: drop-shadow(0 1px 2px #000); }
  .w-season b { font-family: 'Cinzel', Georgia, serif; font-weight: 900; font-size: 25px; letter-spacing: 1.5px; text-transform: uppercase; text-shadow: 0 1px 3px #000; }
  .w-season span { font-size: 23px; font-weight: 700; text-shadow: 0 1px 3px #000; }
  .w-facts { position: absolute; left: 22px; right: 22px; bottom: 24px; height: 146px; display: flex; }
  .w-fact { flex: 1 1 0; min-width: 0; padding: 0 6px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .w-fact + .w-fact { border-left: 1.5px solid rgba(217,169,85,.4); }
  .w-fact.date { flex-grow: 1.45; }
  .w-fact b { font-size: 26px; line-height: 1.1; }
  .w-fact .s { font-size: 21px; line-height: 1.15; font-weight: 500; color: #cbbd9e; }
  .w-day { font-size: 54px; margin: 0 0 2px; }
  .w-month { font-family: 'Cinzel', Georgia, serif; font-weight: 700; font-size: 25px; line-height: 1.1; color: #f7e3b2; }
  .w-moons { display: flex; align-items: center; gap: 8px; text-align: left; }
  .w-moons + .w-moons { margin-top: 6px; }
  .w-moons b { display: block; font-size: 21px; }
  .w-moons .s { display: block; font-size: 17px; line-height: 1.05; }
  .w-row { display: flex; align-items: center; gap: 22px; font-family: 'Alegreya Sans', 'Segoe UI', sans-serif; font-variant-numeric: lining-nums; font-size: 26px; font-weight: 700; color: #f4ead2; white-space: nowrap; }
  .w-row .w-place { font-size: 34px; }
  .w-row span { display: flex; align-items: center; gap: 8px; }
`

export const WORLD_JS = `
  const PHASE = { new: 'New moon', waxingCrescent: 'Waxing crescent', firstQuarter: 'First quarter', waxingGibbous: 'Waxing gibbous', full: 'Full moon', waningGibbous: 'Waning gibbous', lastQuarter: 'Last quarter', waningCrescent: 'Waning crescent' }
  const W_DEFS = '<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="wg" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="56"><stop offset="0" stop-color="#ffe9ae"/><stop offset=".55" stop-color="#dcaa56"/><stop offset="1" stop-color="#a87530"/></linearGradient><radialGradient id="wl"><stop offset="0" stop-color="#ffd97a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd97a" stop-opacity="0"/></radialGradient><radialGradient id="wn"><stop offset="0" stop-color="#a9c8e8" stop-opacity=".45"/><stop offset="1" stop-color="#a9c8e8" stop-opacity="0"/></radialGradient></defs></svg>'
  // The app's own little drawings, in gold: outline bright, colors only hinted at
  const engraved = (l, w) => '<svg width="' + w + '" height="' + Math.round(w * .72) + '" viewBox="0 0 64 46"><g opacity=".32">' + l.paint + '</g><g fill="none" stroke="url(#wg)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + l.lines.replace(/ vector-effect="[^"]*"/g, '') + '</g></svg>'
  // Lit on the right while it grows, on the left while it shrinks
  function moonArt(phase) {
    const wane = phase.indexOf('waning') === 0 || phase === 'lastQuarter'
    const rx = /Quarter/.test(phase) ? 0 : 8.5, bulge = /Gibbous/.test(phase)
    const lit = phase === 'new' ? '' : phase === 'full' ? '<circle cx="32" cy="32" r="17" fill="#f3e6c0"/>'
      : '<path d="M32 15 A17 17 0 0 1 32 49 A' + rx + ' 17 0 0 ' + (bulge ? 1 : 0) + ' 32 15Z" fill="#f3e6c0"' + (wane ? ' transform="matrix(-1 0 0 1 64 0)"' : '') + '/>'
    return '<circle cx="32" cy="32" r="17" fill="#1c1926"/>' + lit + '<g fill="#b98f4c" opacity=".45"><circle cx="26" cy="27" r="2.3"/><circle cx="31" cy="39" r="3"/><circle cx="38" cy="29" r="1.8"/></g><circle cx="32" cy="32" r="17" fill="none" stroke="url(#wg)" stroke-width="2.4"/>'
  }
  const moonSvg = (phase, w) => '<svg width="' + w + '" height="' + w + '" viewBox="12 12 40 40" style="flex:none">' + moonArt(phase) + '</svg>'
  const SUN = (() => {
    let d = ''
    for (let i = 0; i < 12; i++) {
      const c = Math.cos(i * Math.PI / 6), s = Math.sin(i * Math.PI / 6), r = i % 2 ? 20 : 24
      d += 'M' + (32 + 15.5 * c) + ' ' + (32 + 15.5 * s) + 'L' + (32 + r * c) + ' ' + (32 + r * s)
    }
    return '<g fill="none" stroke="url(#wg)" stroke-width="2.8" stroke-linecap="round"><circle cx="32" cy="32" r="10.5" fill="#ffdf8c"/><path d="' + d + '"/></g>'
  })()
  // stops = how many times of day there are, at = which one it is
  function arcSvg(t, moon) {
    const at = a => [(281.5 - 220 * Math.cos(a * Math.PI / 180)).toFixed(1), (262 - 220 * Math.sin(a * Math.PI / 180)).toFixed(1)]
    const angle = i => t.stops < 2 ? 90 : 18 + 144 * i / (t.stops - 1)
    const now = angle(t.at), [x, y] = at(now), from = at(18), to = at(162)
    const line = t.night ? '#8fb3d9' : '#d9a955'
    // The line stops short of the sun or moon, so the glow is all that's behind it
    let s = '<mask id="wm" maskUnits="userSpaceOnUse" x="0" y="0" width="563" height="422"><rect width="563" height="422" fill="#fff"/><circle cx="' + x + '" cy="' + y + '" r="' + (t.night ? 22 : 30) + '" fill="#000"/></mask><g mask="url(#wm)"><path d="M' + from + ' A220 220 0 0 1 ' + to + '" fill="none" stroke="' + line + '" stroke-opacity=".45" stroke-width="3"/>'
    if (now > 18 && !t.night) s += '<path d="M' + from + ' A220 220 0 0 1 ' + x + ' ' + y + '" fill="none" stroke="#e9bf6c" stroke-width="5"/>'
    s += '</g>'
    for (let i = 0; i < t.stops; i++) if (i !== t.at) {
      const [a, b] = at(angle(i))
      s += '<path d="M' + a + ' ' + (b - 6) + 'l6 6 -6 6 -6 -6Z" fill="#17131d" stroke="' + line + '" stroke-width="2"/>'
    }
    if (t.night) s += [[120, 40], [176, 74], [70, 84], [396, 44], [458, 92], [500, 40], [226, 30]].map(([a, b], i) => '<path d="M' + a + ' ' + b + 'm0 -5l1.3 3.700 3.700 1.300 -3.700 1.300 -1.300 3.700 -1.300 -3.700 -3.700 -1.300 3.700 -1.300Z" fill="#dce9f7" opacity="' + (i % 2 ? .5 : .85) + '"/>').join('')
    return s + '<circle cx="' + x + '" cy="' + y + '" r="62" fill="url(#' + (t.night ? 'wn' : 'wl') + ')"/><g transform="translate(' + (x - 33.6) + ' ' + (y - 33.6) + ') scale(1.05)">' + (t.night ? moonArt(moon || 'full') : SUN) + '</g>'
  }
  const W_RULE = '<g fill="#d9a955"><path d="M31 234L255 233v2ZM532 234L308 233v2Z"/><path d="M263 231.500l3 2.500-3 2.500-3-2.500ZM300 231.500l3 2.500-3 2.500-3-2.500Z"/></g><path d="M281.500 227l7 7-7 7-7-7Z" fill="#7fd0c4" stroke="#d9a955" stroke-width="1.6"/>'
  const seasonSvg = (s, w) => s.path ? '<svg width="' + w + '" height="' + w + '" viewBox="0 0 24 24"><path d="' + s.path + '" fill="' + s.color + '"/></svg>' : ''
  function worldHtml(w, fahrenheit, row) {
    const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
    const t = w.timeLook, d = w.date, season = w.season, moons = (w.moons || []).slice(0, 3)
    if (!w.place && !t && !d && !w.weather) return ''
    const temp = !w.weather || w.weather.temperature == null ? '' : Math.round(fahrenheit ? w.weather.temperature * 9 / 5 + 32 : w.weather.temperature) + (fahrenheit ? '°F' : '°C')
    if (row) {
      return W_DEFS + '<div class="w-row">' + (w.place ? '<div class="w-place w-gold">' + e(w.place.name) + '</div>' : '')
        + (t ? '<span>' + engraved(t, 50) + e(t.name) + '</span>' : '')
        + (w.weather ? '<span>' + engraved(w.weather.look, 50) + e(w.weather.look.name) + ' ' + temp + '</span>' : '')
        + (d ? '<span>' + (d.weekday ? e(d.weekday) + ', ' : '') + d.day + ' ' + e(d.month) + '</span>' : '')
        + (season ? '<span>' + seasonSvg(season, 32) + e(season.name) + '</span>' : '')
        + moons.map(m => '<span>' + moonSvg(m.phase, 36) + e(m.name) + '</span>').join('') + '</div>'
    }
    let facts = ''
    if (w.weather) facts += '<div class="w-fact">' + engraved(w.weather.look, 92) + '<b data-fit="26">' + e(w.weather.look.name) + '</b><span class="s">' + temp + '</span></div>'
    if (d) facts += '<div class="w-fact date">' + (d.weekday ? '<span class="s" style="font-weight:700">' + e(d.weekday) + '</span>' : '') + '<div class="w-day w-gold">' + d.day + '</div><div class="w-month" data-fit="25">' + e(d.month) + '</div><span class="s" data-fit="20">' + (d.era ? d.year + ', ' + e(d.era) : 'Year ' + d.year) + '</span></div>'
    if (moons.length === 1) facts += '<div class="w-fact">' + moonSvg(moons[0].phase, 62) + '<b data-fit="26" style="margin-top:4px">' + e(moons[0].name) + '</b><span class="s" data-fit="21">' + (PHASE[moons[0].phase] || '') + '</span></div>'
    else if (moons.length) facts += '<div class="w-fact">' + moons.map(m => '<div class="w-moons">' + moonSvg(m.phase, 36) + '<span><b data-fit="21" data-room="46">' + e(m.name) + '</b>' + (moons.length < 3 ? '<span class="s" data-fit="17" data-room="46">' + (PHASE[m.phase] || '').replace(' moon', '') + '</span>' : '') + '</span></div>').join('') + '</div>'
    return W_DEFS + '<div class="w-card"><svg width="563" height="422" viewBox="0 0 563 422">' + (t ? arcSvg(t, moons[0] && moons[0].phase) : '') + (facts && !season ? W_RULE : '') + '</svg>'
      + '<div class="w-top' + (t ? '' : ' still') + '">' + (t ? '<div class="w-time"' + (t.night ? ' style="color:#bfd9f2"' : '') + '>' + e(t.name) + '</div>' : '')
      + (w.place ? '<div class="w-name"><div class="w-place w-gold">' + e(w.place.name) + '</div>' + (w.place.parent ? '<div class="w-parent">' + e(w.place.parent) + '</div>' : '') + '</div>' : '') + '</div>'
      + (season ? '<div class="w-season">' + seasonSvg(season, 30) + '<b style="color:' + season.color + '">' + e(season.name) + '</b>' + (season.plain ? '<span>' + e(season.plain) + '</span>' : '') + '</div>' : '')
      + '<div class="w-facts">' + facts + '</div></div>'
  }
  // Long names get smaller, very long ones two lines; then the whole card fills its box
  function fitWorld(box) {
    const card = box.querySelector('.w-card')
    if (!card) return
    const shrink = (el, size, least, room) => { el.style.whiteSpace = 'nowrap'; for (; size > least; size--) { el.style.fontSize = size + 'px'; if (el.scrollWidth <= room) return true } return el.scrollWidth <= room }
    const name = card.querySelector('.w-place'), parent = card.querySelector('.w-parent')
    if (name) {
      if (!shrink(name, 43, 30, 296)) { name.style.whiteSpace = ''; name.classList.add('two'); for (let size = 28; size > 15; size--) { name.style.fontSize = size + 'px'; if (name.offsetHeight < size * 2.5) break } }
      if (parent) shrink(parent, 20, 12, 330)
    }
    const season = card.querySelector('.w-season b')
    if (season) shrink(season, 25, 14, 260)
    for (const el of card.querySelectorAll('[data-fit]')) shrink(el, +el.dataset.fit, 12, el.closest('.w-fact').clientWidth - 14 - (+el.dataset.room || 0))
    card.style.transform = 'scale(' + Math.min(box.clientWidth / 563, box.clientHeight / 422) + ')'
  }
  document.fonts.load("900 20px Cinzel").then(() => Promise.all(["700 20px Cinzel", "500 20px 'Alegreya Sans'", "700 20px 'Alegreya Sans'"].map(f => document.fonts.load(f)))).then(refit, refit)
  function refit() { for (const box of document.querySelectorAll('[data-world]')) fitWorld(box) }
  addEventListener('resize', refit)
`
