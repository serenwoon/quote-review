import { BANDS, ORDERS, PIVOT, SEATS, STRIPS, pct, type Judged, type Summary } from '@/lib/summarize'

const SEAT_COLOR: Record<string, string> = { '한 줄': 'var(--found)', 걸침: '#7cb08f', '못 찾음': 'var(--missing)' }

export function SeatBar({ seat, total, height = 22 }: { seat: Record<string, number>; total: number; height?: number }) {
  let x = 0
  return (
    <svg className="bar" viewBox="0 0 100 10" preserveAspectRatio="none" style={{ height }} role="img" aria-label="인용이 줄에 앉는 모양">
      {SEATS.map((s) => {
        const w = total ? (seat[s] / total) * 100 : 0
        const el = <rect key={s} x={x} y={0} width={w} height={10} fill={SEAT_COLOR[s]} />
        x += w
        return el
      })}
    </svg>
  )
}

export function Overview({ summary, judged, docs }: { summary: Summary; judged: Judged; docs: number }) {
  const s = summary
  return (
    <section className="overview" aria-label="전체 요약">
      <div className="card">
        <h2>인용 {s.cells}칸이 PDF 줄에 어떻게 앉나 — 문서 {docs}건</h2>
        <SeatBar seat={s.seat} total={s.cells} />
        <div className="legend">
          {SEATS.map((k) => (
            <span key={k}>
              <i className="sw" style={{ background: SEAT_COLOR[k] }} />
              {k} {s.seat[k]} <small style={{ color: 'var(--muted)' }}>({pct(s.seat[k], s.cells)})</small>
            </span>
          ))}
        </div>
        <p className="note">
          「못 찾음」은 격자의 「기본 · +태그」 칸과 같은 수다. 자리와 표시는 원문에 선 {s.located}칸에서만 잰다 — 글자 크기 작다 {s.band['작다']} · 본문 {s.band['본문']} · 크다{' '}
          {s.band['크다']}, 표시 {Object.entries(s.marks).map(([m, n]) => `${m} ${n}`).join(' · ') || '없음'}, 괄호밖에 없는 것 {s.weakOnly}.
        </p>
      </div>

      <div className="card">
        <h2>격자 — 원문에서 못 찾은 칸. 손잡이가 둘이다</h2>
        <table className="grid8">
          <thead>
            <tr>
              <th>읽기 순서 \ 지우는 것</th>
              {STRIPS.map((st) => (
                <th key={st}>{st}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ORDERS.map((o) => (
              <tr key={o}>
                <td>{o}</td>
                {STRIPS.map((st) => {
                  const k = `${o}|${st}`
                  return (
                    <td key={k} className={k === PIVOT ? 'pivot' : undefined}>
                      {s.missing[k]}
                      <small>{pct(s.missing[k], s.cells)}</small>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">
          같은 입력이다. 지우는 줄을 하나 더 쓰거나 읽기 순서를 바꿀 때마다 답이 움직인다. 어느 칸이 맞는지 이 화면은 정하지 않는다. 테두리 친 칸이 아래 「자리」의 분모다.
        </p>
      </div>

      <div className="card">
        <h2>사람 판정</h2>
        <div className="big">
          {judged.judged} <small style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 400 }}>/ {s.cells}칸</small>
        </div>
        <p className="note">
          격자의 테두리 칸과 갈린 것 <b>{judged.disagree}</b>{judged.judged ? ` (${pct(judged.disagree, judged.judged)})` : ''} · 판단 불가 {judged.unsure}. 갈림은 「격자는 찾았는데 사람은 안 선다」 또는 그 반대, 그리고 판단 불가 전부다.
        </p>
        <p className="note">
          판정은 이 브라우저에만 남는다. 아래에서 JSON 으로 내려받아 두고, 다른 기기에서는 불러온다. {BANDS.length === 3 ? '' : ''}
        </p>
      </div>
    </section>
  )
}
