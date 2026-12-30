<!-- eslint-disable vue/no-v-html -->
<template>
  <!-- A letter or page as players would hold it: the same paper on the shelf, in the side tab and on a dashboard -->
  <span class="paper" :class="{ 'paper--peek': peek, 'paper--book': pages > 1 }"><span class="paper__words" v-html="html" /></span>
</template>

<script setup lang="ts">
import { pageHtml } from '~~/types/page-words'

const props = withDefaults(defineProps<{ content: string, /** Only its beginning, all the same size */ peek?: boolean, /** More than one: a small stack */ pages?: number }>(), { pages: 1 })
const { nameOf } = useEntityNames()
/** Escaped word by word in pageHtml */
const html = computed(() => pageHtml(props.peek ? props.content.slice(0, 700) : props.content, (id, type) => nameOf(type, id)))
</script>

<style>
@font-face {
  font-family: 'Handwriting';
  font-display: swap;
  src: url('/fonts/handwriting.woff2') format('woff2');
}
</style>

<style scoped>
.paper {
  --sheet: #e6d2a6;

  position: relative;
  display: block;
  padding: 26px 26px 30px;
  font: 21px/1.4 'Handwriting', 'Segoe Script', cursive;
  color: #2c1a0c;
  text-align: left;
  overflow-wrap: anywhere;
  background: radial-gradient(circle at 86% 10%, rgba(112, 70, 22, 0.2), transparent 30%), radial-gradient(circle at 8% 84%, rgba(112, 70, 22, 0.22), transparent 34%), var(--sheet);
  border-radius: 5px;
  box-shadow: inset 0 0 34px rgba(98, 58, 16, 0.38), 0 3px 10px rgba(0, 0, 0, 0.3);
}
.paper--peek {
  height: 164px;
  padding: 16px 18px;
  font-size: 17px;
  line-height: 1.32;
}
.paper--book {
  margin: 0 8px 8px 0;
  box-shadow: inset 0 0 34px rgba(98, 58, 16, 0.38), 3px 3px 0 -1px #b99a62, 4px 4px 0 -1px #6b4d22, 7px 7px 0 -2px #cdb179, 8px 8px 0 -2px #6b4d22, 0 8px 14px rgba(0, 0, 0, 0.3);
}
.paper--peek.paper--book {
  height: 156px;
}
.paper__words {
  display: block;
}
/* The words fade out: never half a line */
.paper--peek .paper__words {
  height: 100%;
  overflow: hidden;
  mask-image: linear-gradient(#000 55%, transparent 96%);
}
.paper__words :deep(p) {
  margin: 0 0 0.7em;
}
.paper__words :deep(> :last-child) {
  margin-bottom: 0;
}
.paper__words :deep(h2) {
  margin: 0 0 0.5em;
  font-size: 1.25em;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
}
.paper__words :deep(hr) {
  width: 40%;
  margin: 0.7em auto;
  border: 0;
  border-top: 1px solid rgba(60, 34, 10, 0.55);
}
</style>
