// A small client for OBS's own remote control (obs-websocket, protocol 5), which is part of OBS since version 28.

/** Scenes, inputs, outputs and scene items: all the page needs to stay up to date */
const EVENTS = 1 << 1 | 1 << 2 | 1 << 3 | 1 << 6 | 1 << 7
const WRONG_PASSWORD = 4009
const REQUEST_TIMEOUT = 8000

interface Hello { rpcVersion: number, authentication?: { challenge: string, salt: string } }
interface Message { op: number, d: Record<string, unknown> }
export type ObsData = Record<string, unknown>
export type ObsFailure = 'password' | 'unreachable'

async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return btoa(String.fromCharCode(...new Uint8Array(hash)))
}

/** What OBS wants to see instead of the password itself */
export async function obsAuth(password: string, salt: string, challenge: string): Promise<string> {
  return sha256(await sha256(password + salt) + challenge)
}

export class ObsClient {
  private socket: WebSocket | null = null
  private ready = false
  private nextId = 1
  private waiting = new Map<string, { resolve: (data: ObsData) => void, reject: (error: Error) => void, timer: ReturnType<typeof setTimeout> }>()

  constructor(private onEvent: (type: string, data: ObsData) => void, private onClose: () => void) {}

  /** Null when connected, otherwise why not */
  connect(port: number, password: string): Promise<ObsFailure | null> {
    this.close()
    return new Promise((resolve) => {
      let socket: WebSocket
      try {
        socket = new WebSocket(`ws://127.0.0.1:${port}`)
      }
      catch {
        return resolve('unreachable')
      }
      this.socket = socket
      const giveUp = setTimeout(() => socket.close(), REQUEST_TIMEOUT)
      socket.onmessage = async (e) => {
        const { op, d } = JSON.parse(String(e.data)) as Message
        if (op === 0) {
          const { authentication: a } = d as unknown as Hello
          const authentication = a ? await obsAuth(password, a.salt, a.challenge) : undefined
          socket.send(JSON.stringify({ op: 1, d: { rpcVersion: 1, authentication, eventSubscriptions: EVENTS } }))
        }
        else if (op === 2) {
          clearTimeout(giveUp)
          this.ready = true
          resolve(null)
        }
        else if (op === 5) this.onEvent(String(d.eventType), (d.eventData ?? {}) as ObsData)
        else if (op === 7) this.answer(d)
      }
      socket.onclose = (e) => {
        clearTimeout(giveUp)
        // An old connection closing late says nothing about the new one
        if (this.socket !== socket) return resolve('unreachable')
        const wasReady = this.ready
        this.drop()
        resolve(e.code === WRONG_PASSWORD ? 'password' : 'unreachable')
        if (wasReady) this.onClose()
      }
    })
  }

  private answer(d: Record<string, unknown>) {
    const id = String(d.requestId)
    const request = this.waiting.get(id)
    if (!request) return
    this.waiting.delete(id)
    clearTimeout(request.timer)
    const status = d.requestStatus as { result: boolean, code: number, comment?: string }
    if (status.result) request.resolve((d.responseData ?? {}) as ObsData)
    else request.reject(new Error(status.comment || `OBS error ${status.code}`))
  }

  ask<T = ObsData>(requestType: string, requestData: ObsData = {}): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (!this.ready || !this.socket) return reject(new Error('OBS is not connected'))
      const requestId = String(this.nextId++)
      const timer = setTimeout(() => {
        this.waiting.delete(requestId)
        reject(new Error('OBS did not answer'))
      }, REQUEST_TIMEOUT)
      this.waiting.set(requestId, { resolve: resolve as (data: ObsData) => void, reject, timer })
      this.socket.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData } }))
    })
  }

  private drop() {
    this.ready = false
    this.socket = null
    for (const w of this.waiting.values()) {
      clearTimeout(w.timer)
      w.reject(new Error('OBS closed'))
    }
    this.waiting.clear()
  }

  close() {
    const socket = this.socket
    this.drop()
    socket?.close()
  }
}
