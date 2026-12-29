// One page: the question, then your answer, then both.
import { useEffect, useRef, useState } from 'react'
import { MONTHS, PNG, REACTS, zodiac, type Entry, type Page as PageT, type Question } from './book'

const say = (q: string, name: string) => q.replaceAll('{n}', name)

function Signature({ value, onSave, label }: { value: string; onSave: (v: string) => void; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const down = useRef(false)
  const [used, setUsed] = useState(!!value)
  useEffect(() => {
    const g = ref.current!.getContext('2d')!
    g.lineWidth = 5
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = '#1e3a8a'
    if (PNG.test(value)) { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0); i.src = value }
  }, [value])
  const at = (e: React.PointerEvent): [number, number] => { const r = ref.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 480, ((e.clientY - r.top) / r.height) * 200] }
  return (
    <>
      <canvas
        ref={ref} width={480} height={200} role="img" aria-label="Draw your signature" className="sb-field touch-none" style={{ padding: 0 }}
        onPointerDown={(e) => { down.current = true; setUsed(true); e.currentTarget.setPointerCapture(e.pointerId); const g = ref.current!.getContext('2d')!, [x, y] = at(e); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y); g.stroke() }}
        onPointerMove={(e) => { if (down.current) { const g = ref.current!.getContext('2d')!; g.lineTo(...at(e)); g.stroke() } }}
        onPointerUp={() => (down.current = false)} onPointerCancel={() => (down.current = false)}
      />
      <div className="mt-3 flex gap-3">
        <button className="sb-main flex-1" disabled={!used} onClick={() => { const d = ref.current!.toDataURL('image/png'); if (PNG.test(d)) onSave(d) }}>{label}</button>
        <button className="px-3 font-semibold" onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, 480, 200); setUsed(false) }}>Clear</button>
      </div>
    </>
  )
}

function Field({ q, value, title, label, onDraft, onSave }: { q: Question; value: string; title: string; label: string; onDraft: (v: string) => void; onSave: (v: string) => void }) {
  const [v, setV] = useState(value)
  const [d0, m0] = q.t === 'date' && v ? v.split(' ') : ['1', MONTHS[0]]
  const type = (x: string) => { setV(x); onDraft(x) }
  if (q.t === 'pick' || q.t === 'ab') return <div className="grid grid-cols-2 gap-3">{q.o.map((o) => <button key={o} className={`sb-opt ${value === o ? 'on' : ''} ${q.t === 'ab' ? 'min-h-24 text-lg' : ''}`} onClick={() => onSave(o)}>{o}</button>)}</div>
  if (q.t === 'rate') return (
    <div>
      <div className="grid grid-cols-5 gap-2">{Array.from({ length: 10 }, (_, i) => String(i + 1)).map((n) => <button key={n} aria-label={`${n} out of 10`} className={`sb-opt ${value === n ? 'on' : ''}`} style={{ padding: 0 }} onClick={() => onSave(n)}>{n}</button>)}</div>
      <div className="mt-2 flex justify-between text-sm font-semibold"><span>1: {q.lo}</span><span>10: {q.hi}</span></div>
    </div>
  )
  if (q.t === 'sign') return <Signature value={value} onSave={onSave} label={label} />
  if (q.t === 'date') {
    const max = new Date(2024, MONTHS.indexOf(m0) + 1, 0).getDate()
    const day = Math.min(+d0, max)
    return (
      <div className="flex flex-wrap gap-3">
        <select aria-label="Day" className="sb-field flex-1" value={day} onChange={(e) => setV(`${e.target.value} ${m0}`)}>{Array.from({ length: max }, (_, i) => <option key={i}>{i + 1}</option>)}</select>
        <select aria-label="Month" className="sb-field flex-1" value={m0} onChange={(e) => setV(`${day} ${e.target.value}`)}>{MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
        <button className="sb-main w-full" onClick={() => onSave(`${day} ${m0}`)}>{label}</button>
      </div>
    )
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSave(v.trim()) }}>
      <textarea className="sb-field sb-hand text-2xl" rows={3} maxLength={600} aria-label={title} placeholder="Write here" value={v} onChange={(e) => type(e.target.value)} />
      {q.tips && <div className="mt-1 flex flex-wrap gap-2">{q.tips.map((t) => <button key={t} type="button" className="rounded-full border border-[#c4b5a0] bg-[#fffdf6] px-3 py-1 text-sm" onClick={() => type(v ? `${v}, ${t}` : t)}>{t}</button>)}</div>}
      <button className="sb-main mt-4 w-full" disabled={!v.trim()}>{label}</button>
    </form>
  )
}

function Answer({ q, v }: { q: Question; v: string }) {
  if (q.t === 'sign') return PNG.test(v) ? <img src={v} alt="Signature" className="max-h-32" /> : null
  if (q.t === 'rate') return <p className="sb-hand sb-ink">{v}/10</p>
  if (q.t === 'date') { const [d, m] = v.split(' '), i = MONTHS.indexOf(m); return <p className="sb-hand sb-ink">{v}{i >= 0 && `, ${zodiac(i + 1, +d || 1)}`}</p> }
  return <p className="sb-hand sb-ink">{v}</p>
}

export default function Page({ page, total, entry, name, draft, paper, busy, error, onDraft, onAnswer, onReact }: {
  page: PageT; total: number; entry: Entry; name: string; draft: string; paper: string; busy: boolean; error: string
  onDraft: (v: string) => void; onAnswer: (v: string | null) => Promise<boolean>; onReact: (e: string) => void
}) {
  const [mode, setMode] = useState<'read' | 'edit' | 'erase'>('read')
  const { q, chapter } = page
  const title = say(q.q, name)
  const open = !!(entry.mine && entry.theirs)
  const writing = !entry.mine || mode === 'edit'
  return (
    <div className={`sb-paper sb-${paper} sb-flip min-h-80`}>
      <span className="sb-tape" />
      <p className="text-sm font-bold text-[#a11235]">{chapter.emoji} {chapter.name} · page {page.n} of {total}</p>
      <h2 className="sb-hand sb-title mt-1 mb-5 text-4xl">{title}</h2>
      {writing ? (
        <fieldset disabled={busy}>
          {entry.ready && !entry.mine && <p className="mb-4 rounded bg-[#fff08f] px-3 py-2 font-semibold">{name} has answered. Yours opens it.</p>}
          <Field q={q} title={title} value={entry.mine ?? draft} label={entry.ready && !entry.mine ? `Save and see ${name}’s answer` : 'Save my answer'} onDraft={onDraft} onSave={async (v) => { if (await onAnswer(v)) setMode('read') }} />
        </fieldset>
      ) : (
        <div className="space-y-4">
          {open && (
            <div className="sb-note">
              <p className="text-sm font-bold">{name}</p>
              <Answer q={q} v={entry.theirs!} />
              <div className="mt-2 flex flex-wrap gap-1">{REACTS.map((x) => <button key={x} aria-label={`React ${x}`} aria-pressed={entry.react === x} disabled={busy} className={`h-11 w-11 rounded-full text-xl ${entry.react === x ? 'bg-[#a11235]' : 'hover:bg-black/10'}`} onClick={() => onReact(entry.react === x ? '' : x)}>{x}</button>)}</div>
            </div>
          )}
          <div className="sb-note mine relative">
            <p className="text-sm font-bold">You</p>
            <Answer q={q} v={entry.mine!} />
            {entry.got && <span className="absolute -right-1 -bottom-3 text-2xl" aria-label={`${name} reacted`}>{entry.got}</span>}
          </div>
          {open && entry.mine === entry.theirs && ['pick', 'ab', 'rate'].includes(q.t) && <p className="sb-hand sb-title sb-stamp">Same!</p>}
          {!open && <p className="font-semibold text-[#5b5370]">🔒 Sealed. {name}’s answer shows here as soon as they write one.</p>}
          {mode === 'erase' ? (
            <p className="flex flex-wrap items-center gap-3 text-sm">It goes for both of you. <button className="font-bold text-[#a11235] underline" disabled={busy} onClick={async () => { if (await onAnswer(null)) setMode('read') }}>Yes, erase it</button><button className="font-semibold underline" onClick={() => setMode('read')}>Keep it</button></p>
          ) : (
            <p className="flex gap-4 text-sm font-semibold">{!open && <button className="underline" onClick={() => setMode('edit')}>Change my answer</button>}<button className="underline" onClick={() => setMode('erase')}>Erase my answer</button></p>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error}</p>}
    </div>
  )
}
