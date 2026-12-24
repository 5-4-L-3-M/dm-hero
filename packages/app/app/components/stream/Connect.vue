<template>
  <!-- Once per computer: switch it on in OBS, copy the password, done -->
  <section class="connect">
    <ol class="steps">
      <li v-for="(s, i) in STEPS" :key="s.key" class="step" :style="{ '--c': tone(s.color) }">
        <span class="step__icon"><v-icon size="30">{{ s.icon }}</v-icon><b>{{ i + 1 }}</b></span>
        <strong>{{ $t(`stream.steps.${s.key}`) }}</strong>
        <span class="step__hint">{{ $t(`stream.steps.${s.key}Hint`) }}</span>
      </li>
    </ol>
    <form class="connect__form" @submit.prevent="go">
      <v-text-field v-model="password" :label="$t('stream.password')" type="password" autocomplete="off" density="comfortable" hide-details prepend-inner-icon="mdi-key" autofocus />
      <v-text-field v-model.number="port" :label="$t('stream.port')" type="number" min="1" max="65535" density="comfortable" hide-details class="connect__port" />
      <v-btn type="submit" color="primary" variant="flat" size="large" prepend-icon="mdi-connection" :loading="stream.status === 'connecting'">{{ $t('stream.connect') }}</v-btn>
    </form>
    <v-alert v-if="stream.status === 'password' || stream.status === 'unreachable'" type="warning" variant="tonal" density="compact" :text="$t(`stream.fail.${stream.status}`)" />
    <p class="connect__note"><v-icon size="15">mdi-lock-outline</v-icon>{{ $t('stream.stays') }}</p>
  </section>
</template>

<script setup lang="ts">
const stream = useStreamStore()
const tone = useThemeTone()
const STEPS = [
  { key: 'open', icon: 'mdi-menu-open', color: '#4aa3df' },
  { key: 'enable', icon: 'mdi-toggle-switch', color: '#5fb878' },
  { key: 'copy', icon: 'mdi-content-copy', color: '#e9a23b' },
]
const password = ref(stream.prefs.password)
const port = ref(stream.prefs.port)
function go() {
  stream.save({ password: password.value, port: port.value || 4455 })
  stream.connect()
}
</script>

<style scoped>
.connect {
  display: grid;
  gap: 16px;
  max-width: 820px;
  margin: 24px auto;
}
.steps {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  padding: 0;
  list-style: none;
}
.step {
  display: grid;
  gap: 4px;
  align-content: start;
  padding: 14px;
  background: color-mix(in srgb, var(--c) 10%, rgb(var(--v-theme-surface)));
  border-radius: 14px;
}
.step__icon {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--c);
}
.step__icon b {
  font-size: 22px;
  opacity: 0.6;
}
.step__hint {
  font-size: 13.5px;
  opacity: 0.75;
}
.connect__form {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.connect__form > :first-child {
  flex: 1 1 240px;
}
.connect__port {
  flex: 0 0 120px;
}
.connect__note {
  display: flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
  opacity: 0.7;
}
</style>
