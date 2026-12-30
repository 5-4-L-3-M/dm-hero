<template>
  <div>
    <!-- Participant tiles row (the bench is shown separately below) -->
    <div ref="tilesContainer" class="combat-tiles d-flex align-start ga-3 overflow-x-auto pb-2 mb-2 px-2">
      <template v-for="(participant, index) in participants" :key="participant.id">
        <div
          v-if="!participant.in_reserve"
          :ref="el => setTileRef(index, el)"
          class="combat-tile"
          :class="{
            'combat-tile--active': index === currentTurnIndex,
            'combat-tile--out': isOut(participant),
            'combat-tile--viewed': index === viewIndex && index !== currentTurnIndex,
          }"
          @click="onTileClick(index)"
        >
          <!-- Frame: one color segment per condition; dashed ring while concentrating -->
          <div class="combat-tile__frame" :class="{ 'combat-tile__frame--conc': !!participant.concentration }" :style="frameStyle(participant)">
            <div class="combat-tile__image">
              <v-img
                v-if="participant.entity_image"
                :src="`/uploads/${participant.entity_image}`"
                cover
                class="rounded"
              />
              <v-avatar v-else :style="avatarTone(participant)" class="who-tile w-100 h-100 rounded">
                <v-icon size="32">{{ getEntityIcon(participant) }}</v-icon>
              </v-avatar>
              <div v-if="isOut(participant)" class="combat-tile__ko-overlay rounded d-flex align-center justify-center">
                <v-icon :color="statusColor(participant)" size="30">{{ statusIcon(participant) }}</v-icon>
              </div>
              <div v-if="participant.initiative != null" class="combat-tile__initiative">
                {{ participant.initiative }}
              </div>
              <div v-else-if="!participant.kind || participant.kind === 'normal'" class="combat-tile__initiative combat-tile__initiative--missing" :title="$t('encounters.combat.needsInitiative')">?</div>
              <v-btn
                v-if="participant.entity_id"
                icon="mdi-eye"
                variant="flat"
                class="combat-tile__view combat-tile__btn"
                @click.stop="openPreview(participant)"
              />
              <v-btn
                icon="mdi-close"
                variant="flat"
                color="error"
                class="combat-tile__remove combat-tile__btn"
                @click.stop="confirmRemove(participant)"
              />
            </div>
          </div>
          <!-- Ally / enemy stripe -->
          <div class="side-bar" :style="{ background: sideColor(participant) }" />
          <div class="combat-tile__name text-body-small text-center mt-1" :title="fullName(participant)">
            {{ fullName(participant) }}
          </div>
          <div class="combat-tile__hp mt-1" :style="{ visibility: participant.max_hp > 0 ? 'visible' : 'hidden' }">
            <v-progress-linear
              :model-value="participant.max_hp > 0 ? (participant.current_hp / participant.max_hp) * 100 : 0"
              :color="hpColor(participant)"
              height="6"
              rounded
            />
            <div class="text-center" style="font-size: 10px;">
              {{ participant.current_hp }}/{{ participant.max_hp }}
              <span v-if="participant.temp_hp > 0" class="text-info">(+{{ participant.temp_hp }})</span>
            </div>
          </div>
          <!-- What's on them: icon and full name, worst first. Under the HP, so the pictures stay in line -->
          <div v-if="tileTags(participant).length" class="tile-tags">
            <span v-for="tag in tileTags(participant)" :key="tag.label" class="tile-tag" :style="{ '--tag': tone(tag.color) }">
              <v-icon size="14">{{ tag.icon }}</v-icon><span>{{ tag.label }}</span><b v-if="tag.timer">{{ tag.timer }}</b>
              <v-tooltip activator="parent" location="bottom" max-width="280">{{ tag.title }}</v-tooltip>
            </span>
          </div>
        </div>
      </template>
    </div>

    <!-- Reserve bench: people who can join mid-fight -->
    <div v-if="reserve.length" class="d-flex align-center flex-wrap ga-2 mb-3 px-2">
      <span class="text-body-medium font-weight-medium mr-1"><v-icon size="18" class="mr-1">mdi-seat-outline</v-icon>{{ $t('encounters.combat.reserve') }}</span>
      <v-chip v-for="r in reserve" :key="r.id" size="small" variant="outlined" @click="openBringIn(r)">
        <v-avatar start>
          <v-img v-if="r.entity_image" :src="`/uploads/${r.entity_image}`" />
          <v-icon v-else size="16">{{ getEntityIcon(r) }}</v-icon>
        </v-avatar>
        {{ fullName(r) }}
        <v-icon end size="16">mdi-login</v-icon>
      </v-chip>
    </div>

    <!-- Checking someone else without moving the turn -->
    <v-alert v-if="viewIndex !== currentTurnIndex && viewed" density="compact" variant="tonal" color="info" class="mb-2">
      <div class="d-flex align-center ga-2 flex-wrap">
        <span>{{ $t('encounters.combat.viewing', { name: fullName(viewed), turn: activeTurn ? fullName(activeTurn) : '—' }) }}</span>
        <v-spacer />
        <v-btn size="small" variant="text" @click="viewIndex = currentTurnIndex">{{ $t('encounters.combat.backToTurn') }}</v-btn>
        <v-btn v-if="interactive" size="small" variant="tonal" prepend-icon="mdi-swap-horizontal" @click="$emit('selectParticipant', viewIndex)">{{ $t('encounters.combat.makeTheirTurn') }}</v-btn>
      </div>
    </v-alert>

    <!-- Guided combat: step-by-step for whoever's turn it is -->
    <EncountersEncounterGuidedTurn
      v-if="guided && interactive && viewed && (!viewed.kind || viewed.kind === 'normal') && viewed.combat_status !== 'downed'"
      :p="viewed"
      :is-turn="viewIndex === currentTurnIndex"
      :participants="participants"
      :encounter-id="encounterId"
      @update="u => emit('updateParticipant', viewed!.id, u)"
      @patch="(id, u) => emit('updateParticipant', id, u)"
      @damage="(id, n) => applyDamageTo(id, n)"
      @heal="(id, n) => applyHealTo(id, n)"
      @end-turn="emit('endTurn')"
    />

    <!-- The World Turn / Lair turn: nothing to track, just a reminder -->
    <v-card v-if="viewed && viewed.kind && viewed.kind !== 'normal'" variant="outlined" class="mb-3">
      <v-card-text class="d-flex align-center ga-3">
        <v-icon size="40">{{ getEntityIcon(viewed) }}</v-icon>
        <div class="flex-grow-1">
          <div class="text-headline-small">{{ viewed.display_name }}</div>
          <div class="text-body-medium text-medium-emphasis">
            {{ viewed.kind === 'world' ? $t('encounters.combat.worldTurnHint') : $t('encounters.combat.lairHint') }}
          </div>
        </div>
      </v-card-text>
      <v-card-text class="pt-0">
        <v-textarea
          :model-value="viewed.notes || ''"
          :label="$t('encounters.notes')"
          density="compact"
          variant="outlined"
          hide-details
          rows="2"
          auto-grow
          @blur="onNotesBlur"
        />
      </v-card-text>
    </v-card>

    <!-- Participant detail panel (whose turn it is, or whoever you clicked) -->
    <v-card v-else-if="viewed" variant="outlined" class="mb-3">
      <v-card-text>
        <div class="turn-layout">
          <div class="turn-left">
            <!-- Who it is; side and status are one button each -->
            <div class="d-flex align-center ga-3 mb-3">
              <v-avatar :style="avatarTone(viewed)" class="who-tile" size="60">
                <v-img v-if="viewed.entity_image" :src="`/uploads/${viewed.entity_image}`" cover />
                <v-icon v-else size="32">{{ getEntityIcon(viewed) }}</v-icon>
              </v-avatar>
              <div class="flex-grow-1 min-w-0">
                <div class="who-name">{{ fullName(viewed) }}</div>
                <div class="d-flex ga-2 flex-wrap mt-1">
                  <v-menu>
                    <template #activator="{ props: menu }">
                      <button v-bind="menu" type="button" class="bare pick" :style="{ '--c': SIDE_COLORS[sideOf(viewed) ?? 'neutral'] }">
                        <i />{{ $t(`encounters.combat.side.${sideOf(viewed) ?? 'unset'}`) }}<v-icon size="17">mdi-menu-down</v-icon>
                      </button>
                    </template>
                    <v-list density="compact">
                      <v-list-item v-for="s in SIDES" :key="s" :title="$t(`encounters.combat.side.${s}`)" :active="sideOf(viewed) === s" @click="setSide(viewed, s)"><template #prepend><i class="side-dot" :style="{ background: SIDE_COLORS[s] }" /></template></v-list-item>
                    </v-list>
                  </v-menu>
                  <v-menu>
                    <template #activator="{ props: menu }">
                      <button v-bind="menu" type="button" class="bare pick" :style="{ '--c': `rgb(var(--v-theme-${STATUS_COLORS[viewed.combat_status || 'active']}))` }">
                        <v-icon size="16">{{ STATUS_ICONS[viewed.combat_status || 'active'] }}</v-icon>{{ $t(`encounters.combat.status.${viewed.combat_status || 'active'}`) }}<v-icon size="17">mdi-menu-down</v-icon>
                      </button>
                    </template>
                    <v-list density="compact">
                      <v-list-item v-for="s in COMBAT_STATUSES" :key="s" :prepend-icon="STATUS_ICONS[s]" :title="$t(`encounters.combat.status.${s}`)" :active="(viewed.combat_status || 'active') === s" @click="setStatus(viewed, s)" />
                    </v-list>
                  </v-menu>
                  <!-- Down and out: what's in their pockets -->
                  <v-menu v-if="canLoot(viewed)" v-model="looting" :close-on-content-click="false" location="bottom start" width="520" max-width="94vw">
                    <template #activator="{ props: menu }">
                      <button v-bind="menu" type="button" class="bare pick" :style="{ '--c': '#c9a45a' }"><v-icon size="16">mdi-sack</v-icon>{{ $t('loot.title') }}</button>
                    </template>
                    <v-card border elevation="8" class="overflow-y-auto"><PlayersLootCard :key="viewed.id" :from="viewed.entity_id" :title="$t('loot.open', { name: fullName(viewed) })" :copy="participants.filter(p => p.entity_id && p.entity_id === viewed!.entity_id).length > 1" @close="looting = false" /></v-card>
                  </v-menu>
                </div>
              </div>
              <v-menu v-if="!(viewed.boss || viewed.statblock?.legendary?.length)">
                <template #activator="{ props: menu }"><v-btn v-bind="menu" icon="mdi-dots-horizontal" size="small" variant="text" :aria-label="$t('common.moreActions')" /></template>
                <v-list density="compact"><v-list-item prepend-icon="mdi-crown" :title="$t('encounters.boss.makeBoss')" @click="makeBoss(viewed)" /></v-list>
              </v-menu>
            </div>

            <!-- Death saves while downed -->
            <v-sheet v-if="viewed.combat_status === 'downed'" rounded border class="pa-3 mb-3 death-saves">
              <div class="d-flex align-center mb-2">
                <v-icon color="error" class="mr-2">mdi-heart-broken</v-icon>
                <span class="text-body-large font-weight-medium">{{ $t('encounters.combat.deathSaves') }}</span>
              </div>
              <div class="d-flex align-center ga-4 mb-2 flex-wrap">
                <div class="d-flex align-center ga-1">
                  <span class="text-body-medium mr-1">{{ $t('encounters.combat.successes') }}</span>
                  <v-icon v-for="n in 3" :key="`s${n}`" :color="(saves(viewed).successes >= n) ? 'success' : 'grey'">
                    {{ saves(viewed).successes >= n ? 'mdi-checkbox-marked-circle' : 'mdi-checkbox-blank-circle-outline' }}
                  </v-icon>
                </div>
                <div class="d-flex align-center ga-1">
                  <span class="text-body-medium mr-1">{{ $t('encounters.combat.failures') }}</span>
                  <v-icon v-for="n in 3" :key="`f${n}`" :color="(saves(viewed).failures >= n) ? 'error' : 'grey'">
                    {{ saves(viewed).failures >= n ? 'mdi-close-circle' : 'mdi-checkbox-blank-circle-outline' }}
                  </v-icon>
                </div>
              </div>
              <div class="d-flex ga-2 flex-wrap">
                <v-btn size="small" color="success" variant="tonal" @click="deathSave(viewed, 1, 0)">{{ $t('encounters.combat.saveSuccess') }}</v-btn>
                <v-btn size="small" color="error" variant="tonal" @click="deathSave(viewed, 0, 1)">{{ $t('encounters.combat.saveFail') }}</v-btn>
                <v-btn size="small" color="success" variant="text" @click="nat20(viewed)">{{ $t('encounters.combat.nat20') }}</v-btn>
                <v-btn size="small" color="error" variant="text" @click="deathSave(viewed, 0, 2)">{{ $t('encounters.combat.nat1') }}</v-btn>
              </div>
            </v-sheet>

            <!-- HP: type over it, or type an amount and hit or heal -->
            <div class="hp">
              <div class="hp__now">
                <v-icon size="24" :color="liveHpColor">mdi-heart</v-icon>
                <input v-model.number="liveCurrentHp" type="number" class="bare" :aria-label="$t('encounters.hp')" :style="{ width: `${String(liveCurrentHp).length + 1}ch` }" />
                <span>/</span>
                <input v-model.number="liveMaxHp" type="number" class="bare hp__max" aria-label="Max" :style="{ width: `${String(liveMaxHp).length + 1.5}ch` }" />
                <small v-if="viewed.temp_hp > 0" class="text-info">+{{ viewed.temp_hp }} {{ $t('encounters.tempHp') }}</small>
              </div>
              <div class="hp__change">
                <input v-model.number="hpAmount" type="number" min="0" class="bare" placeholder="0" :aria-label="$t('encounters.damage')" @keydown.enter="onDamage" />
                <v-btn color="error" variant="flat" prepend-icon="mdi-sword" :disabled="!hpAmount" @click="onDamage">{{ $t('encounters.damage') }}</v-btn>
                <v-btn color="success" variant="flat" prepend-icon="mdi-heart" :disabled="!hpAmount" @click="onHeal">{{ $t('encounters.heal') }}</v-btn>
              </div>
              <v-progress-linear :model-value="liveHpPct" :color="liveHpColor" height="8" rounded class="hp__bar" />
            </div>

            <!-- Only what's on them; the button has all the rest -->
            <div class="on-them">
              <v-chip v-if="viewed.concentration" color="magic" variant="flat" prepend-icon="mdi-head-flash" closable @click:close="endConcentration(viewed)">
                {{ $t('encounters.combat.concentratingOn', { spell: viewed.concentration }) }}
                <v-tooltip v-if="keptUpBy(viewed).length" activator="parent" location="top">{{ $t('encounters.combat.keepingUp', { list: keptUpBy(viewed).join(', ') }) }}</v-tooltip>
              </v-chip>
              <v-menu v-for="c in participantConditions(viewed)" :key="c.def.key" :close-on-content-click="false">
                <template #activator="{ props: mp }">
                  <v-chip v-bind="mp" variant="flat" :color="c.def.color" :prepend-icon="c.def.icon" closable :title="c.def.rule" @click:close="removeEffect(viewed, c.effect.id)">
                    {{ c.def.name }}<span v-if="timerText(c.effect)" class="ml-1">({{ timerText(c.effect) }})</span>
                  </v-chip>
                </template>
                <EncountersEncounterEffectMenu :effect="c.effect" :rule="c.def.rule" @update="u => updateEffect(viewed!, c.effect.id, u)" @remove="removeEffect(viewed!, c.effect.id)" />
              </v-menu>
              <v-menu v-for="effect in otherEffects" :key="effect.id" :close-on-content-click="false">
                <template #activator="{ props: mp }">
                  <v-chip v-bind="mp" :color="effect.source_participant_id ? 'magic' : 'charge'" variant="flat" :prepend-icon="effect.icon || effectIcon(effect)" closable @click:close="removeEffect(viewed, effect.id)">
                    {{ effect.name }}<span v-if="timerText(effect)" class="ml-1">({{ timerText(effect) }})</span>
                  </v-chip>
                </template>
                <EncountersEncounterEffectMenu :effect="effect" :source-name="sourceName(effect)" @update="u => updateEffect(viewed!, effect.id, u)" @remove="removeEffect(viewed!, effect.id)" />
              </v-menu>

              <v-menu v-model="addingEffect" :close-on-content-click="false" location="bottom start">
                <template #activator="{ props: menu }">
                  <button v-bind="menu" type="button" class="bare on-them__add"><v-icon size="18">mdi-plus</v-icon>{{ $t('encounters.combat.addCondition') }}</button>
                </template>
                <v-card width="430" class="pa-3" border elevation="8">
                  <div class="conds">
                    <button v-for="c in CONDITIONS.filter(x => !x.hidden)" :key="c.key" type="button" class="bare cond" :class="{ 'cond--on': conditionEffect(viewed, c.key) }" :style="{ '--c': tone(c.color) }" :aria-pressed="!!conditionEffect(viewed, c.key)" @click="toggleCondition(viewed, c)">
                      <v-icon size="19">{{ c.icon }}</v-icon>{{ c.name }}
                      <v-tooltip activator="parent" location="top" max-width="280">{{ c.rule }}</v-tooltip>
                    </button>
                    <button v-if="!viewed.concentration" type="button" class="bare cond" :style="{ '--c': tone(CONCENTRATION_COLOR) }" @click="addingEffect = false; openConcentration(viewed)"><v-icon size="19">mdi-head-flash</v-icon>{{ $t('encounters.combat.startConcentrating') }}</button>
                  </div>
                  <!-- Something of your own -->
                  <div class="d-flex align-center ga-2 mt-3 flex-wrap">
                    <v-text-field v-model="newEffectName" :label="$t('encounters.effectName')" density="compact" variant="outlined" hide-details style="min-width: 150px;" @keydown.enter="onAddEffect" />
                    <v-select v-model="newEffectDuration" :items="durationTypes" density="compact" variant="outlined" hide-details style="max-width: 140px;" />
                    <v-text-field v-if="newEffectDuration === 'rounds'" v-model.number="newEffectRounds" type="number" :label="$t('encounters.rounds')" density="compact" variant="outlined" hide-details min="1" style="max-width: 80px;" />
                    <v-select v-if="concentrators.length" v-model="newEffectSource" :items="concentrators" :label="$t('encounters.combat.keptUpBy')" clearable density="compact" variant="outlined" hide-details style="min-width: 190px;" />
                    <v-btn icon="mdi-check" size="small" color="primary" variant="tonal" :disabled="!newEffectName.trim()" :aria-label="$t('encounters.addEffect')" @click="onAddEffect" />
                  </div>
                </v-card>
              </v-menu>
            </div>

            <!-- Boss tools -->
            <EncountersEncounterBossPanel
              v-if="viewed.boss || viewed.statblock?.legendary?.length"
              class="mb-3"
              :participant="viewed"
              :has-lair="hasLair"
              @update="b => emit('updateParticipant', viewed!.id, { boss: b })"
              @toggle-lair="onToggleLair"
            />

            <!-- Notes -->
            <v-textarea
              :model-value="viewed.notes || ''"
              :label="$t('encounters.notes')"
              density="compact"
              variant="outlined"
              hide-details
              rows="1"
              auto-grow
              @blur="onNotesBlur"
            />
          </div>

          <!-- Their stat block: attacks and checks roll on click -->
          <div class="turn-right">
            <StatblockView v-if="viewed.statblock" :key="viewed.id" :block="viewed.statblock" in-fight />
            <div v-else class="text-center text-medium-emphasis py-8">
              <v-icon size="36">mdi-clipboard-text-outline</v-icon>
              <div class="text-body-medium mt-2">{{ $t('encounters.noStatblock') }}</div>
              <v-btn v-if="viewed.entity_id" size="small" variant="tonal" class="mt-2" prepend-icon="mdi-eye" @click="openPreview(viewed)">{{ $t('encounters.openToAdd') }}</v-btn>
            </div>
          </div>
        </div>
      </v-card-text>
    </v-card>

    <!-- Remove confirmation dialog -->
    <v-dialog v-model="showRemoveDialog" max-width="400">
      <v-card>
        <v-card-title>{{ $t('encounters.removeParticipant') }}</v-card-title>
        <v-card-text>
          {{ $t('encounters.removeParticipantConfirm', { name: removeTarget?.display_name }) }}
        </v-card-text>
        <v-card-actions>
          <v-btn v-if="removeTarget && (!removeTarget.kind || removeTarget.kind === 'normal')" variant="text" prepend-icon="mdi-seat-outline" @click="benchTarget">{{ $t('encounters.combat.toReserve') }}</v-btn>
          <v-spacer />
          <v-btn variant="text" @click="showRemoveDialog = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="error" variant="flat" @click="doRemove">{{ $t('encounters.removeParticipant') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Concentration check after damage -->
    <v-dialog v-model="concCheck.open" max-width="420" persistent>
      <v-card v-if="concCheck.p">
        <v-card-title class="d-flex align-center">
          <v-icon color="magic" class="mr-2">mdi-head-flash</v-icon>
          {{ $t('encounters.combat.concCheckTitle') }}
        </v-card-title>
        <v-card-text>
          <div class="text-body-large mb-2">
            {{ $t('encounters.combat.concCheckText', { name: fullName(concCheck.p), spell: concCheck.p.concentration, dc: concCheck.dc }) }}
          </div>
          <div v-if="conSave(concCheck.p)" class="text-body-medium text-medium-emphasis">{{ $t('encounters.combat.conSave', { bonus: conSave(concCheck.p) }) }}</div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="error" variant="tonal" @click="concResult(false)">{{ $t('encounters.combat.failed') }}</v-btn>
          <v-btn color="success" variant="flat" @click="concResult(true)">{{ $t('encounters.combat.passed') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Start concentrating (warns that it ends the old one) -->
    <v-dialog v-model="concStart.open" max-width="420">
      <v-card v-if="concStart.p">
        <v-card-title>{{ $t('encounters.combat.startConcentrating') }}</v-card-title>
        <v-card-text>
          <v-text-field v-model="concStart.spell" :label="$t('encounters.combat.spellName')" variant="outlined" density="compact" autofocus hide-details @keydown.enter="confirmConcentration" />
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="concStart.open = false">{{ $t('common.cancel') }}</v-btn>
          <v-btn color="magic" variant="flat" :disabled="!concStart.spell.trim()" @click="confirmConcentration">{{ $t('common.ok') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Damage while downed: failed death saves -->
    <v-dialog v-model="downedHit.open" max-width="400">
      <v-card v-if="downedHit.p">
        <v-card-title>{{ $t('encounters.combat.downedHitTitle') }}</v-card-title>
        <v-card-text>{{ $t('encounters.combat.downedHitText', { name: fullName(downedHit.p) }) }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="error" variant="tonal" @click="downedHitResult(1)">{{ $t('encounters.combat.oneFailure') }}</v-btn>
          <v-btn color="error" variant="flat" @click="downedHitResult(2)">{{ $t('encounters.combat.twoFailures') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Bring someone in from the bench -->
    <v-dialog v-model="bringIn.open" max-width="380">
      <v-card v-if="bringIn.p">
        <v-card-title>{{ $t('encounters.combat.bringIn', { name: fullName(bringIn.p) }) }}</v-card-title>
        <v-card-text>
          <v-text-field
            v-model.number="bringIn.initiative"
            type="number"
            :label="$t('encounters.initiative')"
            :hint="$t('encounters.combat.initiativeLater')"
            persistent-hint
            variant="outlined"
            density="compact"
            autofocus
            @keydown.enter="confirmBringIn"
          />
        </v-card-text>
        <v-card-actions>
          <v-btn variant="text" color="error" @click="removeFromBench">{{ $t('encounters.removeParticipant') }}</v-btn>
          <v-spacer />
          <v-btn color="primary" variant="flat" @click="confirmBringIn">{{ $t('encounters.combat.join') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- What ended when concentration broke -->
    <v-snackbar v-model="endedSnack.show" color="magic" timeout="5000" location="top">
      {{ endedSnack.text }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { COMBAT_STATUSES, SIDE_COLORS, sideOf, type CombatSide, type BossState, type CombatStatus, type DeathSaves, type EncounterEffect, type EncounterParticipant } from '~~/types/encounter'
import { CONDITIONS, CONCENTRATION_COLOR, EFFECT_COLOR, conditionFor, conditionRank, isConcentrationEffect, type ConditionDef } from '~~/types/combat-conditions'
import { ENTITY_COLORS } from '~/utils/entityColors'

const { t } = useI18n()
const tone = useThemeTone()
const encounterStore = useEncounterStore()

const props = withDefaults(defineProps<{
  participants: EncounterParticipant[]
  currentTurnIndex: number
  encounterId: number
  /** false for a finished fight */
  interactive?: boolean
  /** Guided combat: step-by-step turns */
  guided?: boolean
}>(), { interactive: true, guided: false })

const emit = defineEmits<{
  selectParticipant: [index: number]
  updateParticipant: [participantId: number, updates: Partial<EncounterParticipant>]
  removeParticipant: [participantId: number]
  endTurn: []
}>()

const SIDES: CombatSide[] = ['ally', 'enemy', 'neutral']
function sideColor(p: EncounterParticipant) {
  const s = sideOf(p)
  return s ? SIDE_COLORS[s] : 'transparent'
}
function setSide(p: EncounterParticipant, s: CombatSide) {
  // Clicking the lit one again clears it back to the default
  emit('updateParticipant', p.id, { side: p.side === s ? null : s })
}

const STATUS_COLORS: Record<CombatStatus, string> = { active: 'success', downed: 'error', stable: 'warning', dead: 'grey', absent: 'blue-grey' }
const STATUS_ICONS: Record<CombatStatus, string> = {
  active: 'mdi-sword',
  downed: 'mdi-heart-broken',
  stable: 'mdi-bed',
  dead: 'mdi-skull',
  absent: 'mdi-account-off',
}

const hpAmount = ref<number | undefined>()
const addingEffect = ref(false)
const openEntry = useOpenEntry()
const newEffectName = ref('')
const newEffectDuration = ref('infinite')
const newEffectRounds = ref(1)
const newEffectSource = ref<number | null>(null)
const showRemoveDialog = ref(false)
const removeTarget = ref<EncounterParticipant | null>(null)

const durationTypes = computed(() => [
  { title: t('encounters.durationInfinite'), value: 'infinite' },
  { title: t('encounters.durationRounds'), value: 'rounds' },
  { title: t('encounters.durationConcentration'), value: 'concentration' },
])
const tileRefs = new Map<number, HTMLElement>()

// Whose turn it is vs. who you're looking at: clicking a tile only looks
const viewIndex = ref(props.currentTurnIndex)
watch(() => props.currentTurnIndex, (i) => {
  viewIndex.value = i
})
const activeTurn = computed(() => props.participants[props.currentTurnIndex] ?? null)
const viewed = computed(() => props.participants[viewIndex.value] ?? activeTurn.value ?? null)
const reserve = computed(() => props.participants.filter(p => p.in_reserve))
const hasLair = computed(() => props.participants.some(p => p.kind === 'lair'))
const concentrators = computed(() => props.participants
  .filter(p => p.concentration)
  .map(p => ({ title: `${fullName(p)}: ${p.concentration}`, value: p.id })))

function onTileClick(index: number) {
  viewIndex.value = index
}

// Live HP tracking for progress bar
const liveCurrentHp = ref(0)
const liveMaxHp = ref(0)

watch(viewed, (p, old) => {
  liveCurrentHp.value = p?.current_hp ?? 0
  liveMaxHp.value = p?.max_hp ?? 0
  if (p?.id !== old?.id) {
    // Effects added on someone's turn are usually from their concentration
    newEffectSource.value = activeTurn.value?.concentration ? activeTurn.value.id : null
  }
}, { immediate: true })

const liveHpPct = computed(() => liveMaxHp.value > 0 ? (liveCurrentHp.value / liveMaxHp.value) * 100 : 0)
const liveHpColor = computed(() => {
  if (liveMaxHp.value === 0) return 'grey'
  const pct = liveCurrentHp.value / liveMaxHp.value
  if (pct > 0.5) return 'success'
  if (pct > 0.25) return 'warning'
  return 'error'
})

function setTileRef(index: number, el: unknown) {
  if (el instanceof HTMLElement) {
    tileRefs.set(index, el)
  }
}

// Scroll active tile into view on turn change
watch(() => props.currentTurnIndex, () => {
  scrollActiveTile()
}, { immediate: true })

function scrollActiveTile() {
  nextTick(() => {
    const el = tileRefs.get(props.currentTurnIndex)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  })
}

function fullName(p: EncounterParticipant): string {
  return p.duplicate_index > 0 ? `${p.display_name} #${p.duplicate_index + 1}` : p.display_name
}
const fmtSigned = (n: number) => (n >= 0 ? `+${n}` : String(n))

function isOut(p: EncounterParticipant) {
  return (p.combat_status ?? 'active') !== 'active'
}
/** Anyone beaten who isn't one of the champions */
const canLoot = (p: EncounterParticipant) => isOut(p) && p.combat_status !== 'absent' && p.entity_type !== 'Player' && (!p.kind || p.kind === 'normal')
const looting = ref(false)
watch(() => props.participants[viewIndex.value]?.id, () => (looting.value = false))
function statusIcon(p: EncounterParticipant) {
  return STATUS_ICONS[p.combat_status ?? 'active']
}
function statusColor(p: EncounterParticipant) {
  return p.combat_status === 'downed' ? 'error' : p.combat_status === 'stable' ? 'warning' : p.combat_status === 'dead' ? 'grey-lighten-1' : 'white'
}

function hpColor(p: EncounterParticipant): string {
  if (p.max_hp === 0) return 'grey'
  const pct = p.current_hp / p.max_hp
  if (pct > 0.5) return 'success'
  if (pct > 0.25) return 'warning'
  return 'error'
}

// ---- Conditions, frames, tags ----

interface Tag { label: string, icon: string, color: string, timer: string, title: string }

/** Worst first */
function participantConditions(p: EncounterParticipant): Array<{ def: ConditionDef, effect: EncounterEffect }> {
  return (p.effects ?? []).flatMap((e) => {
    const def = conditionFor(e.name)
    return def ? [{ def, effect: e }] : []
  }).sort((a, b) => conditionRank(a.def.key) - conditionRank(b.def.key))
}

function tileTags(p: EncounterParticipant): Tag[] {
  const tags: Tag[] = participantConditions(p).map(({ def, effect }) => ({ label: def.name, icon: def.icon, color: def.color, timer: timerText(effect), title: def.rule }))
  if (p.form) tags.unshift({ label: p.form.name, icon: 'mdi-paw', color: '#a08b76', timer: '', title: t('forms.title') })
  for (const e of (p.effects ?? []).filter(e => !conditionFor(e.name) && !isConcentrationEffect(e.name))) {
    tags.push({ label: e.name, icon: e.icon || effectIcon(e), color: e.source_participant_id ? CONCENTRATION_COLOR : EFFECT_COLOR, timer: timerText(e), title: e.note || e.name })
  }
  if (p.concentration) tags.push({ label: p.concentration, icon: 'mdi-head-cog-outline', color: CONCENTRATION_COLOR, timer: '', title: t('encounters.combat.concentratingOn', { spell: p.concentration }) })
  return tags
}

function frameStyle(p: EncounterParticipant): Record<string, string> {
  if (p.combat_status === 'downed') return { background: '#E53935' }
  const colors = participantConditions(p).map(c => c.def.color)
  if (!colors.length) return {}
  if (colors.length === 1) return { background: colors[0]! }
  const step = 360 / colors.length
  const stops = colors.map((c, i) => `${c} ${i * step}deg ${(i + 1) * step}deg`).join(', ')
  return { background: `conic-gradient(${stops})` }
}

function timerText(e: EncounterEffect): string {
  if (e.duration_type !== 'rounds' || e.remaining_rounds == null) return ''
  return e.paused ? `${e.remaining_rounds}⏸` : `${e.remaining_rounds}`
}

function conditionEffect(p: EncounterParticipant, key: string): EncounterEffect | undefined {
  return participantConditions(p).find(c => c.def.key === key)?.effect
}

const otherEffects = computed(() => (viewed.value?.effects ?? []).filter(e => !conditionFor(e.name) && !isConcentrationEffect(e.name)))

async function addCondition(p: EncounterParticipant, c: ConditionDef) {
  await encounterStore.addEffect(props.encounterId, p.id, {
    name: c.name,
    icon: c.icon,
    duration_type: 'infinite',
    duration_rounds: null,
    source_participant_id: activeTurn.value?.concentration && activeTurn.value.id !== p.id ? activeTurn.value.id : null,
  })
}

/** The lit one again: it's over */
function toggleCondition(p: EncounterParticipant, c: ConditionDef) {
  const on = conditionEffect(p, c.key)
  return on ? removeEffect(p, on.id) : addCondition(p, c)
}

async function updateEffect(p: EncounterParticipant, effectId: number, updates: Partial<EncounterEffect>) {
  await encounterStore.updateEffect(props.encounterId, p.id, effectId, updates)
}
async function removeEffect(p: EncounterParticipant, effectId: number) {
  await encounterStore.removeEffect(props.encounterId, p.id, effectId)
}

function sourceName(e: EncounterEffect): string | null {
  if (!e.source_participant_id) return null
  const s = props.participants.find(p => p.id === e.source_participant_id)
  return s ? fullName(s) : null
}

function keptUpBy(p: EncounterParticipant): string[] {
  return props.participants.flatMap(o => (o.effects ?? []).filter(e => e.source_participant_id === p.id).map(e => `${e.name} (${fullName(o)})`))
}

// ---- Concentration ----

const concStart = reactive({ open: false, p: null as EncounterParticipant | null, spell: '' })
const concCheck = reactive({ open: false, p: null as EncounterParticipant | null, dc: 10 })
const endedSnack = reactive({ show: false, text: '' })

function openConcentration(p: EncounterParticipant) {
  concStart.p = p
  concStart.spell = ''
  concStart.open = true
}
async function confirmConcentration() {
  const p = concStart.p
  if (!p || !concStart.spell.trim()) return
  // A new concentration spell ends the old one (and everything it kept up)
  const ended = await encounterStore.setConcentration(p.id, concStart.spell.trim())
  concStart.open = false
  showEnded(ended)
}
async function endConcentration(p: EncounterParticipant) {
  showEnded(await encounterStore.setConcentration(p.id, null))
}
function showEnded(ended: string[]) {
  if (!ended.length) return
  endedSnack.text = t('encounters.combat.effectsEnded', { list: ended.join(', ') })
  endedSnack.show = true
}
async function concResult(passed: boolean) {
  const p = concCheck.p
  concCheck.open = false
  if (!p || passed) return
  showEnded(await encounterStore.setConcentration(p.id, null))
}
function conSave(p: EncounterParticipant): string | null {
  const m = p.statblock?.saves?.match(/Con\s*([+-]\d+)/i)
  if (m) return m[1]!
  const con = p.statblock?.con
  return con != null ? fmtSigned(Math.floor((con - 10) / 2)) : null
}

// ---- Damage, healing, downed ----

const downedHit = reactive({ open: false, p: null as EncounterParticipant | null })

function saves(p: EncounterParticipant): DeathSaves {
  return p.death_saves ?? { successes: 0, failures: 0 }
}

async function onDamage() {
  if (!hpAmount.value || !viewed.value) return
  const dmg = hpAmount.value
  hpAmount.value = undefined
  await applyDamage(viewed.value, dmg)
}

function applyDamageTo(id: number, dmg: number) {
  const p = props.participants.find(x => x.id === id)
  if (p) applyDamage(p, dmg)
}
function applyHealTo(id: number, n: number) {
  const p = props.participants.find(x => x.id === id)
  if (p) applyHeal(p, n)
}

async function applyDamage(p: EncounterParticipant, dmg: number) {
  // Hit while already down: failed death saves instead
  if (p.combat_status === 'downed' || p.combat_status === 'stable') {
    downedHit.p = p
    downedHit.open = true
    return
  }

  let remaining = dmg
  let newTempHp = p.temp_hp
  if (newTempHp > 0) {
    const absorbed = Math.min(newTempHp, remaining)
    newTempHp -= absorbed
    remaining -= absorbed
  }
  const newCurrentHp = Math.max(0, p.current_hp - remaining)
  const updates: Partial<EncounterParticipant> = { current_hp: newCurrentHp, temp_hp: newTempHp }
  // The form takes the hit: what's left goes on to the HP they turn back with
  const back = newCurrentHp === 0 && !!p.form?.falls_back
  if (back) updates.over = Math.max(0, remaining - p.current_hp)
  if (newCurrentHp === 0 && p.max_hp > 0 && !back) {
    // Library monsters just die; players and NPCs go down and roll death saves
    updates.combat_status = p.entity_type === 'Monster' ? 'dead' : 'downed'
    updates.death_saves = { successes: 0, failures: 0 }
  }
  emit('updateParticipant', p.id, updates)
  if (p.id === viewed.value?.id && !back) liveCurrentHp.value = newCurrentHp

  if (p.concentration) {
    if (newCurrentHp === 0 && !back) {
      showEnded(await encounterStore.setConcentration(p.id, null))
    }
    else {
      concCheck.p = p
      concCheck.dc = Math.max(10, Math.floor(dmg / 2))
      concCheck.open = true
    }
  }
}

function onHeal() {
  if (!hpAmount.value || !viewed.value) return
  applyHeal(viewed.value, hpAmount.value)
  hpAmount.value = undefined
}

function applyHeal(p: EncounterParticipant, n: number) {
  const newHp = Math.min(p.max_hp || Infinity, p.current_hp + n)
  const updates: Partial<EncounterParticipant> = { current_hp: newHp }
  if (p.combat_status === 'downed' || p.combat_status === 'stable') {
    updates.combat_status = 'active'
    updates.death_saves = null
  }
  emit('updateParticipant', p.id, updates)
  if (p.id === viewed.value?.id) liveCurrentHp.value = newHp
}

function setStatus(p: EncounterParticipant, status: CombatStatus) {
  const updates: Partial<EncounterParticipant> = { combat_status: status }
  if (status === 'downed') updates.death_saves = { successes: 0, failures: 0 }
  if (status === 'active') updates.death_saves = null
  emit('updateParticipant', p.id, updates)
}

function deathSave(p: EncounterParticipant, successes: number, failures: number) {
  const s = saves(p)
  const next = { successes: Math.min(3, s.successes + successes), failures: Math.min(3, s.failures + failures) }
  const updates: Partial<EncounterParticipant> = { death_saves: next }
  if (next.failures >= 3) updates.combat_status = 'dead'
  else if (next.successes >= 3) updates.combat_status = 'stable'
  emit('updateParticipant', p.id, updates)
}
function nat20(p: EncounterParticipant) {
  emit('updateParticipant', p.id, { combat_status: 'active', death_saves: null, current_hp: Math.max(1, p.current_hp) })
}
function downedHitResult(n: number) {
  const p = downedHit.p
  downedHit.open = false
  if (!p) return
  if (p.combat_status === 'stable') {
    // Stable creatures that get hit start rolling again
    const next = { successes: 0, failures: Math.min(3, n) }
    emit('updateParticipant', p.id, { combat_status: next.failures >= 3 ? 'dead' : 'downed', death_saves: next })
    return
  }
  deathSave(p, 0, n)
}

// Into a form or out of one: another bar
watch(() => [viewed.value?.id, viewed.value?.form?.id].join(), () => {
  liveCurrentHp.value = viewed.value?.current_hp ?? 0
  liveMaxHp.value = viewed.value?.max_hp ?? 0
})

// Debounced save for HP fields — saves on every change, not just blur
let hpSaveTimer: ReturnType<typeof setTimeout> | null = null

watch(liveCurrentHp, (val) => {
  if (!viewed.value || val === viewed.value.current_hp) return
  if (hpSaveTimer) clearTimeout(hpSaveTimer)
  hpSaveTimer = setTimeout(() => {
    if (!viewed.value) return
    emit('updateParticipant', viewed.value.id, { current_hp: val || 0 })
  }, 300)
})

watch(liveMaxHp, (val) => {
  if (!viewed.value || val === viewed.value.max_hp) return
  if (hpSaveTimer) clearTimeout(hpSaveTimer)
  hpSaveTimer = setTimeout(() => {
    if (!viewed.value) return
    const updates: Partial<EncounterParticipant> = { max_hp: val || 0 }
    if (viewed.value.current_hp > (val || 0)) {
      updates.current_hp = val || 0
      liveCurrentHp.value = val || 0
    }
    emit('updateParticipant', viewed.value.id, updates)
  }, 300)
})

function onNotesBlur(event: FocusEvent) {
  if (!viewed.value) return
  const val = (event.target as HTMLTextAreaElement)?.value || ''
  if (val !== (viewed.value.notes || '')) {
    emit('updateParticipant', viewed.value.id, { notes: val || null })
  }
}

async function onAddEffect() {
  if (!newEffectName.value.trim() || !viewed.value) return
  await encounterStore.addEffect(props.encounterId, viewed.value.id, {
    name: newEffectName.value.trim(),
    duration_type: newEffectDuration.value,
    duration_rounds: newEffectDuration.value === 'rounds' ? newEffectRounds.value : null,
    source_participant_id: newEffectSource.value,
  })
  newEffectName.value = ''
  newEffectDuration.value = 'infinite'
  newEffectRounds.value = 1
  addingEffect.value = false
}

function effectIcon(e: EncounterEffect): string {
  if (e.source_participant_id || e.duration_type === 'concentration') return 'mdi-head-flash'
  if (e.duration_type === 'rounds') return 'mdi-timer-sand'
  return 'mdi-star-four-points'
}

// ---- Boss ----

function makeBoss(p: EncounterParticipant) {
  const legendaryText = (p.statblock?.legendary ?? []).map(f => `${f.name} ${f.text}`).join(' ')
  const traitText = (p.statblock?.traits ?? []).map(f => `${f.name} ${f.text}`).join(' ')
  const actions = Number(legendaryText.match(/(\d+)\s+legendary actions/i)?.[1] ?? (p.statblock?.legendary?.length ? 3 : 0))
  const resist = Number(traitText.match(/Legendary Resistance\s*\((\d+)\s*\/\s*Day\)/i)?.[1] ?? 0)
  const boss: BossState = { actions_max: actions, actions_used: 0, resist_max: resist, resist_used: 0, lair: false, phases: [], phase: 0 }
  emit('updateParticipant', p.id, { boss })
}

async function onToggleLair(on: boolean) {
  if (on && !hasLair.value) {
    await encounterStore.addSpecialTurn(props.encounterId, 'lair')
    await encounterStore.sortByInitiative()
  }
  else if (!on) {
    const lair = props.participants.find(p => p.kind === 'lair')
    if (lair) emit('removeParticipant', lair.id)
  }
}

// ---- Bench ----

const bringIn = reactive({ open: false, p: null as EncounterParticipant | null, initiative: undefined as number | undefined })
function openBringIn(p: EncounterParticipant) {
  bringIn.p = p
  bringIn.initiative = p.initiative ?? undefined
  bringIn.open = true
}
async function confirmBringIn() {
  if (!bringIn.p) return
  const ini = typeof bringIn.initiative === 'number' && !Number.isNaN(bringIn.initiative) ? bringIn.initiative : null
  await encounterStore.setReserve(bringIn.p.id, false, ini)
  bringIn.open = false
}
function removeFromBench() {
  if (bringIn.p) emit('removeParticipant', bringIn.p.id)
  bringIn.open = false
}

function confirmRemove(participant: EncounterParticipant) {
  removeTarget.value = participant
  showRemoveDialog.value = true
}

async function benchTarget() {
  if (removeTarget.value) await encounterStore.setReserve(removeTarget.value.id, true)
  showRemoveDialog.value = false
  removeTarget.value = null
}

function doRemove() {
  if (removeTarget.value) {
    emit('removeParticipant', removeTarget.value.id)
  }
  showRemoveDialog.value = false
  removeTarget.value = null
}

function openPreview(participant: EncounterParticipant) {
  openEntry(participant.entity_type, participant.entity_id, participant.display_name)
}

function getEntityIcon(p: EncounterParticipant): string {
  if (p.kind === 'world') return 'mdi-earth'
  if (p.kind === 'lair') return 'mdi-castle'
  const icons: Record<string, string> = {
    NPC: 'mdi-account',
    Player: 'mdi-account-star',
    Monster: 'mdi-paw',
  }
  return icons[p.entity_type || ''] || 'mdi-help'
}

/** Champions, people, monsters and the world itself each keep one color */
function avatarTone(p: EncounterParticipant): { '--who': string } {
  const colors: Record<string, string> = { NPC: ENTITY_COLORS.npc, Player: ENTITY_COLORS.player, Monster: '#d9534f' }
  return { '--who': tone(p.kind === 'world' ? '#2fa8b5' : p.kind === 'lair' ? '#a5714f' : colors[p.entity_type || ''] ?? '#8a94a0') }
}
</script>

<style scoped>
.who-tile {
  color: var(--who);
  background: color-mix(in srgb, var(--who) 22%, rgb(var(--v-theme-surface)));
}
.turn-layout {
  display: grid;
  grid-template-columns: minmax(300px, 5fr) 7fr;
  gap: 24px;
  align-items: start;
}
.turn-right {
  border-left: 1px solid rgba(var(--v-theme-on-surface), 0.12);
  padding-left: 24px;
  max-height: 72vh;
  overflow-y: auto;
}
@media (max-width: 1000px) {
  .turn-layout {
    grid-template-columns: 1fr;
  }
  .turn-right {
    border-left: none;
    padding-left: 0;
    max-height: none;
  }
}
.min-w-0 {
  min-width: 0;
}
.who-name {
  font-size: 23px;
  font-weight: 700;
  line-height: 1.2;
}
.pick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 7px 3px 11px;
  font-size: 13.5px;
  font-weight: 600;
  border-radius: 14px;
  background: color-mix(in srgb, var(--c) 24%, transparent);
  cursor: pointer;
}
.pick:hover {
  background: color-mix(in srgb, var(--c) 40%, transparent);
}
.pick i {
  background: var(--c);
}
.pick i,
.side-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.side-dot {
  margin-right: 12px;
}
.hp {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 14px;
}
.hp__now {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 26px;
  font-weight: 700;
}
.hp input {
  padding: 1px 4px;
  font: inherit;
  text-align: center;
  border-radius: 8px;
  appearance: textfield;
}
.hp input:hover,
.hp input:focus {
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.hp input::-webkit-inner-spin-button {
  display: none;
}
.hp__max {
  opacity: 0.7;
}
.hp__change {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hp__change input {
  width: 68px;
  height: 36px;
  font-size: 19px;
  font-weight: 700;
  background: rgba(var(--v-theme-on-surface), 0.08);
}
.hp__bar {
  flex-basis: 100%;
}
.on-them {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 16px;
}
.on-them__add {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 13px 5px 9px;
  font-size: 14px;
  border-radius: 16px;
  border: 1px dashed rgba(var(--v-theme-on-surface), 0.3);
  cursor: pointer;
}
.on-them__add:hover {
  background: rgba(var(--v-theme-on-surface), 0.07);
}
.conds {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}
.cond {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 9px;
  font-size: 13.5px;
  text-align: left;
  border-radius: 9px;
  cursor: pointer;
}
.cond .v-icon {
  color: var(--c);
}
.cond:hover {
  background: color-mix(in srgb, var(--c) 20%, transparent);
}
.cond--on {
  font-weight: 700;
  background: color-mix(in srgb, var(--c) 45%, transparent);
}
.cond--on .v-icon {
  color: inherit;
}
.death-saves {
  border-color: rgba(var(--v-theme-error), 0.5) !important;
}
.combat-tiles {
  padding: 12px 4px;
}

.combat-tile {
  flex-shrink: 0;
  width: 120px;
  cursor: pointer;
  transition: all 0.3s ease;
  opacity: 0.75;
}

.combat-tile--active {
  opacity: 1;
  z-index: 1;
}

.combat-tile--viewed {
  opacity: 1;
}

.combat-tile--out {
  opacity: 0.4;
  filter: grayscale(0.85);
}

.combat-tile--active.combat-tile--out {
  opacity: 0.65;
}

/* Condition tags above the picture */
.tile-tags {
  display: grid;
  gap: 3px;
  margin-top: 4px;
}
.tile-tag {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 22px;
  padding: 2px 6px;
  font-size: 11.5px;
  font-weight: 700;
  line-height: 1.1;
  border-radius: 6px;
  color: rgb(var(--v-theme-on-surface));
  background: color-mix(in srgb, var(--tag) 45%, rgb(var(--v-theme-surface)));
}
.tile-tag span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.tile-tag b {
  margin-left: auto;
}

/* Frame: colored ring behind the picture */
.combat-tile__frame {
  position: relative;
  padding: 3px;
  border-radius: 10px;
}
.combat-tile__frame--conc {
  outline: 2px dashed #B39DDB;
  outline-offset: 2px;
}

.combat-tile__image {
  position: relative;
  aspect-ratio: 1;
  overflow: visible;
  border-radius: 8px;
  border: 2px solid transparent;
  background: rgb(var(--v-theme-surface));
}

.combat-tile__image > .v-img,
.combat-tile__image > .v-avatar {
  overflow: hidden;
  border-radius: 6px;
}

.combat-tile--active .combat-tile__image {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 0 12px rgba(var(--v-theme-primary), 0.4);
}

.combat-tile--viewed .combat-tile__image {
  border-color: rgb(var(--v-theme-info));
}

.combat-tile__ko-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
}

.combat-tile__initiative {
  position: absolute;
  top: -6px;
  right: -6px;
  min-width: 24px;
  height: 24px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-on-primary));
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
  z-index: 2;
}
.combat-tile__initiative--missing {
  background: rgb(var(--v-theme-warning));
}

.combat-tile__btn {
  width: 28px !important;
  height: 28px !important;
  font-size: 16px;
}

.combat-tile__view {
  position: absolute;
  bottom: 2px;
  left: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.combat-tile__remove {
  position: absolute;
  top: 2px;
  left: 2px;
  opacity: 0;
  transition: opacity 0.2s;
}

.combat-tile:hover .combat-tile__view,
.combat-tile:hover .combat-tile__remove {
  opacity: 0.8;
}

.side-bar {
  height: 4px;
  border-radius: 2px;
  margin: 4px 6px 0;
}

/* Full names: wrap instead of cutting off */
.combat-tile__name {
  max-width: 100%;
  font-weight: 700;
  line-height: 1.2;
  word-break: break-word;
  /* Always two lines tall so every HP bar sits at the same height */
  height: 2.4em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.combat-tile--active .combat-tile__name {
  color: rgb(var(--v-theme-primary));
  font-weight: 700;
}
</style>
