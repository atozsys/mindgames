// Where a shared book lives. Two kinds, same shape:
//   friend: in the account (slam_* functions), so both can answer whenever they like
//   room:   on the two devices, traded over a Realtime channel while both are online
import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { newRoomCode, openWire, type Wire } from '../../platform/duel'
import { PAGE_KEYS, PNG, REACTS, type Ask, type Entry } from './book'

export interface Book {
  name: string
  pages: Record<string, Entry>
  asks: Ask[]
  loading: boolean
  /** Shown above the book: connection state or a problem. */
  note: string
  answer: (key: string, v: string | null) => Promise<void>
  react: (key: string, e: string) => Promise<void>
  ask: (q: string) => Promise<void>
  reply: (id: string, a: string) => Promise<void>
}

export async function slamRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!supabase) throw new Error('No server is set up.')
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.code === 'PGRST202' ? 'Slambooks with friends are not switched on yet on the server. You can still share a link.' : error.message || 'Can’t reach the server. Check your internet.')
  return data as T
}

export function useFriendBook(friend: string, name: string): Book {
  const [data, setData] = useState<{ version: string; pages: Record<string, Entry>; asks: Ask[] } | null>(null)
  const [note, setNote] = useState('')
  const version = useRef<string | null>(null)
  const load = useCallback(async () => {
    const d = await slamRpc<{ version: string; pages: Record<string, Entry>; asks: Ask[] } | null>('slam_book', { p_friend: friend, p_version: version.current })
    if (d) { version.current = d.version; setData(d) }
    setNote('')
  }, [friend])
  useEffect(() => {
    const tick = () => { if (!document.hidden) load().catch((e: Error) => setNote(e.message)) }
    tick()
    const t = window.setInterval(tick, 6000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick) }
  }, [load])
  const run = async (fn: string, args: Record<string, unknown>) => { await slamRpc(fn, { p_friend: friend, ...args }); await load() }
  return {
    name, pages: data?.pages ?? {}, asks: data?.asks ?? [], loading: !data && !note, note,
    answer: (p_page, p_answer) => run('slam_answer', { p_page, p_answer }),
    react: (p_page, p_react) => run('slam_react', { p_page, p_react }),
    ask: (p_question) => run('slam_ask', { p_question }),
    reply: (p_id, p_answer) => run('slam_reply', { p_id, p_answer }),
  }
}

// ---------------------------------------------------------------------------
// Books shared with a link
// ---------------------------------------------------------------------------
interface RoomSave { me: string; peer: string; peerName: string; at: number; pages: Record<string, Entry>; asks: Ask[] }
const roomKey = (code: string) => `mindgames.slambook.room.${code}`
function readRoom(code: string): RoomSave {
  try {
    const s = JSON.parse(localStorage.getItem(roomKey(code)) ?? 'null') as RoomSave | null
    if (s?.me) return s
  } catch { /* start a new one */ }
  return { me: newRoomCode() + newRoomCode(), peer: '', peerName: '', at: Date.now(), pages: {}, asks: [] }
}
export function savedRooms() {
  const out: { code: string; name: string; at: number; turn: number }[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i) ?? ''
    if (!k.startsWith(roomKey(''))) continue
    const code = k.slice(roomKey('').length)
    const s = readRoom(code)
    out.push({ code, name: s.peerName, at: s.at, turn: Object.values(s.pages).filter((e) => e.ready && !e.mine).length + s.asks.filter((a) => !a.mine && a.a === null).length })
  }
  return out.sort((a, b) => b.at - a.at)
}
export const forgetRoom = (code: string) => localStorage.removeItem(roomKey(code))

type RoomMsg =
  | { t: 'hello' | 'here' | 'full'; from: string; to?: string; name: string }
  | { t: 'state'; from: string; to: string; name: string; ready: string[]; show: Record<string, string>; reacts: Record<string, string>; asks: Ask[] }

const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
const okAnswer = (v: unknown) => (typeof v === 'string' && (v.length <= 600 || PNG.test(v)) ? v : '')

/** What the other device may see: which pages I answered, and the answers to pages they answered too. */
function outgoing(s: RoomSave, name: string): RoomMsg {
  const ready: string[] = []
  const show: Record<string, string> = {}
  const reacts: Record<string, string> = {}
  for (const [k, e] of Object.entries(s.pages)) {
    if (!e.mine) continue
    ready.push(k)
    if (e.ready) show[k] = e.mine
    if (e.react) reacts[k] = e.react
  }
  return { t: 'state', from: s.me, to: s.peer, name, ready, show, reacts, asks: s.asks }
}

function merge(s: RoomSave, m: Extract<RoomMsg, { t: 'state' }>): RoomSave {
  const pages: Record<string, Entry> = {}
  const ready = new Set(Array.isArray(m.ready) ? m.ready : [])
  for (const k of PAGE_KEYS) {
    const e = s.pages[k]
    const there = ready.has(k)
    const theirs = there && e?.mine ? okAnswer(m.show?.[k]) || e.theirs : undefined
    const got = REACTS.includes(m.reacts?.[k]) && e?.mine ? m.reacts[k] : undefined
    const next: Entry = { mine: e?.mine, ready: there || undefined, theirs, react: theirs ? e?.react : undefined, got }
    if (next.mine || next.ready) pages[k] = next
  }
  // Their questions come from them, answers to mine too. Mine stay as I have them.
  const asks = [...s.asks]
  for (const x of (Array.isArray(m.asks) ? m.asks : []).slice(0, 200)) {
    const id = cut(x?.id, 20)
    const i = asks.findIndex((a) => a.id === id)
    if (x?.mine) { if (i < 0 && id && cut(x.q, 200)) asks.unshift({ id, mine: false, q: cut(x.q, 200), a: null }) } else if (i >= 0 && asks[i].mine && x?.a) asks[i] = { ...asks[i], a: cut(x.a, 600) }
  }
  return { ...s, peerName: cut(m.name, 40) || s.peerName, pages, asks }
}

export function useRoomBook(code: string, myName: string): Book {
  const [save, setSave] = useState(() => readRoom(code))
  const [net, setNet] = useState<'connecting' | 'waiting' | 'on' | 'full' | 'error'>('connecting')
  const wire = useRef<Wire<RoomMsg> | null>(null)
  const latest = useRef(save)
  const update = useCallback((f: (s: RoomSave) => RoomSave) => {
    const s = { ...f(latest.current), at: Date.now() }
    latest.current = s
    localStorage.setItem(roomKey(code), JSON.stringify(s))
    setSave(s)
  }, [code])

  // Whatever changes in what they may see goes out. This settles by itself: no change, no message.
  const out = JSON.stringify(outgoing(save, myName))
  useEffect(() => { if (net === 'on') wire.current?.send(JSON.parse(out) as RoomMsg) }, [out, net])

  useEffect(() => {
    let closed = false
    const me = latest.current.me
    const w = openWire<RoomMsg>(`slambook-${code}`, (m) => {
      if (closed || !m?.from || m.from === me || (m.to && m.to !== me)) return
      const s = latest.current
      if (m.t === 'full') { if (!s.peer) setNet('full'); return }
      if (s.peer && m.from !== s.peer) { if (m.t === 'hello') w.send({ t: 'full', from: me, to: m.from, name: '' }); return }
      if (!s.peer || s.peerName !== m.name) update((x) => ({ ...x, peer: m.from, peerName: cut(m.name, 40) }))
      if (m.t === 'state') update((x) => merge(x, m))
      if (m.t === 'hello') { w.send({ t: 'here', from: me, to: m.from, name: myName }); w.send(outgoing(latest.current, myName)) }
      setNet('on')
    }, () => {
      if (closed) return
      setNet('waiting')
      w.send({ t: 'hello', from: me, name: myName })
    }, () => !closed && setNet('error'))
    wire.current = w
    return () => { closed = true; wire.current = null; w.close() }
  }, [code, myName, update])

  const name = save.peerName || 'your friend'
  const edit = (key: string, f: (e: Entry) => Entry) => update((s) => {
    const pages = { ...s.pages, [key]: f(s.pages[key] ?? {}) }
    if (!pages[key].mine && !pages[key].ready) delete pages[key]
    return { ...s, pages }
  })
  return {
    name: save.peerName || 'Friend', pages: save.pages, asks: save.asks, loading: false,
    note: net === 'full' ? 'This book already has two people. Start your own with a new link.'
      : net === 'error' ? 'Can’t connect right now. Your answers are saved on this device and go out when you are back online.'
        : net === 'on' ? '' : save.peer ? `Answers swap when ${name} has the book open too.` : 'Nobody has joined yet. Send the link, and start writing.',
    answer: async (k, v) => edit(k, (e) => (v ? { ...e, mine: v } : { ready: e.ready })),
    react: async (k, r) => edit(k, (e) => ({ ...e, react: r || undefined })),
    ask: async (q) => update((s) => ({ ...s, asks: [{ id: newRoomCode() + newRoomCode(), mine: true, q: cut(q, 200), a: null }, ...s.asks] })),
    reply: async (id, a) => update((s) => ({ ...s, asks: s.asks.map((x) => (x.id === id && !x.mine ? { ...x, a: cut(a, 600) } : x)) })),
  }
}
