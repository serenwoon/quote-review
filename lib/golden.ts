import type { Cell, GoldenDoc, GoldenTrap } from './types'

// 추출 스키마의 축 → 골든셋(docs/labeling-guide.md)의 함정 이름. 짝이 없는 축은 빈 배열이다.
export const FIELD_TO_TRAP: Record<string, string[]> = {
  date_bases: ['자격기준일', '가점기준일'],
  requirements: ['필수와우대'],
  bonus_stacking: ['가점중복'],
  bonus_conditions: ['가점중복', '가점기준일'],
  documents: ['서류리드타임'],
  post_result_deadlines: [],
}

// hiring-traps probe/where.py 의 NORM 그대로 — 태그를 지우고 공백을 지운다.
export function norm(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, '')
}

/** 가장 긴 공통 부분 문자열의 길이. 둘 다 짧아서 표 하나로 충분하다. */
export function longestCommonRun(a: string, b: string): number {
  if (!a || !b) return 0
  let prev = new Array<number>(b.length + 1).fill(0)
  let best = 0
  for (let i = 1; i <= a.length; i++) {
    const cur = new Array<number>(b.length + 1).fill(0)
    for (let j = 1; j <= b.length; j++) {
      if (a[i - 1] === b[j - 1]) {
        cur[j] = prev[j - 1] + 1
        if (cur[j] > best) best = cur[j]
      }
    }
    prev = cur
  }
  return best
}

// 골든셋의 근거 인용은 사람이 옮긴 조각이고 기계 인용은 다른 자리에서 시작한다. 한쪽이 다른 쪽을
// 품는 일은 드물어서, 공통으로 이어지는 글자가 이만큼 있으면 같은 자리를 가리킨 것으로 본다.
const MIN_RUN = 12

export function overlaps(a: string, b: string): boolean {
  const x = norm(a)
  const y = norm(b)
  if (x.length < MIN_RUN || y.length < MIN_RUN) return false
  return longestCommonRun(x, y) >= MIN_RUN
}

export interface GoldenMatch {
  trap: string
  label: GoldenTrap
  overlapping: number
}

/** 이 칸의 축에 붙는 골든셋 함정과, 그 근거 인용 중 이 칸의 인용과 겹치는 개수. */
export function goldenFor(cell: Cell, doc: GoldenDoc | undefined): GoldenMatch[] {
  if (!doc?.함정) return []
  const traps = FIELD_TO_TRAP[cell.field] ?? []
  const out: GoldenMatch[] = []
  for (const trap of traps) {
    const label = doc.함정[trap]
    if (!label) continue
    const overlapping = (label.근거 ?? []).filter((e) => overlaps(e.인용, cell.quote)).length
    out.push({ trap, label, overlapping })
  }
  return out
}
