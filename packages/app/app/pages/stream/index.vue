<template>
  <v-container fluid class="stream-page">
    <UiPageHeader :title="$t('nav.stream')" icon="mdi-broadcast" help="stream">
      <v-menu v-if="stream.on">
        <template #activator="{ props: menu }">
          <v-chip v-bind="menu" size="small" variant="tonal" color="success" prepend-icon="mdi-lan-connect" append-icon="mdi-chevron-down">{{ $t('stream.connected') }}</v-chip>
        </template>
        <v-list density="compact">
          <v-list-item prepend-icon="mdi-refresh" :title="$t('stream.reconnect')" @click="stream.connect()" />
          <v-list-item prepend-icon="mdi-link-off" :title="$t('stream.disconnect')" @click="stream.disconnect()" />
        </v-list>
      </v-menu>
      <v-chip v-if="stream.on && stream.ruled" size="small" variant="tonal" :color="stream.prefs.paused ? undefined : 'success'" :prepend-icon="stream.prefs.paused ? 'mdi-pause' : 'mdi-sword-cross'" @click="stream.save({ paused: !stream.prefs.paused })">
        {{ $t(stream.prefs.paused ? 'stream.auto.paused' : 'stream.auto.on') }}
        <v-tooltip activator="parent" location="bottom">{{ $t('stream.auto.hint') }}</v-tooltip>
      </v-chip>
      <template v-if="stream.on" #actions>
        <v-menu @update:model-value="open => open && findMonitors()">
          <template #activator="{ props: menu }">
            <v-btn v-bind="menu" variant="tonal" size="small" color="primary" prepend-icon="mdi-fullscreen">{{ $t('stream.big.open') }}</v-btn>
          </template>
          <v-list density="compact">
            <v-list-item prepend-icon="mdi-dock-window" :title="$t('stream.big.window')" :subtitle="$t('stream.big.windowHint')" @click="run(stream.projector(-1))" />
            <v-list-item v-for="m in monitors" :key="m.monitorIndex" prepend-icon="mdi-monitor" :title="m.monitorName" :subtitle="`${m.monitorWidth} × ${m.monitorHeight}`" @click="run(stream.projector(m.monitorIndex))" />
          </v-list>
        </v-menu>
        <v-btn v-for="o in OUTPUTS" :key="o.key" size="small" :variant="stream.outputs[o.key] ? 'flat' : 'text'" :color="stream.outputs[o.key] ? o.color : undefined" :prepend-icon="o.icon" @click="toggle(o.key)">{{ $t(`stream.${stream.outputs[o.key] ? 'stop' : 'start'}.${o.key}`) }}</v-btn>
      </template>
    </UiPageHeader>

    <div v-if="stream.on" class="stream">
      <div class="stream__main">
        <StreamLive />
        <StreamScenes v-if="stream.scenes.length > 1" />
      </div>
      <aside class="stream__side">
        <h2 class="stream__title"><v-icon size="18">mdi-layers</v-icon>{{ stream.current }}</h2>
        <StreamSources />
        <h2 class="stream__title"><v-icon size="18">mdi-bulletin-board</v-icon>{{ $t('playerBoard.inPlace') }}</h2>
        <StreamBoardSwitch />
        <StreamPlayers />
        <h2 class="stream__title"><v-icon size="18">mdi-dice-d20</v-icon>{{ $t('stream.pages.title') }}</h2>
        <StreamPages />
        <StreamOwlbear />
      </aside>
    </div>
    <template v-else>
      <StreamConnect />
      <div class="stream__below">
        <h2 class="stream__title"><v-icon size="18">mdi-bulletin-board</v-icon>{{ $t('playerBoard.inPlace') }}</h2>
        <StreamBoardSwitch />
        <StreamPlayers />
        <h2 class="stream__title"><v-icon size="18">mdi-dice-d20</v-icon>{{ $t('stream.pages.title') }}</h2>
        <StreamPages />
        <StreamOwlbear />
      </div>
    </template>

    <!-- Going live is seen by strangers, stopping is seen by everyone: ask once -->
    <v-dialog v-model="asking" max-width="400">
      <v-card :title="$t(stream.outputs.stream ? 'stream.ask.stop' : 'stream.ask.start')" :text="$t(stream.outputs.stream ? 'stream.ask.stopText' : 'stream.ask.startText')">
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="asking = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="flat" @click="goLive">{{ $t(`stream.${stream.outputs.stream ? 'stop' : 'start'}.stream`) }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
import type { StreamOutput } from '~/stores/stream'

/** Stream: what OBS shows, without leaving the app */
const stream = useStreamStore()
const run = useStreamAction()
const OUTPUTS: { key: StreamOutput, icon: string, color: string }[] = [
  { key: 'camera', icon: 'mdi-television', color: 'primary' },
  { key: 'record', icon: 'mdi-record-circle-outline', color: 'error' },
  { key: 'stream', icon: 'mdi-broadcast', color: 'error' },
]

const asking = ref(false)
function toggle(output: StreamOutput) {
  if (output === 'stream') asking.value = true
  else run(stream.toggleOutput(output))
}
function goLive() {
  asking.value = false
  run(stream.toggleOutput('stream'))
}

const monitors = ref<{ monitorIndex: number, monitorName: string, monitorWidth: number, monitorHeight: number }[]>([])
async function findMonitors() {
  monitors.value = (await stream.ask<{ monitors: typeof monitors.value }>('GetMonitorList').catch(() => null))?.monitors ?? []
}
</script>

<style scoped>
.stream-page {
  container-type: inline-size;
}
.stream {
  display: grid;
  grid-template-columns: minmax(0, 1.9fr) minmax(320px, 1fr);
  gap: 16px;
  align-items: start;
}
.stream__main,
.stream__side {
  display: grid;
  gap: 12px;
}
.stream__title {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 16px;
  font-weight: 700;
}
.stream__title .v-icon {
  color: rgb(var(--v-theme-primary));
}
.stream__below {
  display: grid;
  gap: 12px;
  max-width: 820px;
  margin: 0 auto;
}
@container (max-width: 860px) {
  .stream {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
