import { SEATS } from '@/lib/summarize'
import type { Doc } from '@/lib/types'

const SEAT_COLOR: Record<string, string> = { '한 줄': 'var(--found)', 걸침: '#7cb08f', '못 찾음': 'var(--missing)' }

export function DocList({
  docs,
  selected,
  judgedByDoc,
  totalCells,
  onSelect,
}: {
  docs: Doc[]
  selected: string
  judgedByDoc: Record<string, number>
  totalCells: number
  onSelect: (id: string) => void
}) {
  const allJudged = Object.values(judgedByDoc).reduce((a, b) => a + b, 0)
  return (
    <nav className="card doclist" aria-label="문서 목록">
      <button className={selected === '' ? 'on' : undefined} onClick={() => onSelect('')}>
        <div className="row1">
          <span className="org">전체 {docs.length}건</span>
          <span className="n">
            {allJudged}/{totalCells}
          </span>
        </div>
      </button>
      {docs.map((d) => (
        <button key={d.id} className={selected === d.id ? 'on' : undefined} onClick={() => onSelect(d.id)} title={d.title}>
          <div className="row1">
            <span className="org">
              {d.org || d.id}
              {d.golden ? <span className="tag">골든셋</span> : null}
            </span>
            <span className="n">
              {judgedByDoc[d.id] ?? 0}/{d.cells}
            </span>
          </div>
          <div className="mini" aria-hidden>
            {SEATS.map((s) => (
              <span key={s} style={{ width: `${d.cells ? (d.seat[s] / d.cells) * 100 : 0}%`, background: SEAT_COLOR[s] }} />
            ))}
          </div>
        </button>
      ))}
    </nav>
  )
}
