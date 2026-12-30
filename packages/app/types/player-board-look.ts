import type { BoardLook, CardShape } from './player-board'

/**
 * How the player board looks, once, for the page in OBS and for the page the DM works on.
 * A card's type is sized by the card, so a bigger card has bigger words.
 */
export const BOARD_CSS = `
@font-face { font-family: 'Handwriting'; src: url('/fonts/handwriting.woff2') format('woff2'); }
.pb { position: absolute; inset: 0; box-sizing: border-box; background: #7a5534; box-shadow: inset 0 0 90px rgba(0,0,0,.55); }
.pb--cork { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .16 0 0 0 0 .09 0 0 0 0 .03 0 0 0 -1.7 1.15'/%3E%3C/filter%3E%3Crect width='320' height='320' filter='url(%23g)'/%3E%3C/svg%3E"), linear-gradient(120deg, #8a6340, #765233 55%, #865e3b); }
.pb--wood { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='400'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.006 .22' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .07 0 0 0 0 .04 0 0 0 0 .02 0 0 0 -2.4 1.45'/%3E%3C/filter%3E%3Crect width='800' height='400' filter='url(%23g)'/%3E%3C/svg%3E"), linear-gradient(100deg, #54341f, #442816 50%, #573721); }
.pb--planks { background: linear-gradient(90deg, transparent 0 32%, rgba(0,0,0,.5) 32% 32.3%, transparent 32.3% 74%, rgba(0,0,0,.5) 74% 74.3%, transparent 74.3%) 0 0/100% 25%, repeating-linear-gradient(180deg, rgba(0,0,0,.6) 0 .7%, rgba(255,255,255,.07) .7% 1.2%, transparent 1.2% 12.5%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='450'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.005 .16' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .07 0 0 0 0 .04 0 0 0 0 .02 0 0 0 -2.4 1.45'/%3E%3C/filter%3E%3Crect width='900' height='450' filter='url(%23g)'/%3E%3C/svg%3E"), linear-gradient(180deg, #7d6a53, #6b5943 50%, #766249); }
.pb--stone { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.35' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .05 0 0 0 0 .05 0 0 0 0 .06 0 0 0 -1.9 1.15'/%3E%3C/filter%3E%3Crect width='320' height='320' filter='url(%23g)'/%3E%3C/svg%3E"), linear-gradient(rgba(20,22,28,.28), rgba(20,22,28,.28)), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='360' height='240'%3E%3Cg stroke='%231d1f23' stroke-width='5'%3E%3Cpath fill='%23656a70' d='M0 0h150v80H0zM250 80h170v80H250zM90 160h140v80H90z'/%3E%3Cpath fill='%23585c62' d='M150 0h110v80H150zM-60 80h140v80H-60zM230 160h130v80H230z'/%3E%3Cpath fill='%23707479' d='M260 0h100v80H260zM80 80h170v80H80zM0 160h90v80H0z'/%3E%3C/g%3E%3C/svg%3E") 0 0/22% auto, #55595f; }
.pb--velvet { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='900' height='900'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .004' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 .02 0 0 0 -1.8 1.05'/%3E%3C/filter%3E%3Crect width='900' height='900' filter='url(%23g)'/%3E%3C/svg%3E"), radial-gradient(circle at 50% 35%, #56305f, #2b1534 75%); }
.pb--slate { background: radial-gradient(circle at 30% 20%, rgba(255,255,255,.05), transparent 60%), linear-gradient(140deg, #3a424c, #2a3038); }
.pb--felt { background: radial-gradient(circle at 40% 30%, rgba(255,255,255,.06), transparent 65%), linear-gradient(140deg, #2f5a45, #234534); }
.pb--parchment { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.02 .03' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .4 0 0 0 0 .26 0 0 0 0 .1 0 0 0 -1.5 .95'/%3E%3C/filter%3E%3Crect width='600' height='600' filter='url(%23g)'/%3E%3C/svg%3E"), radial-gradient(circle at 50% 45%, transparent 45%, rgba(94,60,22,.45)), linear-gradient(130deg, #d9c196, #c7a873); }
.pb-stage { position: absolute; container-type: size; }
.pb-card { position: absolute; transform-origin: 50% 0; container-type: inline-size; font-family: 'Segoe UI', system-ui, sans-serif; color: #2b2118; }
.pb-paper { position: relative; box-sizing: border-box; padding: 5cqw 5cqw 4cqw; background: #f3ead6; box-shadow: 0 1.2cqw 3.5cqw rgba(0,0,0,.45); text-align: center; }
.pb-paper::before { content: ''; position: absolute; z-index: 3; top: -4.5cqw; left: 45.5%; width: 9cqw; height: 9cqw; border-radius: 50%; background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--pin, #cf3a32) 35%, #fff), var(--pin, #cf3a32) 45%, color-mix(in srgb, var(--pin, #cf3a32) 65%, #000)); box-shadow: 0 3px 4px rgba(0,0,0,.45); }
.pb-pic { display: block; width: 100%; max-height: 135cqw; object-fit: cover; object-position: 50% 15%; }
.pb-nopic { display: grid; place-items: center; aspect-ratio: 1; background: linear-gradient(#ddd1b7, #cfc1a2); color: #a99a78; }
.pb-nopic svg { width: 62%; }
.pb-name { margin-top: 3cqw; font-size: 9.5cqw; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
.pb-caption { margin-top: 3cqw; font-size: 8.5cqw; font-weight: 600; line-height: 1.2; white-space: pre-line; overflow-wrap: anywhere; }
.pb-info { margin-top: 2cqw; font-size: 7cqw; font-weight: 600; line-height: 1.25; opacity: .8; white-space: pre-line; overflow-wrap: anywhere; }
.pb-amount { margin-top: 2cqw; font-size: 11cqw; font-weight: 800; line-height: 1.15; overflow-wrap: anywhere; }
.pb-card--note .pb-paper { padding: 9cqw 7cqw 8cqw; text-align: left; }
.pb-card--note .pb-name { margin: 0; font-size: 9cqw; line-height: 1.3; white-space: pre-line; }
.pb-card--note .pb-name.pb-long { font-size: 7cqw; }
.pb-card--note .pb-name.pb-longer { font-size: 5.4cqw; }
.pb-card--page .pb-paper { padding: 9cqw 8cqw 8cqw; text-align: left; background: radial-gradient(circle at 86% 10%, rgba(112,70,22,.2), transparent 24%), radial-gradient(circle at 8% 84%, rgba(112,70,22,.24), transparent 30%), #e6d2a6; box-shadow: inset 0 0 12cqw rgba(98,58,16,.42), 0 1.2cqw 3.5cqw rgba(0,0,0,.45); }
.pb-words { font: 8.6cqw/1.28 'Handwriting', 'Segoe Script', cursive; color: #2c1a0c; overflow-wrap: anywhere; }
.pb-words.pb-long { font-size: 6.4cqw; }
.pb-words.pb-longer { font-size: 4.9cqw; }
.pb-words.pb-longest { font-size: 3.7cqw; }
.pb-words p { margin: 0 0 .7em; }
.pb-words > :last-child { margin-bottom: 0; }
.pb-words h2 { margin: 0 0 .5em; font-size: 1.25em; line-height: 1.15; text-align: center; }
.pb-words hr { width: 40%; margin: .7em auto; border: 0; border-top: .06em solid rgba(60,34,10,.55); }
.pb-card--money .pb-paper { padding: 11cqw 6cqw 8cqw; }
.pb-card--money .pb-name { font-size: 13cqw; }
.pb-card--money .pb-amount { font-size: 17cqw; }
.pb-card--money .pb-info { font-size: 10cqw; }
.pb-coins { display: block; width: 52cqw; margin: 0 auto; }
.pb-card--wanted .pb-paper { padding: 7cqw 6cqw 6cqw; background: #dcbf8b; color: #3a2412; }
.pb-card--missing .pb-paper { padding: 7cqw 6cqw 6cqw; background: radial-gradient(circle at 88% 94%, rgba(120,104,74,.3), transparent 34%), radial-gradient(circle at 6% 30%, rgba(120,104,74,.16), transparent 26%), linear-gradient(100deg, transparent 49.6%, rgba(0,0,0,.1) 50%, transparent 50.5%), #e9e6dc; color: #24303a; }
.pb-card--missing .pb-head { font: 800 15cqw/1 'Segoe UI', system-ui, sans-serif; color: #fff; background: #2f4a5c; margin: -2cqw -1cqw 3cqw; padding: 2.5cqw 0; }
.pb-card--missing .pb-pic { filter: grayscale(.45); }
.pb-label { display: block; font-size: 5.6cqw; font-weight: 700; letter-spacing: .6cqw; opacity: .7; }
.pb-stamp { position: absolute; z-index: 2; top: 44%; left: 50%; padding: 1cqw 4cqw; border: 1.4cqw solid; border-radius: 2.5cqw; color: #b3261e; background: rgba(255,255,255,.35); font: 900 17cqw/1.05 'Segoe UI', system-ui, sans-serif; letter-spacing: .8cqw; white-space: nowrap; transform: translate(-50%, -50%) rotate(-16deg); }
.pb-card--missing .pb-stamp { color: #1f7a45; }
.pb-head { margin-bottom: 3cqw; font: 700 15.5cqw/1 Georgia, 'Times New Roman', serif; letter-spacing: 1cqw; overflow-wrap: anywhere; }
.pb-card--wanted .pb-pic { filter: sepia(.35); }
.pb-nopin .pb-paper::before { content: none; }
.pb-bare .pb-paper { padding: 0; background: none; box-shadow: none; color: #fff; text-shadow: 0 0 .6cqw #000, 0 0 1.2cqw #000, 0 .5cqw 2.5cqw #000; }
.pb-bare .pb-pic { max-height: none; object-fit: contain; }
.pb-bare .pb-info { opacity: 1; }
.pb-strings { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; fill: none; stroke: #c8362c; stroke-width: .42; stroke-linecap: round; filter: drop-shadow(0 2px 2px rgba(0,0,0,.45)); }
`

/** A page of a letter or book, held up in front of the map or board */
export const PAGE_CSS = `
#held { position: absolute; inset: 0; display: grid; place-items: center; opacity: 0; background: radial-gradient(circle, rgba(0,0,0,.5), rgba(0,0,0,.72)); transition: opacity .45s; }
#held.on { opacity: 1; }
.page { position: relative; box-sizing: border-box; padding: 2.1em 2.2em 2.2em; min-height: 45vh; display: grid; align-items: center; transform: translateY(5vh) rotate(-2.5deg); transition: transform .6s cubic-bezier(.2,.8,.3,1); filter: drop-shadow(0 1.2vh 2.4vh rgba(0,0,0,.6)); }
#held.on .page { transform: rotate(-.7deg); }
.page__paper { position: absolute; inset: 0; filter: url(#torn); box-shadow: inset 0 0 9vh rgba(98,58,16,.55), inset 0 0 2vh rgba(74,42,10,.5); background:
  radial-gradient(circle at 84% 12%, rgba(112,70,22,.2), transparent 20%), radial-gradient(circle at 10% 82%, rgba(112,70,22,.24), transparent 26%),
  linear-gradient(180deg, transparent 49.7%, rgba(90,54,16,.22) 50%, rgba(255,244,214,.3) 50.3%, transparent 51.5%),
  url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='1200'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.006 .008' numOctaves='6' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .45 0 0 0 0 .29 0 0 0 0 .1 0 0 0 -1.1 .7'/%3E%3C/filter%3E%3Crect width='1200' height='1200' filter='url(%23g)'/%3E%3C/svg%3E"), #e6d2a6; }
.page__words { position: relative; font-family: 'Handwriting', 'Segoe Script', cursive; line-height: 1.32; color: #2c1a0c; overflow-wrap: anywhere; }
.page__words p { margin: 0 0 .7em; }
.page--short { text-align: center; }
.page__words > :last-child { margin-bottom: 0; }
.page__words h2 { margin: 0 0 .5em; font-size: 1.3em; line-height: 1.15; text-align: center; }
.page__words hr { width: 40%; margin: .7em auto; border: 0; border-top: .06em solid rgba(60,34,10,.55); }
`

/** A pile of coins, for the money card */
export const COINS = '<svg viewBox="0 0 64 44" class="pb-coins" aria-hidden="true"><g stroke="#8a5f1d" stroke-width="2"><ellipse cx="24" cy="34" rx="15" ry="6" fill="#e0a93a"/><ellipse cx="24" cy="27" rx="15" ry="6" fill="#edbd52"/><ellipse cx="24" cy="20" rx="15" ry="6" fill="#f7d274"/><ellipse cx="45" cy="35" rx="13" ry="5.500" fill="#e0a93a"/><ellipse cx="45" cy="29" rx="13" ry="5.500" fill="#f7d274"/></g></svg>'

/** An empty photo: what kind of thing it is and nothing else */
export const SHAPES: Record<CardShape, string> = {
  person: '<div class="pb-nopic"><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><circle cx="32" cy="23" r="12"/><path d="M8 60c0-15 10-22 24-22s24 7 24 22z"/></svg></div>',
  place: '<div class="pb-nopic"><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><path d="M10 58V30h6v-6h6v6h4V14h4V8h4v6h4v16h4v-6h6v6h6v28H38V46a6 6 0 0 0-12 0v12z"/></svg></div>',
  item: '<div class="pb-nopic"><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><path d="M10 30v-4c0-8 6-12 14-12h16c8 0 14 4 14 12v4H37v-3H27v3zM10 34h17v5h10v-5h17v18H10z"/></svg></div>',
  other: '<div class="pb-nopic"><svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true"><circle cx="46" cy="18" r="6"/><path d="M4 54 24 24l13 19 6-8 17 19z"/></svg></div>',
}

/** Longer notes get smaller words */
export const noteSize = (text: string) => (text.length > 220 ? 'pb-longer' : text.length > 80 ? 'pb-long' : '')

export const pageSize = (html: string) => (html.length > 1100 ? 'pb-longest' : html.length > 420 ? 'pb-longer' : html.length > 120 ? 'pb-long' : '')

/** The edge of the board on the DM's page */
export const BOARD_RIM: Record<BoardLook, string> = { cork: '#4a3018', wood: '#2a180d', planks: '#3a2e20', stone: '#2b2d31', parchment: '#6d4d24', velvet: '#1c0d23', slate: '#20242a', felt: '#1a2f25' }
