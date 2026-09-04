import { describe, expect, it } from 'vitest'
import { GRID_KEYS, PIVOT, countJudged, disagrees, fieldsOf, filterCells, seatOf, summarize } from './summarize'
import type { Cell, Labels } from './types'

function cell(id: string, opts: { lines?: number | null; pivot?: boolean; field?: string; band?: '작다' | '본문' | '크다'; marks?: string[] } = {}): Cell {
  const grid: Record<string, boolean> = Object.fromEntries(GRID_KEYS.map((k) => [k, true]))
  if (opts.pivot === false) grid[PIVOT] = false
  const lines = opts.lines === undefined ? 1 : opts.lines
  return {
    id,
    doc: id.split(':')[0],
    field: opts.field ?? 'requirements',
    path: `${opts.field ?? 'requirements'}[0]`,
    label: '',
    quote: '인용',
    page: 1,
    grid,
    where:
      lines === null
        ? null
        : {
            lines,
            page: 1,
            first: { band: opts.band ?? '본문', size: 10, rel: 0, y: 0.5 },
            smallest: { band: opts.band ?? '본문', size: 10, rel: 0, y: 0.5 },
            marks: opts.marks ?? [],
            weak_only: (opts.marks ?? []).length > 0 && (opts.marks ?? []).every((m) => m === '( 괄호'),
            repeated: false,
            line: '줄',
          },
  }
}

describe('seatOf', () => {
  it('한 줄 · 걸침 · 못 찾음을 가른다', () => {
    expect(seatOf(cell('a:0', { lines: 1 }))).toBe('한 줄')
    expect(seatOf(cell('a:1', { lines: 3 }))).toBe('걸침')
    expect(seatOf(cell('a:2', { lines: null }))).toBe('못 찾음')
  })
})

describe('summarize', () => {
  it('격자·자리·크기·표시를 센다', () => {
    const cells = [
      cell('a:0', { lines: 1, band: '작다', marks: ['( 괄호'] }),
      cell('a:1', { lines: 2, band: '크다', marks: ['※', '( 괄호'] }),
      cell('a:2', { lines: null, pivot: false }),
    ]
    const s = summarize(cells)
    expect(s.cells).toBe(3)
    expect(s.located).toBe(2)
    expect(s.seat).toEqual({ '한 줄': 1, 걸침: 1, '못 찾음': 1 })
    expect(s.missing[PIVOT]).toBe(1)
    expect(s.missing['기본|그대로']).toBe(0)
    expect(s.band).toEqual({ 작다: 1, 본문: 0, 크다: 1 })
    expect(s.marks).toEqual({ '( 괄호': 2, '※': 1 })
    expect(s.weakOnly).toBe(1)
  })

  it('빈 입력이면 전부 0 이다', () => {
    const s = summarize([])
    expect(s.cells).toBe(0)
    expect(Object.values(s.missing).every((n) => n === 0)).toBe(true)
  })
})

describe('disagrees — 사람 판정이 피벗 칸과 갈리는가', () => {
  const found = cell('a:0', { pivot: true })
  const missing = cell('a:1', { pivot: false })
  it('격자 O 인데 「안 선다」면 갈림', () => {
    expect(disagrees(found, { verdict: '안 선다', note: '', at: '1' })).toBe(true)
    expect(disagrees(found, { verdict: '선다', note: '', at: '1' })).toBe(false)
  })
  it('격자 X 인데 「선다」면 갈림', () => {
    expect(disagrees(missing, { verdict: '선다', note: '', at: '1' })).toBe(true)
    expect(disagrees(missing, { verdict: '안 선다', note: '', at: '1' })).toBe(false)
  })
  it('「판단 불가」는 어느 쪽이든 갈림, 판정이 없으면 갈림이 아니다', () => {
    expect(disagrees(found, { verdict: '판단 불가', note: '', at: '1' })).toBe(true)
    expect(disagrees(missing, { verdict: '판단 불가', note: '', at: '1' })).toBe(true)
    expect(disagrees(found, undefined)).toBe(false)
  })
})

describe('countJudged · filterCells · fieldsOf', () => {
  const cells = [cell('a:0', { pivot: true }), cell('a:1', { pivot: false, field: 'documents' }), cell('b:0', { pivot: true, lines: null })]
  const labels: Labels = {
    'a:0': { verdict: '안 선다', note: '', at: '2' },
    'a:1': { verdict: '안 선다', note: '', at: '2' },
  }
  it('판정 수와 갈림 수', () => {
    expect(countJudged(cells, labels)).toEqual({ judged: 2, disagree: 1, unsure: 0 })
  })
  it('문서·축·자리·판정 여부로 거른다', () => {
    expect(filterCells(cells, labels, { doc: 'a' }).map((c) => c.id)).toEqual(['a:0', 'a:1'])
    expect(filterCells(cells, labels, { field: 'documents' }).map((c) => c.id)).toEqual(['a:1'])
    expect(filterCells(cells, labels, { seat: '못 찾음' }).map((c) => c.id)).toEqual(['b:0'])
    expect(filterCells(cells, labels, { judged: 'no' }).map((c) => c.id)).toEqual(['b:0'])
    expect(filterCells(cells, labels, { judged: 'disagree' }).map((c) => c.id)).toEqual(['a:0'])
  })
  it('축은 많은 순서', () => {
    expect(fieldsOf(cells)).toEqual([
      { field: 'requirements', n: 2 },
      { field: 'documents', n: 1 },
    ])
  })
})
