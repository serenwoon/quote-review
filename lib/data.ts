import type { Dataset } from './types'

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

export function dataUrl(): string {
  return `${BASE_PATH}/data/cells.json`
}

export async function loadDataset(): Promise<Dataset> {
  const res = await fetch(dataUrl())
  if (!res.ok) throw new Error(`데이터를 못 읽었다 — ${res.status} ${dataUrl()}`)
  return (await res.json()) as Dataset
}
