import type { NavKey } from '~~/types/navigation'

// What each sidebar entry is: icon, label, target. Order comes from the DM's layout.
interface NavItem {
  /** May depend on the music player (note icon while playing) */
  icon: (music: { isPlaying: { value: boolean } }) => string
  title: string
  to?: string
  needsCampaign: boolean
}

const fixed = (icon: string) => () => icon

export const NAV_ITEMS: Record<NavKey, NavItem> = {
  search: { icon: fixed('mdi-magnify'), title: 'nav.search', needsCampaign: true },
  story: { icon: fixed('mdi-view-grid'), title: 'nav.story', to: '/story', needsCampaign: true },
  books: { icon: fixed('mdi-city-variant-outline'), title: 'nav.books', to: '/hubs', needsCampaign: true },
  champions: { icon: fixed('mdi-shield-crown'), title: 'nav.champions', to: '/champions', needsCampaign: true },
  songs: { icon: fixed('mdi-guitar-acoustic'), title: 'nav.songs', to: '/songs', needsCampaign: true },
  quests: { icon: fixed('mdi-script-text'), title: 'nav.quests', to: '/quests', needsCampaign: true },
  npcs: { icon: fixed('mdi-account-group'), title: 'nav.npcs', to: '/npcs', needsCampaign: true },
  roster: { icon: fixed('mdi-account-box-multiple'), title: 'nav.roster', to: '/roster', needsCampaign: true },
  locations: { icon: fixed('mdi-map-marker'), title: 'nav.locations', to: '/locations', needsCampaign: true },
  items: { icon: fixed('mdi-sword'), title: 'nav.items', to: '/items', needsCampaign: true },
  factions: { icon: fixed('mdi-shield'), title: 'nav.factions', to: '/factions', needsCampaign: true },
  lore: { icon: fixed('mdi-book-open-variant'), title: 'nav.lore', to: '/lore', needsCampaign: true },
  library: { icon: fixed('mdi-script-text-outline'), title: 'nav.library', to: '/library', needsCampaign: true },
  players: { icon: fixed('mdi-account-star'), title: 'nav.players', to: '/players', needsCampaign: true },
  sessions: { icon: fixed('mdi-book-open-page-variant'), title: 'nav.sessions', to: '/sessions', needsCampaign: true },
  gameTable: { icon: fixed('mdi-table-furniture'), title: 'nav.gameTable', to: '/game-table', needsCampaign: true },
  tonight: { icon: fixed('mdi-weather-night'), title: 'nav.tonight', to: '/tonight', needsCampaign: true },
  rules: { icon: fixed('mdi-book-open-page-variant-outline'), title: 'nav.rules', to: '/rules', needsCampaign: true },
  encounters: { icon: fixed('mdi-sword-cross'), title: 'nav.encounters', to: '/encounters', needsCampaign: true },
  monsters: { icon: fixed('mdi-paw'), title: 'nav.monsters', to: '/monsters', needsCampaign: true },
  rollTables: { icon: fixed('mdi-dice-multiple'), title: 'nav.rollTables', to: '/roll-tables', needsCampaign: true },
  calendar: { icon: fixed('mdi-calendar'), title: 'calendar.title', to: '/calendar', needsCampaign: true },
  maps: { icon: fixed('mdi-map'), title: 'nav.maps', to: '/maps', needsCampaign: true },
  playerBoard: { icon: fixed('mdi-bulletin-board'), title: 'nav.playerBoard', to: '/player-board', needsCampaign: true },
  stream: { icon: fixed('mdi-broadcast'), title: 'nav.stream', to: '/stream', needsCampaign: true },
  music: { icon: music => (music.isPlaying.value ? 'mdi-music-note' : 'mdi-music'), title: 'nav.music', to: '/music', needsCampaign: false },
  groups: { icon: fixed('mdi-folder-multiple'), title: 'nav.groups', to: '/groups', needsCampaign: true },
  notes: { icon: fixed('mdi-notebook-outline'), title: 'nav.notes', to: '/notes', needsCampaign: true },
}
