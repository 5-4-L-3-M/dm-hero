import { createReadStream, existsSync } from 'node:fs'
import { join } from 'node:path'
import { getDb } from '../utils/db'
import { getUploadPath } from '../utils/paths'
import { loadParticipants } from '../utils/encounterParticipants'
import { CONDITIONS, CONCENTRATION_COLOR, conditionFor, conditionRank, inkOn } from '../../types/combat-conditions'
import { CONDITION_PATHS } from '../utils/conditionPaths'
import { ICON_PATHS } from '../utils/iconPaths'
import { SIDE_COLORS, sideOf, type CombatSide } from '../../types/encounter'
import { displayWorld } from '../utils/displayWorld'
import { getPartyStatus } from '../utils/partyStatus'
import { playerBoard } from '../utils/bigWorld'
import { PLAYER_PAGE } from '../utils/playerPage'
import { backdrop, setFrame, shownBoard, shownPicture } from '../utils/playerBoards'

/**
 * Player-safe initiative display for OBS (a browser source on this computer):
 *   /display/initiative?campaign=1           — the page (transparent background)
 *   /display/initiative.json?campaign=1      — the data it polls
 * Shows the running fight: order, whose turn, round, conditions, downed/dead.
 *   /display/log?campaign=1                  — the fight log; between fights it shows
 *                                              "Where & when" (?idle=hide: nothing, ?idle=show: "No fight running")
 *   /display/world?campaign=1                — "Where & when" on its own: party location, date, weather, moons
 *   /display/party?campaign=1                — party strip: PC portraits, companions beside them; in a fight also HP and conditions
 *   /display/board?campaign=1&board=2        — a board marked "for players", as paper pinned to wood
 *   /display/player?campaign=1               — lies over the map: see-through, or the player board that's on
 * No HP numbers, notes, stats or bench. Served from middleware so it stays out
 * of the typed API route union (see assistant-chat.ts).
 */
export default defineEventHandler((event) => {
  const path = event.path.split('?')[0]
  if (!['/display/initiative', '/display/initiative.json', '/display/log', '/display/log.json', '/display/world', '/display/world.json', '/display/party', '/display/party.json', '/display/board', '/display/board.json', '/display/player', '/display/player.json', '/display/player-size', '/display/player-picture'].includes(path!)) return

  const q = getQuery(event)
  const pages: Record<string, string> = { '/display/initiative': PAGE, '/display/log': LOG_PAGE, '/display/world': WORLD_PAGE, '/display/party': PARTY_PAGE, '/display/board': BOARD_PAGE, '/display/player': PLAYER_PAGE }
  if (pages[path!]) {
    setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
    return pages[path!]
  }

  const db = getDb()
  const campaignId = Number(q.campaign) || null
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (path === '/display/world.json') return displayWorld(db, campaignId)
  if (path === '/display/board.json') return playerBoard(db, campaignId, Number(q.board) || null)
  if (path === '/display/player.json') return shownBoard(db, campaignId, Number(q.board) || null)
  if (path === '/display/player-size') return event.method === 'POST' && campaignId ? setFrame(db, campaignId, q.ratio) : { ok: false }
  if (path === '/display/player-picture') {
    const file = q.board ? backdrop(db, q.board) : shownPicture(db, q.card)
    if (!file || !existsSync(join(getUploadPath(), file))) throw createError({ statusCode: 404, message: 'Not found' })
    const ext = file.split('.').pop()!.toLowerCase()
    setResponseHeader(event, 'Content-Type', ext === 'jpg' ? 'image/jpeg' : `image/${ext}`)
    return sendStream(event, createReadStream(join(getUploadPath(), file)))
  }
  const encounterId = Number(q.encounter) || null
  const enc = (encounterId
    ? db.prepare('SELECT id, name, round, current_turn_index, status FROM encounters WHERE id = ? AND deleted_at IS NULL').get(encounterId)
    : db.prepare(`SELECT id, name, round, current_turn_index, status FROM encounters
        WHERE status = 'active' AND deleted_at IS NULL ${campaignId ? 'AND campaign_id = ?' : ''}
        ORDER BY updated_at DESC LIMIT 1`).get(...(campaignId ? [campaignId] : []))) as
    { id: number, name: string, round: number, current_turn_index: number, status: string } | undefined

  if (path === '/display/party.json') return partyStrip(db, campaignId, enc?.status === 'active' ? enc : null)

  if (!enc || enc.status !== 'active') {
    // Between fights the log panel shows "Where & when" instead
    return path === '/display/log.json' && q.idle !== 'hide' && q.idle !== 'show'
      ? { active: false, world: displayWorld(db, campaignId) }
      : { active: false }
  }

  if (path === '/display/log.json') {
    // The fight log, newest first. ?numbers=0 hides damage and healing amounts.
    const row = db.prepare('SELECT combat_log FROM encounters WHERE id = ?').get(enc.id) as { combat_log: string | null } | undefined
    let entries: Array<{ id: string, round: number, actor: string, text: string, kind: string }> = []
    try {
      entries = row?.combat_log ? JSON.parse(row.combat_log) : []
    }
    catch {
      entries = []
    }
    const hide = q.numbers === '0'
    return {
      active: true,
      round: enc.round,
      entries: (Array.isArray(entries) ? entries.filter(x => x && typeof x === 'object' && 'text' in x) : []).slice(-60).reverse().map(e => ({
        ...e,
        text: hide && (e.kind === 'damage' || e.kind === 'heal') ? e.text.replace(/:\s*\+?\d+(\s*HP)?/, ':') : e.text,
      })),
    }
  }

  const all = loadParticipants(db, enc.id) as unknown as DisplayRow[]
  const current = all[enc.current_turn_index]?.id
  const order = all
    .filter(p => !p.in_reserve && p.combat_status !== 'absent')
    .map((p) => {
      const tags = conditionTags(p)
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

interface StreamTag { label: string, color: string, ink: string, icon: string }
const streamTag = (key: string, label: string, color: string, icon = ''): StreamTag => ({ label, color, ink: inkOn(color), icon: ICON_PATHS[icon.replace('mdi-', '')] ?? CONDITION_PATHS[key] ?? '' })

/** Known conditions, worst first (round count on timed ones), then concentration */
function conditionTags(p: Pick<DisplayRow, 'concentration' | 'effects'>): StreamTag[] {
  const tags = (p.effects ?? [])
    .map(e => ({ e, c: conditionFor(e.name) }))
    .filter((x): x is { e: typeof x.e, c: NonNullable<typeof x.c> } => !!x.c)
    .sort((a, b) => conditionRank(a.c.key) - conditionRank(b.c.key))
    .map(({ e, c }) => streamTag(c.key, e.duration_type === 'rounds' && e.remaining_rounds != null ? `${c.name} ${e.remaining_rounds}` : c.name, c.color, c.icon))
  if (p.concentration) tags.push(streamTag('concentrating', 'Concentrating', CONCENTRATION_COLOR))
  return tags
}

/**
 * The party strip: every active player character of the campaign, in a stable
 * order. During a fight each one also gets HP, conditions, downed/dead and
 * whose turn it is, taken from that PC's place in the running encounter.
 */
function partyStrip(db: ReturnType<typeof getDb>, askedCampaign: number | null, enc: { id: number, current_turn_index: number } | null) {
  let campaign = askedCampaign
  if (!campaign && enc) campaign = (db.prepare('SELECT campaign_id FROM encounters WHERE id = ?').get(enc.id) as { campaign_id: number }).campaign_id
  if (!campaign) campaign = (db.prepare('SELECT id FROM campaigns ORDER BY id DESC LIMIT 1').get() as { id: number } | undefined)?.id ?? null
  if (!campaign) return { active: false, party: [] }

  // Between fights: what the Party card says
  const pcs = getPartyStatus(db, campaign)
  const between = (pc: typeof pcs[number]) => ({
    hp: pc.max_hp && pc.current_hp != null ? { current: pc.current_hp, max: pc.max_hp, temp: pc.temp_hp } : null,
    tags: conditionTags({ concentration: null, effects: pc.conditions.map(name => ({ name, duration_type: 'infinite', remaining_rounds: null })) }),
  })

  const fighters = enc ? loadParticipants(db, enc.id) as unknown as Array<DisplayRow & { entity_id: number | null }> : []
  const turnId = fighters[enc?.current_turn_index ?? -1]?.id
  const inFight = new Map(fighters.filter(f => f.entity_id && !f.in_reserve && f.combat_status !== 'absent').map(f => [f.entity_id!, f]))

  return {
    active: !!enc,
    party: pcs.map((pc) => {
      const f = inFight.get(pc.id)
      const rest = between(pc)
      return {
        id: pc.id,
        name: pc.name,
        image: pc.image_url ? `/uploads/${pc.image_url}` : null,
        hp: f ? (f.max_hp > 0 ? { current: Math.max(0, f.current_hp), max: f.max_hp, temp: f.temp_hp || 0 } : null) : rest.hp,
        status: f?.combat_status ?? (rest.hp && rest.hp.current === 0 ? 'downed' : null),
        tags: f ? conditionTags(f) : rest.tags,
        current: !!f && f.id === turnId,
        // Pictures only: a name could give something away
        companions: pc.companions.filter(c => c.out).map(c => (c.image_url ? `/uploads/${c.image_url}` : null)),
      }
    }),
  }
}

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
  temp_hp: number | null
  effects: Array<{ name: string, duration_type: string, remaining_rounds: number | null }>
}

/** Condition labels, for the initiative page: icon and full name. More than three: the worst two stay, the others take turns */
const TAG_CSS = `
  .tags { display: flex; flex-direction: column; gap: 3px; }
  .tag { display: flex; align-items: center; gap: 4px; box-sizing: border-box; height: 20px; padding: 0 7px 0 4px; font-size: 12px; font-weight: 700; border-radius: 6px; white-space: nowrap; box-shadow: 0 1px 3px rgba(0,0,0,.45); }
  .tag svg { width: 14px; height: 14px; flex-shrink: 0; fill: currentColor; }
  .tag.turn { animation: turn .4s ease-out; }
  .tag.long { font-size: 10.5px; letter-spacing: -.3px; }
  .tag small { margin-left: auto; padding-left: 3px; font-size: 10px; opacity: .8; }
  @keyframes turn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: none; } }
`
const TAG_JS = `
  const beat = () => Math.floor(Date.now() / 3000)
  const rotates = list => list.some(p => p.tags.length > 3) ? '#' + beat() : ''
  function tagsHtml(tags) {
    const more = tags.length > 3
    const n = tags.length - 2, at = more ? beat() % n : 0
    const shown = more ? [tags[0], tags[1], tags[2 + at]] : tags
    return shown.map((t, i) => '<span class="tag' + (more && i === 2 ? ' turn' : '') + (t.label.length > 12 ? ' long' : '') + '" style="background:' + t.color + ';color:' + t.ink + '"><svg viewBox="0 0 24 24"><path d="' + t.icon + '"/></svg>' + esc(t.label) + (more && i === 2 ? '<small>' + (at + 1) + '/' + n + '</small>' : '') + '</span>').join('')
  }
`

const PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Initiative</title>
<style>
  :root { --size: 96px; --gap: 12px; --accent: #FFC107; --bg: 0.6; }
  html, body { margin: 0; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif; color: #fff; overflow: hidden; }
  #wrap { transform-origin: top left; display: inline-flex; flex-direction: column; gap: 10px; padding: 12px 14px 14px; background: rgba(12, 12, 20, var(--bg)); border: 1px solid rgba(255,255,255,.08); border-radius: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
  #head { display: flex; justify-content: center; }
  #head .round { font-weight: 800; font-size: 14px; letter-spacing: 1.5px; text-transform: uppercase; color: #111; background: var(--accent); padding: 2px 12px; border-radius: 999px; }
  #order { display: flex; gap: var(--gap); align-items: flex-start; }
  body.vertical #order { flex-direction: column; }
  /* Every card the same size; whose turn it is glows instead of growing */
  .c { width: var(--size); flex-shrink: 0; display: flex; flex-direction: column; align-items: center; opacity: .8; transition: opacity .3s; }
  .c.cur { opacity: 1; }
  .c.out { opacity: .4; filter: grayscale(1); }
${TAG_CSS}
  .c .tags { width: calc(100% + 10px); margin-top: 4px; }
  .c .tag {  padding: 0 4px 0 3px; gap: 3px; letter-spacing: -.2px; }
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
  #wrap { transition: opacity .4s ease; }
  body.idle-hide.idle #wrap { opacity: 0; }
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
  // No fight running: hide the whole panel unless ?idle=show
  if (params.get('idle') !== 'show') document.body.classList.add('idle-hide')
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
${TAG_JS}
  const ICON = { world: '🌍', lair: '🏰' }
  const MARK = { downed: '💔', stable: '🛌', dead: '💀' }
  let last = ''
  async function tick() {
    try {
      const r = await fetch('/display/initiative.json?' + q.toString(), { cache: 'no-store' })
      const d = await r.json()
      const key = JSON.stringify(d) + rotates(d.order || [])
      if (key === last) return
      last = key
      const head = document.getElementById('head'), order = document.getElementById('order')
      document.body.classList.toggle('idle', !d.active)
      if (!d.active) { head.innerHTML = ''; order.innerHTML = '<div id="idle">No fight running</div>'; return }
      head.innerHTML = '<span class="round">Round ' + d.round + '</span>'
      order.innerHTML = d.order.map(p => {
        const out = p.status !== 'active'
        const pic = p.image ? 'style="background-image:url(' + esc(p.image) + ')"' : ''
        const inner = p.image ? '' : (ICON[p.kind] || esc(p.name.charAt(0)))
        const tags = tagsHtml(p.tags)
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
          + '<div class="frame' + (conc ? ' conc' : '') + '" style="' + frameBg + '"><div class="pic" ' + pic + '>' + inner + '</div>'
          + (p.initiative != null && p.kind === 'normal' ? '<div class="ini">' + p.initiative + '</div>' : '')
          + (MARK[p.status] ? '<div class="mark">' + MARK[p.status] + '</div>' : '')
          + '</div>' + (p.side ? '<div class="side" style="background:' + p.side + '"></div>' : '<div class="side none"></div>') + '<div class="name">' + esc(p.name) + '</div>' + hp + health + '<div class="tags">' + tags + '</div></div>'
      }).join('')
      // Too many for the OBS source: shrink the whole panel to fit
      const wrap = document.getElementById('wrap')
      wrap.style.transform = ''
      const k = Math.min(1, (innerWidth - 2) / wrap.offsetWidth, (innerHeight - 2) / wrap.offsetHeight)
      if (k < 1) wrap.style.transform = 'scale(' + k + ')'
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 1000)
</script>
</body>
</html>`

/** "Where & when" card, shared by the log page (between fights) and /display/world */
const WORLD_CSS = `
  .w-place { font-size: 34px; font-weight: 800; line-height: 1.1; text-shadow: 0 1px 4px #000; }
  .w-parent { font-size: 15px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; opacity: .65; margin-top: 4px; }
  .w-now { display: flex; gap: 10px; flex-wrap: wrap; }
  .w-tile { display: flex; align-items: center; gap: 12px; padding: 8px 18px 8px 8px; border-radius: 14px; background: color-mix(in srgb, var(--tile) 32%, rgba(12,12,20,.55)); text-shadow: 0 1px 3px #000; }
  .w-tile svg { flex: none; width: 74px; height: 53px; }
  .w-tile b { display: block; font-size: 22px; line-height: 1.15; }
  .w-tile .s { font-size: 16px; opacity: .75; }
  .w-row { display: flex; align-items: center; gap: 10px; font-size: 20px; line-height: 1.3; text-shadow: 0 1px 3px #000; }
  .w-row .i { width: 28px; text-align: center; font-size: 22px; flex-shrink: 0; }
  .w-row .s { opacity: .65; font-size: 16px; }
  .w-gap { height: 8px; }
`

const WORLD_JS = `
  const MOON = { new: ['🌑', 'New'], waxingCrescent: ['🌒', 'Waxing crescent'], firstQuarter: ['🌓', 'First quarter'], waxingGibbous: ['🌔', 'Waxing gibbous'], full: ['🌕', 'Full'], waningGibbous: ['🌖', 'Waning gibbous'], lastQuarter: ['🌗', 'Last quarter'], waningCrescent: ['🌘', 'Waning crescent'] }
  // The same little sky the app draws; its art comes with the data
  const sky = l => '<svg viewBox="0 0 64 46"><clipPath id="c' + l.key + '"><rect width="64" height="46" rx="8"/></clipPath><g clip-path="url(#c' + l.key + ')"><rect width="64" height="46" fill="' + l.color + '"/>' + l.paint + '<g fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">' + l.lines + '</g></g></svg>'
  function worldHtml(w, fahrenheit) {
    const e = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
    let h = ''
    if (w.place) h += '<div class="w-place">' + e(w.place.name) + '</div>' + (w.place.parent ? '<div class="w-parent">' + e(w.place.parent) + '</div>' : '')
    if (w.place) h += '<div class="w-gap"></div>'
    let tiles = ''
    if (w.timeLook) tiles += '<div class="w-tile" style="--tile:' + w.timeLook.color + '">' + sky(w.timeLook) + '<b>' + e(w.timeLook.name) + '</b></div>'
    if (w.weather) {
      const l = w.weather.look
      const t = w.weather.temperature == null ? '' : '<span class="s">' + Math.round(fahrenheit ? w.weather.temperature * 9 / 5 + 32 : w.weather.temperature) + (fahrenheit ? '°F' : '°C') + '</span>'
      tiles += '<div class="w-tile" style="--tile:' + l.color + '">' + sky(l) + '<span><b>' + e(l.name) + '</b>' + t + '</span></div>'
    }
    if (tiles) h += '<div class="w-now">' + tiles + '</div><div class="w-gap"></div>'
    if (w.date) {
      const d = w.date
      h += '<div class="w-row"><span class="i">📅</span><span>' + (d.weekday ? e(d.weekday) + ', ' : '') + d.day + ' ' + e(d.month) + ' <span class="s">' + d.year + (d.era ? ' ' + e(d.era) : '') + '</span></span></div>'
    }
    for (const m of w.moons || []) {
      const [icon, label] = MOON[m.phase] || MOON.new
      h += '<div class="w-row"><span class="i">' + icon + '</span><span>' + e(m.name) + ' <span class="s">' + label + '</span></span></div>'
    }
    return h || '<div id="idle">No fight running</div>'
  }
`

const LOG_PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Fight log</title>
<style>
  :root { --accent: #FFC107; --bg: 0.6; }
  html, body { margin: 0; height: 100%; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif; color: #fff; overflow: hidden; }
  /* Fills the OBS source (made for about 563 × 422) */
  #wrap { box-sizing: border-box; height: 100%; display: flex; flex-direction: column; padding: 14px 16px; background: rgba(12, 12, 20, var(--bg)); border: 1px solid rgba(255,255,255,.08); border-radius: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
  #head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
  #head .title { font-weight: 800; font-size: 15px; letter-spacing: 1.5px; text-transform: uppercase; opacity: .85; }
  #head .round:empty { display: none; }
  #head .round { font-weight: 800; font-size: 13px; letter-spacing: 1px; text-transform: uppercase; color: #111; background: var(--accent); padding: 2px 12px; border-radius: 999px; }
  #list { flex: 1; overflow: hidden; display: flex; flex-direction: column; gap: 6px; -webkit-mask-image: linear-gradient(#000 75%, transparent); mask-image: linear-gradient(#000 75%, transparent); }
  .r { font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; opacity: .55; margin-top: 4px; }
  .l { display: flex; align-items: baseline; gap: 8px; font-size: 17px; line-height: 1.35; text-shadow: 0 1px 3px #000; animation: in .35s ease-out; }
  .l:first-of-type { font-size: 18px; }
  .d { flex-shrink: 0; width: 9px; height: 9px; border-radius: 5px; transform: translateY(-1px); }
  .a { font-weight: 800; }
  #idle { font-size: 15px; opacity: .65; }
  body.world #list { -webkit-mask-image: none; mask-image: none; }
${WORLD_CSS}
  #wrap { transition: opacity .4s ease; }
  body.idle-hide.idle #wrap { opacity: 0; }
  @keyframes in { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }
</style>
</head>
<body>
<div id="wrap"><div id="head"><span class="title" id="title">Fight log</span><span class="round" id="round"></span></div><div id="list"></div></div>
<script>
${WORLD_JS}
  const params = new URLSearchParams(location.search)
  const q = new URLSearchParams()
  for (const k of ['campaign', 'encounter', 'numbers', 'idle']) if (params.get(k)) q.set(k, params.get(k))
  if (params.get('bg')) document.documentElement.style.setProperty('--bg', params.get('bg'))
  // Between fights: "Where & when" (default), ?idle=hide hides the panel, ?idle=show says "No fight running"
  const idle = params.get('idle') || 'world'
  if (idle === 'hide') document.body.classList.add('idle-hide')
  const fahrenheit = params.get('temp') !== 'c'
  const COLORS = { action: '#E57373', spell: '#B39DDB', hit: '#66BB6A', miss: '#9E9E9E', damage: '#EF5350', heal: '#26A69A', condition: '#FF8A65', note: '#90A4AE' }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  let last = ''
  async function tick() {
    try {
      const d = await (await fetch('/display/log.json?' + q.toString(), { cache: 'no-store' })).json()
      const key = JSON.stringify(d)
      if (key === last) return
      last = key
      const list = document.getElementById('list'), round = document.getElementById('round'), title = document.getElementById('title')
      document.body.classList.toggle('idle', !d.active)
      document.body.classList.toggle('world', !d.active && !!d.world)
      if (!d.active) {
        round.textContent = ''
        title.textContent = d.world ? 'Where & when' : 'Fight log'
        list.innerHTML = d.world ? worldHtml(d.world, fahrenheit) : '<div id="idle">No fight running</div>'
        return
      }
      title.textContent = 'Fight log'
      round.textContent = 'Round ' + d.round
      if (!d.entries.length) { list.innerHTML = '<div id="idle">Waiting for the first move…</div>'; return }
      let html = '', r = null
      for (const e of d.entries) {
        if (e.round !== r) { r = e.round; html += '<div class="r">Round ' + r + '</div>' }
        html += '<div class="l"><span class="d" style="background:' + (COLORS[e.kind] || '#9E9E9E') + '"></span><span><span class="a">' + esc(e.actor) + '</span> ' + esc(e.text) + '</span></div>'
      }
      list.innerHTML = html
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 1000)
</script>
</body>
</html>`

const WORLD_PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Where &amp; when</title>
<style>
  :root { --bg: 0.6; }
  html, body { margin: 0; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif; color: #fff; overflow: hidden; }
  #wrap { display: inline-flex; flex-direction: column; gap: 6px; padding: 14px 18px; background: rgba(12, 12, 20, var(--bg)); border: 1px solid rgba(255,255,255,.08); border-radius: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
  #wrap:empty { display: none; }
  body.row #wrap { flex-direction: row; align-items: center; gap: 22px; }
  body.row .w-gap, body.row .w-parent { display: none; }
  #idle { display: none; }
${WORLD_CSS}
</style>
</head>
<body>
<div id="wrap"></div>
<script>
  const params = new URLSearchParams(location.search)
  const q = new URLSearchParams()
  if (params.get('campaign')) q.set('campaign', params.get('campaign'))
  if (params.get('bg')) document.documentElement.style.setProperty('--bg', params.get('bg'))
  if (params.get('layout') === 'row') document.body.classList.add('row')
  const fahrenheit = params.get('temp') !== 'c'
${WORLD_JS}
  let last = ''
  async function tick() {
    try {
      const d = await (await fetch('/display/world.json?' + q.toString(), { cache: 'no-store' })).json()
      const key = JSON.stringify(d)
      if (key === last) return
      last = key
      const html = worldHtml(d, fahrenheit)
      const wrap = document.getElementById('wrap')
      wrap.innerHTML = html.includes('id="idle"') ? '' : html
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 5000)
</script>
</body>
</html>`

const PARTY_PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Party</title>
<style>
  /* A wide, short strip (made for about 1000 × 170). ?size=64 sets the portrait size */
  :root { --size: 64px; --accent: #FFC107; --bg: 0.6; }
  html, body { margin: 0; background: transparent; font-family: 'Segoe UI', system-ui, sans-serif; color: #fff; overflow: hidden; }
  #wrap { display: inline-flex; gap: 10px; padding: 10px 14px; transform-origin: top left; background: rgba(12, 12, 20, var(--bg)); border: 1px solid rgba(255,255,255,.08); border-radius: 16px; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
  #wrap:empty { display: none; }
  .pc { display: flex; align-items: center; gap: 8px; min-width: calc(var(--size) * 2); }
  .pic { position: relative; flex-shrink: 0; width: var(--size); height: var(--size); border-radius: 50%; background: #2a2a36 center/cover no-repeat; box-shadow: 0 0 0 2px rgba(255,255,255,.18); display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 800; transition: box-shadow .3s; }
  .pc.cur .pic { box-shadow: 0 0 0 3px var(--accent), 0 0 16px var(--accent); }
  .pc.out .pic { filter: grayscale(1) brightness(.6); }
  .mark { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 26px; }
  /* Companions and summons: two high, tucked over the edge of the portrait */
  .with { position: relative; flex-shrink: 0; display: grid; grid-auto-flow: column; grid-template-rows: repeat(2, auto); align-content: center; gap: 2px 3px; margin-left: calc(var(--size) * -.3); }
  .with.one { grid-template-rows: auto; align-self: flex-end; }
  .with i { box-sizing: border-box; width: calc(var(--size) * .5); height: calc(var(--size) * .5); border-radius: 50%; border: 2px solid #14141c; box-shadow: 0 0 0 1px rgba(255,255,255,.45); background: #2a2a36 50% 20%/cover no-repeat; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: calc(var(--size) * .24); animation: pop .35s ease-out; }
  @keyframes pop { from { transform: scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
  .info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .name { font-size: 15px; font-weight: 800; line-height: 1.1; text-shadow: 0 1px 3px #000; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: calc(var(--size) * 1.4); }
  .pc.cur .name { color: var(--accent); }
  .hp { position: relative; width: calc(var(--size) * 1.2); height: 7px; border-radius: 4px; background: rgba(255,255,255,.15); overflow: hidden; }
  .hp i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 4px; transition: width .4s; }
  .hpn { font-size: 12px; font-weight: 700; opacity: .8; text-shadow: 0 1px 2px #000; }
  /* Conditions: one row of dots with their symbols, never wider than a champion or taller than the portrait */
  .dots { display: flex; gap: 2px; }
  .dots i { box-sizing: border-box; flex-shrink: 0; width: calc(var(--size) * .29); height: calc(var(--size) * .29); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-style: normal; font-size: calc(var(--size) * .16); font-weight: 800; box-shadow: 0 1px 3px rgba(0,0,0,.45); }
  .dots svg { width: 74%; height: 74%; fill: currentColor; }
  .dots .more { background: #4a4d5a; color: #fff; }
</style>
</head>
<body>
<div id="wrap"></div>
<script>
  const params = new URLSearchParams(location.search)
  const q = new URLSearchParams()
  if (params.get('campaign')) q.set('campaign', params.get('campaign'))
  if (params.get('size')) document.documentElement.style.setProperty('--size', params.get('size') + 'px')
  if (params.get('bg')) document.documentElement.style.setProperty('--bg', params.get('bg'))
  // ?health=bar: bar without numbers, ?health=0: no HP at all
  const health = params.get('health') || 'numbers'
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const MARK = { downed: '💔', stable: '🛌', dead: '💀' }
  // The worst come first; what doesn't fit is counted in the last dot
  function dots(tags) {
    const shown = tags.length > 4 ? tags.slice(0, 3) : tags
    const more = tags.length - shown.length
    return '<div class="dots">' + shown.map(t => '<i style="background:' + t.color + ';color:' + t.ink + '">' + (t.icon ? '<svg viewBox="0 0 24 24"><path d="' + t.icon + '"/></svg>' : esc(t.label.charAt(0))) + '</i>').join('') + (more ? '<i class="more">+' + more + '</i>' : '') + '</div>'
  }
  let last = ''
  async function tick() {
    try {
      const d = await (await fetch('/display/party.json?' + q.toString(), { cache: 'no-store' })).json()
      const key = JSON.stringify(d)
      if (key === last) return
      last = key
      document.getElementById('wrap').innerHTML = d.party.map(p => {
        const out = p.status && p.status !== 'active'
        const pic = p.image ? ' style="background-image:url(' + esc(p.image) + ')"' : ''
        let hp = ''
        if (p.hp && health !== '0') {
          const f = p.hp.current / p.hp.max
          hp = '<div class="hp"><i style="width:' + Math.max(0, Math.min(100, f * 100)) + '%;background:' + (f > .5 ? '#66BB6A' : f > .25 ? '#FFA726' : '#EF5350') + '"></i></div>'
          if (health !== 'bar') hp += '<div class="hpn">' + p.hp.current + ' / ' + p.hp.max + (p.hp.temp ? ' <span style="color:#4FC3F7">+' + p.hp.temp + '</span>' : '') + '</div>'
        }
        const tags = p.tags.length ? dots(p.tags) : ''
        return '<div class="pc' + (p.current ? ' cur' : '') + (out ? ' out' : '') + '"><div class="pic"' + pic + '>' + (p.image ? '' : esc(p.name.charAt(0)))
          + (out && MARK[p.status] ? '<div class="mark">' + MARK[p.status] + '</div>' : '') + '</div>'
          + (p.companions.length ? '<div class="with' + (p.companions.length === 1 ? ' one' : '') + '">' + p.companions.map(c => c ? '<i style="background-image:url(' + esc(c) + ')"></i>' : '<i>🐾</i>').join('') + '</div>' : '')
          + '<div class="info"><div class="name">' + esc(p.name.split(' ')[0]) + '</div>' + hp + tags + '</div></div>'
      }).join('')
      // Too wide for the OBS source: shrink the whole strip to fit
      const wrap = document.getElementById('wrap')
      wrap.style.transform = ''
      const k = Math.min(1, (innerWidth - 2) / wrap.offsetWidth)
      if (k < 1) wrap.style.transform = 'scale(' + k + ')'
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 1000)
</script>
</body>
</html>`

const BOARD_PAGE = /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Board</title>
<style>
  /* Fills the OBS source. ?bg=0 leaves the wood out, ?size=280 sets the paper width */
  :root { --w: 280px; --pin: #b3402e; }
  html, body { margin: 0; height: 100%; font-family: Georgia, 'Times New Roman', serif; color: #33261a; overflow: hidden; background: transparent; }
  #wall { box-sizing: border-box; min-height: 100%; padding: 26px 30px; border: 12px solid #3d2817; border-radius: 10px;
    background: repeating-linear-gradient(90deg, rgba(0,0,0,.16) 0 2px, transparent 2px 148px), repeating-linear-gradient(90deg, #6d4a2c 0 37px, #674529 37px 74px, #72502f 74px 111px); }
  body.bare #wall { background: none; border-color: transparent; }
  body.off #wall { display: none; }
  h1 { margin: 0 0 20px; text-align: center; font-size: 34px; letter-spacing: 1px; color: #f3e3c3; text-shadow: 0 2px 5px #000; }
  #cards { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-start; gap: 26px; }
  .p { position: relative; width: var(--w); box-sizing: border-box; padding: 26px 18px 16px; background: #efe0bd; box-shadow: 0 5px 12px rgba(0,0,0,.45); }
  .p:nth-child(3n) { transform: rotate(1.1deg); background: #f3e7ca; }
  .p:nth-child(3n+1) { transform: rotate(-1.2deg); }
  .p::before { content: ''; position: absolute; top: 8px; left: 50%; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff8, transparent 45%), var(--pin); box-shadow: 0 2px 3px rgba(0,0,0,.5); }
  .p img { display: block; width: 100%; height: 170px; object-fit: cover; object-position: top; filter: sepia(.45); margin-bottom: 10px; }
  .t { font-size: 22px; font-weight: 700; line-height: 1.15; text-align: center; }
  .b { margin-top: 8px; font-size: 17px; line-height: 1.35; white-space: pre-line; }
  .r { margin-top: 10px; padding-top: 8px; border-top: 1px dashed #8a6d47; font-size: 19px; font-weight: 700; text-align: center; }
  .p.taken > :not(.s) { opacity: .5; }
  .s { position: absolute; left: 10px; right: 10px; top: 42%; text-align: center; font: 800 26px 'Segoe UI', sans-serif; letter-spacing: 3px; color: #a3301f; border: 4px solid #a3301f; border-radius: 6px; transform: rotate(-9deg); }
</style>
</head>
<body class="off">
<div id="wall"><h1 id="name"></h1><div id="cards"></div></div>
<script>
  const params = new URLSearchParams(location.search)
  const q = new URLSearchParams()
  for (const k of ['campaign', 'board']) if (params.get(k)) q.set(k, params.get(k))
  if (params.get('bg') === '0') document.body.classList.add('bare')
  if (params.get('size')) document.documentElement.style.setProperty('--w', params.get('size') + 'px')
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const plain = s => esc(s).replace(/\\*\\*|__/g, '')
  let last = ''
  async function tick() {
    try {
      const d = await (await fetch('/display/board.json?' + q.toString(), { cache: 'no-store' })).json()
      const key = JSON.stringify(d)
      if (key === last) return
      last = key
      document.body.classList.toggle('off', !d.active)
      if (d.color) document.documentElement.style.setProperty('--pin', d.color)
      document.getElementById('name').textContent = d.name
      document.getElementById('cards').innerHTML = d.cards.map(c => '<div class="p ' + c.state + '">'
        + (c.image ? '<img src="/uploads/' + esc(c.image) + '">' : '')
        + '<div class="t">' + esc(c.title) + '</div>'
        + (c.body ? '<div class="b">' + plain(c.body) + '</div>' : '')
        + (c.reward ? '<div class="r">' + esc(c.reward) + '</div>' : '')
        + (c.state === 'taken' ? '<div class="s">TAKEN</div>' : '') + '</div>').join('')
    } catch (e) { /* app closed or restarting: keep the last view */ }
  }
  tick()
  setInterval(tick, 1500)
</script>
</body>
</html>`
