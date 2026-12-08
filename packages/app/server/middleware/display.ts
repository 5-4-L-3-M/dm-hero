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
      return {
        id: p.id,
        name: p.duplicate_index > 0 ? `${p.display_name} #${p.duplicate_index + 1}` : p.display_name,
        initiative: p.initiative,
        kind: p.kind,
        player: isPlayer,
        image: p.entity_image ? `/uploads/${p.entity_image}` : null,
        status: p.combat_status,
        // No health of any kind on stream: players shouldn't read the fight off a bar
        hp: null,
        health: null,
        tags,
        side: sideColor(p),
        current: p.id === current,
      }
    })
  return { active: true, name: enc.name, round: enc.round, order, colors: Object.fromEntries(CONDITIONS.map(c => [c.key, c.color])) }
})

function sideColor(p: DisplayRow): string | null {
  const s = sideOf(p)
  return s ? SIDE_COLORS[s] : null
}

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
  :root { --size: 84px; --gap: 12px; --accent: #FFC107; --bg: 0.6; }
  html, body { margin: 0; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif; color: #fff; overflow: hidden; }
  #wrap { display: inline-flex; flex-direction: column; gap: 10px; padding: 12px 14px 14px; background: rgba(12, 12, 20, var(--bg)); border: 1px solid rgba(255,255,255,.08); border-radius: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
  #head { display: flex; justify-content: center; }
  #head .round { font-weight: 800; font-size: 14px; letter-spacing: 1.5px; text-transform: uppercase; color: #111; background: var(--accent); padding: 2px 12px; border-radius: 999px; }
  #order { display: flex; gap: var(--gap); align-items: flex-start; }
  body.vertical #order { flex-direction: column; }
  /* Every card the same size; whose turn it is glows instead of growing */
  .c { width: var(--size); flex-shrink: 0; display: flex; flex-direction: column; align-items: center; opacity: .8; transition: opacity .3s; }
  .c.cur { opacity: 1; }
  .c.out { opacity: .4; filter: grayscale(1); }
  .tags { display: flex; flex-wrap: nowrap; gap: 2px; justify-content: center; height: 15px; overflow: hidden; margin-bottom: 4px; width: 100%; }
  .tag { font-size: 10px; font-weight: 800; padding: 0 5px; line-height: 15px; border-radius: 8px; text-shadow: 0 1px 1px rgba(0,0,0,.5); white-space: nowrap; }
  .frame { position: relative; width: 100%; aspect-ratio: 1; padding: 3px; box-sizing: border-box; border-radius: 14px; background: rgba(255,255,255,.12); }
  .frame.conc { outline: 2px dashed ${CONCENTRATION_COLOR}; outline-offset: 2px; }
  .c.cur .frame { box-shadow: 0 0 0 2px var(--accent), 0 0 18px var(--accent); }
  .pic { width: 100%; height: 100%; border-radius: 11px; background: #2a2a36 center/cover no-repeat; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 800; }
  .ini { position: absolute; top: -7px; right: -7px; min-width: 24px; height: 24px; border-radius: 12px; background: var(--accent); color: #111; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; padding: 0 5px; box-sizing: border-box; box-shadow: 0 2px 4px rgba(0,0,0,.4); }
  .mark { position: absolute; inset: 3px; border-radius: 11px; background: rgba(0,0,0,.55); display: flex; align-items: center; justify-content: center; font-size: 30px; }
  .side { height: 4px; border-radius: 2px; margin: 5px 8px 0; align-self: stretch; }
  .side.none { background: transparent; }
  .name { margin-top: 4px; width: 100%; height: 2.3em; font-size: 12px; font-weight: 700; text-align: center; line-height: 1.15; text-shadow: 0 1px 3px #000; word-break: break-word; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .c.cur .name { color: var(--accent); }
  #idle { font-size: 14px; opacity: .7; text-shadow: 0 1px 2px #000; padding: 4px 8px; }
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
          + '</div>' + (p.side ? '<div class="side" style="background:' + p.side + '"></div>' : '<div class="side none"></div>') + '<div class="name">' + esc(p.name) + '</div>' + hp + health + '</div>'
      }).join('')
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 1000)
</script>
</body>
</html>`
