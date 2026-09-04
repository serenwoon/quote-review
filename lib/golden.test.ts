import { describe, expect, it } from 'vitest'
import { FIELD_TO_TRAP, goldenFor, longestCommonRun, norm, overlaps } from './golden'
import type { Cell, GoldenDoc } from './types'

const doc: GoldenDoc = {
  fileNo: '3046290',
  함정: {
    자격기준일: { 판정: '있음', 값: '접수마감일 기준', 위치등급: 'C', 근거: [{ 인용: '없는 자로 병역의무를 필하였거나 면제된 자(접수마감일 기준)' }] },
    가점기준일: { 판정: '있음', 근거: [{ 인용: '(접수마감일 기준 2년 이내 선정자에 한함)' }] },
    필수와우대: { 판정: '명확', 근거: [{ 인용: '7. 우대사항 — 별도 절' }] },
  },
}

function cell(field: string, quote: string): Cell {
  return { id: `3046290:0`, doc: '3046290', field, path: `${field}[0]`, label: '', quote, page: 2, grid: {}, where: null }
}

describe('norm · overlaps', () => {
  it('태그와 공백을 지운다', () => {
    expect(norm('가 <br/>나  다')).toBe('가나다')
  })
  it('공통으로 이어지는 글자가 열둘 이상이면 겹침, 짧거나 딴 문장이면 아니다', () => {
    expect(longestCommonRun('가나다라', '나다')).toBe(2)
    expect(longestCommonRun('', '나다')).toBe(0)
    expect(overlaps('없는 자로 병역의무를 필하였거나 면제된 자(접수마감일 기준)', '◦ 남성의 경우, 병역의무를 필하였거나 면제된 자(접수마감일 기준)')).toBe(true)
    expect(overlaps('60세', '정년 60세에 도래하지 않은 자')).toBe(false)
    expect(overlaps('전혀 다른 문장이다 이것은 길이만 채운 문장', '남성의 경우 병역의무를 필하였거나 면제된 자')).toBe(false)
  })
})

describe('goldenFor', () => {
  it('축에 붙는 함정만 돌려주고 겹치는 근거를 센다', () => {
    const m = goldenFor(cell('date_bases', '◦ 남성의 경우, 병역의무를 필하였거나 면제된 자(접수마감일 기준)'), doc)
    expect(m.map((x) => x.trap)).toEqual(['자격기준일', '가점기준일'])
    expect(m[0].overlapping).toBe(1)
    expect(m[1].overlapping).toBe(0)
  })
  it('골든셋이 없거나 짝이 없는 축이면 빈 배열', () => {
    expect(goldenFor(cell('date_bases', 'x'), undefined)).toEqual([])
    expect(goldenFor(cell('post_result_deadlines', 'x'), doc)).toEqual([])
    expect(FIELD_TO_TRAP.post_result_deadlines).toEqual([])
  })
})
