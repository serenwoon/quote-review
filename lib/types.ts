export type Seat = '한 줄' | '걸침' | '못 찾음'
export type BandName = '작다' | '본문' | '크다'
export type Verdict = '선다' | '안 선다' | '판단 불가'

export interface Band {
  band: BandName
  size: number
  rel: number
  y: number
}

export interface Where {
  lines: number
  page: number
  first: Band
  smallest: Band
  marks: string[]
  weak_only: boolean
  repeated: boolean
  line: string
}

export interface Cell {
  id: string
  doc: string
  field: string
  path: string
  label: string
  quote: string
  page: number | null
  grid: Record<string, boolean>
  where: Where | null
}

export interface Doc {
  id: string
  org: string
  title: string
  posted: string
  pages: number
  body_size: number
  cells: number
  seat: Record<Seat, number>
  golden: boolean
}

export interface GoldenEvidence {
  인용: string
}

export interface GoldenTrap {
  판정?: string
  값?: string
  위치등급?: string
  근거?: GoldenEvidence[]
  메모?: string
}

export interface GoldenDoc {
  fileNo?: string
  기관?: string
  라벨러?: string
  라벨일?: string
  함정?: Record<string, GoldenTrap>
  [key: string]: unknown
}

export interface Dataset {
  built: string
  source: { repo: string; commit: string | null; pymupdf: string }
  skipped_no_pdf: string[]
  unparsed: string[]
  totals: {
    cells: number
    grid_missing: Record<string, number>
    seat: Record<Seat, number>
  }
  documents: Doc[]
  cells: Cell[]
  golden: Record<string, GoldenDoc>
}

export interface Label {
  verdict: Verdict
  note: string
  at: string
}

export type Labels = Record<string, Label>

export interface LabelFile {
  schema: string
  built: string
  source: Dataset['source']
  exported: string
  labels: Labels
}
