import { GRID_KEYS, PIVOT, disagrees, seatOf } from '@/lib/summarize'
import type { Cell, Label, Labels } from '@/lib/types'

export function GridSquares({ cell }: { cell: Cell }) {
  return (
    <span className="sq" title={GRID_KEYS.map((k) => `${k}: ${cell.grid[k] ? '찾음' : '못 찾음'}`).join('\n')}>
      {GRID_KEYS.map((k) => (
        <i key={k} className={`${cell.grid[k] ? '' : 'x'} ${k === PIVOT ? 'p' : ''}`} />
      ))}
    </span>
  )
}

export function VerdictChip({ cell, label }: { cell: Cell; label: Label | undefined }) {
  if (!label) return <span className="chip">—</span>
  const cls = label.verdict === '선다' ? 'yes' : label.verdict === '안 선다' ? 'no' : 'unsure'
  return (
    <>
      <span className={`chip ${cls}`}>{label.verdict}</span>
      {disagrees(cell, label) ? <span className="chip dis">갈림</span> : null}
    </>
  )
}

export function CellTable({ cells, labels, selectedId, onSelect }: { cells: Cell[]; labels: Labels; selectedId: string; onSelect: (id: string) => void }) {
  if (!cells.length) return <div className="card empty">이 조건에 맞는 칸이 없다.</div>
  return (
    <div className="card cells">
      <table className="cells-t">
        <thead>
          <tr>
            <th>#</th>
            <th>축</th>
            <th>인용</th>
            <th>격자</th>
            <th>자리</th>
            <th>크기</th>
            <th>표시</th>
            <th>판정</th>
          </tr>
        </thead>
        <tbody>
          {cells.map((c, i) => (
            <tr key={c.id} className={c.id === selectedId ? 'on' : undefined} onClick={() => onSelect(c.id)}>
              <td className="n">{i + 1}</td>
              <td>
                <span className="field">{c.field}</span>
              </td>
              <td className="q" title={c.quote}>
                {c.quote.replace(/<[^>]+>/g, ' ')}
              </td>
              <td>
                <GridSquares cell={c} />
              </td>
              <td className="n">{c.where ? (c.where.lines === 1 ? '한 줄' : `${c.where.lines}줄`) : '못 찾음'}</td>
              <td className="n">{c.where ? c.where.first.band : ''}</td>
              <td className="n">{c.where ? c.where.marks.map((m) => m.replace(' 괄호', '')).join(' ') : ''}</td>
              <td>
                <VerdictChip cell={c} label={labels[c.id]} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {seatOf(cells[0]) ? null : null}
    </div>
  )
}
