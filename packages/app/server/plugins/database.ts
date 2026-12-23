import { getDb } from '../utils/db'
import { runMigrations } from '../utils/migrations'
import { readCustom } from '../utils/customize'
import { applyCustom } from '../../types/looks'

export default defineNitroPlugin(async () => {
  console.log('🗄️  Initializing database...')

  const db = getDb()

  // Run migrations
  await runMigrations(db)

  // The DM's own weather, conditions and colors
  applyCustom(readCustom(db))

  console.log('✅ Database ready')
})
