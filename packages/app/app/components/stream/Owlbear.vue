<template>
  <!-- The Owlbear side lives in the Aevum Table extension; this only says where -->
  <details class="owl">
    <summary><v-icon size="18">mdi-map-search</v-icon>{{ $t('stream.owlbear.title') }}<v-icon size="18" class="owl__fold">mdi-chevron-down</v-icon></summary>
    <ol>
      <li><v-icon size="18">mdi-account-star</v-icon><span>{{ $t('stream.owlbear.you') }}</span></li>
      <li><v-icon size="18">mdi-broadcast</v-icon><span>{{ $t('stream.owlbear.screen') }}</span></li>
    </ol>
  </details>
</template>

<style scoped>
.owl {
  padding: 8px 12px;
  background: rgba(var(--v-theme-info), 0.1);
  border-radius: 12px;
}
.owl summary {
  display: flex;
  gap: 8px;
  align-items: center;
  font-weight: 600;
  cursor: pointer;
  list-style: none;
}
.owl__fold {
  margin-left: auto;
  transition: transform 0.15s;
}
.owl[open] .owl__fold {
  transform: rotate(180deg);
}
.owl ol {
  display: grid;
  gap: 8px;
  padding: 10px 0 4px;
  list-style: none;
}
.owl li {
  display: flex;
  gap: 8px;
  font-size: 14px;
}
</style>
