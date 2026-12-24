/**
 * How the player board looks, once, for the page in OBS and for the page the DM works on.
 * A card's type is sized by the card, so a bigger card has bigger words.
 */
export const BOARD_CSS = `
.pb { position: absolute; inset: 0; box-sizing: border-box; background: #7a5534; box-shadow: inset 0 0 90px rgba(0,0,0,.55); }
.pb--cork { background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .16 0 0 0 0 .09 0 0 0 0 .03 0 0 0 -1.7 1.15'/%3E%3C/filter%3E%3Crect width='320' height='320' filter='url(%23g)'/%3E%3C/svg%3E"), linear-gradient(120deg, #8a6340, #765233 55%, #865e3b); }
.pb--slate { background: radial-gradient(circle at 30% 20%, rgba(255,255,255,.05), transparent 60%), linear-gradient(140deg, #3a424c, #2a3038); }
.pb--felt { background: radial-gradient(circle at 40% 30%, rgba(255,255,255,.06), transparent 65%), linear-gradient(140deg, #2f5a45, #234534); }
.pb--parchment { background: radial-gradient(circle at 50% 45%, transparent 45%, rgba(94,60,22,.45)), linear-gradient(130deg, #d9c196, #c7a873); }
.pb-stage { position: absolute; container-type: size; }
.pb-card { position: absolute; transform-origin: 50% 0; container-type: inline-size; font-family: 'Segoe UI', system-ui, sans-serif; color: #2b2118; }
.pb-paper { position: relative; box-sizing: border-box; padding: 5cqw 5cqw 4cqw; background: #f3ead6; box-shadow: 0 1.2cqw 3.5cqw rgba(0,0,0,.45); text-align: center; }
.pb-paper::before { content: ''; position: absolute; z-index: 3; top: -4.5cqw; left: 45.5%; width: 9cqw; height: 9cqw; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffb9ae, #cf3a32 45%, #8e1f1a); box-shadow: 0 3px 4px rgba(0,0,0,.45); }
.pb-pic { display: block; width: 100%; max-height: 135cqw; object-fit: cover; object-position: 50% 15%; }
.pb-nopic { display: grid; place-items: center; aspect-ratio: 1; background: #d9ccb1; color: #9a8862; font-size: 40cqw; font-weight: 800; }
.pb-name { margin-top: 3cqw; font-size: 9.5cqw; font-weight: 700; line-height: 1.15; overflow-wrap: anywhere; }
.pb-info { margin-top: 2cqw; font-size: 7cqw; font-weight: 600; line-height: 1.25; opacity: .8; white-space: pre-line; overflow-wrap: anywhere; }
.pb-amount { margin-top: 2cqw; font-size: 11cqw; font-weight: 800; line-height: 1.15; overflow-wrap: anywhere; }
.pb-card--note .pb-paper { padding: 9cqw 7cqw 8cqw; text-align: left; }
.pb-card--note .pb-name { margin: 0; font-size: 9cqw; line-height: 1.3; white-space: pre-line; }
.pb-card--note .pb-name.pb-long { font-size: 7cqw; }
.pb-card--note .pb-name.pb-longer { font-size: 5.4cqw; }
.pb-card--money .pb-paper { padding: 11cqw 6cqw 8cqw; }
.pb-card--money .pb-name { font-size: 13cqw; }
.pb-card--money .pb-amount { font-size: 17cqw; }
.pb-card--money .pb-info { font-size: 10cqw; }
.pb-coins { display: block; width: 52cqw; margin: 0 auto; }
.pb-card--wanted .pb-paper { padding: 7cqw 6cqw 6cqw; background: #dcbf8b; color: #3a2412; }
.pb-head { margin-bottom: 3cqw; font: 700 15.5cqw/1 Georgia, 'Times New Roman', serif; letter-spacing: 1cqw; }
.pb-card--wanted .pb-pic { filter: sepia(.35); }
.pb-strings { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; fill: none; stroke: #b3261e; stroke-width: .42; stroke-linecap: round; filter: drop-shadow(0 2px 2px rgba(0,0,0,.45)); }
`

/** A pile of coins, for the money card */
export const COINS = '<svg viewBox="0 0 64 44" class="pb-coins" aria-hidden="true"><g stroke="#8a5f1d" stroke-width="2"><ellipse cx="24" cy="34" rx="15" ry="6" fill="#e0a93a"/><ellipse cx="24" cy="27" rx="15" ry="6" fill="#edbd52"/><ellipse cx="24" cy="20" rx="15" ry="6" fill="#f7d274"/><ellipse cx="45" cy="35" rx="13" ry="5.500" fill="#e0a93a"/><ellipse cx="45" cy="29" rx="13" ry="5.500" fill="#f7d274"/></g></svg>'

/** Longer notes get smaller words */
export const noteSize = (text: string) => (text.length > 220 ? 'pb-longer' : text.length > 80 ? 'pb-long' : '')
