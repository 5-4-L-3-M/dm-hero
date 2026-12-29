<template>
  <!-- Who is on the party strip: click a face to hide or show them -->
  <div v-if="party.party.length" class="people">
    <h2 class="people__title"><v-icon size="18" color="primary">mdi-account-group</v-icon>{{ $t('stream.players.title') }}</h2>
    <div class="people__row">
      <button
        v-for="pc in party.party"
        :key="pc.id"
        type="button"
        class="bare person"
        :class="{ 'person--off': pc.off_stream }"
        :aria-pressed="!pc.off_stream"
        :aria-label="hint(pc)"
        @click="toggle(pc)"
      >
        <span class="person__face">
          <v-avatar size="52" color="surface-variant">
            <v-img v-if="pc.image_url" :src="`/uploads/${pc.image_url}`" cover position="top" alt="" />
            <v-icon v-else>mdi-account</v-icon>
          </v-avatar>
          <span class="person__eye"><v-icon size="15">{{ pc.off_stream ? 'mdi-eye-off' : 'mdi-eye' }}</v-icon></span>
        </span>
        <span class="person__name">{{ pc.name.split(' ')[0] }}</span>
        <v-tooltip activator="parent" location="top">{{ hint(pc) }}</v-tooltip>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PartyStatusEntry } from '~~/types/party-status'

// Kept fresh by the party bar
const party = usePartyStore()
const toggle = useOnStream()
const { t } = useI18n()
const hint = (pc: PartyStatusEntry) => t(pc.off_stream ? 'stream.players.isHidden' : 'stream.players.isShown', { name: pc.name })
</script>

<style scoped>
.people {
  display: grid;
  gap: 12px;
}
.people__title {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 16px;
  font-weight: 700;
}
.people__row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 6px;
}
.person {
  display: grid;
  gap: 5px;
  justify-items: center;
  width: 70px;
  padding: 6px 2px;
  cursor: pointer;
  border-radius: 12px;
}
.person:hover,
.person:focus-visible {
  background: rgba(var(--v-theme-primary), 0.12);
}
.person__face {
  position: relative;
}
.person__eye {
  position: absolute;
  right: -5px;
  bottom: -3px;
  display: grid;
  width: 24px;
  height: 24px;
  color: rgb(var(--v-theme-on-primary));
  background: rgb(var(--v-theme-primary));
  border: 2px solid rgb(var(--v-theme-background));
  border-radius: 50%;
  place-items: center;
}
.person--off .v-avatar {
  filter: grayscale(1);
  opacity: 0.4;
}
.person--off .person__eye {
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface-variant));
}
.person__name {
  max-width: 100%;
  overflow: hidden;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.person--off .person__name {
  text-decoration: line-through;
  opacity: 0.7;
}
</style>
