import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { myFriends, type Friend } from '../../lib/social'
import { newRoomCode } from '../../platform/duel'
import { useMyName } from '../../platform/DuelLobby'
import { celebrate, playSound, share, submitScore, useAuth, useGameSave, useGameSettings } from '../../platform/sdk'
import { CHAPTERS, PAGES, alike, stateOf, type Ask, type Page as PageT, type State } from './book'
import Page from './Page'
import { COVERS, DEFAULTS, INKS } from './prefs'
import { forgetRoom, savedRooms, slamRpc, useFriendBook, useRoomBook, type Book } from './useBook'
import './slambook.css'

const CODE = /^[A-Z0-9]{4,8}$/

export default function Slambook() {
  const [params, setParams] = useSearchParams()
  const friend = params.get('with')
  const room = params.get('room')?.toUpperCase()
  const leave = () => setParams({})
  if (friend) return <FriendBook key={friend} id={friend} onLeave={leave} />
  if (room && CODE.test(room)) return <RoomBook key={room} code={room} onLeave={leave} />
  return <Shelf />
}

// ---------------------------------------------------------------------------
// The shelf: whose book?
// ---------------------------------------------------------------------------
interface Counts { friend_id: string; turn: number; waiting: number; opened: number }

function Shelf() {
  const { user } = useAuth()
  const [, setParams] = useSearchParams()
  const [friends, setFriends] = useState<Friend[] | null>(null)
  const [counts, setCounts] = useState<Record<string, Counts>>({})
  const [err, setErr] = useState('')
  const [code, setCode] = useState('')
  const [rooms, setRooms] = useState(savedRooms)
  const [forget, setForget] = useState('')
  const uid = user?.id
  useEffect(() => {
    if (!uid) return
    let live = true
    myFriends().then((l) => live && setFriends(l.filter((f) => f.status === 'accepted')), (e: Error) => live && setErr(e.message))
    slamRpc<Counts[]>('slam_books').then((l) => live && setCounts(Object.fromEntries(l.map((c) => [c.friend_id, c]))), (e: Error) => live && setErr(e.message))
    return () => { live = false }
  }, [uid])
  const list = [...(friends ?? [])].sort((a, b) => (counts[b.user_id]?.turn ?? 0) - (counts[a.user_id]?.turn ?? 0))
  const badge = (n: number) => n > 0 && <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">{n} waiting for you</span>
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="text-center">
        <p className="text-6xl">📒</p>
        <h1 className="text-3xl font-extrabold">Slambook</h1>
        <p className="text-slate-400">{PAGES.length} pages, one question on each. Answer a page to see what your friend wrote on it.</p>
      </header>
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">With a friend</h2>
        {!user ? (
          <p className="text-slate-300"><Link className="font-semibold text-emerald-400 underline" to="/login">Sign in</Link> to keep a book with each of your friends and answer whenever you like.</p>
        ) : friends?.length === 0 ? (
          <p className="text-slate-300">No friends here yet. <Link className="font-semibold text-emerald-400 underline" to="/friends">Add one</Link>, or share a link below.</p>
        ) : !friends && !err ? <p className="text-slate-400">Loading your friends…</p> : (
          <ul className="divide-y divide-slate-800">
            {list.map((f) => {
              const c = counts[f.user_id]
              return (
                <li key={f.user_id}>
                  <button className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => setParams({ with: f.user_id })}>
                    <span className="text-2xl">📕</span>
                    <span className="min-w-0 flex-1"><b className="block truncate">{f.username}</b><span className="text-sm text-slate-400">{c?.opened ? `${c.opened} pages open` : c?.waiting ? `Waiting for ${f.username}` : 'New book'}</span></span>
                    {badge(c?.turn ?? 0)}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {err && <p className="text-sm text-amber-400">{err}</p>}
      </section>
      <section className="card space-y-3">
        <h2 className="text-lg font-bold">With a link</h2>
        <p className="text-sm text-slate-400">No account needed. The book is kept on your two devices, and answers swap while you both have it open.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" onClick={() => setParams({ room: newRoomCode() })}>Start a new book</button>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (CODE.test(code)) setParams({ room: code }) }}>
            <input className="input w-32 uppercase" placeholder="Book code" aria-label="Book code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, '').toUpperCase())} />
            <button className="btn-ghost">Open</button>
          </form>
        </div>
        {rooms.length > 0 && (
          <ul className="divide-y divide-slate-800">
            {rooms.map((r) => (
              <li key={r.code} className="flex items-center gap-3">
                <button className="flex min-h-14 flex-1 items-center gap-3 py-2 text-left" onClick={() => setParams({ room: r.code })}><span className="text-2xl">📗</span><span className="min-w-0 flex-1 truncate"><b>{r.name || 'Nobody yet'}</b> <span className="text-sm text-slate-400">{r.code}</span></span>{badge(r.turn)}</button>
                <button className="btn-ghost" onClick={() => { if (forget !== r.code) return setForget(r.code); forgetRoom(r.code); setRooms(savedRooms()) }}>{forget === r.code ? 'Really delete?' : 'Delete'}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function FriendBook({ id, onLeave }: { id: string; onLeave: () => void }) {
  const { user, loading } = useAuth()
  const [name, setName] = useState('')
  const uid = user?.id
  useEffect(() => { if (uid) myFriends().then((l) => setName(l.find((f) => f.user_id === id)?.username ?? 'Friend'), () => setName('Friend')) }, [id, uid])
  if (!loading && !user) return <div className="card mx-auto max-w-md space-y-3 text-center"><p>Sign in to open this book.</p><Link className="btn-primary" to="/login">Sign in</Link></div>
  return name ? <OpenFriendBook id={id} name={name} onLeave={onLeave} /> : <p className="text-center text-slate-400">Opening the book…</p>
}
function OpenFriendBook({ id, name, onLeave }: { id: string; name: string; onLeave: () => void }) {
  return <BookView id={id} book={useFriendBook(id, name)} onLeave={onLeave} />
}
function RoomBook({ code, onLeave }: { code: string; onLeave: () => void }) {
  const book = useRoomBook(code, useMyName())
  const [msg, setMsg] = useState('')
  const link = `${location.origin}${location.pathname}?room=${code}`
  return (
    <BookView id={code} book={book} onLeave={onLeave}>
      {book.note && (
        <div className="card flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="min-w-0 flex-1">{book.note} <b className="whitespace-nowrap">Code: {code}</b></span>
          <button className="btn-primary" onClick={async () => setMsg((await share(link)) === 'failed' ? link : '✓ Link ready to paste')}>Copy link</button>
          {msg && <span className="w-full break-all text-slate-400">{msg}</span>}
        </div>
      )}
    </BookView>
  )
}

// ---------------------------------------------------------------------------
// One book: index, pages, own questions
// ---------------------------------------------------------------------------
interface Saved { seen: Record<string, string[]>; drafts: Record<string, string>; counted: string[] }
const EMPTY: Saved = { seen: {}, drafts: {}, counted: [] }
const MARK: Record<State, string> = { new: 'New answer', turn: 'Your turn', wait: 'Waiting', open: 'Read', blank: '' }

function BookView({ id, book, onLeave, children }: { id: string; book: Book; onLeave: () => void; children?: ReactNode }) {
  const { user } = useAuth()
  const [look] = useGameSettings('slambook', DEFAULTS)
  const [saved, setSaved] = useGameSave<Saved>('slambook', EMPTY)
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const at = params.get('page')
  const { pages, name } = book
  const seen = useMemo(() => new Set(saved.seen?.[id] ?? []), [saved, id])
  const state = (p: PageT) => stateOf(pages[p.key], seen.has(p.key))
  const go = (key: string | null) => { const p = new URLSearchParams(params); if (key) p.set('page', key); else p.delete('page'); setError(''); setParams(p); window.scrollTo(0, 0) }

  const page = PAGES.find((p) => p.key === at)
  const isNew = !!page && state(page) === 'new'
  useEffect(() => {
    if (!isNew || !at) return
    setSaved((s) => ({ ...EMPTY, ...s, seen: { ...s.seen, [id]: [...new Set([...(s.seen?.[id] ?? []), at])] } }))
    playSound('match')
    celebrate(40)
  }, [isNew, at, id, setSaved])

  const run = async (f: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try { await f(); return true } catch (e) { setError((e as Error).message); return false } finally { setBusy(false) }
  }
  const answer = async (p: PageT, v: string | null) => {
    const k = `${id}/${p.key}`
    if (!(await run(() => book.answer(p.key, v)))) return false
    if (v && !saved.counted?.includes(k)) void submitScore(user?.id ?? null, 'slambook', 'page', 1000)
    setSaved((s) => {
      const drafts = { ...s.drafts }
      delete drafts[k]
      const was = s.seen?.[id] ?? []
      return { seen: { ...s.seen, [id]: v ? was : was.filter((x) => x !== p.key) }, drafts, counted: v ? [...new Set([...(s.counted ?? []), k])].slice(-3000) : s.counted ?? [] }
    })
    return true
  }

  const by = (s: State) => PAGES.filter((p) => state(p) === s)
  const due = book.asks.filter((a) => !a.mine && a.a === null)
  const style = { '--ink': (INKS[look.ink] ?? INKS.blue).css } as CSSProperties
  const cls = `sb mx-auto max-w-2xl space-y-5 ${look.hand ? '' : 'sb-print'}`
  const line = (p: PageT) => {
    const s = state(p)
    return <button key={p.key} className={`sb-line sb-${s}`} onClick={() => go(p.key)}><span className="sb-no sb-hand">{p.n}</span><span>{p.q.q.replaceAll('{n}', name)}</span><span className="sb-mark">{MARK[s]}</span></button>
  }
  if (book.loading) return <p className="text-center text-slate-400">Opening the book…</p>
  if (at === 'asks') return (
    <div className={cls} style={style}>
      <button className="btn-ghost" onClick={() => go(null)}>← Index</button>
      <Asks asks={book.asks} name={name} paper={look.paper} busy={busy} error={error} onAsk={(q) => run(() => book.ask(q))} onReply={(i, a) => run(() => book.reply(i, a))} />
    </div>
  )
  if (page) {
    const i = page.n - 1
    const rest = [...PAGES.slice(i + 1), ...PAGES.slice(0, i)]
    const next = rest.find((p) => state(p) === 'new') ?? rest.find((p) => state(p) === 'turn') ?? rest.find((p) => state(p) === 'blank')
    const k = `${id}/${page.key}`
    return (
      <div className={cls} style={style}>
        <button className="btn-ghost" onClick={() => go(null)}>← Index</button>
        <Page
          key={page.key} page={page} total={PAGES.length} entry={pages[page.key] ?? {}} name={name} draft={saved.drafts?.[k] ?? ''} paper={look.paper} busy={busy} error={error}
          onDraft={(v) => setSaved((s) => ({ ...EMPTY, ...s, drafts: { ...s.drafts, [k]: v } }))} onAnswer={(v) => answer(page, v)} onReact={(e) => void run(() => book.react(page.key, e))}
        />
        <nav className="flex items-center gap-3">
          <button className="btn-ghost min-h-12" aria-label="Previous page" disabled={i === 0} onClick={() => go(PAGES[i - 1].key)}>‹</button>
          <span className="flex-1">{next && pages[page.key]?.mine && <button className="btn-primary min-h-12 w-full" onClick={() => go(next.key)}>{state(next) === 'turn' ? `Next: ${name} is waiting` : 'Next page'}</button>}</span>
          <button className="btn-ghost min-h-12" aria-label="Next page" disabled={page.n === PAGES.length} onClick={() => go(PAGES[i + 1].key)}>›</button>
        </nav>
      </div>
    )
  }
  const opened = by('new').length + by('open').length
  const match = alike(pages)
  const stick = (s: State, title: string, note: string, rows: ReactNode[]) => rows.length > 0 && <section className={`sb-stick sb-s-${s}`}><h3 className="sb-hand sb-title text-3xl text-[#a11235]">{title}</h3><p className="text-sm">{note}</p>{rows}</section>
  return (
    <div className={cls} style={style}>
      <button className="btn-ghost" onClick={onLeave}>← All books</button>
      {children ?? (book.note && <p className="card text-sm text-amber-400">{book.note}</p>)}
      <div className="sb-cover" style={{ background: (COVERS[look.cover] ?? COVERS.cherry).css }}>
        <p className="text-sm font-semibold text-amber-200">Private. Keep out.</p>
        <h1 className="sb-hand sb-title text-5xl break-words">{name} & you</h1>
        <p className="mt-1 mb-3">{match === null ? 'The slambook' : `${match}% alike so far`}</p>
        <div className="sb-bar" role="progressbar" aria-label="Pages open" aria-valuemin={0} aria-valuemax={PAGES.length} aria-valuenow={opened}><span style={{ width: `${(opened / PAGES.length) * 100}%` }} /></div>
        <p className="mt-1 text-sm">{opened} of {PAGES.length} pages open</p>
      </div>
      <div className="sb-paper sb-index">
        <h2 className="sb-hand sb-title mb-6 origin-left -rotate-2 text-4xl text-[#a11235]">Index</h2>
        {stick('new', 'Just opened', `${name} answered too. Read it.`, by('new').map(line))}
        {stick('turn', 'Your turn', `${name} has answered these. Answer one and you see theirs right away.`, [
          ...due.map((a) => <button key={a.id} className="sb-line" onClick={() => go('asks')}><span className="sb-no sb-hand">?</span><span>{a.q}</span><span className="sb-mark">Asked you</span></button>),
          ...by('turn').map(line),
        ])}
        {stick('wait', `Waiting for ${name}`, 'You have answered. These open when they do.', by('wait').map(line))}
        {CHAPTERS.map((c) => {
          const l = PAGES.filter((p) => p.chapter === c && ['blank', 'open'].includes(state(p)))
          return l.length > 0 && <section key={c.id} className="mt-6"><h3 className="sb-hand sb-title text-3xl text-[#a11235]">{c.emoji} {c.name}</h3>{l.map(line)}</section>
        })}
        <section className="mt-6">
          <h3 className="sb-hand sb-title text-3xl text-[#a11235]">💬 Ask me anything</h3>
          <button className="sb-line" onClick={() => go('asks')}><span className="sb-no sb-hand">?</span><span>Write your own question for {name}</span><span className="sb-mark">{book.asks.length || ''}</span></button>
        </section>
      </div>
    </div>
  )
}

function Asks({ asks, name, paper, busy, error, onAsk, onReply }: { asks: Ask[]; name: string; paper: string; busy: boolean; error: string; onAsk: (q: string) => Promise<boolean>; onReply: (id: string, a: string) => Promise<boolean> }) {
  const [q, setQ] = useState('')
  const [a, setA] = useState<Record<string, string>>({})
  return (
    <div className={`sb-paper sb-${paper} sb-flip space-y-5`}>
      <span className="sb-tape" />
      <h2 className="sb-hand sb-title text-4xl">Ask me anything</h2>
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); if (q.trim() && (await onAsk(q.trim()))) setQ('') }}>
        <textarea className="sb-field sb-hand text-2xl" rows={2} maxLength={200} aria-label="Your question" placeholder={`Your question for ${name}`} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="sb-main w-full" disabled={busy || !q.trim()}>Ask {name}</button>
      </form>
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
      {asks.map((x) => (
        <div key={x.id} className={`sb-note ${x.mine ? 'mine' : ''}`}>
          <p className="text-sm font-bold">{x.mine ? 'You asked' : `${name} asked`}</p>
          <p className="font-semibold">{x.q}</p>
          {x.a !== null ? <p className="sb-hand sb-ink mt-1">{x.a}</p> : x.mine ? <p className="mt-1 text-sm">No answer yet.</p> : (
            <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); const v = a[x.id]?.trim(); if (v) void onReply(x.id, v) }}>
              <textarea className="sb-field sb-hand text-xl" rows={2} maxLength={600} aria-label={`Answer: ${x.q}`} placeholder="Your answer" value={a[x.id] ?? ''} onChange={(e) => setA({ ...a, [x.id]: e.target.value })} />
              <button className="sb-main" disabled={busy || !a[x.id]?.trim()}>Answer</button>
            </form>
          )}
        </div>
      ))}
    </div>
  )
}
