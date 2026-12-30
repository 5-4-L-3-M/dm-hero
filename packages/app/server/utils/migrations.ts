import type Database from 'better-sqlite3'
import { createBackup, getCurrentVersion, setVersion } from './db'

export interface Migration {
  version: number
  name: string
  up: (db: Database.Database) => void
}

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: (db) => {
      // Version tracking
      db.exec(`
        CREATE TABLE IF NOT EXISTS schema_version (
          version INTEGER PRIMARY KEY,
          applied_at TEXT NOT NULL
        )
      `)

      // Entity types: NPCs, Locations, Items, Factions, Sessions
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_types (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          icon TEXT,
          color TEXT
        )
      `)

      // Main entities table
      db.exec(`
        CREATE TABLE IF NOT EXISTS entities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          type_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          metadata TEXT, -- JSON for flexible fields (HP, AC, etc.)
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (type_id) REFERENCES entity_types(id) ON DELETE CASCADE
        )
      `)

      // Relations between entities (NPC -> Location, NPC -> Faction, etc.)
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_relations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          from_entity_id INTEGER NOT NULL,
          to_entity_id INTEGER NOT NULL,
          relation_type TEXT NOT NULL, -- e.g. "lives_in", "member_of", "owns"
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (from_entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (to_entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          UNIQUE(from_entity_id, to_entity_id, relation_type)
        )
      `)

      // Tags for flexible categorization
      db.exec(`
        CREATE TABLE IF NOT EXISTS tags (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          color TEXT
        )
      `)

      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_tags (
          entity_id INTEGER NOT NULL,
          tag_id INTEGER NOT NULL,
          PRIMARY KEY (entity_id, tag_id),
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
        )
      `)

      // Session logs
      db.exec(`
        CREATE TABLE IF NOT EXISTS sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_number INTEGER,
          title TEXT NOT NULL,
          date TEXT,
          summary TEXT,
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Entity mentions in sessions
      db.exec(`
        CREATE TABLE IF NOT EXISTS session_mentions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          context TEXT, -- What happened in this session?
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)

      // Full-text search index
      db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS entities_fts USING fts5(
          name,
          description,
          content='entities',
          content_rowid='id'
        )
      `)

      // Triggers for FTS index
      db.exec(`
        CREATE TRIGGER IF NOT EXISTS entities_ai AFTER INSERT ON entities BEGIN
          INSERT INTO entities_fts(rowid, name, description) VALUES (new.id, new.name, new.description);
        END;
      `)

      db.exec(`
        CREATE TRIGGER IF NOT EXISTS entities_ad AFTER DELETE ON entities BEGIN
          DELETE FROM entities_fts WHERE rowid = old.id;
        END;
      `)

      db.exec(`
        CREATE TRIGGER IF NOT EXISTS entities_au AFTER UPDATE ON entities BEGIN
          UPDATE entities_fts SET name = new.name, description = new.description WHERE rowid = new.id;
        END;
      `)

      // Insert default entity types
      const insertType = db.prepare('INSERT INTO entity_types (name, icon, color) VALUES (?, ?, ?)')
      insertType.run('NPC', 'mdi-account', '#D4A574')
      insertType.run('Location', 'mdi-map-marker', '#8B7355')
      insertType.run('Item', 'mdi-sword', '#CC8844')
      insertType.run('Faction', 'mdi-shield', '#7B92AB')
      insertType.run('Quest', 'mdi-script-text', '#B8935F')

      console.log('✅ Migration 1: Initial schema created')
    },
  },
  {
    version: 2,
    name: 'add_campaigns',
    up: (db) => {
      // Campaigns table
      db.exec(`
        CREATE TABLE IF NOT EXISTS campaigns (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)

      // Add campaign_id to entities
      db.exec(`
        ALTER TABLE entities ADD COLUMN campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE
      `)

      // Add campaign_id to sessions
      db.exec(`
        ALTER TABLE sessions ADD COLUMN campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE
      `)

      // Add deleted_at to entities for soft-delete
      db.exec(`
        ALTER TABLE entities ADD COLUMN deleted_at TEXT
      `)

      // Add deleted_at to sessions for soft-delete
      db.exec(`
        ALTER TABLE sessions ADD COLUMN deleted_at TEXT
      `)

      // Add deleted_at to tags for soft-delete
      db.exec(`
        ALTER TABLE tags ADD COLUMN deleted_at TEXT
      `)

      // Create a default campaign ONLY if there are orphaned entities or sessions
      const orphanedEntities = db
        .prepare('SELECT COUNT(*) as count FROM entities WHERE campaign_id IS NULL')
        .get() as { count: number }

      const orphanedSessions = db
        .prepare('SELECT COUNT(*) as count FROM sessions WHERE campaign_id IS NULL')
        .get() as { count: number }

      if (orphanedEntities.count > 0 || orphanedSessions.count > 0) {
        const insertCampaign = db.prepare('INSERT INTO campaigns (name, description) VALUES (?, ?)')
        const result = insertCampaign.run('Meine Kampagne', 'Standard-Kampagne')
        const defaultCampaignId = result.lastInsertRowid

        // Update existing entities to belong to default campaign
        db.exec(`UPDATE entities SET campaign_id = ${defaultCampaignId} WHERE campaign_id IS NULL`)
        db.exec(`UPDATE sessions SET campaign_id = ${defaultCampaignId} WHERE campaign_id IS NULL`)
      }

      console.log('✅ Migration 2: Campaigns and soft-delete added')
    },
  },
  {
    version: 3,
    name: 'add_reference_data',
    up: (db) => {
      // Reference data for races (with key column from the start)
      db.exec(`
        CREATE TABLE IF NOT EXISTS races (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          key TEXT NOT NULL UNIQUE,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)

      // Reference data for classes (with key column from the start)
      db.exec(`
        CREATE TABLE IF NOT EXISTS classes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          key TEXT NOT NULL UNIQUE,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)

      // Create indexes for keys
      db.exec('CREATE INDEX idx_races_key ON races(key)')
      db.exec('CREATE INDEX idx_classes_key ON classes(key)')

      // Seed D&D 5e races (with keys)
      const insertRace = db.prepare('INSERT INTO races (name, key, description) VALUES (?, ?, ?)')
      const races = [
        ['Mensch', 'human', 'Vielseitig und anpassungsfähig'],
        ['Elf', 'elf', 'Langlebig, elegant und magisch begabt'],
        ['Zwerg', 'dwarf', 'Zäh, handwerklich begabt und traditionsbewusst'],
        ['Halbling', 'halfling', 'Klein, wendig und glücklich'],
        ['Gnom', 'gnome', 'Neugierig, erfinderisch und lebhaft'],
        ['Halbelf', 'halfelf', 'Verbindet menschliche Vielseitigkeit mit elfischer Anmut'],
        ['Halbork', 'halforc', 'Stark, ausdauernd und entschlossen'],
        ['Tiefling', 'tiefling', 'Infernalisches Erbe, charismatisch und misstrauisch betrachtet'],
        ['Drachenblütiger', 'dragonborn', 'Drachenabstammung mit Atemwaffe'],
        ['Zwergelf (Drow)', 'drow', 'Dunkelelfen aus der Unterwelt'],
        ['Waldelf', 'woodelf', 'Schnell und im Einklang mit der Natur'],
        ['Hochelf', 'highelf', 'Intellektuell und magisch begabt'],
        ['Bergzwerg', 'mountaindwarf', 'Robust und widerstandsfähig'],
        ['Hügelzwerg', 'hilldwarf', 'Scharfsinnig und wahrnehmungsstark'],
        ['Leichtfuß-Halbling', 'lightfoothalfling', 'Besonders unauffällig'],
        ['Robuster Halbling', 'stouthalfling', 'Widerstandsfähig gegen Gift'],
      ]

      for (const [name, key, description] of races) {
        insertRace.run(name, key, description)
      }

      // Seed D&D 5e classes (with keys)
      const insertClass = db.prepare(
        'INSERT INTO classes (name, key, description) VALUES (?, ?, ?)',
      )
      const classes = [
        ['Barbar', 'barbarian', 'Wilder Krieger mit unbändiger Wut'],
        ['Barde', 'bard', 'Musiker und Geschichtenerzähler mit Magie'],
        ['Druide', 'druid', 'Naturverbundener Zauberwirker und Gestaltwandler'],
        ['Hexenmeister', 'warlock', 'Erhält Macht durch einen Pakt mit mächtiger Entität'],
        ['Kämpfer', 'fighter', 'Meister der Waffen und Kampftechniken'],
        ['Kleriker', 'cleric', 'Göttlicher Zauberwirker und Heiler'],
        ['Magier', 'wizard', 'Studierter Arkaner Zauberwirker'],
        ['Mönch', 'monk', 'Meister der waffenlosen Kampfkunst und Ki-Energie'],
        ['Paladin', 'paladin', 'Heiliger Krieger mit göttlicher Macht'],
        ['Schurke', 'rogue', 'Meisterdieb und Schatten-Experte'],
        ['Waldläufer', 'ranger', 'Jäger und Spurenleser der Wildnis'],
        ['Zauberer', 'sorcerer', 'Angeborene magische Begabung'],
      ]

      for (const [name, key, description] of classes) {
        insertClass.run(name, key, description)
      }

      console.log('✅ Migration 3: Reference data (races & classes) added with keys')
    },
  },
  {
    version: 4,
    name: 'add_image_support',
    up: (db) => {
      // Add image_url column to entities
      db.exec(`
        ALTER TABLE entities ADD COLUMN image_url TEXT
      `)

      console.log('✅ Migration 4: Image support added to entities')
    },
  },
  {
    version: 5,
    name: 'add_entity_images_table',
    up: (db) => {
      // Create entity_images table for multiple images per entity
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_images (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entity_id INTEGER NOT NULL,
          image_url TEXT NOT NULL,
          caption TEXT,
          is_primary INTEGER NOT NULL DEFAULT 0,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)

      // Create index for faster lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entity_images_entity_id ON entity_images(entity_id)
      `)

      // Migrate existing image_url data to entity_images table
      db.exec(`
        INSERT INTO entity_images (entity_id, image_url, is_primary, display_order)
        SELECT id, image_url, 1, 0
        FROM entities
        WHERE image_url IS NOT NULL
      `)

      console.log('✅ Migration 5: Entity images table created and data migrated')
    },
  },
  {
    version: 6,
    name: 'add_caption_to_entity_images',
    up: (db) => {
      // Check if caption column already exists
      const tableInfo = db.prepare('PRAGMA table_info(entity_images)').all() as Array<{
        name: string
      }>
      const hasCaptionColumn = tableInfo.some(col => col.name === 'caption')

      if (!hasCaptionColumn) {
        db.exec('ALTER TABLE entity_images ADD COLUMN caption TEXT')
        console.log('✅ Migration 6: Caption column added to entity_images')
      }
      else {
        console.log('✅ Migration 6: Caption column already exists, skipping')
      }
    },
  },
  {
    version: 7,
    name: 'add_entity_documents',
    up: (db) => {
      // Create entity_documents table for markdown documents
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_documents (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entity_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          content TEXT NOT NULL DEFAULT '',
          date TEXT NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)

      // Create indexes for faster lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entity_documents_entity_id ON entity_documents(entity_id)
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entity_documents_sort_order ON entity_documents(sort_order)
      `)

      console.log('✅ Migration 7: Entity documents table created')
    },
  },
  {
    version: 8,
    name: 'improve_fts5_with_metadata',
    up: (db) => {
      // Drop existing FTS table and triggers
      db.exec('DROP TRIGGER IF EXISTS entities_ai')
      db.exec('DROP TRIGGER IF EXISTS entities_ad')
      db.exec('DROP TRIGGER IF EXISTS entities_au')
      db.exec('DROP TABLE IF EXISTS entities_fts')

      // Create improved FTS5 table with metadata column
      db.exec(`
        CREATE VIRTUAL TABLE entities_fts USING fts5(
          name,
          description,
          metadata,
          content='entities',
          content_rowid='id'
        )
      `)

      // New triggers for improved FTS index (includes metadata)
      db.exec(`
        CREATE TRIGGER entities_ai AFTER INSERT ON entities BEGIN
          INSERT INTO entities_fts(rowid, name, description, metadata)
          VALUES (new.id, new.name, new.description, new.metadata);
        END;
      `)

      db.exec(`
        CREATE TRIGGER entities_ad AFTER DELETE ON entities BEGIN
          DELETE FROM entities_fts WHERE rowid = old.id;
        END;
      `)

      db.exec(`
        CREATE TRIGGER entities_au AFTER UPDATE ON entities BEGIN
          UPDATE entities_fts
          SET name = new.name, description = new.description, metadata = new.metadata
          WHERE rowid = new.id;
        END;
      `)

      // Rebuild FTS index with existing data
      db.exec(`
        INSERT INTO entities_fts(rowid, name, description, metadata)
        SELECT id, name, description, metadata
        FROM entities
        WHERE deleted_at IS NULL
      `)

      console.log('✅ Migration 8: FTS5 improved with metadata search')
    },
  },
  {
    version: 9,
    name: 'bilingual_reference_data',
    up: (db) => {
      // Remove 'key' column from races/classes and add bilingual name columns
      // SQLite doesn't support DROP COLUMN, so we need to recreate the tables

      // Step 1: Recreate races table without 'key' column
      db.prepare(
        `
        CREATE TABLE races_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          name_de TEXT NULL,
          name_en TEXT NULL,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `,
      ).run()

      // Copy data from old table (existing races don't have name_de/name_en)
      db.prepare(
        `
        INSERT INTO races_new (id, name, description, created_at, deleted_at)
        SELECT id, name, description, created_at, deleted_at
        FROM races
      `,
      ).run()

      // Drop old table and rename new one
      db.prepare('DROP TABLE races').run()
      db.prepare('ALTER TABLE races_new RENAME TO races').run()

      // Step 2: Recreate classes table without 'key' column
      db.prepare(
        `
        CREATE TABLE classes_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          name_de TEXT NULL,
          name_en TEXT NULL,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `,
      ).run()

      // Copy data from old table
      db.prepare(
        `
        INSERT INTO classes_new (id, name, description, created_at, deleted_at)
        SELECT id, name, description, created_at, deleted_at
        FROM classes
      `,
      ).run()

      // Drop old table and rename new one
      db.prepare('DROP TABLE classes').run()
      db.prepare('ALTER TABLE classes_new RENAME TO classes').run()

      console.log(
        '✅ Migration 9: Removed key column and added bilingual reference data support (name_de, name_en)',
      )
    },
  },
  {
    version: 10,
    name: 'settings_table',
    up: (db) => {
      // Settings table for storing application configuration (API keys, preferences, etc.)
      db.exec(`
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `)

      // Create index for faster lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key)
      `)

      console.log('✅ Migration 10: Created settings table for API keys and preferences')
    },
  },
  {
    version: 11,
    name: 'item_types_and_rarities',
    up: (db) => {
      // Item Types table (like races/classes - bilingual with i18n support)
      db.exec(`
        CREATE TABLE IF NOT EXISTS item_types (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          name_de TEXT,
          name_en TEXT,
          is_standard BOOLEAN DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)

      // Item Rarities table (D&D 5e standard rarities)
      db.exec(`
        CREATE TABLE IF NOT EXISTS item_rarities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          name_de TEXT,
          name_en TEXT,
          is_standard BOOLEAN DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)

      // Seed standard Item Types (D&D 5e + common types)
      const itemTypes = [
        { name: 'weapon', name_de: 'Waffe', name_en: 'Weapon', is_standard: 1 },
        { name: 'armor', name_de: 'Rüstung', name_en: 'Armor', is_standard: 1 },
        { name: 'potion', name_de: 'Trank', name_en: 'Potion', is_standard: 1 },
        { name: 'scroll', name_de: 'Schriftrolle', name_en: 'Scroll', is_standard: 1 },
        { name: 'wand', name_de: 'Zauberstab', name_en: 'Wand', is_standard: 1 },
        { name: 'ring', name_de: 'Ring', name_en: 'Ring', is_standard: 1 },
        { name: 'amulet', name_de: 'Amulett', name_en: 'Amulet', is_standard: 1 },
        { name: 'wondrous', name_de: 'Wundersam', name_en: 'Wondrous Item', is_standard: 1 },
        { name: 'tool', name_de: 'Werkzeug', name_en: 'Tool', is_standard: 1 },
        { name: 'treasure', name_de: 'Schatz', name_en: 'Treasure', is_standard: 1 },
        {
          name: 'consumable',
          name_de: 'Verbrauchsgegenstand',
          name_en: 'Consumable',
          is_standard: 1,
        },
        { name: 'quest_item', name_de: 'Quest-Item', name_en: 'Quest Item', is_standard: 1 },
      ]

      const insertType = db.prepare(`
        INSERT INTO item_types (name, name_de, name_en, is_standard)
        VALUES (?, ?, ?, ?)
      `)

      for (const type of itemTypes) {
        insertType.run(type.name, type.name_de, type.name_en, type.is_standard)
      }

      // Seed standard Item Rarities (D&D 5e)
      const itemRarities = [
        { name: 'common', name_de: 'Gewöhnlich', name_en: 'Common', is_standard: 1 },
        { name: 'uncommon', name_de: 'Ungewöhnlich', name_en: 'Uncommon', is_standard: 1 },
        { name: 'rare', name_de: 'Selten', name_en: 'Rare', is_standard: 1 },
        { name: 'very_rare', name_de: 'Sehr selten', name_en: 'Very Rare', is_standard: 1 },
        { name: 'legendary', name_de: 'Legendär', name_en: 'Legendary', is_standard: 1 },
        { name: 'artifact', name_de: 'Artefakt', name_en: 'Artifact', is_standard: 1 },
      ]

      const insertRarity = db.prepare(`
        INSERT INTO item_rarities (name, name_de, name_en, is_standard)
        VALUES (?, ?, ?, ?)
      `)

      for (const rarity of itemRarities) {
        insertRarity.run(rarity.name, rarity.name_de, rarity.name_en, rarity.is_standard)
      }

      console.log(
        '✅ Migration 11: Created item_types and item_rarities tables with bilingual seed data',
      )
    },
  },
  {
    version: 12,
    name: 'hierarchical_locations',
    up: (db) => {
      // Add parent_entity_id column to entities table for hierarchical locations
      // This allows locations to have parent locations (e.g., Tavern -> District -> City -> Region)
      db.exec(`
        ALTER TABLE entities ADD COLUMN parent_entity_id INTEGER REFERENCES entities(id) ON DELETE SET NULL
      `)

      // Create index for faster parent lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entities_parent ON entities(parent_entity_id)
      `)

      console.log('✅ Migration 12: Added parent_entity_id for hierarchical locations')
    },
  },
  {
    version: 13,
    name: 'add_lore_entity_type',
    up: (db) => {
      // Add Lore entity type for general campaign knowledge/encyclopedia entries
      const insertType = db.prepare('INSERT INTO entity_types (name, icon, color) VALUES (?, ?, ?)')
      insertType.run('Lore', 'mdi-book-open-variant', '#9C6B98')

      console.log('✅ Migration 13: Added Lore entity type for campaign knowledge')
    },
  },
  {
    version: 14,
    name: 'add_i18n_keys_to_races_and_classes',
    up: (db) => {
      // Add 'key' column to races and classes for i18n lookups
      console.log('  Adding key column to races table...')
      db.exec(`
        CREATE TABLE races_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          key TEXT NULL,
          name_de TEXT NULL,
          name_en TEXT NULL,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)
      db.exec(`
        INSERT INTO races_new (id, name, name_de, name_en, description, created_at, deleted_at)
        SELECT id, name, name_de, name_en, description, created_at, deleted_at FROM races
      `)
      db.exec('DROP TABLE races')
      db.exec('ALTER TABLE races_new RENAME TO races')

      console.log('  Adding key column to classes table...')
      db.exec(`
        CREATE TABLE classes_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL UNIQUE,
          key TEXT NULL,
          name_de TEXT NULL,
          name_en TEXT NULL,
          description TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT
        )
      `)
      db.exec(`
        INSERT INTO classes_new (id, name, name_de, name_en, description, created_at, deleted_at)
        SELECT id, name, name_de, name_en, description, created_at, deleted_at FROM classes
      `)
      db.exec('DROP TABLE classes')
      db.exec('ALTER TABLE classes_new RENAME TO classes')

      // Map German names to English i18n keys
      const raceKeyMapping: Record<string, string> = {
        'Mensch': 'human',
        'Elf': 'elf',
        'Zwerg': 'dwarf',
        'Halbling': 'halfling',
        'Gnom': 'gnome',
        'Halbelf': 'halfelf',
        'Halbork': 'halforc',
        'Tiefling': 'tiefling',
        'Drachenblütiger': 'dragonborn',
        'Drow': 'drow',
        'Waldelf': 'woodelf',
        'Hochelf': 'highelf',
        'Bergzwerg': 'mountaindwarf',
        'Hügelzwerg': 'hilldwarf',
        'Leichtfuß-Halbling': 'lightfoothalfling',
        'Robuster Halbling': 'stouthalfling',
      }

      const classKeyMapping: Record<string, string> = {
        Barbar: 'barbarian',
        Barde: 'bard',
        Druide: 'druid',
        Hexenmeister: 'warlock',
        Kämpfer: 'fighter',
        Kleriker: 'cleric',
        Magier: 'wizard',
        Mönch: 'monk',
        Paladin: 'paladin',
        Schurke: 'rogue',
        Waldläufer: 'ranger',
        Zauberer: 'sorcerer',
      }

      // Update races with i18n keys
      console.log('  Updating races with i18n keys...')
      const updateRace = db.prepare('UPDATE races SET key = ? WHERE name = ?')
      for (const [germanName, key] of Object.entries(raceKeyMapping)) {
        updateRace.run(key, germanName)
      }

      // Update classes with i18n keys
      console.log('  Updating classes with i18n keys...')
      const updateClass = db.prepare('UPDATE classes SET key = ? WHERE name = ?')
      for (const [germanName, key] of Object.entries(classKeyMapping)) {
        updateClass.run(key, germanName)
      }

      console.log('✅ Migration 14: Added i18n keys to races and classes for proper translations')
    },
  },
  {
    version: 15,
    name: 'fix_race_class_names_to_keys',
    up: (db) => {
      console.log('  Fixing race/class names to use i18n keys instead of German names...')

      // First, delete duplicate entries that might have been manually created
      // (entries where name is already a key like "human", "elf", etc.)
      console.log('  Removing duplicate race/class entries...')
      const standardRaceKeys = [
        'human',
        'elf',
        'dwarf',
        'halfling',
        'gnome',
        'halfelf',
        'halforc',
        'tiefling',
        'dragonborn',
        'drow',
        'woodelf',
        'highelf',
        'mountaindwarf',
        'hilldwarf',
        'lightfoothalfling',
        'stouthalfling',
      ]

      // Delete races where name is already a key (these are likely duplicates)
      const deleteRace = db.prepare('DELETE FROM races WHERE name = ? AND key IS NULL')
      for (const key of standardRaceKeys) {
        deleteRace.run(key)
      }

      const standardClassKeys = [
        'barbarian',
        'bard',
        'druid',
        'warlock',
        'fighter',
        'cleric',
        'wizard',
        'monk',
        'paladin',
        'rogue',
        'ranger',
        'sorcerer',
      ]

      // Delete classes where name is already a key (these are likely duplicates)
      const deleteClass = db.prepare('DELETE FROM classes WHERE name = ? AND key IS NULL')
      for (const key of standardClassKeys) {
        deleteClass.run(key)
      }

      // For standard races: name should be the KEY (english lowercase), not the German display name
      // name_de and name_en should contain the localized display names
      const raceMapping: Record<string, { key: string, name_de: string, name_en: string }> = {
        'Mensch': { key: 'human', name_de: 'Mensch', name_en: 'Human' },
        'Elf': { key: 'elf', name_de: 'Elf', name_en: 'Elf' },
        'Zwerg': { key: 'dwarf', name_de: 'Zwerg', name_en: 'Dwarf' },
        'Halbling': { key: 'halfling', name_de: 'Halbling', name_en: 'Halfling' },
        'Gnom': { key: 'gnome', name_de: 'Gnom', name_en: 'Gnome' },
        'Halbelf': { key: 'halfelf', name_de: 'Halbelf', name_en: 'Half-Elf' },
        'Halbork': { key: 'halforc', name_de: 'Halbork', name_en: 'Half-Orc' },
        'Tiefling': { key: 'tiefling', name_de: 'Tiefling', name_en: 'Tiefling' },
        'Drachenblütiger': { key: 'dragonborn', name_de: 'Drachenblütiger', name_en: 'Dragonborn' },
        'Zwergelf (Drow)': { key: 'drow', name_de: 'Dunkelelf', name_en: 'Drow' },
        'Waldelf': { key: 'woodelf', name_de: 'Waldelf', name_en: 'Wood Elf' },
        'Hochelf': { key: 'highelf', name_de: 'Hochelf', name_en: 'High Elf' },
        'Bergzwerg': { key: 'mountaindwarf', name_de: 'Bergzwerg', name_en: 'Mountain Dwarf' },
        'Hügelzwerg': { key: 'hilldwarf', name_de: 'Hügelzwerg', name_en: 'Hill Dwarf' },
        'Leichtfuß-Halbling': {
          key: 'lightfoothalfling',
          name_de: 'Leichtfuß-Halbling',
          name_en: 'Lightfoot Halfling',
        },
        'Robuster Halbling': {
          key: 'stouthalfling',
          name_de: 'Robuster Halbling',
          name_en: 'Stout Halfling',
        },
      }

      const classMapping: Record<string, { key: string, name_de: string, name_en: string }> = {
        Barbar: { key: 'barbarian', name_de: 'Barbar', name_en: 'Barbarian' },
        Barde: { key: 'bard', name_de: 'Barde', name_en: 'Bard' },
        Druide: { key: 'druid', name_de: 'Druide', name_en: 'Druid' },
        Hexenmeister: { key: 'warlock', name_de: 'Hexenmeister', name_en: 'Warlock' },
        Kämpfer: { key: 'fighter', name_de: 'Kämpfer', name_en: 'Fighter' },
        Kleriker: { key: 'cleric', name_de: 'Kleriker', name_en: 'Cleric' },
        Magier: { key: 'wizard', name_de: 'Magier', name_en: 'Wizard' },
        Mönch: { key: 'monk', name_de: 'Mönch', name_en: 'Monk' },
        Paladin: { key: 'paladin', name_de: 'Paladin', name_en: 'Paladin' },
        Schurke: { key: 'rogue', name_de: 'Schurke', name_en: 'Rogue' },
        Waldläufer: { key: 'ranger', name_de: 'Waldläufer', name_en: 'Ranger' },
        Zauberer: { key: 'sorcerer', name_de: 'Zauberer', name_en: 'Sorcerer' },
      }

      // Update races: Set name = key, name_de = German name, name_en = English name
      const updateRaceStmt = db.prepare(
        'UPDATE races SET name = ?, key = ?, name_de = ?, name_en = ? WHERE name = ?',
      )
      for (const [germanName, data] of Object.entries(raceMapping)) {
        updateRaceStmt.run(data.key, data.key, data.name_de, data.name_en, germanName)
      }

      // Update classes: Set name = key, name_de = German name, name_en = English name
      const updateClassStmt = db.prepare(
        'UPDATE classes SET name = ?, key = ?, name_de = ?, name_en = ? WHERE name = ?',
      )
      for (const [germanName, data] of Object.entries(classMapping)) {
        updateClassStmt.run(data.key, data.key, data.name_de, data.name_en, germanName)
      }

      // Also need to update NPCs metadata that reference the old German names
      console.log('  Updating NPC metadata to use new race/class keys...')

      // Get all NPCs with metadata
      const npcs = db
        .prepare(
          "SELECT id, metadata FROM entities WHERE type_id = (SELECT id FROM entity_types WHERE name = 'NPC') AND metadata IS NOT NULL",
        )
        .all() as Array<{ id: number, metadata: string }>

      const updateNpcMetadata = db.prepare('UPDATE entities SET metadata = ? WHERE id = ?')

      for (const npc of npcs) {
        const metadata = JSON.parse(npc.metadata)
        let changed = false

        // Update race if it's a German name
        if (metadata.race && raceMapping[metadata.race]) {
          metadata.race = raceMapping[metadata.race]?.key
          changed = true
        }

        // Update class if it's a German name
        if (metadata.class && classMapping[metadata.class]) {
          metadata.class = classMapping[metadata.class]?.key
          changed = true
        }

        if (changed) {
          updateNpcMetadata.run(JSON.stringify(metadata), npc.id)
        }
      }

      console.log(
        '✅ Migration 15: Fixed race/class names to use i18n keys with proper name_de/name_en',
      )
    },
  },
  {
    version: 16,
    name: 'add_pdf_support_to_documents',
    up: (db) => {
      console.log('  Adding PDF support to entity_documents table...')

      // Add file_path column for PDF files
      // If file_path is set, the document is a PDF (not markdown)
      db.exec(`
        ALTER TABLE entity_documents ADD COLUMN file_path TEXT
      `)

      // Add file_type column to distinguish between markdown and PDF
      db.exec(`
        ALTER TABLE entity_documents ADD COLUMN file_type TEXT DEFAULT 'markdown'
      `)

      // Create index for faster file_type lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entity_documents_file_type ON entity_documents(file_type)
      `)

      console.log('✅ Migration 16: Added PDF support (file_path and file_type columns)')
    },
  },
  {
    version: 17,
    name: 'add_player_entity_type',
    up: (db) => {
      // Add Player entity type for real players at the table
      // Players can be linked to NPCs (their PCs), Items, Locations, Factions, Lore
      const insertType = db.prepare('INSERT INTO entity_types (name, icon, color) VALUES (?, ?, ?)')
      insertType.run('Player', 'mdi-account-star', '#4CAF50')

      console.log('✅ Migration 17: Added Player entity type')
    },
  },
  {
    version: 18,
    name: 'calendar_system',
    up: (db) => {
      // Calendar configuration per campaign
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_config (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL UNIQUE,
          current_year INTEGER DEFAULT 1,
          current_month INTEGER DEFAULT 1,
          current_day INTEGER DEFAULT 1,
          year_zero_name TEXT DEFAULT 'Jahr 0',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Months definition per campaign
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_months (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          days INTEGER NOT NULL DEFAULT 30,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Weekdays definition per campaign
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_weekdays (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Moons/celestial bodies per campaign (optional)
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_moons (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          cycle_days INTEGER NOT NULL DEFAULT 30,
          full_moon_duration INTEGER DEFAULT 1,
          new_moon_duration INTEGER DEFAULT 1,
          phase_offset INTEGER DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Calendar events (birthdays, holidays, deaths, custom)
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          description TEXT,
          event_type TEXT NOT NULL DEFAULT 'custom',
          year INTEGER,
          month INTEGER NOT NULL,
          day INTEGER NOT NULL,
          is_recurring INTEGER DEFAULT 0,
          entity_id INTEGER,
          color TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE SET NULL
        )
      `)

      // Create indexes for performance
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_calendar_months_campaign ON calendar_months(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_calendar_weekdays_campaign ON calendar_weekdays(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_calendar_moons_campaign ON calendar_moons(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_calendar_events_campaign ON calendar_events(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_calendar_events_date ON calendar_events(campaign_id, year, month, day);
      `)

      console.log('✅ Migration 18: Added calendar system tables')
    },
  },
  {
    version: 19,
    name: 'calendar_enhancements',
    up: (db) => {
      // Add era name and leap year support to calendar_config
      db.exec('ALTER TABLE calendar_config ADD COLUMN era_name TEXT DEFAULT \'\'')
      db.exec('ALTER TABLE calendar_config ADD COLUMN leap_year_interval INTEGER DEFAULT 0')
      db.exec('ALTER TABLE calendar_config ADD COLUMN leap_year_month INTEGER DEFAULT 1')
      db.exec('ALTER TABLE calendar_config ADD COLUMN leap_year_extra_days INTEGER DEFAULT 1')

      console.log('✅ Migration 19: Added era name and leap year support to calendar')
    },
  },
  {
    version: 20,
    name: 'enhanced_sessions',
    up: (db) => {
      // 1. Add in-game date fields to sessions
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_date_start TEXT')
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_date_end TEXT')
      db.exec('ALTER TABLE sessions ADD COLUMN duration_minutes INTEGER')
      db.exec(
        'ALTER TABLE sessions ADD COLUMN calendar_event_id INTEGER REFERENCES calendar_events(id) ON DELETE SET NULL',
      )

      // 2. Create session_attendance table for player attendance tracking
      db.exec(`
        CREATE TABLE IF NOT EXISTS session_attendance (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL,
          player_id INTEGER NOT NULL,
          character_id INTEGER,
          attended INTEGER NOT NULL DEFAULT 1,
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
          FOREIGN KEY (player_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (character_id) REFERENCES entities(id) ON DELETE SET NULL,
          UNIQUE(session_id, player_id)
        )
      `)

      // 3. Add unique constraint to session_mentions (prevent duplicate mentions)
      // SQLite doesn't support ADD CONSTRAINT, so we recreate the table
      db.exec(`
        CREATE TABLE session_mentions_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          context TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          UNIQUE(session_id, entity_id)
        )
      `)

      // Copy existing data (if any)
      db.exec(`
        INSERT OR IGNORE INTO session_mentions_new (id, session_id, entity_id, context)
        SELECT id, session_id, entity_id, context FROM session_mentions
      `)

      db.exec('DROP TABLE session_mentions')
      db.exec('ALTER TABLE session_mentions_new RENAME TO session_mentions')

      // 4. Create indexes for performance
      db.exec('CREATE INDEX IF NOT EXISTS idx_session_attendance_session ON session_attendance(session_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_session_attendance_player ON session_attendance(player_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_session_mentions_session ON session_mentions(session_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_session_mentions_entity ON session_mentions(entity_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_sessions_calendar_event ON sessions(calendar_event_id)')

      console.log('✅ Migration 20: Enhanced sessions with attendance, in-game dates, and improved mentions')
    },
  },
  {
    version: 21,
    name: 'session_absolute_day',
    up: (db) => {
      // Add absolute day number fields for proper calendar integration
      // These store the total day count from Year 1, Day 1
      // The TEXT fields (in_game_date_start/end) remain for backwards compatibility
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_day_start INTEGER')
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_day_end INTEGER')

      console.log('✅ Migration 21: Added absolute day fields to sessions for calendar integration')
    },
  },
  {
    version: 22,
    name: 'session_images',
    up: (db) => {
      // Create session_images table for session cover images (like entity_images)
      db.exec(`
        CREATE TABLE IF NOT EXISTS session_images (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL,
          image_url TEXT NOT NULL,
          caption TEXT,
          is_primary INTEGER NOT NULL DEFAULT 0,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
        )
      `)

      // Create index for faster lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_session_images_session_id ON session_images(session_id)
      `)

      console.log('✅ Migration 22: Session images table created for cover images')
    },
  },
  {
    version: 23,
    name: 'session_audio',
    up: (db) => {
      // Create session_audio table for audio recordings
      db.exec(`
        CREATE TABLE IF NOT EXISTS session_audio (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_id INTEGER NOT NULL,
          audio_url TEXT NOT NULL,
          title TEXT,
          description TEXT,
          duration_seconds INTEGER,
          file_size_bytes INTEGER,
          mime_type TEXT,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
        )
      `)

      // Create index for faster lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_session_audio_session_id ON session_audio(session_id)
      `)

      // Create audio_markers table for timestamp markers
      db.exec(`
        CREATE TABLE IF NOT EXISTS audio_markers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          audio_id INTEGER NOT NULL,
          timestamp_seconds REAL NOT NULL,
          label TEXT NOT NULL,
          description TEXT,
          color TEXT DEFAULT '#D4A574',
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (audio_id) REFERENCES session_audio(id) ON DELETE CASCADE
        )
      `)

      // Create index for faster marker lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_audio_markers_audio_id ON audio_markers(audio_id)
      `)

      console.log('✅ Migration 23: Session audio and markers tables created')
    },
  },
  {
    version: 24,
    name: 'normalize_relation_types_to_english_keys',
    up: (db) => {
      // Map German relation_type values to English keys
      // This fixes data that was saved with translated values instead of keys

      // NPC relation types (German -> English key)
      const npcRelationMappings: Record<string, string> = {
        'Verbündeter': 'ally',
        'Feind': 'enemy',
        'Enemy': 'enemy',
        'Familie': 'family',
        'Freund': 'friend',
        'Friend': 'friend',
        'Rivale': 'rival',
        'Mentor': 'mentor',
        'Schüler': 'student',
        'Kollege': 'colleague',
        'Vorgesetzter': 'superior',
        'Untergebener': 'subordinate',
        'Erschaffer': 'creator',
        'Erschaffung': 'creation',
        'Diener': 'servant',
        'Herr': 'master',
        'Ehepartner': 'spouse',
        'Elternteil': 'parent',
        'Kind': 'child',
        'Geschwister': 'sibling',
        'Arbeitgeber': 'employer',
        'Angestellter': 'employee',
        'Verräter': 'betrayer',
        'Geliebte/r': 'lover',
        'Lehrling': 'apprentice',
        'Geschäftspartner': 'business_partner',
        'Gleichgesinnter': 'like_minded',
        'Beschützer': 'protector',
        'Schützling': 'ward',
        'Erzfeind': 'nemesis',
        'Kontakt': 'contact',
        'Informant': 'informant',
        'Schuldner': 'debtor',
        'Gläubiger': 'creditor',
      }

      // Location relation types (German -> English key)
      const locationRelationMappings: Record<string, string> = {
        'lebt in': 'livesIn',
        'arbeitet bei': 'worksAt',
        'besucht oft': 'visitsOften',
        'geboren in': 'bornIn',
        'versteckt sich in': 'hidesIn',
        'besitzt': 'owns',
        'sucht nach': 'searchesFor',
        'verbannt aus': 'banishedFrom',
        'bewacht': 'guards',
        'derzeit anwesend': 'currentlyAt',
        'gefangen in': 'imprisonedIn',
        'regiert': 'rulesOver',
        'geflohen aus': 'fledFrom',
        'hat Bezug zu': 'hasConnectionTo',
        'gestorben in': 'diedIn',
        'ausgebildet in': 'trainedIn',
        'patrouilliert in': 'patrolsIn',
        'verkehrt in': 'frequents',
        'meidet': 'avoids',
        'beschützt': 'protects',
        'gereist nach': 'traveledTo',
      }

      // Item relation types (German -> English key)
      const itemRelationMappings: Record<string, string> = {
        'besitzt': 'owns',
        'trägt bei sich': 'carries',
        'führt': 'wields',
        'trägt': 'wears',
        'sucht': 'seeks',
        'bewacht': 'guards',
        'hat gestohlen': 'stole',
        'hat verloren': 'lost',
        'hat erschaffen': 'created',
        'hat zerstört': 'destroyed',
        'hat verkauft': 'sold',
        'hat gekauft': 'bought',
        'hat geliehen': 'borrowed',
        'hat verliehen': 'lent',
        'versteckt': 'hides',
        'hat geerbt': 'inherited',
        'hat geschenkt': 'gifted',
        'hat gefunden': 'found',
        'hat verzaubert': 'enchanted',
        'hat repariert': 'repaired',
      }

      // Faction membership types (German -> English key)
      const membershipMappings: Record<string, string> = {
        'Anführer': 'leader',
        'Mitglied': 'member',
        'Gründer': 'founder',
        'Verbündeter': 'ally',
        'Feind': 'enemy',
        'Ehemaliges Mitglied': 'former',
        'Rekrut': 'recruit',
        'Veteran': 'veteran',
        'Offizier': 'officer',
        'Spion': 'spy',
        'Informant': 'informant',
        'Unterstützer': 'supporter',
        'Söldner': 'mercenary',
        'Berater': 'advisor',
        'Schirmherr': 'patron',
        'Agent': 'agent',
        'Botschafter': 'ambassador',
        'Ehrenmitglied': 'honorary',
        'Verbannter': 'exile',
        'Überläufer': 'defector',
        'Anwärter': 'aspirant',
        'Schüler': 'acolyte',
      }

      // Faction location types (German -> English key)
      const factionLocationMappings: Record<string, string> = {
        'Hauptquartier': 'headquarters',
        'Versteck': 'hideout',
        'Treffpunkt': 'meetingPlace',
        'Territorium': 'territory',
        'Außenposten': 'outpost',
        'Operationsbasis': 'operationsBase',
        'Ressourcengebiet': 'resourceArea',
        'Verbotene Zone': 'forbiddenZone',
        'Historische Stätte': 'historicSite',
        'Rekrutierungsort': 'recruitmentGround',
      }

      // Combine all mappings
      const allMappings: Record<string, string> = {
        ...npcRelationMappings,
        ...locationRelationMappings,
        ...itemRelationMappings,
        ...membershipMappings,
        ...factionLocationMappings,
      }

      // Update entity_relations table
      const updateStmt = db.prepare('UPDATE entity_relations SET relation_type = ? WHERE relation_type = ?')

      let updatedCount = 0
      for (const [germanValue, englishKey] of Object.entries(allMappings)) {
        const result = updateStmt.run(englishKey, germanValue)
        if (result.changes > 0) {
          console.log(`  Updated ${result.changes} relations: "${germanValue}" → "${englishKey}"`)
          updatedCount += result.changes
        }
      }

      // Also update faction alignments in metadata
      const alignmentMappings: Record<string, string> = {
        'Rechtschaffen Gut': 'lawfulGood',
        'Neutral Gut': 'neutralGood',
        'Chaotisch Gut': 'chaoticGood',
        'Rechtschaffen Neutral': 'lawfulNeutral',
        'Neutral': 'trueNeutral',
        'Echt Neutral': 'trueNeutral',
        'Chaotisch Neutral': 'chaoticNeutral',
        'Rechtschaffen Böse': 'lawfulEvil',
        'Neutral Böse': 'neutralEvil',
        'Chaotisch Böse': 'chaoticEvil',
      }

      // Get all factions with metadata
      const factions = db.prepare(`
        SELECT e.id, e.metadata FROM entities e
        JOIN entity_types et ON e.type_id = et.id
        WHERE et.name = 'Faction' AND e.metadata IS NOT NULL AND e.deleted_at IS NULL
      `).all() as Array<{ id: number, metadata: string }>

      const updateMetadataStmt = db.prepare('UPDATE entities SET metadata = ? WHERE id = ?')

      for (const faction of factions) {
        try {
          const metadata = JSON.parse(faction.metadata)
          if (metadata.alignment && alignmentMappings[metadata.alignment]) {
            const oldAlignment = metadata.alignment
            metadata.alignment = alignmentMappings[metadata.alignment]
            updateMetadataStmt.run(JSON.stringify(metadata), faction.id)
            console.log(`  Updated faction ${faction.id} alignment: "${oldAlignment}" → "${metadata.alignment}"`)
            updatedCount++
          }
        }
        catch {
          // Skip invalid JSON
        }
      }

      console.log(`✅ Migration 24: Normalized ${updatedCount} relation_type values to English keys`)
    },
  },
  {
    version: 25,
    name: 'campaign_maps',
    up: (db) => {
      // Create campaign_maps table for interactive maps
      db.exec(`
        CREATE TABLE IF NOT EXISTS campaign_maps (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          image_url TEXT NOT NULL,
          parent_map_id INTEGER,
          version_name TEXT,
          default_zoom REAL DEFAULT 1.0,
          min_zoom REAL DEFAULT 0.5,
          max_zoom REAL DEFAULT 3.0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (parent_map_id) REFERENCES campaign_maps(id) ON DELETE SET NULL
        )
      `)

      // Create map_markers table for entity markers on maps
      db.exec(`
        CREATE TABLE IF NOT EXISTS map_markers (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          map_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          x REAL NOT NULL,
          y REAL NOT NULL,
          custom_icon TEXT,
          custom_color TEXT,
          custom_label TEXT,
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (map_id) REFERENCES campaign_maps(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)

      // Create indexes for faster lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_campaign_maps_campaign ON campaign_maps(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_map_markers_map_id ON map_markers(map_id);
        CREATE INDEX IF NOT EXISTS idx_map_markers_entity_id ON map_markers(entity_id);
      `)

      console.log('✅ Migration 25: Campaign maps and markers tables created')
    },
  },
  {
    version: 26,
    name: 'location_standort_feature',
    up: (db) => {
      // Add location_id to entities table for current location (Standort)
      // This is separate from relations - it's THE current location for map display
      db.exec(`
        ALTER TABLE entities ADD COLUMN location_id INTEGER REFERENCES entities(id) ON DELETE SET NULL
      `)

      // Create index for faster location lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entities_location_id ON entities(location_id)
      `)

      // Create map_areas table for location circles/regions on maps
      db.exec(`
        CREATE TABLE IF NOT EXISTS map_areas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          map_id INTEGER NOT NULL,
          location_id INTEGER NOT NULL,
          center_x REAL NOT NULL,
          center_y REAL NOT NULL,
          radius REAL NOT NULL DEFAULT 5.0,
          color TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (map_id) REFERENCES campaign_maps(id) ON DELETE CASCADE,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE CASCADE,
          UNIQUE(map_id, location_id)
        )
      `)

      // Create indexes for map_areas
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_map_areas_map_id ON map_areas(map_id);
        CREATE INDEX IF NOT EXISTS idx_map_areas_location_id ON map_areas(location_id);
      `)

      console.log('✅ Migration 26: Location Standort feature - location_id and map_areas created')
    },
  },
  {
    version: 27,
    name: 'Add map scale for measurement tool',
    up: (db: Database.Database) => {
      // Add scale fields to campaign_maps
      // scale_value: the distance value the map width represents (e.g., 100)
      // scale_unit: the unit of measurement (km, miles, m, ft, leagues)
      db.exec(`
        ALTER TABLE campaign_maps ADD COLUMN scale_value REAL DEFAULT NULL;
        ALTER TABLE campaign_maps ADD COLUMN scale_unit TEXT DEFAULT NULL;
      `)

      console.log('✅ Migration 27: Map scale fields added for measurement tool')
    },
  },
  {
    version: 28,
    name: 'Add currencies table for flexible item pricing',
    up: (db: Database.Database) => {
      // Create currencies table
      db.exec(`
        CREATE TABLE IF NOT EXISTS currencies (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          symbol TEXT,
          exchange_rate REAL NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_default INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Add unique constraint for code per campaign
      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_currencies_campaign_code
        ON currencies(campaign_id, code)
      `)

      // Insert default currencies for all existing campaigns
      // Bronze = 1, Silver = 10, Gold = 100, Platinum = 1000
      const campaigns = db.prepare('SELECT id FROM campaigns').all() as { id: number }[]

      const insertCurrency = db.prepare(`
        INSERT INTO currencies (campaign_id, code, name, symbol, exchange_rate, sort_order, is_default)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)

      for (const campaign of campaigns) {
        // Store keys (copper, silver, gold, platinum) for i18n translation in frontend
        insertCurrency.run(campaign.id, 'CP', 'copper', 'CP', 1, 0, 0)
        insertCurrency.run(campaign.id, 'SP', 'silver', 'SP', 10, 1, 0)
        insertCurrency.run(campaign.id, 'GP', 'gold', 'GP', 100, 2, 1) // Gold is default
        insertCurrency.run(campaign.id, 'PP', 'platinum', 'PP', 1000, 3, 0)
      }

      console.log('✅ Migration 28: Currencies table created with defaults for all campaigns')
    },
  },
  {
    version: 29,
    name: 'Convert currency names to i18n keys',
    up: (db: Database.Database) => {
      // Convert English currency names to lowercase keys for i18n
      const nameMapping: Record<string, string> = {
        Copper: 'copper',
        Silver: 'silver',
        Gold: 'gold',
        Platinum: 'platinum',
      }

      const updateStmt = db.prepare('UPDATE currencies SET name = ? WHERE name = ?')

      for (const [englishName, key] of Object.entries(nameMapping)) {
        const result = updateStmt.run(key, englishName)
        if (result.changes > 0) {
          console.log(`  Converted "${englishName}" → "${key}" (${result.changes} rows)`)
        }
      }

      console.log('✅ Migration 29: Currency names converted to i18n keys')
    },
  },
  {
    version: 30,
    name: 'Calendar seasons and multi-entity events',
    up: (db: Database.Database) => {
      // Create calendar_seasons table for season definitions
      // Seasons are defined by their start month/day and repeat yearly
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_seasons (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          start_month INTEGER NOT NULL,
          start_day INTEGER NOT NULL,
          background_image TEXT,
          color TEXT,
          icon TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Create calendar_event_entities junction table for multi-entity linking
      // Replaces the single entity_id column on calendar_events
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_event_entities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          event_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          entity_type TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (event_id) REFERENCES calendar_events(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          UNIQUE(event_id, entity_id)
        )
      `)

      // Create indexes for performance
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_calendar_seasons_campaign ON calendar_seasons(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_calendar_event_entities_event ON calendar_event_entities(event_id);
        CREATE INDEX IF NOT EXISTS idx_calendar_event_entities_entity ON calendar_event_entities(entity_id);
      `)

      // Migrate existing single entity_id links to the new junction table
      db.exec(`
        INSERT INTO calendar_event_entities (event_id, entity_id, entity_type)
        SELECT ce.id, ce.entity_id, et.name
        FROM calendar_events ce
        JOIN entities e ON ce.entity_id = e.id
        JOIN entity_types et ON e.type_id = et.id
        WHERE ce.entity_id IS NOT NULL
      `)

      // Create default seasons for all campaigns with calendar_config
      // Based on a 12-month calendar: Winter (month 1), Spring (month 4), Summer (month 7), Autumn (month 10)
      const defaultSeasons = [
        { name: 'Winter', start_month: 1, start_day: 1, background_image: '/images/seasons/winter.png', sort_order: 0 },
        { name: 'Frühling', start_month: 4, start_day: 1, background_image: '/images/seasons/spring.png', sort_order: 1 },
        { name: 'Sommer', start_month: 7, start_day: 1, background_image: '/images/seasons/summer.png', sort_order: 2 },
        { name: 'Herbst', start_month: 10, start_day: 1, background_image: '/images/seasons/autumn.png', sort_order: 3 },
      ]

      const campaignsWithCalendar = db.prepare(`
        SELECT DISTINCT campaign_id FROM calendar_config
      `).all() as Array<{ campaign_id: number }>

      const insertSeason = db.prepare(`
        INSERT INTO calendar_seasons (campaign_id, name, start_month, start_day, background_image, sort_order)
        VALUES (?, ?, ?, ?, ?, ?)
      `)

      for (const campaign of campaignsWithCalendar) {
        for (const season of defaultSeasons) {
          insertSeason.run(
            campaign.campaign_id,
            season.name,
            season.start_month,
            season.start_day,
            season.background_image,
            season.sort_order,
          )
        }
      }

      console.log('✅ Migration 30: Calendar seasons and multi-entity events')
    },
  },
  {
    version: 31,
    name: 'Calendar weather system',
    up: (db: Database.Database) => {
      // Create calendar_weather table for daily weather data
      db.exec(`
        CREATE TABLE IF NOT EXISTS calendar_weather (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          year INTEGER NOT NULL,
          month INTEGER NOT NULL,
          day INTEGER NOT NULL,
          weather_type TEXT NOT NULL,
          temperature INTEGER,
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          UNIQUE(campaign_id, year, month, day)
        )
      `)

      // Create index for efficient weather lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_calendar_weather_campaign_date
        ON calendar_weather(campaign_id, year, month, day)
      `)

      console.log('✅ Migration 31: Calendar weather system')
    },
  },
  {
    version: 32,
    name: 'Add weather_type to calendar_seasons',
    up: (db: Database.Database) => {
      // Add weather_type column to calendar_seasons
      // Values: 'winter', 'spring', 'summer', 'autumn'
      db.exec(`
        ALTER TABLE calendar_seasons ADD COLUMN weather_type TEXT DEFAULT 'summer'
      `)

      // Try to auto-detect weather type from existing season names
      const seasons = db.prepare('SELECT id, name FROM calendar_seasons').all() as Array<{
        id: number
        name: string
      }>

      const updateStmt = db.prepare('UPDATE calendar_seasons SET weather_type = ? WHERE id = ?')

      for (const season of seasons) {
        const name = season.name.toLowerCase()
        let weatherType = 'summer' // default

        if (name.includes('winter') || name.includes('kalt')) {
          weatherType = 'winter'
        }
        else if (name.includes('spring') || name.includes('früh') || name.includes('lenz')) {
          weatherType = 'spring'
        }
        else if (name.includes('summer') || name.includes('sommer')) {
          weatherType = 'summer'
        }
        else if (name.includes('autumn') || name.includes('herbst') || name.includes('fall')) {
          weatherType = 'autumn'
        }

        updateStmt.run(weatherType, season.id)
      }

      console.log('✅ Migration 32: Added weather_type to calendar_seasons')
    },
  },
  {
    version: 33,
    name: 'Sync entities.image_url from primary entity_images',
    up: (db: Database.Database) => {
      // Update entities.image_url from primary image in entity_images table
      // This fixes entities where image_url was never set despite having images
      const result = db.prepare(`
        UPDATE entities
        SET image_url = (
          SELECT ei.image_url
          FROM entity_images ei
          WHERE ei.entity_id = entities.id AND ei.is_primary = 1
          LIMIT 1
        )
        WHERE EXISTS (
          SELECT 1 FROM entity_images ei
          WHERE ei.entity_id = entities.id AND ei.is_primary = 1
        )
        AND (entities.image_url IS NULL OR entities.image_url = '')
      `).run()

      console.log(`✅ Migration 33: Synced ${result.changes} entities with their primary image`)
    },
  },
  {
    version: 34,
    name: 'Add pinboard table for quick entity access',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS pinboard (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          UNIQUE(campaign_id, entity_id)
        )
      `)

      // Index for fast lookups
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_pinboard_campaign_id ON pinboard(campaign_id)
      `)

      console.log('✅ Migration 34: Created pinboard table')
    },
  },
  {
    version: 35,
    name: 'Add campaign_notes table for DM todos',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS campaign_notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          content TEXT NOT NULL,
          completed INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_campaign_notes_campaign_id ON campaign_notes(campaign_id)
      `)

      console.log('✅ Migration 35: Created campaign_notes table')
    },
  },
  {
    version: 36,
    name: 'Add year/month fields to sessions for calendar recalculation',
    up: (db: Database.Database) => {
      // Add new columns for storing year/month separately
      // This allows recalculating absolute days when calendar config changes (e.g., leap years)
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_year_start INTEGER')
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_month_start INTEGER')
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_year_end INTEGER')
      db.exec('ALTER TABLE sessions ADD COLUMN in_game_month_end INTEGER')

      // Rename existing columns to be clearer (day of month, not absolute day)
      // Note: SQLite doesn't support RENAME COLUMN in older versions, so we keep the names
      // in_game_day_start now represents day-of-month (1-31), not absolute day

      // Convert existing absolute days to year/month/day
      // We need to do this per-campaign since each has its own calendar
      interface SessionRow {
        id: number
        campaign_id: number
        in_game_day_start: number | null
        in_game_day_end: number | null
      }

      interface CalendarConfig {
        current_year: number
        current_month: number
        current_day: number
        leap_year_interval: number
        leap_year_month: number
        leap_year_extra_days: number
      }

      interface CalendarMonth {
        days: number
      }

      const sessions = db
        .prepare(
          `SELECT id, campaign_id, in_game_day_start, in_game_day_end
           FROM sessions
           WHERE in_game_day_start IS NOT NULL`,
        )
        .all() as SessionRow[]

      if (sessions.length === 0) {
        console.log('  No sessions with in_game_day_start to migrate')
        console.log('✅ Migration 36: Added year/month fields to sessions')
        return
      }

      // Group sessions by campaign
      const sessionsByCampaign = new Map<number, SessionRow[]>()
      for (const session of sessions) {
        const list = sessionsByCampaign.get(session.campaign_id) || []
        list.push(session)
        sessionsByCampaign.set(session.campaign_id, list)
      }

      const updateStmt = db.prepare(`
        UPDATE sessions
        SET in_game_year_start = ?,
            in_game_month_start = ?,
            in_game_day_start = ?,
            in_game_year_end = ?,
            in_game_month_end = ?,
            in_game_day_end = ?
        WHERE id = ?
      `)

      // Helper function to convert absolute day to date
      function absoluteDayToDate(
        absoluteDay: number,
        months: CalendarMonth[],
        config: CalendarConfig,
      ): { year: number, month: number, day: number } | null {
        if (absoluteDay <= 0 || months.length === 0) return null

        const getDaysInYear = (year: number): number => {
          let total = months.reduce((sum, m) => sum + m.days, 0)
          if (config.leap_year_interval > 0 && year % config.leap_year_interval === 0) {
            total += config.leap_year_extra_days
          }
          return total
        }

        const getDaysInMonth = (year: number, monthIndex: number): number => {
          const month = months[monthIndex]
          if (!month) return 30
          let days = month.days
          if (
            config.leap_year_interval > 0
            && year % config.leap_year_interval === 0
            && config.leap_year_month > 0
            && monthIndex === config.leap_year_month - 1
          ) {
            days += config.leap_year_extra_days
          }
          return days
        }

        let remainingDays = absoluteDay
        let year = 1

        // Find the year
        while (true) {
          const daysInYear = getDaysInYear(year)
          if (remainingDays <= daysInYear) break
          remainingDays -= daysInYear
          year++
        }

        // Find the month
        let month = 1
        for (let m = 0; m < months.length; m++) {
          const daysInMonth = getDaysInMonth(year, m)
          if (remainingDays <= daysInMonth) {
            month = m + 1
            break
          }
          remainingDays -= daysInMonth
          month = m + 2
        }

        return { year, month, day: remainingDays }
      }

      // Process each campaign
      for (const [campaignId, campaignSessions] of sessionsByCampaign) {
        // Get calendar config for this campaign
        const config = db
          .prepare('SELECT * FROM calendar_config WHERE campaign_id = ?')
          .get(campaignId) as CalendarConfig | undefined

        const months = db
          .prepare('SELECT days FROM calendar_months WHERE campaign_id = ? ORDER BY sort_order')
          .all(campaignId) as CalendarMonth[]

        if (!config || months.length === 0) {
          console.log(`  Skipping campaign ${campaignId}: no calendar configured`)
          continue
        }

        // Convert each session
        for (const session of campaignSessions) {
          const startDate = session.in_game_day_start
            ? absoluteDayToDate(session.in_game_day_start, months, config)
            : null
          const endDate = session.in_game_day_end
            ? absoluteDayToDate(session.in_game_day_end, months, config)
            : null

          updateStmt.run(
            startDate?.year || null,
            startDate?.month || null,
            startDate?.day || null, // Now stores day-of-month instead of absolute day
            endDate?.year || null,
            endDate?.month || null,
            endDate?.day || null,
            session.id,
          )
        }

        console.log(`  Converted ${campaignSessions.length} sessions for campaign ${campaignId}`)
      }

      console.log('✅ Migration 36: Added year/month fields and converted existing sessions')
    },
  },
  {
    version: 37,
    name: 'add_is_standard_and_sync_races_classes',
    up: (db) => {
      console.log('📦 Migration 37: Adding is_standard field and syncing standard races/classes...')

      // Step 1: Add is_standard column to races and classes tables
      db.exec('ALTER TABLE races ADD COLUMN is_standard INTEGER DEFAULT 0')
      db.exec('ALTER TABLE classes ADD COLUMN is_standard INTEGER DEFAULT 0')
      console.log('  Added is_standard column to races and classes')

      // Standard races with DE/EN translations
      // Key is stored in `name` column, translations in `name_de`/`name_en`
      const standardRaces = [
        // D&D 5e Core
        { key: 'human', de: 'Mensch', en: 'Human' },
        { key: 'elf', de: 'Elf', en: 'Elf' },
        { key: 'dwarf', de: 'Zwerg', en: 'Dwarf' },
        { key: 'halfling', de: 'Halbling', en: 'Halfling' },
        { key: 'gnome', de: 'Gnom', en: 'Gnome' },
        { key: 'halfelf', de: 'Halbelf', en: 'Half-Elf' },
        { key: 'halforc', de: 'Halbork', en: 'Half-Orc' },
        { key: 'tiefling', de: 'Tiefling', en: 'Tiefling' },
        { key: 'dragonborn', de: 'Drachenblütiger', en: 'Dragonborn' },
        // Elf subraces
        { key: 'drow', de: 'Drow', en: 'Drow' },
        { key: 'woodelf', de: 'Waldelf', en: 'Wood Elf' },
        { key: 'highelf', de: 'Hochelf', en: 'High Elf' },
        { key: 'eladrin', de: 'Eladrin', en: 'Eladrin' },
        { key: 'seaelf', de: 'Seeelf', en: 'Sea Elf' },
        { key: 'shadarkai', de: 'Shadar-Kai', en: 'Shadar-Kai' },
        // Dwarf subraces
        { key: 'mountaindwarf', de: 'Bergzwerg', en: 'Mountain Dwarf' },
        { key: 'hilldwarf', de: 'Hügelzwerg', en: 'Hill Dwarf' },
        { key: 'duergar', de: 'Duergar', en: 'Duergar' },
        // Halfling subraces
        { key: 'lightfoothalfling', de: 'Leichtfuß-Halbling', en: 'Lightfoot Halfling' },
        { key: 'stouthalfling', de: 'Robuster Halbling', en: 'Stout Halfling' },
        // Gnome subraces
        { key: 'forestgnome', de: 'Waldgnom', en: 'Forest Gnome' },
        { key: 'rockgnome', de: 'Felsgnom', en: 'Rock Gnome' },
        { key: 'deepgnome', de: 'Tiefengnom', en: 'Deep Gnome' },
        // D&D 5e/2024 Supplement Races
        { key: 'aasimar', de: 'Aasimar', en: 'Aasimar' },
        { key: 'goliath', de: 'Goliath', en: 'Goliath' },
        { key: 'orc', de: 'Ork', en: 'Orc' },
        { key: 'genasi', de: 'Genasi', en: 'Genasi' },
        { key: 'firegenasi', de: 'Feuer-Genasi', en: 'Fire Genasi' },
        { key: 'watergenasi', de: 'Wasser-Genasi', en: 'Water Genasi' },
        { key: 'earthgenasi', de: 'Erd-Genasi', en: 'Earth Genasi' },
        { key: 'airgenasi', de: 'Luft-Genasi', en: 'Air Genasi' },
        { key: 'tabaxi', de: 'Tabaxi', en: 'Tabaxi' },
        { key: 'kenku', de: 'Kenku', en: 'Kenku' },
        { key: 'firbolg', de: 'Firbolg', en: 'Firbolg' },
        { key: 'triton', de: 'Triton', en: 'Triton' },
        { key: 'yuan-ti', de: 'Yuan-ti', en: 'Yuan-ti' },
        { key: 'tortle', de: 'Tortle', en: 'Tortle' },
        { key: 'aarakocra', de: 'Aarakocra', en: 'Aarakocra' },
        { key: 'warforged', de: 'Kriegsgeschmiedeter', en: 'Warforged' },
        { key: 'changeling', de: 'Wechselbalg', en: 'Changeling' },
        { key: 'shifter', de: 'Gestaltwandler', en: 'Shifter' },
        { key: 'kalashtar', de: 'Kalashtar', en: 'Kalashtar' },
        { key: 'gith', de: 'Gith', en: 'Gith' },
        { key: 'githyanki', de: 'Githyanki', en: 'Githyanki' },
        { key: 'githzerai', de: 'Githzerai', en: 'Githzerai' },
        { key: 'satyr', de: 'Satyr', en: 'Satyr' },
        { key: 'centaur', de: 'Zentaur', en: 'Centaur' },
        { key: 'minotaur', de: 'Minotaurus', en: 'Minotaur' },
        { key: 'loxodon', de: 'Loxodon', en: 'Loxodon' },
        { key: 'vedalken', de: 'Vedalken', en: 'Vedalken' },
        { key: 'simic', de: 'Simic-Hybrid', en: 'Simic Hybrid' },
        { key: 'fairy', de: 'Fee', en: 'Fairy' },
        { key: 'harengon', de: 'Harengon', en: 'Harengon' },
        { key: 'owlin', de: 'Eulin', en: 'Owlin' },
        { key: 'autognome', de: 'Autognom', en: 'Autognome' },
        { key: 'hadozee', de: 'Hadozee', en: 'Hadozee' },
        { key: 'plasmoid', de: 'Plasmoid', en: 'Plasmoid' },
        { key: 'thrikreen', de: 'Thri-kreen', en: 'Thri-kreen' },
        // Monster Races
        { key: 'goblin', de: 'Goblin', en: 'Goblin' },
        { key: 'kobold', de: 'Kobold', en: 'Kobold' },
        { key: 'hobgoblin', de: 'Hobgoblin', en: 'Hobgoblin' },
        { key: 'bugbear', de: 'Bugbär', en: 'Bugbear' },
        { key: 'lizardfolk', de: 'Echsenvolk', en: 'Lizardfolk' },
        { key: 'grung', de: 'Grung', en: 'Grung' },
      ]

      // Standard classes with DE/EN translations
      const standardClasses = [
        // D&D 5e Core
        { key: 'barbarian', de: 'Barbar', en: 'Barbarian' },
        { key: 'bard', de: 'Barde', en: 'Bard' },
        { key: 'cleric', de: 'Kleriker', en: 'Cleric' },
        { key: 'druid', de: 'Druide', en: 'Druid' },
        { key: 'fighter', de: 'Kämpfer', en: 'Fighter' },
        { key: 'monk', de: 'Mönch', en: 'Monk' },
        { key: 'paladin', de: 'Paladin', en: 'Paladin' },
        { key: 'ranger', de: 'Waldläufer', en: 'Ranger' },
        { key: 'rogue', de: 'Schurke', en: 'Rogue' },
        { key: 'sorcerer', de: 'Zauberer', en: 'Sorcerer' },
        { key: 'warlock', de: 'Hexenmeister', en: 'Warlock' },
        { key: 'wizard', de: 'Magier', en: 'Wizard' },
        // D&D Supplements
        { key: 'artificer', de: 'Konstrukteur', en: 'Artificer' },
        { key: 'bloodhunter', de: 'Blutjäger', en: 'Blood Hunter' },
        // NPC/Profession classes
        { key: 'knight', de: 'Ritter', en: 'Knight' },
        { key: 'assassin', de: 'Assassine', en: 'Assassin' },
        { key: 'priest', de: 'Priester', en: 'Priest' },
        { key: 'acolyte', de: 'Akolyth', en: 'Acolyte' },
        { key: 'merchant', de: 'Händler', en: 'Merchant' },
        { key: 'noble', de: 'Adliger', en: 'Noble' },
        { key: 'guard', de: 'Wache', en: 'Guard' },
        { key: 'soldier', de: 'Soldat', en: 'Soldier' },
        { key: 'spy', de: 'Spion', en: 'Spy' },
        { key: 'thief', de: 'Dieb', en: 'Thief' },
        { key: 'commoner', de: 'Bürger', en: 'Commoner' },
        { key: 'scholar', de: 'Gelehrter', en: 'Scholar' },
        { key: 'alchemist', de: 'Alchemist', en: 'Alchemist' },
        { key: 'necromancer', de: 'Nekromant', en: 'Necromancer' },
        { key: 'battlemage', de: 'Kampfmagier', en: 'Battle Mage' },
        { key: 'healer', de: 'Heiler', en: 'Healer' },
        { key: 'blacksmith', de: 'Schmied', en: 'Blacksmith' },
        { key: 'innkeeper', de: 'Wirt', en: 'Innkeeper' },
        { key: 'hunter', de: 'Jäger', en: 'Hunter' },
        { key: 'sailor', de: 'Seemann', en: 'Sailor' },
        { key: 'pirate', de: 'Pirat', en: 'Pirate' },
        { key: 'cultist', de: 'Kultist', en: 'Cultist' },
        { key: 'bandit', de: 'Bandit', en: 'Bandit' },
      ]

      // Step 2: Upsert all standard races with is_standard = 1
      const upsertRace = db.prepare(`
        INSERT INTO races (name, name_de, name_en, is_standard, created_at)
        VALUES (?, ?, ?, 1, datetime('now'))
        ON CONFLICT(name) DO UPDATE SET
          name_de = excluded.name_de,
          name_en = excluded.name_en,
          is_standard = 1
      `)

      for (const race of standardRaces) {
        upsertRace.run(race.key, race.de, race.en)
      }
      console.log(`  Upserted ${standardRaces.length} standard races (is_standard = 1)`)

      // Step 3: Upsert all standard classes with is_standard = 1
      const upsertClass = db.prepare(`
        INSERT INTO classes (name, name_de, name_en, is_standard, created_at)
        VALUES (?, ?, ?, 1, datetime('now'))
        ON CONFLICT(name) DO UPDATE SET
          name_de = excluded.name_de,
          name_en = excluded.name_en,
          is_standard = 1
      `)

      for (const cls of standardClasses) {
        upsertClass.run(cls.key, cls.de, cls.en)
      }
      console.log(`  Upserted ${standardClasses.length} standard classes (is_standard = 1)`)

      console.log('✅ Migration 37: Standard races and classes synced with protection')
    },
  },
  {
    version: 38,
    name: 'add_source_entity_id_for_copy',
    up: (db) => {
      console.log('📦 Migration 38: Adding source_entity_id for cross-campaign copy tracking...')

      // Add source_entity_id to track copied entities
      // When an entity is copied to another campaign, this references the original
      // Used for duplicate detection on subsequent copies
      db.exec(`
        ALTER TABLE entities ADD COLUMN source_entity_id INTEGER REFERENCES entities(id) ON DELETE SET NULL
      `)

      // Index for fast lookup when checking for duplicates
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entities_source_entity_id ON entities(source_entity_id)
        WHERE source_entity_id IS NOT NULL
      `)

      console.log('✅ Migration 38: source_entity_id column added to entities')
    },
  },
  {
    version: 39,
    name: 'entity_groups',
    up: (db) => {
      console.log('📦 Migration 39: Creating entity groups tables...')

      // Entity groups table - organize entities into named collections
      db.exec(`
        CREATE TABLE entity_groups (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          description TEXT,
          color TEXT,
          icon TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          deleted_at TEXT,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Junction table for group members (any entity type)
      db.exec(`
        CREATE TABLE entity_group_members (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          group_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          added_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (group_id) REFERENCES entity_groups(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          UNIQUE(group_id, entity_id)
        )
      `)

      // Indexes for performance
      db.exec(`
        CREATE INDEX idx_entity_groups_campaign ON entity_groups(campaign_id);
        CREATE INDEX idx_entity_groups_deleted ON entity_groups(deleted_at);
        CREATE INDEX idx_group_members_group ON entity_group_members(group_id);
        CREATE INDEX idx_group_members_entity ON entity_group_members(entity_id);
      `)

      console.log('✅ Migration 39: Entity groups tables created')
    },
  },
  {
    version: 40,
    name: 'pinboard_groups_support',
    up: (db) => {
      console.log('📦 Migration 40: Adding group pinning support...')

      // SQLite doesn't support ALTER COLUMN, so we recreate the table
      // to make entity_id nullable and add group_id

      // 1. Create new table with correct schema
      db.exec(`
        CREATE TABLE pinboard_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          entity_id INTEGER,
          group_id INTEGER,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (group_id) REFERENCES entity_groups(id) ON DELETE CASCADE,
          UNIQUE(campaign_id, entity_id),
          UNIQUE(campaign_id, group_id)
        )
      `)

      // 2. Copy existing data
      db.exec(`
        INSERT INTO pinboard_new (id, campaign_id, entity_id, display_order, created_at)
        SELECT id, campaign_id, entity_id, display_order, created_at FROM pinboard
      `)

      // 3. Drop old table
      db.exec('DROP TABLE pinboard')

      // 4. Rename new table
      db.exec('ALTER TABLE pinboard_new RENAME TO pinboard')

      // 5. Recreate indexes
      db.exec('CREATE INDEX IF NOT EXISTS idx_pinboard_campaign_id ON pinboard(campaign_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_pinboard_group_id ON pinboard(group_id)')

      console.log('✅ Migration 40: Group pinning support added')
    },
  },
  {
    version: 41,
    name: 'fix_shadarkai_typo',
    up: (db) => {
      // Fix typo: "Shadar-kai" -> "Shadar-Kai" (Issue #204)
      db.prepare(`
        UPDATE races SET name_de = 'Shadar-Kai', name_en = 'Shadar-Kai'
        WHERE name = 'shadarkai'
      `).run()

      console.log('✅ Migration 41: Fixed Shadar-Kai typo')
    },
  },
  {
    version: 42,
    name: 'create_stat_templates',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS stat_templates (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          system_key TEXT,
          description TEXT,
          sort_order INTEGER DEFAULT 0,
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now')),
          deleted_at TEXT
        )
      `)

      db.exec(`
        CREATE TABLE IF NOT EXISTS stat_template_groups (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          template_id INTEGER NOT NULL REFERENCES stat_templates(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          group_type TEXT DEFAULT 'custom',
          sort_order INTEGER DEFAULT 0,
          created_at TEXT DEFAULT (datetime('now'))
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_stat_template_groups_template_id
        ON stat_template_groups(template_id)
      `)

      db.exec(`
        CREATE TABLE IF NOT EXISTS stat_template_fields (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          group_id INTEGER NOT NULL REFERENCES stat_template_groups(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          label TEXT NOT NULL,
          field_type TEXT NOT NULL DEFAULT 'number',
          default_value TEXT,
          config TEXT,
          sort_order INTEGER DEFAULT 0,
          created_at TEXT DEFAULT (datetime('now'))
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_stat_template_fields_group_id
        ON stat_template_fields(group_id)
      `)

      // Entity-to-template link with JSON values (one template per entity)
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_stats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entity_id INTEGER NOT NULL UNIQUE REFERENCES entities(id) ON DELETE CASCADE,
          template_id INTEGER NOT NULL REFERENCES stat_templates(id),
          values_json TEXT DEFAULT '{}',
          created_at TEXT DEFAULT (datetime('now')),
          updated_at TEXT DEFAULT (datetime('now'))
        )
      `)

      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_entity_stats_entity_id
        ON entity_stats(entity_id)
      `)

      // Optional document type column (e.g., 'character_sheet')
      db.exec(`
        ALTER TABLE entity_documents ADD COLUMN document_type TEXT DEFAULT NULL
      `)

      console.log('✅ Migration 42: Created stat template tables + entity_stats + document_type')
    },
  },
  {
    version: 43,
    name: 'simplify_stat_template_fields',
    up: (db) => {
      // Remove default_value and config columns, add has_modifier
      db.exec('ALTER TABLE stat_template_fields DROP COLUMN default_value')
      db.exec('ALTER TABLE stat_template_fields DROP COLUMN config')
      db.exec('ALTER TABLE stat_template_fields ADD COLUMN has_modifier INTEGER DEFAULT 0')

      console.log('✅ Migration 43: Simplified stat_template_fields (removed default_value/config, added has_modifier)')
    },
  },
  {
    version: 44,
    name: 'add_stat_template_imported_flag',
    up: (db) => {
      db.exec('ALTER TABLE stat_templates ADD COLUMN is_imported INTEGER DEFAULT 0')
      console.log('✅ Migration 44: Added is_imported flag to stat_templates')
    },
  },
  {
    version: 45,
    name: 'create_encounter_tables',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS encounters (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          session_id INTEGER,
          name TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'setup',
          round INTEGER NOT NULL DEFAULT 0,
          current_turn_index INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          finished_at TEXT,
          deleted_at TEXT,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_encounters_campaign_id ON encounters(campaign_id)
      `)

      db.exec(`
        CREATE TABLE IF NOT EXISTS encounter_participants (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          encounter_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          display_name TEXT NOT NULL,
          duplicate_index INTEGER NOT NULL DEFAULT 0,
          initiative INTEGER,
          current_hp INTEGER NOT NULL DEFAULT 0,
          max_hp INTEGER NOT NULL DEFAULT 0,
          temp_hp INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_ko INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          FOREIGN KEY (encounter_id) REFERENCES encounters(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_encounter_participants_encounter_id ON encounter_participants(encounter_id)
      `)

      console.log('✅ Migration 45: Created encounters and encounter_participants tables')
    },
  },
  {
    version: 46,
    name: 'Create encounter_effects table',
    up: (db: Database.Database) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS encounter_effects (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          participant_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          icon TEXT,
          duration_type TEXT NOT NULL DEFAULT 'infinite',
          duration_rounds INTEGER,
          remaining_rounds INTEGER,
          FOREIGN KEY (participant_id) REFERENCES encounter_participants(id) ON DELETE CASCADE
        )
      `)

      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_encounter_effects_participant_id ON encounter_effects(participant_id)
      `)

      console.log('✅ Migration 46: Created encounter_effects table')
    },
  },
  {
    version: 47,
    name: 'normalize_befindet_sich_in',
    up: (db) => {
      const result = db.prepare(`
        UPDATE entity_relations SET relation_type = 'currentlyAt' WHERE relation_type = 'befindet sich in'
      `).run()

      console.log(`✅ Migration 47: Normalized 'befindet sich in' → 'currentlyAt' (${result.changes} rows)`)
    },
  },
  {
    version: 48,
    name: 'add_archived_at',
    up: (db) => {
      db.exec('ALTER TABLE entities ADD COLUMN archived_at TEXT')
      db.exec('CREATE INDEX idx_entities_archived_at ON entities(archived_at)')

      console.log('✅ Migration 48: Added archived_at column to entities')
    },
  },
  {
    version: 49,
    name: 'tag_indexes',
    up: (db) => {
      // tags + entity_tags tables exist since migration 1 but weren't surfaced
      // to the frontend. add indexes that the query patterns (lookup by name,
      // list tags of an entity, list entities of a tag) will use.
      db.exec('CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_tags_deleted_at ON tags(deleted_at)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_entity_tags_entity_id ON entity_tags(entity_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_entity_tags_tag_id ON entity_tags(tag_id)')

      console.log('✅ Migration 49: Added indexes on tags and entity_tags')
    },
  },
  {
    version: 50,
    name: 'entity_folders',
    up: (db) => {
      // entity_folders: per-campaign folders for grouping entities of one type.
      // parent_folder_id is in the schema from day one so phase 2 (nested
      // folders) needs zero migration. phase 1 UI enforces parent_folder_id IS
      // NULL on create/move; the column accepts arbitrary depth.
      //
      // name uniqueness: per (campaign_id, entity_type) globally, regardless of
      // nesting. callers de-dupe on insert/import via "Name (1)", "Name (2)"…
      // a partial unique index enforces this at the DB level for active rows.
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_folders (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          entity_type TEXT NOT NULL,
          name TEXT NOT NULL,
          parent_folder_id INTEGER REFERENCES entity_folders(id) ON DELETE SET NULL,
          color TEXT,
          icon TEXT,
          easter_egg TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          deleted_at TEXT
        )
      `)

      // COLLATE NOCASE on `name` so SQLite enforces case-insensitive
      // uniqueness for active rows, matching the user-facing
      // `uniqueFolderName()` JS helper. Without it the JS check and DB
      // constraint would disagree on e.g. "Loot" vs "loot".
      db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS idx_entity_folders_name_unique
          ON entity_folders(campaign_id, entity_type, name COLLATE NOCASE)
          WHERE deleted_at IS NULL
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_entity_folders_parent ON entity_folders(parent_folder_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_entity_folders_campaign_type ON entity_folders(campaign_id, entity_type)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_entity_folders_deleted_at ON entity_folders(deleted_at)')

      db.exec('ALTER TABLE entities ADD COLUMN folder_id INTEGER REFERENCES entity_folders(id) ON DELETE SET NULL')
      db.exec('CREATE INDEX IF NOT EXISTS idx_entities_folder_id ON entities(folder_id)')

      console.log('✅ Migration 50: Created entity_folders (deep-ready) and entities.folder_id')
    },
  },
  {
    version: 51,
    name: 'climate_zones',
    up: (db) => {
      // Climate zones — per-campaign profiles that the weather generator can
      // consult instead of the hardcoded season tables. One profile per
      // (zone, season) tuple stores temperature range + weather distribution.
      // active_climate_zone_id on campaigns lets the user quick-switch zones.
      //
      // Backwards compatible: when no zone is active the generator falls back
      // to the legacy season-based behaviour. Existing campaigns get NULL.
      db.exec(`
        CREATE TABLE IF NOT EXISTS climate_zones (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          color TEXT,
          icon TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          deleted_at TEXT
        )
      `)
      // One profile per (zone, season): temperature range + JSON weather mix.
      // weather_distribution holds e.g. {"sunny":35,"cloudy":15,"rain":20,…}
      // — weights are percentage-like and normalised on read by the generator.
      db.exec(`
        CREATE TABLE IF NOT EXISTS climate_zone_seasons (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          zone_id INTEGER NOT NULL REFERENCES climate_zones(id) ON DELETE CASCADE,
          season_id INTEGER NOT NULL REFERENCES calendar_seasons(id) ON DELETE CASCADE,
          temp_min INTEGER NOT NULL,
          temp_max INTEGER NOT NULL,
          weather_distribution TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(zone_id, season_id)
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_climate_zones_campaign ON climate_zones(campaign_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_climate_zones_deleted_at ON climate_zones(deleted_at)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_climate_zone_seasons_zone ON climate_zone_seasons(zone_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_climate_zone_seasons_season ON climate_zone_seasons(season_id)')

      // Active zone pointer on campaigns — nullable, falls back to no-zone
      // (legacy generator) when unset.
      db.exec(
        'ALTER TABLE campaigns ADD COLUMN active_climate_zone_id INTEGER REFERENCES climate_zones(id) ON DELETE SET NULL',
      )

      console.log('✅ Migration 51: Created climate_zones, climate_zone_seasons, and active_climate_zone_id')
    },
  },
  {
    version: 52,
    name: 'weather_per_zone',
    up: (db) => {
      // Make weather per (day, zone) instead of one weather per day. The wish
      // behind climate zones is multiple coexisting weathers — zone A sunny,
      // zone B rainy on the same day — later drawn on the map.
      //
      // SQLite can't drop the old table-level UNIQUE(campaign,y,m,d), so we
      // rebuild. zone_id NULL = the legacy "global" weather used when a campaign
      // has no zones; a non-null zone_id ties the row to one climate zone.
      // Two partial unique indexes enforce: at most one global row per day, and
      // at most one row per (day, zone). The active_climate_zone_id on campaigns
      // becomes "which zone's weather the calendar currently shows".
      db.exec('ALTER TABLE calendar_weather RENAME TO calendar_weather_old')
      db.exec(`
        CREATE TABLE calendar_weather (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          zone_id INTEGER,
          year INTEGER NOT NULL,
          month INTEGER NOT NULL,
          day INTEGER NOT NULL,
          weather_type TEXT NOT NULL,
          temperature INTEGER,
          notes TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (zone_id) REFERENCES climate_zones(id) ON DELETE CASCADE
        )
      `)
      // Carry existing weather over as global (zone_id NULL) — nothing lost.
      db.exec(`
        INSERT INTO calendar_weather (id, campaign_id, zone_id, year, month, day, weather_type, temperature, notes, created_at, updated_at)
        SELECT id, campaign_id, NULL, year, month, day, weather_type, temperature, notes, created_at, updated_at
        FROM calendar_weather_old
      `)
      db.exec('DROP TABLE calendar_weather_old')

      // One global weather per day (zone_id NULL — SQLite treats NULLs as
      // distinct in a plain unique index, so this partial index is required to
      // actually enforce singularity).
      db.exec(`
        CREATE UNIQUE INDEX idx_calendar_weather_global
          ON calendar_weather(campaign_id, year, month, day)
          WHERE zone_id IS NULL
      `)
      // One weather per (day, zone).
      db.exec(`
        CREATE UNIQUE INDEX idx_calendar_weather_zone
          ON calendar_weather(campaign_id, year, month, day, zone_id)
          WHERE zone_id IS NOT NULL
      `)
      db.exec('CREATE INDEX idx_calendar_weather_lookup ON calendar_weather(campaign_id, year, month)')
      db.exec('CREATE INDEX idx_calendar_weather_zone_id ON calendar_weather(zone_id)')

      console.log('✅ Migration 52: Rebuilt calendar_weather with per-zone weather support')
    },
  },
  {
    version: 53,
    name: 'map_climate_areas',
    up: (db) => {
      // Circles that paint a climate zone onto a campaign map. Mirrors
      // map_areas (location circles) — position + radius as percentages so they
      // scale with the image. A zone may have MANY circles on a map (a climate
      // region can span several blobs), so there is NO unique(map,zone).
      // Color is taken from the zone itself at render time.
      db.exec(`
        CREATE TABLE IF NOT EXISTS map_climate_areas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          map_id INTEGER NOT NULL,
          zone_id INTEGER NOT NULL,
          center_x REAL NOT NULL,
          center_y REAL NOT NULL,
          radius REAL NOT NULL DEFAULT 8.0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (map_id) REFERENCES campaign_maps(id) ON DELETE CASCADE,
          FOREIGN KEY (zone_id) REFERENCES climate_zones(id) ON DELETE CASCADE
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_map_climate_areas_map_id ON map_climate_areas(map_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_map_climate_areas_zone_id ON map_climate_areas(zone_id)')

      console.log('✅ Migration 53: Created map_climate_areas')
    },
  },
  {
    version: 54,
    name: 'session_music_links',
    up: (db) => {
      // Playlist links per session (YouTube, Spotify, Tabletop Audio, …) as a
      // JSON array of { label, url }. Opened in the system browser, never played in-app.
      db.exec('ALTER TABLE sessions ADD COLUMN music_links TEXT NOT NULL DEFAULT \'[]\'')

      console.log('✅ Migration 54: Added sessions.music_links')
    },
  },
  {
    version: 55,
    name: 'game_tables',
    up: (db) => {
      // Game table = the live game players join via the player app (one per campaign).
      // Closing a game removes it for real (hard delete) - it is a round of play,
      // not campaign content, and "close" must clean up everything.
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_tables (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL UNIQUE,
          code TEXT NOT NULL UNIQUE,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)

      // Players at the table: free name + 6-digit PIN, optionally linked to a
      // Player entity (many DMs don't maintain those)
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_table_players (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_table_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          pin TEXT NOT NULL,
          player_entity_id INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (game_table_id) REFERENCES game_tables(id) ON DELETE CASCADE,
          FOREIGN KEY (player_entity_id) REFERENCES entities(id) ON DELETE SET NULL,
          UNIQUE (game_table_id, pin)
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_game_table_players_table ON game_table_players(game_table_id)')

      console.log('✅ Migration 55: Created game_tables + game_table_players')
    },
  },
  {
    version: 56,
    name: 'game_tables_relay',
    up: (db) => {
      // Games are now registered on the player relay (packages/staging), which also
      // hands out the globally unique code. Local-only games from before can't be
      // joined, so they are removed (feature was unreleased).
      db.exec('DELETE FROM game_tables')
      db.exec('ALTER TABLE game_tables ADD COLUMN relay_game_id TEXT')
      db.exec('ALTER TABLE game_tables ADD COLUMN relay_dm_token TEXT')

      console.log('✅ Migration 56: Added relay columns to game_tables')
    },
  },
  {
    version: 57,
    name: 'game_tables_e2e_keys',
    up: (db) => {
      // End-to-end keys of a game (JSON, see @dm-hero/seal StoredGameKeys).
      // Private keys stay on this machine. Games without keys can't do E2E,
      // so they are removed (feature unreleased).
      db.exec('DELETE FROM game_tables')
      db.exec('ALTER TABLE game_tables ADD COLUMN e2e_keys TEXT')

      console.log('✅ Migration 57: Added e2e_keys to game_tables')
    },
  },
  {
    version: 58,
    name: 'game_table_devices',
    up: (db) => {
      // Player devices the DM approved (by public key). Approved devices get the
      // game key automatically - reloads and returning players need no new approval.
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_table_devices (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_table_id INTEGER NOT NULL,
          player_id INTEGER NOT NULL,
          public_key TEXT NOT NULL,
          approved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (game_table_id) REFERENCES game_tables(id) ON DELETE CASCADE,
          FOREIGN KEY (player_id) REFERENCES game_table_players(id) ON DELETE CASCADE,
          UNIQUE (game_table_id, public_key)
        )
      `)

      console.log('✅ Migration 58: Created game_table_devices')
    },
  },
  {
    version: 59,
    name: 'game_table_shares',
    up: (db) => {
      // What the DM shares with the players. Live: a sync re-sends a share whenever
      // its content changed (content_hash = what the players currently have).
      // share_key is random so the relay learns nothing about entity types or ids.
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_table_shares (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_table_id INTEGER NOT NULL,
          share_key TEXT NOT NULL UNIQUE,
          entity_type TEXT NOT NULL,
          entity_id INTEGER NOT NULL,
          fields TEXT NOT NULL DEFAULT '[]',
          content_hash TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (game_table_id) REFERENCES game_tables(id) ON DELETE CASCADE,
          UNIQUE (game_table_id, entity_type, entity_id)
        )
      `)

      console.log('✅ Migration 59: Created game_table_shares')
    },
  },
  {
    version: 60,
    name: 'game_table_shares_display_name',
    up: (db) => {
      // Alias players see instead of the real name ("The mysterious man") - NULL = real name.
      // Changing it to the real name later is the reveal.
      db.exec('ALTER TABLE game_table_shares ADD COLUMN display_name TEXT')

      console.log('✅ Migration 60: Added display_name to game_table_shares')
    },
  },
  {
    version: 61,
    name: 'game_table_share_files',
    up: (db) => {
      // Encrypted files uploaded for a share (image thumb + full). source = local
      // image path: a new image means a new source -> new upload, old files removed.
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_table_share_files (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          share_id INTEGER NOT NULL,
          source TEXT NOT NULL,
          variant TEXT NOT NULL,
          file_id TEXT NOT NULL,
          file_key TEXT NOT NULL,
          iv TEXT NOT NULL,
          mime TEXT NOT NULL,
          size INTEGER NOT NULL,
          FOREIGN KEY (share_id) REFERENCES game_table_shares(id) ON DELETE CASCADE,
          UNIQUE (share_id, source, variant)
        )
      `)

      console.log('✅ Migration 61: Created game_table_share_files')
    },
  },
  {
    version: 62,
    name: 'map_fog_and_shown_map',
    up: (db) => {
      // Fog of war per map (strokes as JSON, see types/fog.ts) - kept when the
      // DM switches maps, so coming back shows the same fog.
      db.exec(`
        CREATE TABLE IF NOT EXISTS map_fog (
          map_id INTEGER PRIMARY KEY,
          fog TEXT NOT NULL,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (map_id) REFERENCES campaign_maps(id) ON DELETE CASCADE
        )
      `)
      // The one map the players see right now (null = none)
      db.exec('ALTER TABLE game_tables ADD COLUMN shown_map_id INTEGER REFERENCES campaign_maps(id) ON DELETE SET NULL')

      console.log('✅ Migration 62: Created map_fog, added shown_map_id to game_tables')
    },
  },
  {
    version: 63,
    name: 'game_table_map_sync',
    up: (db) => {
      // What the players have of the shown map: uploaded image (JSON: map id,
      // source, encrypted file ref, size) + hashes of the last sent map and fog.
      db.exec('ALTER TABLE game_tables ADD COLUMN map_state TEXT')
      db.exec('ALTER TABLE game_tables ADD COLUMN map_hash TEXT')
      db.exec('ALTER TABLE game_tables ADD COLUMN fog_hash TEXT')

      console.log('✅ Migration 63: Added map sync columns to game_tables')
    },
  },
  {
    version: 64,
    name: 'game_table_handouts',
    up: (db) => {
      // Documents handed out to players. recipients: 'all' or a JSON array of
      // player ids. file_*: the uploaded, encrypted PDF (if it is one).
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_table_handouts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_table_id INTEGER NOT NULL,
          handout_key TEXT NOT NULL UNIQUE,
          document_id INTEGER NOT NULL,
          recipients TEXT NOT NULL DEFAULT 'all',
          content_hash TEXT,
          file_source TEXT,
          file_ref TEXT,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (game_table_id) REFERENCES game_tables(id) ON DELETE CASCADE,
          FOREIGN KEY (document_id) REFERENCES entity_documents(id) ON DELETE CASCADE,
          UNIQUE (game_table_id, document_id)
        )
      `)

      console.log('✅ Migration 64: Created game_table_handouts')
    },
  },
  {
    version: 65,
    name: 'game_table_messages',
    up: (db) => {
      // Private messages DM <-> player. DM Hero keeps the conversation; the
      // relay only carries it (encrypted). message_key dedupes redelivered posts.
      db.exec(`
        CREATE TABLE IF NOT EXISTS game_table_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          game_table_id INTEGER NOT NULL,
          player_id INTEGER NOT NULL,
          message_key TEXT NOT NULL UNIQUE,
          sender TEXT NOT NULL CHECK (sender IN ('dm', 'player')),
          text TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          read_at TEXT,
          FOREIGN KEY (game_table_id) REFERENCES game_tables(id) ON DELETE CASCADE,
          FOREIGN KEY (player_id) REFERENCES game_table_players(id) ON DELETE CASCADE
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_game_table_messages_player ON game_table_messages(player_id, id)')

      console.log('✅ Migration 65: Created game_table_messages')
    },
  },
  {
    version: 66,
    name: 'game_table_thread_dirty',
    up: (db) => {
      // > 0 = this player's conversation changed and the relay doesn't have it yet
      // (also an emptied one) - a counter, retried until it went through, even after a restart
      db.exec('ALTER TABLE game_table_players ADD COLUMN thread_dirty INTEGER NOT NULL DEFAULT 0')

      console.log('✅ Migration 66: Added thread_dirty to game_table_players')
    },
  },
  {
    version: 67,
    name: 'shop_items_and_coins',
    up: (db) => {
      // What a shop location sells. Prices in base coin (copper), weight in pounds.
      db.exec(`
        CREATE TABLE IF NOT EXISTS shop_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          location_id INTEGER NOT NULL,
          item_id INTEGER,
          name TEXT NOT NULL,
          description TEXT,
          category TEXT,
          weight REAL,
          price_cp REAL,
          price_note TEXT,
          stock INTEGER,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (item_id) REFERENCES entities(id) ON DELETE SET NULL
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_shop_items_location ON shop_items(location_id, sort_order)')

      // A character's coins, one row per currency code
      db.exec(`
        CREATE TABLE IF NOT EXISTS entity_coins (
          entity_id INTEGER NOT NULL,
          currency_code TEXT NOT NULL,
          amount INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (entity_id, currency_code),
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)

      console.log('✅ Migration 67: Created shop_items and entity_coins')
    },
  },
  {
    version: 68,
    name: 'story_board',
    up: (db) => {
      // Story Board: storylines (each with one of 6 theme colors), clusters of
      // beats, the sparks shelf (beats without a cluster) and the next-session
      // tray (beats with a tray_order).
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_lines (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          color INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_clusters (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          storyline_id INTEGER,
          title TEXT NOT NULL,
          notes TEXT,
          heat TEXT NOT NULL DEFAULT 'warm',
          status TEXT NOT NULL DEFAULT 'active',
          location_id INTEGER,
          quest_id INTEGER,
          collapsed INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (storyline_id) REFERENCES story_lines(id) ON DELETE SET NULL,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE SET NULL,
          FOREIGN KEY (quest_id) REFERENCES entities(id) ON DELETE SET NULL
        )
      `)
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_beats (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          cluster_id INTEGER,
          title TEXT NOT NULL,
          body TEXT,
          kind TEXT NOT NULL DEFAULT 'scene',
          status TEXT NOT NULL DEFAULT 'idea',
          location_id INTEGER,
          sort_order INTEGER NOT NULL DEFAULT 0,
          tray_order INTEGER,
          played_session_id INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (cluster_id) REFERENCES story_clusters(id) ON DELETE SET NULL,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE SET NULL,
          FOREIGN KEY (played_session_id) REFERENCES sessions(id) ON DELETE SET NULL
        )
      `)
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_beat_entities (
          beat_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          PRIMARY KEY (beat_id, entity_id),
          FOREIGN KEY (beat_id) REFERENCES story_beats(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      // What a faction is working towards, with a progress clock (4/6/8 segments)
      db.exec(`
        CREATE TABLE IF NOT EXISTS faction_agendas (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          faction_id INTEGER NOT NULL,
          goal TEXT NOT NULL,
          next_step TEXT,
          clock_size INTEGER NOT NULL DEFAULT 6,
          clock_filled INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'active',
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (faction_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_board_settings (
          campaign_id INTEGER PRIMARY KEY,
          color_by TEXT NOT NULL DEFAULT 'storyline',
          party_location_id INTEGER,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (party_location_id) REFERENCES entities(id) ON DELETE SET NULL
        )
      `)
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_story_lines_campaign ON story_lines(campaign_id, sort_order);
        CREATE INDEX IF NOT EXISTS idx_story_clusters_campaign ON story_clusters(campaign_id, sort_order);
        CREATE INDEX IF NOT EXISTS idx_story_beats_campaign ON story_beats(campaign_id, cluster_id, sort_order);
        CREATE INDEX IF NOT EXISTS idx_story_beat_entities_entity ON story_beat_entities(entity_id);
        CREATE INDEX IF NOT EXISTS idx_faction_agendas_faction ON faction_agendas(faction_id, sort_order);
      `)

      console.log('✅ Migration 68: Created story board tables')
    },
  },
  {
    version: 69,
    name: 'story_board_lanes',
    up: (db) => {
      // Entries linked to a whole cluster — new beats in it start with them
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_cluster_entities (
          cluster_id INTEGER NOT NULL,
          entity_id INTEGER NOT NULL,
          PRIMARY KEY (cluster_id, entity_id),
          FOREIGN KEY (cluster_id) REFERENCES story_clusters(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      // How the board is laid out: lanes grouped by a parameter, compact cards
      db.exec("ALTER TABLE story_board_settings ADD COLUMN group_by TEXT NOT NULL DEFAULT 'storyline'")
      db.exec('ALTER TABLE story_board_settings ADD COLUMN compact INTEGER NOT NULL DEFAULT 0')
      console.log('✅ Migration 69: Story board lanes and cluster entries')
    },
  },
  {
    version: 70,
    name: 'story_questlines',
    up: (db) => {
      // Chains of quests in order, shown on the Timeline (a storyline can hold several)
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_questlines (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          storyline_id INTEGER,
          name TEXT NOT NULL,
          importance TEXT NOT NULL DEFAULT 'major',
          optional INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (storyline_id) REFERENCES story_lines(id) ON DELETE SET NULL
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_story_questlines_campaign ON story_questlines(campaign_id)')
      console.log('✅ Migration 70: Story questlines')
    },
  },
  {
    version: 71,
    name: 'story_map',
    up: (db) => {
      // Story map: quests, clusters and beats placed freely, joined by "leads to" arrows
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_map_nodes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          ref_id INTEGER NOT NULL,
          x REAL NOT NULL DEFAULT 0,
          y REAL NOT NULL DEFAULT 0,
          act INTEGER,
          UNIQUE (campaign_id, kind, ref_id),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_map_edges (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          from_node INTEGER NOT NULL,
          to_node INTEGER NOT NULL,
          label TEXT,
          kind TEXT NOT NULL DEFAULT 'leads',
          UNIQUE (from_node, to_node),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (from_node) REFERENCES story_map_nodes(id) ON DELETE CASCADE,
          FOREIGN KEY (to_node) REFERENCES story_map_nodes(id) ON DELETE CASCADE
        )
      `)
      // Act names (JSON list); null = Act 1–3
      db.exec('ALTER TABLE story_board_settings ADD COLUMN acts TEXT')
      console.log('✅ Migration 71: Story map')
    },
  },
  {
    version: 72,
    name: 'npc_roster',
    up: (db) => {
      // Roster: which places are on it (under the DM's own category headings)…
      db.exec(`
        CREATE TABLE IF NOT EXISTS roster_places (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          location_id INTEGER NOT NULL,
          category TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          UNIQUE (campaign_id, location_id),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      // …and the roles at each place, filled by an NPC or still open
      db.exec(`
        CREATE TABLE IF NOT EXISTS roster_roles (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          location_id INTEGER NOT NULL,
          role TEXT NOT NULL,
          npc_id INTEGER,
          note TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (npc_id) REFERENCES entities(id) ON DELETE SET NULL
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_roster_roles_location ON roster_roles(location_id)')
      db.exec('CREATE INDEX IF NOT EXISTS idx_roster_roles_npc ON roster_roles(npc_id)')
      console.log('✅ Migration 72: NPC roster')
    },
  },
  {
    version: 73,
    name: 'reputation_and_archive',
    up: (db) => {
      // Every reputation change as a log line; a track's points = the sum of its lines
      db.exec(`
        CREATE TABLE IF NOT EXISTS rep_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          subject_id INTEGER NOT NULL,
          player_id INTEGER NOT NULL DEFAULT 0,
          kind TEXT NOT NULL DEFAULT 'rep',
          delta INTEGER NOT NULL,
          reason TEXT,
          preset TEXT,
          session_id INTEGER,
          source_event_id INTEGER,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (subject_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (source_event_id) REFERENCES rep_events(id) ON DELETE CASCADE
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_rep_events_subject ON rep_events(campaign_id, subject_id)')
      // Tracks that should show even with no changes yet (split-off players, pinned)
      db.exec(`
        CREATE TABLE IF NOT EXISTS rep_tracks (
          campaign_id INTEGER NOT NULL,
          subject_id INTEGER NOT NULL,
          player_id INTEGER NOT NULL DEFAULT 0,
          kind TEXT NOT NULL DEFAULT 'rep',
          PRIMARY KEY (campaign_id, subject_id, player_id, kind),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (subject_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      // NPCs the party has met (and in which session)
      db.exec(`
        CREATE TABLE IF NOT EXISTS npc_met (
          campaign_id INTEGER NOT NULL,
          npc_id INTEGER NOT NULL PRIMARY KEY,
          session_id INTEGER,
          met_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (npc_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      // World automation switches
      db.exec('ALTER TABLE story_board_settings ADD COLUMN rep_consequences INTEGER NOT NULL DEFAULT 1')
      db.exec('ALTER TABLE story_board_settings ADD COLUMN rep_rumors INTEGER NOT NULL DEFAULT 1')
      // Archive: hidden by default, restore any time
      db.exec('ALTER TABLE story_clusters ADD COLUMN archived_at TEXT')
      db.exec('ALTER TABLE story_beats ADD COLUMN archived_at TEXT')
      console.log('✅ Migration 73: Reputation and archive')
    },
  },
  {
    version: 74,
    name: 'place_categories',
    up: (db) => {
      // The DM's own place categories (colour + icon), used for map pins and roster headings
      db.exec(`
        CREATE TABLE IF NOT EXISTS place_categories (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT '#888888',
          icon TEXT NOT NULL DEFAULT 'mdi-map-marker',
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)
      // A place's category when set by hand (otherwise it's guessed from the location type)
      db.exec(`
        CREATE TABLE IF NOT EXISTS location_categories (
          location_id INTEGER PRIMARY KEY,
          campaign_id INTEGER NOT NULL,
          category_id INTEGER NOT NULL,
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (category_id) REFERENCES place_categories(id) ON DELETE CASCADE
        )
      `)
      console.log('✅ Migration 74: Place categories')
    },
  },
  {
    version: 75,
    name: 'dashboard_layouts',
    up: (db) => {
      // The DM's own dashboards (prep / at the table): which cards, where, how big
      db.exec(`
        CREATE TABLE IF NOT EXISTS dashboard_layouts (
          campaign_id INTEGER NOT NULL,
          board TEXT NOT NULL,
          layout TEXT NOT NULL,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (campaign_id, board),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)
      console.log('✅ Migration 75: Dashboard layouts')
    },
  },
  {
    version: 76,
    name: 'spotify_scenes',
    up: (db) => {
      // One-click Spotify mood buttons per campaign ("Tavern", "Combat" …)
      db.exec(`
        CREATE TABLE IF NOT EXISTS spotify_scenes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          uri TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'playlist',
          image TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)
      db.exec('CREATE INDEX IF NOT EXISTS idx_spotify_scenes_campaign ON spotify_scenes(campaign_id, sort_order)')
      console.log('✅ Migration 76: Spotify scenes')
    },
  },
  {
    version: 77,
    name: 'shop_black_market',
    up: (db) => {
      // Secret stock (black market) and what it takes to buy an item
      const cols = (db.prepare('PRAGMA table_info(shop_items)').all() as { name: string }[]).map(c => c.name)
      if (!cols.includes('secret')) db.exec('ALTER TABLE shop_items ADD COLUMN secret INTEGER NOT NULL DEFAULT 0')
      if (!cols.includes('requirement')) db.exec('ALTER TABLE shop_items ADD COLUMN requirement TEXT')
      if (!cols.includes('req_subject_id')) db.exec('ALTER TABLE shop_items ADD COLUMN req_subject_id INTEGER REFERENCES entities(id) ON DELETE SET NULL')
      if (!cols.includes('req_tier')) db.exec('ALTER TABLE shop_items ADD COLUMN req_tier TEXT')
      console.log('✅ Migration 77: Shop black market & requirements')
    },
  },
  {
    version: 78,
    name: 'roll_tables',
    up: (db) => {
      // Roll tables (random encounters, rumors, loot …), tagged to quests / places / sessions
      db.exec(`
        CREATE TABLE IF NOT EXISTS roll_tables (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          category TEXT,
          description TEXT,
          dice TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS roll_table_rows (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          table_id INTEGER NOT NULL,
          min INTEGER NOT NULL,
          max INTEGER NOT NULL,
          result TEXT NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (table_id) REFERENCES roll_tables(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS roll_table_tags (
          table_id INTEGER NOT NULL,
          kind TEXT NOT NULL CHECK (kind IN ('entity', 'session')),
          ref_id INTEGER NOT NULL,
          PRIMARY KEY (table_id, kind, ref_id),
          FOREIGN KEY (table_id) REFERENCES roll_tables(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_roll_tables_campaign ON roll_tables(campaign_id);
        CREATE INDEX IF NOT EXISTS idx_roll_table_rows_table ON roll_table_rows(table_id, sort_order);
        CREATE INDEX IF NOT EXISTS idx_roll_table_tags_ref ON roll_table_tags(kind, ref_id);
      `)
      console.log('✅ Migration 78: Roll tables')
    },
  },
  {
    version: 79,
    name: 'monsters_and_stat_blocks',
    up: (db) => {
      // The monster library (official SRD creatures + homebrew), and stat blocks for NPCs
      db.exec(`
        CREATE TABLE IF NOT EXISTS monsters (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          srd_key TEXT,
          name TEXT NOT NULL,
          description TEXT,
          image_url TEXT,
          tags TEXT,
          cr_num REAL,
          block TEXT NOT NULL DEFAULT '{}',
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_monsters_campaign ON monsters(campaign_id, name);
        CREATE TABLE IF NOT EXISTS monsters_seeded (
          campaign_id INTEGER PRIMARY KEY,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS entity_statblocks (
          entity_id INTEGER PRIMARY KEY,
          block TEXT NOT NULL,
          source_text TEXT,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        );
      `)

      // Combatants can now be library monsters (no entry of their own): entity_id becomes optional.
      // Rebuild participants + effects in an order that never cascades the effects away.
      db.exec(`
        CREATE TABLE encounter_participants_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          encounter_id INTEGER NOT NULL,
          entity_id INTEGER,
          monster_id INTEGER,
          display_name TEXT NOT NULL,
          duplicate_index INTEGER NOT NULL DEFAULT 0,
          initiative INTEGER,
          current_hp INTEGER NOT NULL DEFAULT 0,
          max_hp INTEGER NOT NULL DEFAULT 0,
          temp_hp INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_ko INTEGER NOT NULL DEFAULT 0,
          notes TEXT,
          FOREIGN KEY (encounter_id) REFERENCES encounters(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE,
          FOREIGN KEY (monster_id) REFERENCES monsters(id) ON DELETE CASCADE
        );
        INSERT INTO encounter_participants_new (id, encounter_id, entity_id, display_name, duplicate_index, initiative, current_hp, max_hp, temp_hp, sort_order, is_ko, notes)
          SELECT id, encounter_id, entity_id, display_name, duplicate_index, initiative, current_hp, max_hp, temp_hp, sort_order, is_ko, notes FROM encounter_participants;
        CREATE TABLE encounter_effects_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          participant_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          icon TEXT,
          duration_type TEXT NOT NULL DEFAULT 'infinite',
          duration_rounds INTEGER,
          remaining_rounds INTEGER,
          FOREIGN KEY (participant_id) REFERENCES encounter_participants_new(id) ON DELETE CASCADE
        );
        INSERT INTO encounter_effects_new SELECT id, participant_id, name, icon, duration_type, duration_rounds, remaining_rounds FROM encounter_effects;
        DROP TABLE encounter_effects;
        DROP TABLE encounter_participants;
        ALTER TABLE encounter_participants_new RENAME TO encounter_participants;
        ALTER TABLE encounter_effects_new RENAME TO encounter_effects;
        CREATE INDEX IF NOT EXISTS idx_encounter_participants_encounter_id ON encounter_participants(encounter_id);
        CREATE INDEX IF NOT EXISTS idx_encounter_effects_participant_id ON encounter_effects(participant_id);
      `)
      console.log('✅ Migration 79: Monsters, stat blocks, monster combatants')
    },
  },
  {
    version: 80,
    name: 'storyline_custom_colors',
    up: (db) => {
      // Storylines can have their own color; the campaign keeps its own color presets
      const lineCols = (db.prepare('PRAGMA table_info(story_lines)').all() as { name: string }[]).map(c => c.name)
      if (!lineCols.includes('custom_color')) db.exec('ALTER TABLE story_lines ADD COLUMN custom_color TEXT')
      const setCols = (db.prepare('PRAGMA table_info(story_board_settings)').all() as { name: string }[]).map(c => c.name)
      if (!setCols.includes('palette')) db.exec('ALTER TABLE story_board_settings ADD COLUMN palette TEXT')
      console.log('✅ Migration 80: Storyline custom colors')
    },
  },
  {
    version: 81,
    name: 'roster_books',
    up: (db) => {
      // Separate rosters (one per city or region); every place on the roster sits in one
      db.exec(`
        CREATE TABLE IF NOT EXISTS roster_books (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        )
      `)
      const cols = (db.prepare('PRAGMA table_info(roster_places)').all() as { name: string }[]).map(c => c.name)
      if (!cols.includes('book_id')) db.exec('ALTER TABLE roster_places ADD COLUMN book_id INTEGER REFERENCES roster_books(id) ON DELETE SET NULL')
      // Existing rosters become the first book of their campaign
      const campaigns = db.prepare('SELECT DISTINCT campaign_id FROM roster_places').all() as { campaign_id: number }[]
      for (const c of campaigns) {
        const id = Number(db.prepare('INSERT INTO roster_books (campaign_id, name) VALUES (?, ?)').run(c.campaign_id, 'Main roster').lastInsertRowid)
        db.prepare('UPDATE roster_places SET book_id = ? WHERE campaign_id = ?').run(id, c.campaign_id)
      }
      console.log('✅ Migration 81: Roster books')
    },
  },
  {
    version: 82,
    name: 'roll_table_columns',
    up: (db) => {
      // Optional column headings for roll tables shown as charts ("Round | Save")
      const cols = (db.prepare('PRAGMA table_info(roll_tables)').all() as { name: string }[]).map(c => c.name)
      if (!cols.includes('columns')) db.exec('ALTER TABLE roll_tables ADD COLUMN columns TEXT')
      console.log('✅ Migration 82: Roll table columns')
    },
  },
  {
    version: 83,
    name: 'shop_item_icons',
    up: (db) => {
      // A picked icon per shop item (game-icons.net name); null = guessed from the name
      const cols = (db.prepare('PRAGMA table_info(shop_items)').all() as { name: string }[]).map(c => c.name)
      if (!cols.includes('icon')) db.exec('ALTER TABLE shop_items ADD COLUMN icon TEXT')
      console.log('✅ Migration 83: Shop item icons')
    },
  },
  {
    version: 84,
    name: 'story_place_kits',
    up: (db) => {
      // Place kits: a short table note per location (hooks, under-the-counter items) shown on the Story Board
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_place_kits (
          campaign_id INTEGER NOT NULL,
          location_id INTEGER NOT NULL,
          note TEXT,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (campaign_id, location_id),
          FOREIGN KEY (location_id) REFERENCES entities(id) ON DELETE CASCADE
        )
      `)
      console.log('✅ Migration 84: Story place kits')
    },
  },
  {
    version: 85,
    name: 'story_board_cleanup',
    up: (db) => {
      const cols = (t: string) => (db.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[]).map(c => c.name)
      const add = (t: string, col: string, def: string) => {
        if (!cols(t).includes(col)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${col} ${def}`)
      }
      // Storylines: world arc or one player's champion line
      add('story_lines', 'kind', "TEXT NOT NULL DEFAULT 'world'")
      add('story_lines', 'player_id', 'INTEGER REFERENCES entities(id) ON DELETE SET NULL')
      // Clusters: heat that drifts between sessions (unless pinned), and an optional progress clock
      add('story_clusters', 'heat_pinned', 'INTEGER NOT NULL DEFAULT 0')
      add('story_clusters', 'idle_sessions', 'INTEGER NOT NULL DEFAULT 0')
      add('story_clusters', 'clock_size', 'INTEGER')
      add('story_clusters', 'clock_filled', 'INTEGER NOT NULL DEFAULT 0')
      add('story_clusters', 'clock_label', 'TEXT')
      // Beats: what makes them fire
      add('story_beats', 'trigger_location_id', 'INTEGER REFERENCES entities(id) ON DELETE SET NULL')
      add('story_beats', 'trigger_npc_id', 'INTEGER REFERENCES entities(id) ON DELETE SET NULL')
      add('story_beats', 'trigger_note', 'TEXT')

      // "The Champion of X" storylines become champion lines, matched to the player whose patron is X
      const lines = db.prepare("SELECT id, campaign_id, name FROM story_lines WHERE name LIKE 'The Champion of %'").all() as { id: number, campaign_id: number, name: string }[]
      const players = db.prepare(`
        SELECT e.id, e.campaign_id, e.metadata FROM entities e JOIN entity_types et ON et.id = e.type_id AND et.name = 'Player'
        WHERE e.deleted_at IS NULL
      `).all() as { id: number, campaign_id: number, metadata: string | null }[]
      const patron = (m: string | null) => {
        try {
          return String((m ? JSON.parse(m) : {})?.patron ?? '').toLowerCase()
        }
        catch {
          return ''
        }
      }
      const set = db.prepare("UPDATE story_lines SET kind = 'champion', player_id = ? WHERE id = ?")
      for (const l of lines) {
        const god = l.name.slice('The Champion of '.length).replace(/^the /i, '').toLowerCase().trim()
        const p = players.find(x => x.campaign_id === l.campaign_id && god && patron(x.metadata).includes(god))
        set.run(p?.id ?? null, l.id)
      }
      console.log('✅ Migration 85: Story board cleanup (champion lines, heat drift, clocks, triggers)')
    },
  },
  {
    version: 86,
    name: 'dm_reference',
    up: (db) => {
      // DM Screen: editable rules / reminder sections shown in the side panel
      db.exec(`
        CREATE TABLE IF NOT EXISTS dm_reference_sections (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          icon TEXT,
          body TEXT NOT NULL DEFAULT '',
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_dm_reference_campaign ON dm_reference_sections(campaign_id, sort_order);
      `)
      console.log('✅ Migration 86: DM Screen reference')
    },
  },
  {
    version: 87,
    name: 'map_scale_height',
    up: (db) => {
      // Map height for the measurement tool. NULL = work it out from the image's shape.
      db.exec('ALTER TABLE campaign_maps ADD COLUMN scale_height REAL DEFAULT NULL;')
      console.log('✅ Migration 87: map scale height')
    },
  },
  {
    version: 88,
    name: 'naval_combat',
    up: (db) => {
      // Ships in an encounter (stats, parts, weapons, fires, repairs live in data as JSON)
      // plus a per-encounter log of the round-by-round ship movements.
      db.exec(`
        CREATE TABLE IF NOT EXISTS encounter_ships (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          encounter_id INTEGER NOT NULL,
          side TEXT NOT NULL DEFAULT 'ally',
          name TEXT NOT NULL,
          data TEXT NOT NULL DEFAULT '{}',
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (encounter_id) REFERENCES encounters(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_encounter_ships_encounter ON encounter_ships(encounter_id);
        ALTER TABLE encounters ADD COLUMN naval_log TEXT DEFAULT NULL;
        ALTER TABLE encounters ADD COLUMN naval_detailed INTEGER NOT NULL DEFAULT 0;
      `)
      console.log('✅ Migration 88: naval combat')
    },
  },
  {
    version: 89,
    name: 'combat_foundation',
    up: (db) => {
      // kind: 'normal' | 'world' (World Turn, always last) | 'lair' (lair actions, initiative 20)
      // combat_status: 'active' | 'downed' | 'stable' | 'dead' | 'absent'
      // in_reserve: on the bench, not in the turn order yet
      // death_saves / boss: JSON
      // concentration: what they're concentrating on (null = not concentrating)
      db.exec(`
        ALTER TABLE encounter_participants ADD COLUMN kind TEXT NOT NULL DEFAULT 'normal';
        ALTER TABLE encounter_participants ADD COLUMN combat_status TEXT NOT NULL DEFAULT 'active';
        ALTER TABLE encounter_participants ADD COLUMN in_reserve INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE encounter_participants ADD COLUMN death_saves TEXT DEFAULT NULL;
        ALTER TABLE encounter_participants ADD COLUMN boss TEXT DEFAULT NULL;
        ALTER TABLE encounter_participants ADD COLUMN concentration TEXT DEFAULT NULL;
        ALTER TABLE encounter_effects ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE encounter_effects ADD COLUMN source_participant_id INTEGER DEFAULT NULL;
        ALTER TABLE encounter_effects ADD COLUMN note TEXT DEFAULT NULL;
        ALTER TABLE encounters ADD COLUMN notepad TEXT DEFAULT NULL;
        UPDATE encounter_participants SET combat_status = 'downed' WHERE is_ko = 1;
      `)
      console.log('✅ Migration 89: combat foundation')
    },
  },
  {
    version: 90,
    name: 'guided_combat',
    up: (db) => {
      // turn_state: what's been used this turn (action, bonus, reaction, movement, attacks left)
      // resources: spell slots and limited uses for this fight
      // action_steps: actions/spells read into steps (by the parser or the AI), shared by name
      db.exec(`
        ALTER TABLE encounter_participants ADD COLUMN turn_state TEXT DEFAULT NULL;
        ALTER TABLE encounter_participants ADD COLUMN resources TEXT DEFAULT NULL;
        ALTER TABLE encounters ADD COLUMN guided INTEGER NOT NULL DEFAULT 0;
        CREATE TABLE IF NOT EXISTS action_steps (
          key TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          steps TEXT NOT NULL,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        );
      `)
      console.log('✅ Migration 90: guided combat')
    },
  },
  {
    version: 91,
    name: 'combat_sides',
    up: (db) => {
      // 'ally' | 'enemy' | 'neutral' (null = not marked: players count as allies, library monsters as enemies)
      db.exec('ALTER TABLE encounter_participants ADD COLUMN side TEXT DEFAULT NULL;')
      console.log('✅ Migration 91: combat sides')
    },
  },
  {
    version: 92,
    name: 'combat_log',
    up: (db) => {
      // The running log of a fight: JSON list, newest last
      db.exec('ALTER TABLE encounters ADD COLUMN combat_log TEXT DEFAULT NULL;')
      console.log('✅ Migration 92: combat log')
    },
  },
  {
    version: 93,
    name: 'party_status',
    up: (db) => {
      // A PC's HP and conditions between fights (the party strip and the Party card).
      // conditions: JSON list of condition keys from types/combat-conditions.ts
      db.exec(`
        CREATE TABLE IF NOT EXISTS party_status (
          entity_id INTEGER PRIMARY KEY,
          current_hp INTEGER,
          temp_hp INTEGER NOT NULL DEFAULT 0,
          conditions TEXT,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        );
      `)
      console.log('✅ Migration 93: party status')
    },
  },
  {
    version: 94,
    name: 'story_clocks',
    up: (db) => {
      // Standalone clocks: scene / session timers that don't belong to a faction.
      // Optionally tied to a beat; cleared_at set = put away after play (restorable).
      db.exec(`
        CREATE TABLE IF NOT EXISTS story_clocks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          label TEXT NOT NULL,
          note TEXT,
          clock_size INTEGER NOT NULL DEFAULT 6,
          clock_filled INTEGER NOT NULL DEFAULT 0,
          beat_id INTEGER,
          cleared_at TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (beat_id) REFERENCES story_beats(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_story_clocks_campaign ON story_clocks(campaign_id, sort_order);
      `)
      console.log('✅ Migration 94: standalone clocks')
    },
  },
  {
    version: 95,
    name: 'play_first',
    up: (db) => {
      // resources: a PC's spell slots and limited uses between fights (same JSON as in a fight)
      // time_of_day: what the clock on the wall says (types/time-of-day.ts), null = not shown
      // skipped: a beat set aside for tonight; it stays on the session list, greyed out
      db.exec(`
        ALTER TABLE party_status ADD COLUMN resources TEXT DEFAULT NULL;
        ALTER TABLE calendar_config ADD COLUMN time_of_day TEXT DEFAULT NULL;
        ALTER TABLE story_beats ADD COLUMN skipped INTEGER NOT NULL DEFAULT 0;
      `)
      console.log('✅ Migration 95: play first')
    },
  },
  {
    version: 96,
    name: 'tonight',
    up: (db) => {
      // tonight_blocks: the boxes of the Tonight page; story_beats.tonight_block_id = the
      // scene list a beat was moved to by hand (null = it sorts itself)
      // entity_cards: a person's short lines, one per slot; not_yet: reminders on an entry
      // rulings: the DM's own table rulings; campaign_options: small per-campaign lists (JSON)
      db.exec(`
        CREATE TABLE IF NOT EXISTS tonight_blocks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          title TEXT,
          body TEXT NOT NULL DEFAULT '',
          color TEXT,
          config TEXT NOT NULL DEFAULT '{}',
          collapsed INTEGER NOT NULL DEFAULT 0,
          side INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_tonight_blocks_campaign ON tonight_blocks(campaign_id, sort_order);
        CREATE TABLE IF NOT EXISTS entity_cards (
          entity_id INTEGER PRIMARY KEY,
          lines TEXT NOT NULL DEFAULT '{}',
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS not_yet (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entity_id INTEGER NOT NULL,
          text TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_not_yet_entity ON not_yet(entity_id);
        CREATE TABLE IF NOT EXISTS rulings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL DEFAULT '',
          session_number INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_rulings_campaign ON rulings(campaign_id);
        CREATE TABLE IF NOT EXISTS campaign_options (
          campaign_id INTEGER NOT NULL,
          key TEXT NOT NULL,
          value TEXT NOT NULL,
          PRIMARY KEY (campaign_id, key),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        ALTER TABLE story_beats ADD COLUMN tonight_block_id INTEGER DEFAULT NULL;
      `)
      console.log('✅ Migration 96: tonight')
    },
  },
  {
    version: 97,
    name: 'big_world',
    up: (db) => {
      // boards + board_cards: extra boards (wanted, missing, jobs); truths: what's behind a mystery
      // marks: idea / canon / locked on any entry, scene, thread or truth
      // decisions: open questions for the DM; harvest: what was made up at the table
      db.exec(`
        CREATE TABLE IF NOT EXISTS boards (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          name TEXT NOT NULL,
          icon TEXT NOT NULL DEFAULT 'mdi-bulletin-board',
          color TEXT NOT NULL DEFAULT '#d19a2a',
          for_players INTEGER NOT NULL DEFAULT 0,
          sort_order INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_boards_campaign ON boards(campaign_id, sort_order);
        CREATE TABLE IF NOT EXISTS board_cards (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          board_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          body TEXT NOT NULL DEFAULT '',
          reward TEXT,
          state TEXT NOT NULL DEFAULT 'open',
          entity_id INTEGER,
          sort_order INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_board_cards_board ON board_cards(board_id, sort_order);
        CREATE TABLE IF NOT EXISTS truths (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          title TEXT NOT NULL,
          truth TEXT NOT NULL DEFAULT '',
          cover TEXT NOT NULL DEFAULT '',
          needed INTEGER NOT NULL DEFAULT 3,
          revealed INTEGER NOT NULL DEFAULT 0,
          knows TEXT NOT NULL DEFAULT '[]',
          clues TEXT NOT NULL DEFAULT '[]',
          near TEXT NOT NULL DEFAULT '{}',
          entity_ids TEXT NOT NULL DEFAULT '[]',
          sort_order INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_truths_campaign ON truths(campaign_id, sort_order);
        CREATE TABLE IF NOT EXISTS marks (
          campaign_id INTEGER NOT NULL,
          target TEXT NOT NULL,
          target_id INTEGER NOT NULL,
          state TEXT NOT NULL,
          source TEXT,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (target, target_id),
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_marks_campaign ON marks(campaign_id);
        CREATE TABLE IF NOT EXISTS decisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          question TEXT NOT NULL,
          options TEXT NOT NULL DEFAULT '[]',
          answer TEXT,
          state TEXT NOT NULL DEFAULT 'open',
          entity_id INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_decisions_campaign ON decisions(campaign_id, state);
        CREATE TABLE IF NOT EXISTS harvest (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL,
          session_id INTEGER,
          text TEXT NOT NULL,
          kind TEXT NOT NULL DEFAULT 'new',
          state TEXT NOT NULL DEFAULT 'new',
          entity_id INTEGER,
          created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE,
          FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE SET NULL,
          FOREIGN KEY (entity_id) REFERENCES entities(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_harvest_campaign ON harvest(campaign_id, state);
      `)
      // A book: where it is (home), its map, its house rules. An agenda: moves the DM lined up for the world turn
      const add = (table: string, column: string, type: string) => {
        const cols = (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map(c => c.name)
        if (!cols.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`)
      }
      add('roster_books', 'home_id', 'INTEGER REFERENCES entities(id) ON DELETE SET NULL')
      add('roster_books', 'map_id', 'INTEGER REFERENCES campaign_maps(id) ON DELETE SET NULL')
      add('roster_books', 'color', 'TEXT')
      add('roster_books', 'rules', 'TEXT NOT NULL DEFAULT \'\'')
      add('faction_agendas', 'moves', 'TEXT NOT NULL DEFAULT \'[]\'')
      // Tonight pages that are already set up get the two new boxes at the end of the narrow column
      for (const kind of ['decisions', 'harvest']) {
        db.prepare(`
          INSERT INTO tonight_blocks (campaign_id, kind, config, side, sort_order)
          SELECT campaign_id, ?, '{}', 1, MAX(sort_order) + 1 FROM tonight_blocks GROUP BY campaign_id
        `).run(kind)
      }
      console.log('✅ Migration 97: big world')
    },
  },
  {
    version: 98,
    name: 'champions_and_gods',
    up: (db) => {
      // gods: the DM's own list, each with a drawing or a symbol image of its own
      // champion_paths: a champion's track with their god; steps = [{ name, loud }]
      // champion_goals: what a champion is after; ways = [{ kind, text, state, entity_id }]
      // god_holds: who and what a god has a hold on; veils: how thin the veil is at a place
      db.exec(`
        CREATE TABLE IF NOT EXISTS gods (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT '#d19a2a',
          icon TEXT NOT NULL DEFAULT 'sparkles',
          image_url TEXT,
          entity_id INTEGER REFERENCES entities(id) ON DELETE SET NULL,
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS champion_paths (
          player_id INTEGER PRIMARY KEY REFERENCES entities(id) ON DELETE CASCADE,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          god_id INTEGER REFERENCES gods(id) ON DELETE SET NULL,
          covered INTEGER NOT NULL DEFAULT 0,
          steps TEXT NOT NULL DEFAULT '[]',
          at INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS champion_goals (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          player_id INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          done INTEGER NOT NULL DEFAULT 0,
          ways TEXT NOT NULL DEFAULT '[]',
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS god_holds (
          god_id INTEGER NOT NULL REFERENCES gods(id) ON DELETE CASCADE,
          entity_id INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
          strength INTEGER NOT NULL DEFAULT 1,
          secret INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (god_id, entity_id)
        );
        CREATE TABLE IF NOT EXISTS veils (
          entity_id INTEGER PRIMARY KEY REFERENCES entities(id) ON DELETE CASCADE,
          thin INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS songs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          words TEXT NOT NULL DEFAULT '',
          link TEXT,
          entity_ids TEXT NOT NULL DEFAULT '[]',
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_champion_goals_player ON champion_goals(player_id, sort_order);
        CREATE INDEX IF NOT EXISTS idx_god_holds_entity ON god_holds(entity_id);
      `)
      console.log('✅ Migration 98: champions and gods')
    },
  },
  {
    version: 99,
    name: 'story_pictures',
    up: (db) => {
      // stage NULL = the app decides (see stageOf); image_url NULL = a picture from the people and places in it
      const has = new Set((db.prepare('PRAGMA table_info(story_clusters)').all() as Array<{ name: string }>).map(c => c.name))
      for (const col of ['stage', 'image_url', 'image_focus']) if (!has.has(col)) db.exec(`ALTER TABLE story_clusters ADD COLUMN ${col} TEXT`)
      console.log('✅ Migration 99: story pictures')
    },
  },
  {
    version: 100,
    name: 'rule_notes',
    up: (db) => {
      // The DM's own wording for a spell, feature or condition, found by name
      db.exec(`
        CREATE TABLE IF NOT EXISTS rule_notes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          name_key TEXT NOT NULL,
          name TEXT NOT NULL,
          text TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          UNIQUE (campaign_id, name_key)
        );
      `)
      console.log('✅ Migration 100: rule notes')
    },
  },
  {
    version: 101,
    name: 'roll_table_stars',
    up: (db) => {
      // The ones that matter: a star on a whole table, or on one of its rows
      for (const table of ['roll_tables', 'roll_table_rows']) {
        const has = (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).some(c => c.name === 'starred')
        if (!has) db.exec(`ALTER TABLE ${table} ADD COLUMN starred INTEGER NOT NULL DEFAULT 0`)
      }
      console.log('✅ Migration 101: stars on roll tables')
    },
  },
  {
    version: 102,
    name: 'hub_titles',
    up: (db) => {
      // A hub goes by its place's name; `title` is only for one the DM typed
      const has = (db.prepare('PRAGMA table_info(roster_books)').all() as Array<{ name: string }>).some(c => c.name === 'title')
      if (!has) db.exec('ALTER TABLE roster_books ADD COLUMN title TEXT')
      console.log('✅ Migration 102: hubs')
    },
  },
  {
    version: 103,
    name: 'tonight_places',
    up: (db) => {
      // People stand on their places now, so the long list goes, unless the DM made it theirs. Loose ideas move aside.
      db.exec(`
        DELETE FROM tonight_blocks WHERE kind = 'people' AND title IS NULL AND body = '';
        UPDATE tonight_blocks SET side = 1, collapsed = 1, sort_order = sort_order + 100 WHERE kind = 'scenes' AND side = 0 AND json_extract(config, '$.role') = 'ideas';
        UPDATE tonight_blocks SET collapsed = 1 WHERE kind = 'harvest';
      `)
      console.log('✅ Migration 103: places on the Tonight page')
    },
  },
  {
    version: 104,
    name: 'player_boards',
    up: (db) => {
      // What players see where the map is. board_id NULL = On deck; no row in player_board_live = the map.
      // Nothing about a card is shown until its show_ column says so.
      db.exec(`
        CREATE TABLE IF NOT EXISTS player_boards (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          look TEXT NOT NULL DEFAULT 'cork',
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS player_board_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          board_id INTEGER REFERENCES player_boards(id) ON DELETE CASCADE,
          kind TEXT NOT NULL,
          entity_id INTEGER REFERENCES entities(id) ON DELETE CASCADE,
          image TEXT,
          title TEXT,
          info TEXT,
          amount TEXT,
          color TEXT,
          x REAL NOT NULL DEFAULT 40,
          y REAL NOT NULL DEFAULT 20,
          w REAL NOT NULL DEFAULT 16,
          turn REAL NOT NULL DEFAULT 0,
          z INTEGER NOT NULL DEFAULT 0,
          show_picture INTEGER NOT NULL DEFAULT 1,
          show_name INTEGER NOT NULL DEFAULT 0,
          show_info INTEGER NOT NULL DEFAULT 0,
          show_amount INTEGER NOT NULL DEFAULT 0,
          only_me INTEGER NOT NULL DEFAULT 0,
          pinned INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_player_board_items ON player_board_items(campaign_id, board_id);
        CREATE TABLE IF NOT EXISTS player_board_strings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          a INTEGER NOT NULL REFERENCES player_board_items(id) ON DELETE CASCADE,
          b INTEGER NOT NULL REFERENCES player_board_items(id) ON DELETE CASCADE,
          UNIQUE (a, b)
        );
        CREATE TABLE IF NOT EXISTS player_board_live (
          campaign_id INTEGER PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
          kind TEXT NOT NULL,
          board_id INTEGER NOT NULL
        );
      `)
      console.log('✅ Migration 104: player boards')
    },
  },
  {
    version: 105,
    name: 'companions',
    up: (db) => {
      // Companions, pets and summons beside a champion, on the party bar and the stream
      db.exec(`
        CREATE TABLE IF NOT EXISTS companions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          player_id INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
          entity_id INTEGER REFERENCES entities(id) ON DELETE CASCADE,
          name TEXT,
          image TEXT,
          is_out INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_companions_player ON companions(player_id);
      `)
      console.log('✅ Migration 105: companions')
    },
  },
  {
    version: 106,
    name: 'player_board_captions',
    up: (db) => {
      // A picture behind the cards (NULL = the board's look), words of the DM's own under a card's picture,
      // colors for pins and strings (NULL = red), and a poster's own headline and stamp
      const columns: [table: string, column: string][] = [['player_boards', 'image'], ['player_board_items', 'caption'], ['player_board_items', 'pin'], ['player_board_items', 'head'], ['player_board_items', 'stamp'], ['player_board_strings', 'color']]
      for (const [table, column] of columns) {
        const there = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
        if (!there.some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT`)
      }
      // The shape of the board's spot in OBS, as the page there reports it
      db.exec('CREATE TABLE IF NOT EXISTS player_board_frame (campaign_id INTEGER PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE, ratio REAL NOT NULL)')
      console.log('✅ Migration 106: player board backgrounds, captions, colors, posters and shape')
    },
  },
  {
    version: 107,
    name: 'shop_services_and_order',
    up: (db) => {
      const there = db.prepare('PRAGMA table_info(shop_items)').all() as { name: string }[]
      // NULL = guessed from the price
      if (!there.some(c => c.name === 'service')) db.exec('ALTER TABLE shop_items ADD COLUMN service INTEGER')
      // The app used to group by kind when showing a shop. That order is now the shop's own, so it can be dragged
      const kinds = ['gear', 'common', 'uncommon', 'rare', 'very_rare', 'legendary', 'lore']
      const rows = db.prepare('SELECT id, location_id, category, sort_order FROM shop_items').all() as { id: number, location_id: number, category: string | null, sort_order: number }[]
      const rank = (c: string | null) => Math.max(0, kinds.indexOf(c ?? 'gear'))
      rows.sort((a, b) => a.location_id - b.location_id || rank(a.category) - rank(b.category) || a.sort_order - b.sort_order || a.id - b.id)
      const set = db.prepare('UPDATE shop_items SET sort_order = ? WHERE id = ?')
      let at = 0
      rows.forEach((r, i) => {
        at = i && rows[i - 1]!.location_id === r.location_id ? at + 1 : 0
        set.run(at, r.id)
      })
      console.log('✅ Migration 107: shop services and order')
    },
  },
  {
    version: 108,
    name: 'run_sheet_groups',
    up: (db) => {
      const there = db.prepare('PRAGMA table_info(story_beats)').all() as { name: string }[]
      // run_group: main / maybe / place, NULL = worked out from the title. run_if: what has to happen first
      for (const c of ['run_group', 'run_if']) if (!there.some(x => x.name === c)) db.exec(`ALTER TABLE story_beats ADD COLUMN ${c} TEXT`)
      console.log('✅ Migration 108: run sheet groups')
    },
  },
  {
    version: 109,
    name: 'search_index_triggers',
    up: (db) => {
      // The index only points at entities, so it has to be told the OLD words to forget them. A plain UPDATE or
      // DELETE reads the new ones instead, which leaves dead words behind until a save fails with "malformed"
      db.exec(`
        DROP TRIGGER IF EXISTS entities_ad;
        DROP TRIGGER IF EXISTS entities_au;
        CREATE TRIGGER entities_ad AFTER DELETE ON entities BEGIN
          INSERT INTO entities_fts(entities_fts, rowid, name, description, metadata)
          VALUES ('delete', old.id, old.name, old.description, old.metadata);
        END;
        CREATE TRIGGER entities_au AFTER UPDATE ON entities BEGIN
          INSERT INTO entities_fts(entities_fts, rowid, name, description, metadata)
          VALUES ('delete', old.id, old.name, old.description, old.metadata);
          INSERT INTO entities_fts(rowid, name, description, metadata)
          VALUES (new.id, new.name, new.description, new.metadata);
        END;
        INSERT INTO entities_fts(entities_fts) VALUES ('rebuild');
      `)
      console.log('✅ Migration 109: search index triggers')
    },
  },
  {
    version: 110,
    name: 'side_stories_and_loose_ends',
    up: (db) => {
      // side: a smaller story beside the main ones. loose: it already happened and still needs an answer
      for (const [table, column] of [['story_clusters', 'side'], ['story_beats', 'loose']]) {
        const there = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
        if (!there.some(c => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`)
      }
      console.log('✅ Migration 110: side stories and loose ends')
    },
  },
  {
    version: 111,
    name: 'session_cast',
    up: (db) => {
      // Who the DM put on the coming session's list of people, or took off it
      const there = db.prepare('PRAGMA table_info(story_board_settings)').all() as { name: string }[]
      if (!there.some(c => c.name === 'session_cast')) db.exec('ALTER TABLE story_board_settings ADD COLUMN session_cast TEXT')
      console.log('✅ Migration 111: people of the coming session')
    },
  },
  {
    version: 112,
    name: 'board_card_pictures',
    up: (db) => {
      // A poster on a quest board can have a picture of its own
      const there = db.prepare('PRAGMA table_info(board_cards)').all() as { name: string }[]
      if (!there.some(c => c.name === 'image')) db.exec('ALTER TABLE board_cards ADD COLUMN image TEXT')
      console.log('✅ Migration 112: pictures on board cards')
    },
  },
  {
    version: 113,
    name: 'player_board_bare_photos',
    up: (db) => {
      // A photo on a player board can go without its pin and without its paper: a cutout stays a cutout
      const there = db.prepare('PRAGMA table_info(player_board_items)').all() as { name: string }[]
      for (const c of ['no_pin', 'no_paper']) if (!there.some(t => t.name === c)) db.exec(`ALTER TABLE player_board_items ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`)
      console.log('✅ Migration 113: photos without pin or paper')
    },
  },
  {
    version: 114,
    name: 'god_domain',
    up: (db) => {
      // What a god is the god of, in a few words under the name
      const there = db.prepare('PRAGMA table_info(gods)').all() as { name: string }[]
      if (!there.some(t => t.name === 'domain')) db.exec("ALTER TABLE gods ADD COLUMN domain TEXT NOT NULL DEFAULT ''")
      console.log('✅ Migration 114: what a god is the god of')
    },
  },
  {
    version: 115,
    name: 'why_it_matters',
    up: (db) => {
      // What a god is after; why a champion's goal matters and how it could end.
      // Steps and clues keep theirs in the JSON they already live in.
      const add = (table: string, column: string) => {
        const there = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]
        if (!there.some(t => t.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`)
      }
      add('gods', 'wants')
      add('champion_goals', 'why')
      add('champion_goals', 'ends')
      console.log('✅ Migration 115: why it matters')
    },
  },
  {
    version: 116,
    name: 'quest_items',
    up: (db) => {
      // Items that matter to a quest. On its own, so saving an item never loses it
      db.exec(`
        CREATE TABLE IF NOT EXISTS quest_items (
          item_id INTEGER PRIMARY KEY REFERENCES entities(id) ON DELETE CASCADE,
          quest_id INTEGER REFERENCES entities(id) ON DELETE SET NULL
        )
      `)
      console.log('✅ Migration 116: quest items')
    },
  },
  {
    version: 117,
    name: 'players_off_stream',
    up: (db) => {
      // 1 = left out of the party strip on stream; everything else in the app still has them
      const there = db.prepare('PRAGMA table_info(party_status)').all() as { name: string }[]
      if (!there.some(t => t.name === 'off_stream')) db.exec('ALTER TABLE party_status ADD COLUMN off_stream INTEGER NOT NULL DEFAULT 0')
      console.log('✅ Migration 117: players off the stream')
    },
  },
  {
    version: 118,
    name: 'player_forms',
    up: (db) => {
      // Other shapes of a champion. Stats come from the creature; what's set here wins.
      // own_bar: the form has its own HP, and kept_hp holds theirs meanwhile. falls_back: an empty bar turns them back
      db.exec(`
        CREATE TABLE IF NOT EXISTS player_forms (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          player_id INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
          monster_id INTEGER REFERENCES monsters(id) ON DELETE SET NULL,
          name TEXT,
          image TEXT,
          ac INTEGER,
          own_bar INTEGER NOT NULL DEFAULT 0,
          hp_max INTEGER,
          falls_back INTEGER NOT NULL DEFAULT 1,
          temp_hp INTEGER NOT NULL DEFAULT 0,
          is_on INTEGER NOT NULL DEFAULT 0,
          kept_hp INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_player_forms_player ON player_forms(player_id);
      `)
      console.log('✅ Migration 118: player forms')
    },
  },
  {
    version: 119,
    name: 'pages_for_players',
    up: (db) => {
      // One page of a letter or book held up on the stream, and which ones players have seen
      const columns = db.prepare('PRAGMA table_info(entity_documents)').all() as { name: string }[]
      if (!columns.some(c => c.name === 'shown_at')) db.exec('ALTER TABLE entity_documents ADD COLUMN shown_at TEXT')
      db.exec(`
        CREATE TABLE IF NOT EXISTS player_page_live (
          campaign_id INTEGER PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
          document_id INTEGER NOT NULL REFERENCES entity_documents(id) ON DELETE CASCADE
        );
      `)
      // A page can also hang on a player board
      const cards = db.prepare('PRAGMA table_info(player_board_items)').all() as { name: string }[]
      if (!cards.some(c => c.name === 'document_id')) db.exec('ALTER TABLE player_board_items ADD COLUMN document_id INTEGER REFERENCES entity_documents(id) ON DELETE CASCADE')
      console.log('✅ Migration 119: pages for players')
    },
  },
  {
    version: 120,
    name: 'shops_on_the_board',
    up: (db) => {
      // part: 'wanted' (they pay extra for it) or 'reminder' (words for the DM); null = for sale
      // on_board: whether players see it on the board; null = goods yes, services and locked things no
      const columns = db.prepare('PRAGMA table_info(shop_items)').all() as { name: string }[]
      for (const [name, type] of [['part', 'TEXT'], ['extra_pct', 'INTEGER'], ['on_board', 'INTEGER']]) {
        if (!columns.some(c => c.name === name)) db.exec(`ALTER TABLE shop_items ADD COLUMN ${name} ${type}`)
      }
      db.exec(`
        CREATE TABLE IF NOT EXISTS player_board_shops (
          campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
          location_id INTEGER PRIMARY KEY REFERENCES entities(id) ON DELETE CASCADE,
          show_name INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0,
          trade TEXT,
          said TEXT
        );
      `)
      console.log('✅ Migration 120: shops on the player board')
    },
  },
  {
    version: 121,
    name: 'letters_and_plain_documents',
    up: (db) => {
      // Letters and book pages are marked as such; notes, secrets and sheets stay the DM's own.
      // Only what sits on an item counts as a page here, and not when its title sounds like the DM's.
      const rows = db.prepare(`
        SELECT d.id, d.title FROM entity_documents d JOIN entities e ON e.id = d.entity_id JOIN entity_types t ON t.id = e.type_id
        WHERE t.name = 'Item' AND d.document_type IS NULL AND COALESCE(d.file_type, 'markdown') != 'pdf'`).all() as { id: number, title: string }[]
      const mark = db.prepare('UPDATE entity_documents SET document_type = ? WHERE id = ?')
      for (const r of rows) if (!/\bDM\b|\bGM\b|\bSL\b|secret|geheim|notes\b|notizen|sheet|bogen/i.test(r.title)) mark.run('page', r.id)
      db.exec("DELETE FROM player_page_live WHERE document_id NOT IN (SELECT id FROM entity_documents WHERE document_type = 'page')")
      console.log('✅ Migration 121: letters and plain documents')
    },
  },
]

export async function runMigrations(db: Database.Database) {
  const currentVersion = getCurrentVersion(db)
  const pendingMigrations = migrations.filter(m => m.version > currentVersion)

  if (pendingMigrations.length === 0) {
    console.log(`✅ Database is up to date (version: ${currentVersion})`)
    return
  }

  console.log(`🔄 Running ${pendingMigrations.length} migration(s)...`)

  // Backup before migrations
  createBackup()

  for (const migration of pendingMigrations) {
    // BEGIN IMMEDIATE grabs the write lock up front. If a second connection
    // (the dev server opens two) is mid-migration, this one blocks here until
    // the first commits — then the re-check below sees the bumped version and
    // skips, instead of both racing to INSERT the same schema_version row.
    db.exec('BEGIN IMMEDIATE')
    if (getCurrentVersion(db) >= migration.version) {
      db.exec('ROLLBACK')
      continue
    }

    console.log(`  📦 Applying migration ${migration.version}: ${migration.name}`)
    try {
      migration.up(db)
      setVersion(db, migration.version)
      db.exec('COMMIT')
      console.log(`  ✅ Migration ${migration.version} applied successfully`)
    }
    catch (error) {
      db.exec('ROLLBACK')
      console.error(`  ❌ Migration ${migration.version} failed:`, error)
      throw error
    }
  }

  console.log('✅ All migrations completed successfully')
}
