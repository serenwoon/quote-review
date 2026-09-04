import { describe, expect, it } from 'vitest'
import { SCHEMA, STORAGE_KEY, fileName, loadLabels, mergeLabels, parseLabelFile, saveLabels, toLabelFile } from './labels'
import type { Labels } from './types'

function memory(): Storage {
  const m = new Map<string, string>()
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: () => null,
    length: 0,
  }
}

const labels: Labels = {
  'a:0': { verdict: '선다', note: '', at: '2026-09-04T01:00:00Z' },
  'a:1': { verdict: '판단 불가', note: '따옴표만 다르다', at: '2026-09-04T01:01:00Z' },
}

describe('브라우저 저장소', () => {
  it('저장한 것을 그대로 읽는다', () => {
    const s = memory()
    expect(saveLabels(labels, s)).toBe(true)
    expect(loadLabels(s)).toEqual(labels)
  })
  it('없으면 빈 것, 깨졌으면 빈 것, 저장소가 없어도 죽지 않는다', () => {
    expect(loadLabels(memory())).toEqual({})
    const s = memory()
    s.setItem(STORAGE_KEY, '{not json')
    expect(loadLabels(s)).toEqual({})
    s.setItem(STORAGE_KEY, JSON.stringify({ 'a:0': { verdict: '모름', note: '', at: '1' }, 'a:1': labels['a:1'] }))
    expect(loadLabels(s)).toEqual({ 'a:1': labels['a:1'] })
    expect(loadLabels(undefined)).toEqual({})
    expect(saveLabels(labels, undefined)).toBe(true)
  })
  it('setItem 이 던지면 false 를 돌려준다', () => {
    const s = memory()
    s.setItem = () => {
      throw new Error('quota')
    }
    expect(saveLabels(labels, s)).toBe(false)
  })
})

describe('라벨 파일', () => {
  const ds = { built: '2026-09-04', source: { repo: 'r', commit: 'c', pymupdf: '1.28.0' } }
  it('내보낸 것을 다시 읽으면 같다', () => {
    const file = toLabelFile(labels, ds, '2026-09-04T02:00:00Z')
    expect(file.schema).toBe(SCHEMA)
    const back = parseLabelFile(JSON.stringify(file), new Set(['a:0', 'a:1']))
    expect(back.error).toBeUndefined()
    expect(back.labels).toEqual(labels)
    expect(back.unknown).toEqual([])
    expect(back.dropped).toBe(0)
  })
  it('모르는 칸은 버리지 않고 따로 알리고, 깨진 라벨은 세어 버린다', () => {
    const file = toLabelFile({ ...labels, 'z:9': labels['a:0'] }, ds, 'x')
    const text = JSON.stringify(file).replace('"z:9"', '"z:9"').replace(/"a:1":\{[^}]+\}/, '"a:1":{"verdict":"?"}')
    const back = parseLabelFile(text, new Set(['a:0', 'a:1']))
    expect(back.unknown).toEqual(['z:9'])
    expect(back.dropped).toBe(1)
    expect(Object.keys(back.labels).sort()).toEqual(['a:0', 'z:9'])
  })
  it('JSON 이 아니거나 schema 가 다르면 오류 문장이 선다', () => {
    expect(parseLabelFile('nope', new Set()).error).toBe('JSON 이 아니다')
    expect(parseLabelFile('[]', new Set()).error).toBeDefined()
    expect(parseLabelFile(JSON.stringify({ schema: 'other', labels: {} }), new Set()).error).toContain('schema')
    expect(parseLabelFile(JSON.stringify({ schema: SCHEMA }), new Set()).error).toBe('labels 가 없다')
  })
})

describe('mergeLabels', () => {
  it('같은 칸이면 나중에 찍은 쪽이 이긴다', () => {
    const older = { 'a:0': { verdict: '선다' as const, note: '', at: '2026-09-04T01:00:00Z' } }
    const newer = { 'a:0': { verdict: '안 선다' as const, note: '다시 봄', at: '2026-09-04T03:00:00Z' } }
    expect(mergeLabels(older, newer)['a:0'].verdict).toBe('안 선다')
    expect(mergeLabels(newer, older)['a:0'].verdict).toBe('안 선다')
    expect(Object.keys(mergeLabels(older, { 'b:0': newer['a:0'] }))).toEqual(['a:0', 'b:0'])
  })
})

describe('fileName', () => {
  it('날짜와 시각이 들어간다', () => {
    expect(fileName(new Date(2026, 8, 4, 9, 5))).toBe('quote-review-labels-20260904-0905.json')
  })
})
