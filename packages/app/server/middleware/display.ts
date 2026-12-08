import { getDb } from '../utils/db'
import { loadParticipants } from '../utils/encounterParticipants'
import { CONDITIONS, CONCENTRATION_COLOR, conditionFor } from '../../types/combat-conditions'
import { SIDE_COLORS, sideOf, type CombatSide } from '../../types/encounter'

/**
 * Player-safe initiative display for OBS (a browser source on this computer):
 *   /display/initiative?campaign=1           — the page (transparent background)
 *   /display/initiative.json?campaign=1      — the data it polls
 * Shows the running fight: order, whose turn, round, conditions, downed/dead.
 * No HP numbers, notes, stats or bench. Served from middleware so it stays out
 * of the typed API route union (see assistant-chat.ts).
 */
export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]
  if (path !== '/display/initiative' && path !== '/display/initiative.json') return

  const q = getQuery(event)
  if (path === '/display/initiative') {
    setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
    return PAGE
  }

  const db = getDb()
  const campaignId = Number(q.campaign) || null
  const encounterId = Number(q.encounter) || null
  const enc = (encounterId
    ? db.prepare('SELECT id, name, round, current_turn_index, status FROM encounters WHERE id = ? AND deleted_at IS NULL').get(encounterId)
    : db.prepare(`SELECT id, name, round, current_turn_index, status FROM encounters
        WHERE status = 'active' AND deleted_at IS NULL ${campaignId ? 'AND campaign_id = ?' : ''}
        ORDER BY updated_at DESC LIMIT 1`).get(...(campaignId ? [campaignId] : []))) as
    { id: number, name: string, round: number, current_turn_index: number, status: string } | undefined

  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (!enc || enc.status !== 'active') return { active: false }

  const all = loadParticipants(db, enc.id) as unknown as DisplayRow[]
  const current = all[enc.current_turn_index]?.id
  const order = all
    .filter(p => !p.in_reserve && p.combat_status !== 'absent')
    .map((p) => {
      const tags: Array<{ label: string, color: string }> = []
      if (p.concentration) tags.push({ label: 'Concentrating', color: CONCENTRATION_COLOR })
      for (const e of p.effects ?? []) {
        const c = conditionFor(e.name)
        if (!c) continue
        tags.push({ label: e.duration_type === 'rounds' && e.remaining_rounds != null ? `${c.name} ${e.remaining_rounds}` : c.name, color: c.color })
      }
      const isPlayer = p.entity_type === 'Player'
      // Rough health for everyone except the party: no numbers
      const pct = p.max_hp > 0 ? p.current_hp / p.max_hp : null
      const health = isPlayer || pct == null ? null : pct >= 1 ? 'unhurt' : pct > 0.5 ? 'hurt' : pct > 0 ? 'bloodied' : null
      return {
        id: p.id,
        name: p.duplicate_index > 0 ? `${p.display_name} #${p.duplicate_index + 1}` : p.display_name,
        initiative: p.initiative,
        kind: p.kind,
        player: isPlayer,
        image: p.entity_image ? `/uploads/${p.entity_image}` : null,
        status: p.combat_status,
        hp: isPlayer && p.max_hp > 0 ? { current: p.current_hp, max: p.max_hp } : null,
        health,
        tags,
        side: (() => { const s = sideOf(p as { side?: CombatSide | null, entity_type: string, kind: string }); return s ? SIDE_COLORS[s] : null })(),
        current: p.id === current,
      }
    })
  return { active: true, name: enc.name, round: enc.round, order, colors: Object.fromEntries(CONDITIONS.map(c => [c.key, c.color])) }
})

interface DisplayRow {
  id: number
  display_name: string
  duplicate_index: number
  initiative: number | null
  kind: string
  combat_status: string
  in_reserve: number
  entity_type: string
  entity_image: string | null
  concentration: string | null
  side: CombatSide | null
  current_hp: number
  max_hp: number
  effects: Array<{ name: string, duration_type: string, remaining_rounds: number | null }>
}

const PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Initiative</title>
<style>
  :root { --size: 84px; --gap: 10px; --accent: #FFC107; }
  html, body { margin: 0; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif; color: #fff; overflow: hidden; }
  body.vertical #order { flex-direction: column; align-items: flex-start; }
  #wrap { padding: 10px; display: inline-flex; flex-direction: column; gap: 8px; background: rgba(10, 10, 16, var(--bg, 0.55)); border-radius: 14px; }
  #head { font-weight: 800; font-size: 18px; letter-spacing: .5px; text-shadow: 0 2px 3px #000; display: flex; gap: 12px; align-items: baseline; }
  #head .round { color: var(--accent); }
  #order { display: flex; gap: var(--gap); align-items: flex-end; }
  .c { width: var(--size); display: flex; flex-direction: column; align-items: center; transition: all .3s; opacity: .85; }
  .c.cur { width: calc(var(--size) * 1.3); opacity: 1; }
  .c.out { opacity: .45; filter: grayscale(1); }
  .tags { display: flex; flex-wrap: wrap; gap: 2px; justify-content: center; min-height: 15px; margin-bottom: 3px; }
  .tag { font-size: 10px; font-weight: 800; padding: 0 5px; line-height: 15px; border-radius: 8px; text-shadow: 0 1px 1px rgba(0,0,0,.5); white-space: nowrap; }
  .frame { position: relative; width: 100%; aspect-ratio: 1; padding: 3px; box-sizing: border-box; border-radius: 12px; background: rgba(255,255,255,.15); }
  .frame.conc { outline: 2px dashed ${CONCENTRATION_COLOR}; outline-offset: 2px; }
  .c.cur .frame { box-shadow: 0 0 16px var(--accent); }
  .pic { width: 100%; height: 100%; border-radius: 9px; background: #333 center/cover no-repeat; border: 2px solid transparent; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 800; }
  .c.cur .pic { border-color: var(--accent); }
  .ini { position: absolute; top: -7px; right: -7px; min-width: 24px; height: 24px; border-radius: 12px; background: var(--accent); color: #111; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; padding: 0 5px; box-sizing: border-box; }
  .mark { position: absolute; inset: 3px; border-radius: 9px; background: rgba(0,0,0,.55); display: flex; align-items: center; justify-content: center; font-size: 30px; }
  .side { height: 4px; border-radius: 2px; margin: 4px 6px 0; align-self: stretch; }
  .name { margin-top: 4px; font-size: 12px; font-weight: 700; text-align: center; line-height: 1.15; text-shadow: 0 1px 3px #000; word-break: break-word; }
  .c.cur .name { color: var(--accent); font-size: 13px; }
  .hp { width: 100%; height: 5px; border-radius: 3px; background: rgba(255,255,255,.2); margin-top: 3px; overflow: hidden; }
  .hp > i { display: block; height: 100%; }
  .health { font-size: 10px; opacity: .8; margin-top: 2px; text-shadow: 0 1px 2px #000; }
  #idle { font-size: 14px; opacity: .6; text-shadow: 0 1px 2px #000; }
</style>
</head>
<body>
<div id="wrap"><div id="head"></div><div id="order"></div></div>
<script>
  const params = new URLSearchParams(location.search)
  const q = new URLSearchParams()
  if (params.get('campaign')) q.set('campaign', params.get('campaign'))
  if (params.get('encounter')) q.set('encounter', params.get('encounter'))
  if (params.get('vertical')) document.body.classList.add('vertical')
  if (params.get('size')) document.documentElement.style.setProperty('--size', params.get('size') + 'px')
  if (params.get('bg')) document.documentElement.style.setProperty('--bg', params.get('bg'))
  const hideHealth = params.get('health') === '0'
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const ICON = { world: '🌍', lair: '🏰' }
  const MARK = { downed: '💔', stable: '🛌', dead: '💀' }
  let last = ''
  async function tick() {
    try {
      const r = await fetch('/display/initiative.json?' + q.toString(), { cache: 'no-store' })
      const d = await r.json()
      const key = JSON.stringify(d)
      if (key === last) return
      last = key
      const head = document.getElementById('head'), order = document.getElementById('order')
      if (!d.active) { head.innerHTML = ''; order.innerHTML = '<div id="idle">No fight running</div>'; return }
      head.innerHTML = '<span class="round">Round ' + d.round + '</span>'
      order.innerHTML = d.order.map(p => {
        const out = p.status !== 'active'
        const pic = p.image ? 'style="background-image:url(' + esc(p.image) + ')"' : ''
        const inner = p.image ? '' : (ICON[p.kind] || esc(p.name.charAt(0)))
        const tags = p.tags.map(t => '<span class="tag" style="background:' + t.color + '">' + esc(t.label) + '</span>').join('')
        const frameBg = (() => {
          if (p.status === 'downed') return 'background:#E53935'
          const cols = p.tags.filter(t => t.label.indexOf('Concentrating') !== 0).map(t => t.color)
          if (!cols.length) return ''
          if (cols.length === 1) return 'background:' + cols[0]
          const step = 360 / cols.length
          return 'background:conic-gradient(' + cols.map((c, i) => c + ' ' + (i * step) + 'deg ' + ((i + 1) * step) + 'deg').join(',') + ')'
        })()
        const conc = p.tags.some(t => t.label.indexOf('Concentrating') === 0)
        const hp = !hideHealth && p.hp ? '<div class="hp"><i style="width:' + Math.max(0, Math.min(100, p.hp.current / p.hp.max * 100)) + '%;background:' + (p.hp.current / p.hp.max > .5 ? '#66BB6A' : p.hp.current / p.hp.max > .25 ? '#FFA726' : '#EF5350') + '"></i></div>' : ''
        const health = !hideHealth && p.health ? '<div class="health">' + p.health + '</div>' : ''
        return '<div class="c' + (p.current ? ' cur' : '') + (out ? ' out' : '') + '">'
          + '<div class="tags">' + tags + '</div>'
          + '<div class="frame' + (conc ? ' conc' : '') + '" style="' + frameBg + '"><div class="pic" ' + pic + '>' + inner + '</div>'
          + (p.initiative != null && p.kind === 'normal' ? '<div class="ini">' + p.initiative + '</div>' : '')
          + (MARK[p.status] ? '<div class="mark">' + MARK[p.status] + '</div>' : '')
          + '</div>' + (p.side ? '<div class="side" style="background:' + p.side + '"></div>' : '') + '<div class="name">' + esc(p.name) + '</div>' + hp + health + '</div>'
      }).join('')
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 1000)
</script>
</body>
</html>`
