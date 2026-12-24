import { defineStore } from 'pinia'
import { ObsClient, type ObsData } from '~/utils/obsClient'
import { fightChanges, hasRules, sameStreamPage, type FightRules, type FightWhen } from '~/utils/streamRules'

export type StreamStatus = 'off' | 'connecting' | 'on' | 'password' | 'unreachable'
export interface StreamItem { id: number, name: string, on: boolean, kind: string | null }
/** One spot a source has in the scene, also inside a folder; it shows only when every part of it is on */
export interface StreamPlace { name: string, on: boolean, parts: { scene: string, id: number, on: boolean }[] }
export type StreamOutput = 'stream' | 'record' | 'camera'

/** Kept on this computer only: OBS runs here, and its password is nobody else's business */
interface StreamPrefs extends FightRules {
  port: number
  password: string
  keep: boolean
  paused: boolean
  /** What was on when the fight started; saved, so a restart in the middle still finds the way back */
  before: string | null
}
const PREFS = 'dmhero.stream'
const START: StreamPrefs = { port: 4455, password: '', keep: false, paused: false, before: null, fightScene: null, calmScene: null, sources: [] }
const RETRY = 10_000
const FIGHT_CHECK = 3000
const OUTPUTS: Record<StreamOutput, [status: string, toggle: string, event: string]> = {
  stream: ['GetStreamStatus', 'ToggleStream', 'StreamStateChanged'],
  record: ['GetRecordStatus', 'ToggleRecord', 'RecordStateChanged'],
  camera: ['GetVirtualCamStatus', 'ToggleVirtualCam', 'VirtualcamStateChanged'],
}

// Not state: nothing on screen depends on these directly
let client: ObsClient | null = null
let retry: ReturnType<typeof setTimeout> | undefined
let fightTimer: ReturnType<typeof setInterval> | undefined

/** OBS from inside the app: what's on screen, what shows in a fight, and the app's own stream pages */
export const useStreamStore = defineStore('stream', {
  state: () => ({
    status: 'off' as StreamStatus,
    prefs: { ...START, sources: [] } as StreamPrefs,
    scenes: [] as string[],
    current: '',
    items: [] as StreamItem[],
    /** What's inside the scene's folders, by the folder's name */
    inside: {} as Record<string, StreamItem[]>,
    outputs: { stream: false, record: false, camera: false } as Record<StreamOutput, boolean>,
    ratio: 16 / 9,
    /** Addresses of the browser sources OBS already has */
    pages: [] as string[],
    /** Source name in OBS → the page it shows */
    pageNames: {} as Record<string, string>,
    fighting: null as boolean | null,
  }),

  getters: {
    on: s => s.status === 'on',
    ruled: s => hasRules(s.prefs),
    whenOf: s => (source: string): FightWhen | null => s.prefs.sources.find(r => r.scene === s.current && r.source === source)?.when ?? null,
    hasPage: s => (url: string) => s.pages.some(p => sameStreamPage(p, url)),
    /** Where this page is on screen in the current scene */
    shownPage: s => (url: string) => s.items.find(i => i.on && s.pageNames[i.name] && sameStreamPage(s.pageNames[i.name]!, url)) ?? null,
    placesOf: s => (url: string): StreamPlace[] => {
      const mine = (i: StreamItem) => !!s.pageNames[i.name] && sameStreamPage(s.pageNames[i.name]!, url)
      const part = (scene: string, i: StreamItem) => ({ scene, id: i.id, on: i.on })
      return s.items.flatMap(i => [
        ...(mine(i) ? [{ name: i.name, parts: [part(s.current, i)] }] : []),
        ...(s.inside[i.name] ?? []).filter(mine).map(n => ({ name: n.name, parts: [part(s.current, i), part(i.name, n)] })),
      ]).map(p => ({ ...p, on: p.parts.every(x => x.on) }))
    },
  },

  actions: {
    /** On app start: back to OBS if it was connected last time */
    wake() {
      try {
        this.prefs = { ...START, ...JSON.parse(localStorage.getItem(PREFS) ?? '{}') }
      }
      catch {
        this.prefs = { ...START, sources: [] }
      }
      if (this.prefs.keep) this.connect(true)
    },
    save(patch: Partial<StreamPrefs>) {
      Object.assign(this.prefs, patch)
      localStorage.setItem(PREFS, JSON.stringify(this.prefs))
    },

    /** Quiet = a try in the background: the page doesn't flicker while OBS is closed */
    async connect(quiet = false) {
      clearTimeout(retry)
      if (!quiet) this.status = 'connecting'
      client?.close()
      const mine = client = new ObsClient((type, data) => this.heard(type, data), () => this.lost())
      const failure = await mine.connect(Number(this.prefs.port) || START.port, this.prefs.password)
      if (client !== mine) return
      if (failure) {
        this.status = failure
        // A wrong password won't get better by itself
        if (failure === 'unreachable' && this.prefs.keep) this.again()
        return
      }
      this.save({ keep: true })
      try {
        await this.refresh()
        this.status = 'on'
        this.watchFights()
      }
      catch {
        if (client === mine) this.lost()
      }
    },
    disconnect() {
      this.save({ keep: false })
      clearTimeout(retry)
      clearInterval(fightTimer)
      client?.close()
      client = null
      this.status = 'off'
    },
    lost() {
      clearInterval(fightTimer)
      this.status = 'unreachable'
      if (this.prefs.keep) this.again()
    },
    again() {
      clearTimeout(retry)
      retry = setTimeout(() => this.connect(true), RETRY)
    },
    ask<T = ObsData>(type: string, data?: ObsData): Promise<T> {
      return client ? client.ask<T>(type, data) : Promise.reject(new Error('OBS is not connected'))
    },

    async refresh() {
      const video = await this.ask<{ baseWidth: number, baseHeight: number }>('GetVideoSettings')
      this.ratio = video.baseWidth / video.baseHeight || 16 / 9
      await this.loadScenes()
      await Promise.all([this.loadItems(), this.loadPages(), ...(Object.keys(OUTPUTS) as StreamOutput[]).map(async (o) => {
        // No virtual camera installed is an error in OBS, not here
        this.outputs[o] = !!(await this.ask<{ outputActive: boolean }>(OUTPUTS[o][0]).catch(() => null))?.outputActive
      })])
    },
    async loadScenes() {
      const list = await this.ask<{ currentProgramSceneName: string, scenes: { sceneName: string }[] }>('GetSceneList')
      // OBS counts from the bottom of its own list
      this.scenes = list.scenes.map(s => s.sceneName).reverse()
      this.current = list.currentProgramSceneName
    },
    async itemsOf(sceneName: string, folder = false): Promise<StreamItem[]> {
      const { sceneItems } = await this.ask<{ sceneItems: { sceneItemId: number, sourceName: string, sceneItemEnabled: boolean, inputKind: string | null }[] }>(folder ? 'GetGroupSceneItemList' : 'GetSceneItemList', { sceneName })
      return sceneItems.map(i => ({ id: i.sceneItemId, name: i.sourceName, on: i.sceneItemEnabled, kind: i.inputKind })).reverse()
    },
    async loadItems() {
      const scene = this.current
      const items = await this.itemsOf(scene)
      // Only folders and other scenes have no kind; a scene in a scene just isn't a folder
      const inside = await Promise.all(items.filter(i => !i.kind).map(async i => [i.name, await this.itemsOf(i.name, true).catch(() => [])] as const))
      if (scene !== this.current) return
      this.items = items
      this.inside = Object.fromEntries(inside)
    },
    async loadPages() {
      const { inputs } = await this.ask<{ inputs: { inputName: string }[] }>('GetInputList', { inputKind: 'browser_source' })
      const found = await Promise.all(inputs.map(i => this.ask<{ inputSettings: { url?: string } }>('GetInputSettings', { inputName: i.inputName }).catch(() => null)))
      this.pages = found.map(f => f?.inputSettings.url ?? '').filter(Boolean)
      this.pageNames = Object.fromEntries(inputs.map((n, i) => [n.inputName, found[i]?.inputSettings.url ?? '']).filter(([, url]) => url))
    },

    /** Something changed in OBS itself */
    heard(type: string, data: ObsData) {
      const output = (Object.keys(OUTPUTS) as StreamOutput[]).find(o => OUTPUTS[o][2] === type)
      if (output) this.outputs[output] = !!data.outputActive
      else if (type === 'CurrentProgramSceneChanged') {
        this.current = String(data.sceneName)
        this.loadItems().catch(() => {})
      }
      else if (type === 'SceneItemEnableStateChanged') {
        const item = (data.sceneName === this.current ? this.items : this.inside[String(data.sceneName)])?.find(i => i.id === data.sceneItemId)
        if (item) item.on = !!data.sceneItemEnabled
      }
      else if (type === 'SceneNameChanged') this.renamed('scene', String(data.oldSceneName), String(data.sceneName))
      else if (type === 'InputNameChanged') this.renamed('source', String(data.oldInputName), String(data.inputName))
      else if (type === 'SceneListChanged' || type === 'CurrentSceneCollectionChanged') this.refresh().catch(() => {})
      else if (/^(?:SceneItem(?:Created|Removed|ListReindexed)|InputRemoved)$/.test(type)) {
        this.loadItems().catch(() => {})
        this.loadPages().catch(() => {})
      }
    },
    /** A new name in OBS keeps what was set for fights */
    renamed(what: 'scene' | 'source', from: string, to: string) {
      const { fightScene, calmScene, sources } = this.prefs
      const swap = (n: string | null) => (n === from ? to : n)
      this.save({
        ...(what === 'scene' ? { fightScene: swap(fightScene), calmScene: swap(calmScene) } : {}),
        sources: sources.map(s => ({ ...s, [what]: swap(s[what])! })),
      })
      this.refresh().catch(() => {})
    },

    show(sceneName: string) {
      return this.ask('SetCurrentProgramScene', { sceneName })
    },
    toggleItem(item: StreamItem) {
      return this.ask('SetSceneItemEnabled', { sceneName: this.current, sceneItemId: item.id, sceneItemEnabled: !item.on })
    },
    async reveal(place: StreamPlace) {
      for (const p of place.parts.filter(p => !p.on)) await this.ask('SetSceneItemEnabled', { sceneName: p.scene, sceneItemId: p.id, sceneItemEnabled: true })
    },
    toggleOutput(output: StreamOutput) {
      return this.ask(OUTPUTS[output][1])
    },
    async picture(sourceName: string, imageWidth: number): Promise<string> {
      const { imageData } = await this.ask<{ imageData: string }>('GetSourceScreenshot', { sourceName, imageFormat: 'jpg', imageWidth, imageCompressionQuality: 70 })
      return imageData
    },
    /** What the stream shows, in its own window: the right way round, unlike a camera preview */
    projector(monitorIndex: number) {
      return this.ask('OpenVideoMixProjector', { videoMixType: 'OBS_WEBSOCKET_VIDEO_MIX_TYPE_PROGRAM', monitorIndex })
    },
    async addPage(name: string, url: string, width: number, height: number) {
      const { inputs } = await this.ask<{ inputs: { inputName: string }[] }>('GetInputList')
      const taken = new Set([...inputs.map(i => i.inputName), ...this.scenes])
      let inputName = name
      for (let n = 2; taken.has(inputName); n++) inputName = `${name} ${n}`
      await this.ask('CreateInput', { sceneName: this.current, inputName, inputKind: 'browser_source', inputSettings: { url, width, height }, sceneItemEnabled: true })
      await Promise.all([this.loadItems(), this.loadPages()])
      return inputName
    },

    /** On top of one source and just as big: how the player board covers the map */
    async layOver(item: number, under: StreamItem) {
      const sceneName = this.current
      const { sceneItemTransform: t } = await this.ask<{ sceneItemTransform: Record<string, number | string> }>('GetSceneItemTransform', { sceneName, sceneItemId: under.id })
      const boxed = t.boundsType !== 'OBS_BOUNDS_NONE'
      const width = Math.round(Number(boxed ? t.boundsWidth : t.width))
      const height = Math.round(Number(boxed ? t.boundsHeight : t.height))
      if (!(width >= 8 && height >= 8)) throw new Error(`${under.name}: 0 × 0`)
      const at = async (sceneItemId: number) => (await this.ask<{ sceneItemIndex: number }>('GetSceneItemIndex', { sceneName, sceneItemId })).sceneItemIndex
      const [mine, map] = [await at(item), await at(under.id)]
      await this.ask('SetSceneItemTransform', { sceneName, sceneItemId: item, sceneItemTransform: { positionX: t.positionX, positionY: t.positionY, alignment: t.alignment, boundsType: 'OBS_BOUNDS_STRETCH', boundsAlignment: 0, boundsWidth: width, boundsHeight: height } })
      // Right above the map, so what lies over the map now stays over the board too. Leaving a spot below it moves the map down one.
      await this.ask('SetSceneItemIndex', { sceneName, sceneItemId: item, sceneItemIndex: mine < map ? map : map + 1 })
      return { width, height }
    },
    /** The page over this source, wherever it was before */
    async addPageOver(name: string, url: string, under: StreamItem) {
      let place = this.placesOf(url).find(p => p.parts.length === 1)
      if (!place) {
        // OBS can't take one thing out of a folder from here, so it starts over beside it
        await this.takeOut(url)
        const made = await this.addPage(name, url, 1280, 720)
        const item = this.items.find(i => i.name === made)
        if (!item) return
        place = { name: made, on: true, parts: [{ scene: this.current, id: item.id, on: true }] }
      }
      const size = await this.layOver(place.parts[0]!.id, under)
      // Drawn at the size it's shown, so the words stay sharp
      await this.ask('SetInputSettings', { inputName: place.name, inputSettings: size })
      await this.loadItems()
    },
    /** Out of this scene; in a folder OBS only lets go of the whole source */
    async takeOut(url: string) {
      for (const p of this.placesOf(url)) {
        const [spot] = p.parts
        await (p.parts.length === 1 ? this.ask('RemoveSceneItem', { sceneName: spot!.scene, sceneItemId: spot!.id }) : this.ask('RemoveInput', { inputName: p.name }))
      }
      await Promise.all([this.loadItems(), this.loadPages()])
    },
    async hide(place: StreamPlace) {
      const spot = place.parts.at(-1)!
      await this.ask('SetSceneItemEnabled', { sceneName: spot.scene, sceneItemId: spot.id, sceneItemEnabled: false })
    },

    setWhen(source: string, when: FightWhen | null) {
      const rest = this.prefs.sources.filter(r => r.scene !== this.current || r.source !== source)
      this.save({ sources: when ? [...rest, { scene: this.current, source, when }] : rest })
    },
    /** Asks what the overlays ask, so it doesn't matter where a fight was started */
    watchFights() {
      clearInterval(fightTimer)
      this.fighting = null
      fightTimer = setInterval(() => this.checkFight(), FIGHT_CHECK)
    },
    async checkFight() {
      const campaign = useCampaignStore().activeCampaignIdNumber
      if (!campaign || !this.ruled || this.prefs.paused) {
        this.fighting = null
        return
      }
      const now = await $fetch<{ active: boolean }>('/display/initiative.json' as string, { query: { campaign } }).then(d => !!d.active).catch(() => null)
      if (now === null || now === this.fighting) return
      const first = this.fighting === null
      this.fighting = now
      // Only a start or an end changes the screen, never the first look
      if (!first) await this.applyFight(now)
    },
    async applyFight(fighting: boolean) {
      const { scene, sources } = fightChanges(this.prefs, fighting, this.current, this.prefs.before)
      if (fighting) this.save({ before: this.current })
      for (const sceneName of new Set(sources.map(s => s.scene))) {
        // A scene that's gone from OBS mustn't stop the rest
        const items = await this.itemsOf(sceneName).catch(() => [])
        for (const s of sources.filter(x => x.scene === sceneName)) {
          for (const i of items.filter(x => x.name === s.source && x.on !== s.on)) {
            await this.ask('SetSceneItemEnabled', { sceneName, sceneItemId: i.id, sceneItemEnabled: s.on }).catch(() => {})
          }
        }
      }
      if (scene) await this.show(scene).catch(() => {})
    },
  },
})
