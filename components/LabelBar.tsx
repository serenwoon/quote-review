import type { ChangeEvent } from 'react'

export function LabelBar({ judged, total, message, onExport, onImport }: { judged: number; total: number; message: string; onExport: () => void; onImport: (file: File) => void }) {
  function pick(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (f) onImport(f)
    e.target.value = ''
  }
  return (
    <div className="labelbar">
      <button onClick={onExport} disabled={!judged}>
        라벨 JSON 내려받기 ({judged}칸)
      </button>
      <label>
        라벨 JSON 불러오기
        <input type="file" accept="application/json,.json" onChange={pick} />
      </label>
      <span>
        {judged} / {total}칸 · 이 브라우저에 저장됨
      </span>
      <span className="msg">{message}</span>
    </div>
  )
}
