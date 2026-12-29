import { useTicker } from '../../platform/motion'
import './slambook.css'

const Q = [['Mountains or Beach?', 'Beach!'], ['You, in three words', 'Loud, late, lovely'], ['Your most useless talent', 'Naming clouds']]
export default function SlambookPreview() {
  const [q, a] = Q[useTicker(2600) % Q.length]
  return (
    <div className="absolute inset-0 flex items-center justify-center overflow-hidden" style={{ background: 'radial-gradient(120% 90% at 50% 0%, #fb7185, #7f1d3f 80%)' }}>
      <div className="sb sb-paper sb-lined tile-bob mb-6 h-28 w-48 -rotate-3 rounded-lg shadow-2xl" style={{ padding: '12px 8px 0 44px' }}>
        <div key={q} className="sb-flip"><p className="sb-hand text-lg">{q}</p><p className="sb-note sb-hand mt-1 text-lg">{a}</p></div>
      </div>
    </div>
  )
}
