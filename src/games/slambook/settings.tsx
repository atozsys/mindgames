import { Section, Switch, chip, useGameSettings } from '../../platform/sdk'
import { COVERS, DEFAULTS, INKS, PAPERS } from './prefs'

export default function SlambookSettings() {
  const [s, set] = useGameSettings('slambook', DEFAULTS)
  return (
    <div className="space-y-6">
      <Section title="Cover">
        <div className="grid grid-cols-3 gap-2">
          {Object.entries(COVERS).map(([k, c]) => (
            <button key={k} className={chip(s.cover === k)} onClick={() => set({ cover: k })}><span className="mb-1 block h-8 rounded" style={{ background: c.css }} />{c.label}</button>
          ))}
        </div>
      </Section>
      <Section title="Paper">
        <div className="flex flex-wrap gap-2">{Object.entries(PAPERS).map(([k, l]) => <button key={k} className={chip(s.paper === k)} onClick={() => set({ paper: k })}>{l}</button>)}</div>
      </Section>
      <Section title="Ink">
        <div className="flex flex-wrap gap-2">{Object.entries(INKS).map(([k, c]) => <button key={k} className={chip(s.ink === k)} onClick={() => set({ ink: k })}><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: c.css }} />{c.label}</button>)}</div>
      </Section>
      <Switch label="Handwriting" on={s.hand} onChange={(hand: boolean) => set({ hand })} />
    </div>
  )
}
