import { useEffect, useState } from 'react'
import { goldenFor, overlaps } from '@/lib/golden'
import { VERDICTS } from '@/lib/labels'
import { ORDERS, PIVOT, STRIPS, disagrees } from '@/lib/summarize'
import type { Cell, Doc, GoldenDoc, Label, Verdict } from '@/lib/types'

const CLS: Record<Verdict, string> = { 선다: 'yes', '안 선다': 'no', '판단 불가': 'unsure' }

export function CellDetail({
  cell,
  doc,
  golden,
  label,
  index,
  count,
  onLabel,
  onClear,
  onPrev,
  onNext,
}: {
  cell: Cell
  doc: Doc | undefined
  golden: GoldenDoc | undefined
  label: Label | undefined
  index: number
  count: number
  onLabel: (verdict: Verdict, note: string) => void
  onClear: () => void
  onPrev: () => void
  onNext: () => void
}) {
  const [note, setNote] = useState(label?.note ?? '')
  useEffect(() => setNote(label?.note ?? ''), [cell.id, label?.note])

  const matches = goldenFor(cell, golden)
  const w = cell.where

  return (
    <aside className="card detail" aria-label="칸 상세">
      <h2>
        {doc?.org || cell.doc} · <span className="field">{cell.path}</span>
        {cell.label ? ` · ${cell.label}` : ''}
      </h2>
      <div className="quote">{cell.quote.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')}</div>

      <h3>격자 — 원문에서 찾았나</h3>
      <table className="grid8">
        <thead>
          <tr>
            <th />
            {STRIPS.map((s) => (
              <th key={s}>{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ORDERS.map((o) => (
            <tr key={o}>
              <td>{o}</td>
              {STRIPS.map((s) => {
                const k = `${o}|${s}`
                return (
                  <td key={k} className={k === PIVOT ? 'pivot' : undefined} style={{ textAlign: 'center', color: cell.grid[k] ? 'var(--found)' : 'var(--missing)' }}>
                    {cell.grid[k] ? 'O' : 'X'}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h3>자리 — 테두리 칸 기준</h3>
      {w ? (
        <dl>
          <dt>줄</dt>
          <dd>
            {w.lines === 1 ? '한 줄 안에 통째로' : `${w.lines}줄에 걸침`} · {w.page}쪽{cell.page && cell.page !== w.page ? ` (추출은 ${cell.page}쪽이라 했다)` : ''}
            {w.repeated ? ' · 같은 문자열이 문서에 두 번 이상 — 첫 자리를 썼다' : ''}
          </dd>
          <dt>글자 크기</dt>
          <dd>
            본문보다 {w.first.band === '본문' ? '같다' : w.first.band} — {w.first.size}pt (본문 {doc?.body_size ?? '?'}pt, 첫 줄 기준)
            {w.first.size !== w.smallest.size ? ` · 가장 작은 줄은 ${w.smallest.size}pt (${w.smallest.band})` : ''}
          </dd>
          <dt>세로 위치</dt>
          <dd>쪽의 {Math.round(w.first.y * 100)}% 지점</dd>
          <dt>표시</dt>
          <dd>
            {w.marks.length ? w.marks.join(' · ') : '없음'}
            {w.weak_only ? ' — 괄호뿐이라 「숨어 있다」의 근거로는 약하다' : ''}
          </dd>
          <dt>걸린 줄</dt>
          <dd>
            <div className="line">{w.line}</div>
          </dd>
        </dl>
      ) : (
        <p className="note">
          테두리 칸(기본 · +태그)에서 못 찾았다. 다른 칸에서 찾았다면 지우는 것이나 읽기 순서가 갈랐다는 뜻이고, 여덟 칸 전부 X 면 두 추출기가 같은 글자를 같이 잃었거나 인용이 원문과 다르다. 어느 쪽인지는 사람이 본다.
        </p>
      )}

      {matches.length ? (
        <div className="golden">
          <h3 style={{ margin: '0 0 6px' }}>골든셋 — 사람이 먼저 단 라벨 ({golden?.라벨일 ?? ''})</h3>
          {matches.map((m) => (
            <div key={m.trap} className="trap">
              <b>{m.trap}</b> · 판정 {m.label.판정 ?? '—'}
              {m.label.값 ? ` · ${m.label.값}` : ''}
              {m.label.위치등급 ? ` · 위치등급 ${m.label.위치등급}` : ''}
              {m.label.근거?.length ? (
                <ul>
                  {m.label.근거.map((e, i) => (
                    <li key={i} className={overlaps(e.인용, cell.quote) ? 'hit' : undefined}>
                      {e.인용}
                    </li>
                  ))}
                </ul>
              ) : null}
              {m.label.메모 ? <div style={{ color: 'var(--muted)', marginTop: 4 }}>{m.label.메모}</div> : null}
            </div>
          ))}
          <p className="note" style={{ margin: 0 }}>
            칠한 근거는 이 칸의 인용과 겹치는 것이다. 골든셋은 함정을 라벨한 것이고 이 화면은 인용을 보는 것이라, 겹침이 없는 것이 보통이다.
          </p>
        </div>
      ) : null}

      <div className="judge">
        <h3 style={{ margin: '0 0 8px' }}>이 인용이 원문에 서나 — 사람이 정한다</h3>
        <div className="btns">
          {VERDICTS.map((v, i) => (
            <button key={v} className={`${CLS[v]} ${label?.verdict === v ? 'on' : ''}`} onClick={() => onLabel(v, note)} title={`단축키 ${i + 1}`}>
              {v}
            </button>
          ))}
        </div>
        <textarea placeholder="메모 — 왜 그렇게 봤나. 따옴표만 다르다, 숫자가 빠졌다, 어순이 뒤집혔다…" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => label && onLabel(label.verdict, note)} />
        <div className="row">
          <span>
            {label ? (
              <>
                {disagrees(cell, label) ? <span className="chip dis">격자와 갈림</span> : <span className="chip">격자와 일치</span>}{' '}
                <button onClick={onClear}>지움</button>
              </>
            ) : (
              '아직 판정 없음'
            )}
          </span>
          <span>
            <button onClick={onPrev} disabled={index <= 0}>
              ← 앞
            </button>{' '}
            {index + 1} / {count}{' '}
            <button onClick={onNext} disabled={index >= count - 1}>
              뒤 →
            </button>
          </span>
        </div>
        <p className="note" style={{ marginTop: 8 }}>
          <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> 판정 · <kbd>j</kbd> <kbd>k</kbd> 다음·앞 칸
        </p>
      </div>
    </aside>
  )
}
