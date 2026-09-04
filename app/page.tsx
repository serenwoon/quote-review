'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { CellDetail } from '@/components/CellDetail'
import { CellTable } from '@/components/CellTable'
import { DocList } from '@/components/DocList'
import { LabelBar } from '@/components/LabelBar'
import { Overview } from '@/components/Overview'
import { loadDataset } from '@/lib/data'
import { VERDICTS, fileName, loadLabels, mergeLabels, parseLabelFile, saveLabels, toLabelFile } from '@/lib/labels'
import { SEATS, countJudged, fieldsOf, filterCells, summarize, type JudgedFilter } from '@/lib/summarize'
import type { Dataset, Labels, Seat, Verdict } from '@/lib/types'

function storage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

export default function Page() {
  const [ds, setDs] = useState<Dataset | null>(null)
  const [error, setError] = useState('')
  const [labels, setLabels] = useState<Labels>({})
  const [doc, setDoc] = useState('')
  const [field, setField] = useState('')
  const [seat, setSeat] = useState<Seat | ''>('')
  const [judgedF, setJudgedF] = useState<JudgedFilter>('all')
  const [selectedId, setSelectedId] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadDataset().then(setDs, (e: Error) => setError(e.message))
    setLabels(loadLabels(storage()))
  }, [])

  const persist = useCallback((next: Labels) => {
    setLabels(next)
    if (!saveLabels(next, storage())) setMessage('브라우저 저장소에 못 썼다 — JSON 으로 내려받아 두라')
  }, [])

  const cells = ds?.cells ?? []
  const summary = useMemo(() => summarize(cells), [cells])
  const judged = useMemo(() => countJudged(cells, labels), [cells, labels])
  const fields = useMemo(() => fieldsOf(cells), [cells])
  const visible = useMemo(() => filterCells(cells, labels, { doc, field, seat, judged: judgedF }), [cells, labels, doc, field, seat, judgedF])
  const judgedByDoc = useMemo(() => {
    const m: Record<string, number> = {}
    for (const c of cells) if (labels[c.id]) m[c.doc] = (m[c.doc] ?? 0) + 1
    return m
  }, [cells, labels])

  const index = visible.findIndex((c) => c.id === selectedId)
  const selected = index >= 0 ? visible[index] : undefined
  const selectedDoc = ds?.documents.find((d) => d.id === selected?.doc)

  const label = useCallback(
    (verdict: Verdict, note: string) => {
      if (!selected) return
      persist({ ...labels, [selected.id]: { verdict, note, at: new Date().toISOString() } })
    },
    [labels, persist, selected],
  )
  const clear = useCallback(() => {
    if (!selected) return
    const next = { ...labels }
    delete next[selected.id]
    persist(next)
  }, [labels, persist, selected])
  const move = useCallback(
    (d: number) => {
      if (!visible.length) return
      const i = index < 0 ? 0 : Math.min(visible.length - 1, Math.max(0, index + d))
      setSelectedId(visible[i].id)
    },
    [index, visible],
  )

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT')) return
      if (e.key === 'j') move(1)
      else if (e.key === 'k') move(-1)
      else if (e.key === '1' || e.key === '2' || e.key === '3') {
        if (!selected) return
        const v = VERDICTS[Number(e.key) - 1]
        persist({ ...labels, [selected.id]: { verdict: v, note: labels[selected.id]?.note ?? '', at: new Date().toISOString() } })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [labels, move, persist, selected])

  function exportLabels() {
    if (!ds) return
    const file = toLabelFile(labels, ds, new Date().toISOString())
    const blob = new Blob([JSON.stringify(file, null, 1)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName(new Date())
    a.click()
    URL.revokeObjectURL(url)
    setMessage(`${Object.keys(labels).length}칸을 ${a.download} 로 내려받았다`)
  }

  async function importLabels(f: File) {
    const text = await f.text()
    const known = new Set(cells.map((c) => c.id))
    const r = parseLabelFile(text, known)
    if (r.error) {
      setMessage(`불러오지 못했다 — ${r.error}`)
      return
    }
    persist(mergeLabels(labels, r.labels))
    setMessage(
      `${Object.keys(r.labels).length}칸을 합쳤다 (같은 칸은 나중 것이 이긴다)` +
        (r.unknown.length ? ` · 지금 데이터에 없는 칸 ${r.unknown.length}` : '') +
        (r.dropped ? ` · 서식이 깨진 라벨 ${r.dropped} 버림` : ''),
    )
  }

  return (
    <div className="page">
      <header className="masthead">
        <h1>
          <code>quote-review</code> — 인용이 원문에 서는지, 사람이 본다
        </h1>
        <p>문서 AI 가 공공기관 채용공고에서 뽑은 인용 한 칸마다, 원본 PDF 와의 대조 격자 여덟 칸과 그 줄의 자리를 놓고 사람이 「선다 / 안 선다 / 판단 불가」를 찍는다. 함정이냐 아니냐는 정하지 않는다.</p>
        {ds ? (
          <div className="facts">
            <span>
              재료 <a href={ds.source.repo}>hiring-traps</a> {ds.source.commit ?? ''}
            </span>
            <span>PyMuPDF {ds.source.pymupdf}</span>
            <span>만든 날 {ds.built}</span>
            <span>
              문서 {ds.documents.length}건 · 인용 {ds.totals.cells}칸
            </span>
            {ds.skipped_no_pdf.length ? <span>PDF 없어 건너뜀 {ds.skipped_no_pdf.length}</span> : null}
          </div>
        ) : null}
      </header>

      {error ? <div className="status error">{error}</div> : null}
      {!ds && !error ? <div className="status">데이터를 읽는 중…</div> : null}

      {ds ? (
        <>
          <Overview summary={summary} judged={judged} docs={ds.documents.length} />
          <LabelBar judged={judged.judged} total={summary.cells} message={message} onExport={exportLabels} onImport={importLabels} />

          <section className="work">
            <DocList docs={ds.documents} selected={doc} judgedByDoc={judgedByDoc} totalCells={summary.cells} onSelect={(id) => { setDoc(id); setSelectedId('') }} />

            <div>
              <div className="filters">
                <label>
                  축{' '}
                  <select value={field} onChange={(e) => setField(e.target.value)}>
                    <option value="">전부</option>
                    {fields.map((f) => (
                      <option key={f.field} value={f.field}>
                        {f.field} ({f.n})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  자리{' '}
                  <select value={seat} onChange={(e) => setSeat(e.target.value as Seat | '')}>
                    <option value="">전부</option>
                    {SEATS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  판정{' '}
                  <select value={judgedF} onChange={(e) => setJudgedF(e.target.value as JudgedFilter)}>
                    <option value="all">전부</option>
                    <option value="no">아직 없음</option>
                    <option value="yes">있음</option>
                    <option value="disagree">격자와 갈림</option>
                  </select>
                </label>
                <span className="count">{visible.length}칸</span>
              </div>
              <CellTable cells={visible} labels={labels} selectedId={selectedId} onSelect={setSelectedId} />
            </div>

            {selected ? (
              <CellDetail cell={selected} doc={selectedDoc} golden={ds.golden[selected.doc]} label={labels[selected.id]} index={index} count={visible.length} onLabel={label} onClear={clear} onPrev={() => move(-1)} onNext={() => move(1)} />
            ) : (
              <aside className="card detail empty">칸을 고르면 격자 여덟 칸과 줄의 자리가 여기 나온다.</aside>
            )}
          </section>

          <footer className="foot">
            <p>
              격자와 자리는 hiring-traps 의 <code>probe/recheck.py</code> 와 <code>probe/where.py</code> 를 그대로 옮겨 계산했다. 「기본 · +태그」 칸을 분모로 쓴 것도 그쪽을 따랐고, 그 칸이 정답이라는 뜻은 아니다.
            </p>
            <p>원본 PDF 는 여기 없다. 인용과, 인용이 걸린 줄 한 줄만 실었다. 전화번호 꼴은 가렸다.</p>
            <p>판정은 이 브라우저의 저장소에만 남는다. 다른 기기로 옮기려면 JSON 으로 내려받아 불러온다. 서버는 없다.</p>
          </footer>
        </>
      ) : null}
    </div>
  )
}
