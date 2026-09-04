import type { BandName, Cell, Label, Labels, Seat } from './types'

// hiring-traps probe/recheck.py 의 두 손잡이 그대로. 칸을 늘리지 않는다.
export const ORDERS = ['기본', 'sort=True'] as const
export const STRIPS = ['그대로', '+공백', '+태그', '+제어문자'] as const
export const GRID_KEYS: string[] = ORDERS.flatMap((o) => STRIPS.map((s) => `${o}|${s}`))
// where.py 가 분모로 쓰는 칸. 이 칸이 정답이라는 뜻은 아니다.
export const PIVOT = '기본|+태그'

export const SEATS: Seat[] = ['한 줄', '걸침', '못 찾음']
export const BANDS: BandName[] = ['작다', '본문', '크다']

export function seatOf(c: Cell): Seat {
  if (!c.where) return '못 찾음'
  return c.where.lines === 1 ? '한 줄' : '걸침'
}

export interface Summary {
  cells: number
  located: number
  missing: Record<string, number>
  seat: Record<Seat, number>
  band: Record<BandName, number>
  marks: Record<string, number>
  weakOnly: number
}

export function summarize(cells: Cell[]): Summary {
  const missing: Record<string, number> = Object.fromEntries(GRID_KEYS.map((k) => [k, 0]))
  const seat: Record<Seat, number> = { '한 줄': 0, 걸침: 0, '못 찾음': 0 }
  const band: Record<BandName, number> = { 작다: 0, 본문: 0, 크다: 0 }
  const marks: Record<string, number> = {}
  let weakOnly = 0
  for (const c of cells) {
    for (const k of GRID_KEYS) if (!c.grid[k]) missing[k] += 1
    seat[seatOf(c)] += 1
    if (c.where) {
      band[c.where.first.band] += 1
      for (const m of c.where.marks) marks[m] = (marks[m] ?? 0) + 1
      if (c.where.weak_only) weakOnly += 1
    }
  }
  return { cells: cells.length, located: seat['한 줄'] + seat['걸침'], missing, seat, band, marks, weakOnly }
}

/** 사람 판정이 격자의 피벗 칸과 갈리는가. 「판단 불가」는 어느 쪽이든 갈림으로 센다. */
export function disagrees(cell: Cell, label: Label | undefined): boolean {
  if (!label) return false
  const grid = Boolean(cell.grid[PIVOT])
  if (label.verdict === '판단 불가') return true
  return grid ? label.verdict === '안 선다' : label.verdict === '선다'
}

export interface Judged {
  judged: number
  disagree: number
  unsure: number
}

export function countJudged(cells: Cell[], labels: Labels): Judged {
  let judged = 0
  let disagree = 0
  let unsure = 0
  for (const c of cells) {
    const l = labels[c.id]
    if (!l) continue
    judged += 1
    if (l.verdict === '판단 불가') unsure += 1
    if (disagrees(c, l)) disagree += 1
  }
  return { judged, disagree, unsure }
}

export type JudgedFilter = 'all' | 'yes' | 'no' | 'disagree'

export interface Filter {
  doc?: string
  field?: string
  seat?: Seat | ''
  judged?: JudgedFilter
}

export function filterCells(cells: Cell[], labels: Labels, f: Filter): Cell[] {
  return cells.filter((c) => {
    if (f.doc && c.doc !== f.doc) return false
    if (f.field && c.field !== f.field) return false
    if (f.seat && seatOf(c) !== f.seat) return false
    const l = labels[c.id]
    if (f.judged === 'yes' && !l) return false
    if (f.judged === 'no' && l) return false
    if (f.judged === 'disagree' && !disagrees(c, l)) return false
    return true
  })
}

export function fieldsOf(cells: Cell[]): { field: string; n: number }[] {
  const n: Record<string, number> = {}
  for (const c of cells) n[c.field] = (n[c.field] ?? 0) + 1
  return Object.entries(n)
    .map(([field, count]) => ({ field, n: count }))
    .sort((a, b) => b.n - a.n)
}

export function pct(n: number, d: number): string {
  if (!d) return '0%'
  return `${((n / d) * 100).toFixed(1)}%`
}
