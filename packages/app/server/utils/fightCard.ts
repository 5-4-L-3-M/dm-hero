/**
 * The fight log on stream: the newest attack big, the three before it small. Drawn at
 * 563 x 422 like "Where & when" (same letters, same box) and scaled as one piece.
 */
export const FIGHT_CSS = `
  .f-card { position: absolute; left: 50%; top: 50%; width: 563px; height: 422px; margin: -211px 0 0 -281.5px; box-sizing: border-box; padding: 13px 22px 0; font-family: 'Alegreya Sans', 'Segoe UI', sans-serif; font-variant-numeric: lining-nums; color: #f4ead2; text-shadow: 0 1px 3px #000; }
  .f-card .w-gold { text-shadow: none; }
  .f-head { display: flex; justify-content: space-between; font-size: 20px; }
  .f-big { display: flex; align-items: center; justify-content: space-between; height: 176px; }
  .f-big.new { animation: f-in .45s ease-out; }
  .f-who { flex: none; width: 146px; display: flex; flex-direction: column; align-items: center; }
  .f-name { max-width: 100%; margin-top: 5px; font-size: 25px; font-weight: 700; line-height: 1; text-align: center; white-space: nowrap; }
  .f-name.two { white-space: normal; text-wrap: balance; }
  .f-face { position: relative; flex: none; box-sizing: border-box; width: var(--s); height: var(--s); padding: 2px; border: calc(1.5px + var(--s) * .024) solid var(--side, #9E9E9E); border-radius: 50%; background: #17131d; box-shadow: 0 2px 6px rgba(0,0,0,.7); }
  .f-face img, .f-face span { display: grid; place-items: center; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 15%; background: radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--side, #9E9E9E) 42%, #17131d), color-mix(in srgb, var(--side, #9E9E9E) 16%, #17131d)); }
  .f-face svg { width: 66%; height: 66%; color: #f3dccb; }
  .f-face i { position: absolute; right: calc(var(--s) * -.05); bottom: calc(var(--s) * -.05); min-width: calc(var(--s) * .34); height: calc(var(--s) * .34); border-radius: 99px; background: var(--side, #9E9E9E); color: #fff; font: 700 calc(var(--s) * .27)/calc(var(--s) * .34) 'Alegreya Sans', sans-serif; text-align: center; text-shadow: none; }
  .f-mid { flex: 1; min-width: 0; text-align: center; }
  .f-what { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 23px; font-weight: 700; line-height: 1.1; white-space: nowrap; color: #ecd9b0; }
  .f-what svg { flex: none; width: 1.25em; height: 1.25em; }
  .f-what.spell { color: #c9a8ff; }
  .f-num { font-family: 'Cinzel', Georgia, serif; font-weight: 900; font-size: 74px; line-height: 1; }
  .f-num.word { font-size: 40px; line-height: 1.35; white-space: nowrap; }
  .f-word { font-size: 24px; font-weight: 700; line-height: 1.1; }
  .f-cond { font-size: 21px; font-weight: 700; line-height: 1.1; color: #ff9d6e; }
  .f-many { display: grid; grid-template-columns: repeat(2, auto); gap: 6px 14px; justify-content: center; }
  .f-many > div { display: flex; flex-direction: column; align-items: center; }
  .f-many b { font-size: 20px; line-height: 1.05; margin-top: 3px; }
  .f-rule { height: 1.5px; margin: 4px 0 3px; background: linear-gradient(90deg, transparent, rgba(217,169,85,.6), transparent); }
  .f-row { display: flex; align-items: center; gap: 11px; height: 60px; }
  .f-text { flex: 1; min-width: 0; }
  .f-line { font-size: 23px; font-weight: 700; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .f-text .f-what { justify-content: flex-start; gap: 6px; font-size: 18px; font-weight: 500; }
  .f-end { flex: none; display: flex; align-items: center; gap: 7px; font: 900 29px/1 'Cinzel', Georgia, serif; }
  .f-end.word { font-size: 21px; }
  .f-end svg { width: 24px; height: 24px; }
  .f-wait { display: grid; place-items: center; height: 340px; font-size: 25px; font-weight: 500; color: #cbbd9e; }
  .crit { color: #ffd76a; } .hit { color: #ff7468; } .heal { color: #6fd99a; } .miss, .saved { color: #b9c3cf; } .condition { color: #ff9d6e; } .none { color: #ecd9b0; }
  @keyframes f-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }
`

/** What an outcome is drawn with */
export const OUTCOME_ICONS = { crit: 'bloody-sword', hit: 'bleeding-wound', heal: 'health-increase', miss: 'shield', saved: 'shield', condition: 'crossed-chains' } as const

export const FIGHT_JS = `
  const F_VERB = { crit: 'crits', hit: 'hits', heal: 'heals', miss: 'misses', saved: 'casts on', condition: 'affects', none: 'uses' }
  const F_WORD = { crit: 'Critical hit!', hit: 'Hit', heal: 'Healed', miss: 'Miss', saved: 'Saved', condition: '', none: '' }
  const fName = p => esc(p.name) + (p.number ? ' ' + p.number : '')
  function fightHtml(d, fresh) {
    const icon = n => d.icons[n] ? '<svg viewBox="0 0 512 512">' + d.icons[n] + '</svg>' : ''
    const face = (p, size) => '<div class="f-face" style="--s:' + size + 'px' + (p.side ? ';--side:' + p.side : '') + '">' + (p.image ? '<img alt="" src="' + esc(p.image) + '">' : '<span>' + icon(p.face) + '</span>') + (p.number ? '<i>' + p.number + '</i>' : '') + '</div>'
    const what = a => a.what ? '<div class="f-what' + (a.spell ? ' spell' : '') + '" data-room="1">' + icon(a.icon) + '<span>' + esc(a.what) + '</span></div>' : ''
    const amount = t => (t.outcome === 'heal' ? '+' : '') + t.amount
    // One word for everyone it reached: the loudest thing that happened
    const sum = a => {
      const outcome = ['crit', 'hit', 'heal', 'condition', 'saved', 'miss'].find(o => a.to.some(t => t.outcome === o)) || 'none'
      const hurt = a.to.filter(t => t.amount !== null)
      return { outcome, amount: hurt.length ? hurt.reduce((n, t) => n + t.amount, 0) : null, conditions: [...new Set(a.to.flatMap(t => t.conditions))] }
    }
    const who = p => '<div class="f-who">' + face(p, 108) + '<div class="f-name">' + fName(p) + '</div></div>'
    const many = a => {
      const shown = a.to.length > 4 ? a.to.slice(0, 3) : a.to
      return '<div class="f-who"><div class="f-many">' + shown.map(t => '<div>' + face(t.who, 54) + '<b class="' + t.outcome + '">' + (t.amount !== null ? amount(t) : F_WORD[t.outcome] || '&nbsp;') + '</b></div>').join('')
        + (a.to.length > 4 ? '<div style="justify-content:center"><b style="font-size:28px">+' + (a.to.length - 3) + '</b></div>' : '') + '</div></div>'
    }
    const big = a => {
      const s = sum(a), c = s.conditions.map(esc).join(', ')
      const word = F_WORD[s.outcome]
      const middle = s.amount !== null ? '<div class="f-num ' + s.outcome + '">' + amount(s) + '</div><div class="f-word ' + s.outcome + '">' + (a.to.length > 1 ? 'in all' : word) + '</div>'
        : word ? '<div class="f-num word ' + s.outcome + '">' + (s.outcome === 'crit' ? 'Crit!' : word) + '</div>' : ''
      return '<div class="f-big' + (fresh ? ' new' : '') + '">' + who(a.by) + '<div class="f-mid">' + what(a) + middle + (c ? '<div class="f-cond">' + c + '</div>' : '') + '</div>'
        + (a.to.length > 1 ? many(a) : a.to.length ? who(a.to[0].who) : '') + '</div>'
    }
    const row = a => {
      const s = sum(a), one = a.to.length === 1 ? a.to[0].who : null
      const self = one && fName(one) === fName(a.by)
      const target = a.to.length > 1 ? a.to.length + ' targets' : one && !self ? fName(one) : ''
      const verb = s.outcome === 'none' && a.to.length ? (a.spell ? 'casts on' : 'uses on') : !a.spell && s.outcome === 'saved' ? 'attacks' : F_VERB[s.outcome]
      const end = s.amount !== null ? amount(s) : s.conditions.length ? s.conditions.map(esc)[0] : s.outcome === 'crit' ? 'Crit' : F_WORD[s.outcome]
      return '<div class="f-row">' + face(a.by, 46) + '<div class="f-text"><div class="f-line">' + fName(a.by) + ' <span class="' + s.outcome + '">' + verb + '</span> ' + target + '</div>' + what(a) + '</div>'
        + (end ? '<div class="f-end ' + s.outcome + (s.amount === null ? ' word' : '') + '">' + icon(d.outcomes[s.outcome]) + '<span>' + end + '</span></div>' : '') + '</div>'
    }
    const [first, ...rest] = d.actions
    return '<div class="f-card"><div class="f-head"><span class="w-gold">The Fight</span><span class="w-gold">Round ' + d.round + '</span></div>'
      + (first ? big(first) + (rest.length ? '<div class="f-rule"></div>' : '') + rest.map(row).join('') : '<div class="f-wait">Waiting for the first move</div>') + '</div>'
  }
  function fitFight(box) {
    const card = box.querySelector('.f-card')
    if (!card) return
    const shrink = (el, size, least, room) => { for (; size >= least; size--) { el.style.fontSize = size + 'px'; if (el.scrollWidth <= room) return true } return false }
    for (const el of card.querySelectorAll('.f-name')) if (!shrink(el, 25, 19, 146)) { el.classList.add('two'); shrink(el, 19, 13, 146) }
    for (const el of card.querySelectorAll('.f-big .f-what')) shrink(el, 23, 14, el.clientWidth)
    for (const el of card.querySelectorAll('.f-num.word')) shrink(el, 40, 22, el.clientWidth)
    card.style.transform = 'scale(' + Math.min(box.clientWidth / 563, box.clientHeight / 422) + ')'
  }
  const refitFight = () => { for (const box of document.querySelectorAll('[data-fight]')) fitFight(box) }
  document.fonts.ready.then(refitFight)
  addEventListener('resize', refitFight)
`
