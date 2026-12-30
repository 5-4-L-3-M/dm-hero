import { getDb } from '../utils/db'
import { runMigrations } from '../utils/migrations'
import { readCustom } from '../utils/customize'
import { matchAllCopies, settleAllWorn } from '../utils/sheet'
import { applyCustom } from '../../types/looks'

// Anything that can put an item on someone, take it off, or change what it does
const TOUCHES_BAGS = /^\/api\/(?:entity-relations|relations|items|players|npcs|entities|entity-stats|stats|shops?|loot|import|monsters|locations)\b/

export default defineNitroPlugin(async (nitroApp) => {
  console.log('🗄️  Initializing database...')

  const db = getDb()

  // Run migrations
  await runMigrations(db)

  // The DM's own weather, conditions and colors
  applyCustom(readCustom(db))

  // Champions' numbers: every copy says what the profile says
  matchAllCopies(db)
  // The first time this only remembers what everyone is wearing
  settleAllWorn(db)

  // Bags change in many places (bag, loot, shops, Claude): AC and item bonuses are settled after any of them, before the answer goes out
  nitroApp.hooks.hook('beforeResponse', (event) => {
    if (event.method === 'GET' || !TOUCHES_BAGS.test(event.path) || event.path.startsWith('/api/players/status')) return
    try {
      settleAllWorn(getDb())
    }
    catch (e) {
      console.error('Numbers could not follow the items:', e)
    }
  })

  console.log('✅ Database ready')
})
