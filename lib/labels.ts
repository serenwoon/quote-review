import type { Dataset, Label, LabelFile, Labels, Verdict } from './types'

export const SCHEMA = 'quote-review/labels@1'
export const STORAGE_KEY = SCHEMA
export const VERDICTS: Verdict[] = ['선다', '안 선다', '판단 불가']

function isVerdict(v: unknown): v is Verdict {
  return typeof v === 'string' && (VERDICTS as string[]).includes(v)
}

function isLabel(v: unknown): v is Label {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return isVerdict(o.verdict) && typeof o.note === 'string' && typeof o.at === 'string'
}

/** 브라우저 저장소에서 읽는다. 없거나 깨졌으면 빈 것으로 시작한다 — 판정은 사람이 다시 찍으면 된다. */
export function loadLabels(storage: Pick<Storage, 'getItem'> | undefined): Labels {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    return sanitize(parsed)
  } catch {
    return {}
  }
}

export function saveLabels(labels: Labels, storage: Pick<Storage, 'setItem'> | undefined): boolean {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(labels))
    return true
  } catch {
    return false
  }
}

function sanitize(v: unknown): Labels {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  const out: Labels = {}
  for (const [id, label] of Object.entries(v as Record<string, unknown>)) {
    if (isLabel(label)) out[id] = { verdict: label.verdict, note: label.note, at: label.at }
  }
  return out
}

export function toLabelFile(labels: Labels, ds: Pick<Dataset, 'built' | 'source'>, exported: string): LabelFile {
  return { schema: SCHEMA, built: ds.built, source: ds.source, exported, labels }
}

export interface ParsedLabels {
  labels: Labels
  unknown: string[]
  dropped: number
  error?: string
}

/** 내려받았던 파일을 다시 읽는다. 모르는 칸은 버리지 않고 따로 알린다 — 데이터가 다시 만들어졌을 수 있다. */
export function parseLabelFile(text: string, knownIds: Set<string>): ParsedLabels {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { labels: {}, unknown: [], dropped: 0, error: 'JSON 이 아니다' }
  }
  if (!parsed || typeof parsed !== 'object') return { labels: {}, unknown: [], dropped: 0, error: '객체가 아니다' }
  const o = parsed as Record<string, unknown>
  if (o.schema !== SCHEMA) return { labels: {}, unknown: [], dropped: 0, error: `schema 가 ${SCHEMA} 가 아니다` }
  const raw = o.labels
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { labels: {}, unknown: [], dropped: 0, error: 'labels 가 없다' }
  const labels: Labels = {}
  const unknown: string[] = []
  let dropped = 0
  for (const [id, label] of Object.entries(raw as Record<string, unknown>)) {
    if (!isLabel(label)) {
      dropped += 1
      continue
    }
    if (!knownIds.has(id)) unknown.push(id)
    labels[id] = { verdict: label.verdict, note: label.note, at: label.at }
  }
  return { labels, unknown, dropped }
}

/** 둘을 합친다. 같은 칸이면 나중에 찍은 쪽이 이긴다. */
export function mergeLabels(a: Labels, b: Labels): Labels {
  const out: Labels = { ...a }
  for (const [id, label] of Object.entries(b)) {
    const cur = out[id]
    if (!cur || cur.at <= label.at) out[id] = label
  }
  return out
}

export function fileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `quote-review-labels-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}.json`
}
