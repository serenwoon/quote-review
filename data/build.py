"""hiring-traps 의 추출 결과와 원본 PDF 에서 검토 화면이 읽을 JSON 한 파일을 만든다.

    python data/build.py --hiring-traps ../hiring-traps --out public/data/cells.json

계산은 hiring-traps 의 probe/recheck.py (8 칸 격자) 와 probe/where.py (줄 자리) 를
그대로 옮긴 것이다. 두 스크립트가 낸 수 -- 못 찾은 칸 550·258·171·107 과
523·357·283·283, 한 줄 317·걸침 305·못 찾음 171 -- 가 여기서도 그대로 나와야
한다. 안 나오면 이 빌더가 틀린 것이다. tests/test_build.py 가 그것을 본다.

원본 PDF 는 여기 없다. hiring-traps 의 fixtures/live 에 있어야 하고 그 폴더는
gitignore 대상이다. probe/collect.py 로 받는다. 이 빌더는 네트워크를 안 쓴다.
"""
import argparse
import datetime as dt
import io
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

for _s in (sys.stdout, sys.stderr):
    if hasattr(_s, "reconfigure"):
        _s.reconfigure(encoding="utf-8", errors="replace")

# recheck.py 의 STRIP · ORDER 그대로. 칸을 늘리지 않는다.
STRIP = [
    ("그대로", lambda s: s),
    ("+공백", lambda s: re.sub(r"\s+", "", s)),
    ("+태그", lambda s: re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", s))),
    ("+제어문자", lambda s: re.sub(r"[\x00-\x1f]", "", re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", s)))),
]
ORDER = [("기본", False), ("sort=True", True)]

# where.py 의 NORM · MARKS · 자리 규칙 그대로.
NORM = lambda s: re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", s))
MARKS = [("※", "※"), ("*", "*"), ("（", "（"), ("주)", "주)"), ("註", "註"), ("(", "( 괄호")]
WEAK = {"( 괄호", "（"}
LINE_CHARS = 200          # 걸린 줄의 원문은 이 길이까지만 싣는다
# 걸린 줄에는 담당자 전화가 딸려 나올 수 있다(20 건 PDF 에 전화 패턴 37 개). 인용 자체에는
# 없지만 줄에는 있을 수 있어 가린다. 앞뒤 줄은 애초에 싣지 않는다.
PHONE = re.compile(r"(?<!\d)(0\d{1,2})[-.\s]?(\d{3,4})[-.\s]?(\d{4})(?!\d)")


def mask_phone(s):
    return PHONE.sub(lambda m: m.group(1) + "-****-****", s)


def payload(path):
    raw = json.load(io.open(path, encoding="utf-8"))
    try:
        return json.loads(raw["output"][0]["content"][0]["text"]), True
    except (KeyError, IndexError, TypeError, ValueError):
        return raw, False


def quote_records(node, path, found):
    """quote 를 긁되 어느 항목의 것인지(경로·이웃 값·쪽)를 같이 든다.

    recheck.py 의 quotes() 와 같은 순서로 걷는다 -- 칸 수가 같아야 격자 수가 맞는다.
    """
    if isinstance(node, dict):
        if isinstance(node.get("quote"), str) and node["quote"].strip():
            label = " · ".join(
                str(v) for k, v in node.items()
                if k not in ("quote", "source_page") and isinstance(v, str) and v.strip()
            )
            found.append({
                "path": path,
                "quote": node["quote"],
                "page": node.get("source_page"),
                "label": label[:160],
            })
            for key, value in node.items():
                if key != "quote":
                    quote_records(value, f"{path}.{key}", found)
        else:
            for key, value in node.items():
                quote_records(value, f"{path}.{key}" if path else key, found)
    elif isinstance(node, list):
        for i, value in enumerate(node):
            quote_records(value, f"{path}[{i}]", found)
    return found


def page_text(doc, sort):
    return "\n".join(page.get_text(sort=sort) for page in doc)


def read_lines(doc):
    sizes = Counter()
    for page in doc:
        for blk in page.get_text("dict")["blocks"]:
            for line in blk.get("lines", []):
                for span in line.get("spans", []):
                    sizes[round(span["size"], 1)] += len(span["text"])
    base = sizes.most_common(1)[0][0] if sizes else 0.0
    lines = []
    for pno, page in enumerate(doc, 1):
        height = page.rect.height
        for blk in page.get_text("dict")["blocks"]:
            for line in blk.get("lines", []):
                raw = "".join(s["text"] for s in line.get("spans", [])).strip()
                if not raw:
                    continue
                size = round(max(s["size"] for s in line["spans"]), 1)
                lines.append({
                    "norm": NORM(raw), "raw": raw, "page": pno, "size": size,
                    "rel": round(size - base, 1), "y": round(line["bbox"][1] / height, 3),
                })
    return lines, base


def span_of(nq, lines, joined):
    if not nq or nq not in joined:
        return []
    for line in lines:
        if nq in line["norm"]:
            return [line]
    start = joined.index(nq)
    end = start + len(nq)
    out, acc = [], 0
    for line in lines:
        if acc + len(line["norm"]) > start and acc < end:
            out.append(line)
        acc += len(line["norm"])
    return out


def band(rel):
    return "작다" if rel < -0.05 else ("크다" if rel > 0.05 else "본문")


def git_head(repo):
    try:
        return subprocess.check_output(["git", "-C", str(repo), "rev-parse", "--short", "HEAD"], text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        return None


def build(root):
    import fitz  # PyMuPDF -- 여기서만 필요하다. 조각 시험은 이것 없이 돈다

    root = Path(root)
    studio, live, docs = root / "fixtures/studio", root / "fixtures/live", root / "docs"
    manifest = {}
    mpath = docs / "phase0-manifest.json"
    if mpath.exists():
        for row in json.load(io.open(mpath, encoding="utf-8")).get("표본", []):
            manifest[str(row.get("fileNo"))] = row

    golden = {}
    for g in sorted((docs / "golden").glob("*.json")):
        golden[g.stem] = json.load(io.open(g, encoding="utf-8"))

    documents, cells, skipped, unparsed = [], [], [], []
    grid = Counter()
    seat = Counter()
    for path in sorted(studio.glob("*__all.json")):
        file_no = path.name.split("__")[0]
        pdf = live / f"{file_no}.pdf"
        if not pdf.exists():
            skipped.append(file_no)
            continue
        data, ok = payload(path)
        if not ok:
            unparsed.append(file_no)
            continue
        records = quote_records(data, "", [])
        if not records:
            unparsed.append(file_no)
            continue

        doc = fitz.open(pdf)
        try:
            texts = {name: page_text(doc, sort) for name, sort in ORDER}
            stripped = {(o, s): fn(texts[o]) for o, _ in ORDER for s, fn in STRIP}
            lines, base = read_lines(doc)
            pages = len(doc)
        finally:
            doc.close()
        joined = "".join(l["norm"] for l in lines)

        meta = manifest.get(file_no, {})
        counts = Counter()
        for i, r in enumerate(records):
            q = r["quote"]
            cell_grid = {}
            for o, _ in ORDER:
                for s, fn in STRIP:
                    found = fn(q) in stripped[(o, s)]
                    cell_grid[f"{o}|{s}"] = found
                    if not found:
                        grid[(o, s)] += 1
            nq = NORM(q)
            sp = span_of(nq, lines, joined)
            where = None
            if sp:
                first, smallest = sp[0], min(sp, key=lambda l: l["size"])
                marks = sorted({label for mark, label in MARKS if any(mark in l["raw"] for l in sp)})
                where = {
                    "lines": len(sp),
                    "page": first["page"],
                    "first": {"band": band(first["rel"]), "size": first["size"], "rel": first["rel"], "y": first["y"]},
                    "smallest": {"band": band(smallest["rel"]), "size": smallest["size"], "rel": smallest["rel"], "y": smallest["y"]},
                    "marks": marks,
                    "weak_only": bool(marks) and set(marks) <= WEAK,
                    "repeated": joined.count(nq) > 1,
                    "line": mask_phone(first["raw"][:LINE_CHARS]),
                }
                seat["한 줄" if len(sp) == 1 else "걸침"] += 1
                counts["한 줄" if len(sp) == 1 else "걸침"] += 1
            else:
                seat["못 찾음"] += 1
                counts["못 찾음"] += 1
            cells.append({
                "id": f"{file_no}:{i}",
                "doc": file_no,
                "field": r["path"].split(".")[0].split("[")[0],
                "path": r["path"],
                "label": r["label"],
                "quote": q,
                "page": r["page"],
                "grid": cell_grid,
                "where": where,
            })
        documents.append({
            "id": file_no,
            "org": meta.get("기관", ""),
            "title": meta.get("제목", ""),
            "posted": meta.get("등록일", ""),
            "pages": pages,
            "body_size": base,
            "cells": len(records),
            "seat": {k: counts.get(k, 0) for k in ("한 줄", "걸침", "못 찾음")},
            "golden": file_no in golden,
        })

    totals = {
        "cells": len(cells),
        "grid_missing": {f"{o}|{s}": grid[(o, s)] for o, _ in ORDER for s, _ in STRIP},
        "seat": {k: seat.get(k, 0) for k in ("한 줄", "걸침", "못 찾음")},
    }
    return {
        "built": dt.date.today().isoformat(),
        "source": {
            "repo": "https://github.com/serenwoon/hiring-traps",
            "commit": git_head(root),
            "pymupdf": fitz.version[0],
        },
        "skipped_no_pdf": skipped,
        "unparsed": unparsed,
        "totals": totals,
        "documents": documents,
        "cells": cells,
        "golden": golden,
    }


def report(out):
    t = out["totals"]
    print(f"문서 {len(out['documents'])}건 · 인용 {t['cells']}칸"
          + (f" · PDF 없어 건너뜀 {out['skipped_no_pdf']}" if out["skipped_no_pdf"] else "")
          + (f" · 인용 못 꺼냄 {out['unparsed']}" if out["unparsed"] else ""))
    print("격자 — 못 찾은 칸 (recheck.py 와 같아야 한다: 기본 550·258·171·107 / sort=True 523·357·283·283)")
    for o, _ in ORDER:
        print("  " + o.ljust(10) + "  ".join(f"{s} {t['grid_missing'][f'{o}|{s}']}" for s, _ in STRIP))
    s = t["seat"]
    print(f"자리 — 한 줄 {s['한 줄']} · 걸침 {s['걸침']} · 못 찾음 {s['못 찾음']}  (where.py: 317 · 305 · 171)")


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--hiring-traps", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    out = build(a.hiring_traps)
    if not out["cells"]:
        print("잰 것이 없다. fixtures/live 에 PDF 가 있는지 본다 — hiring-traps 에서 python probe/collect.py")
        return 1
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    with io.open(a.out, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
    report(out)
    print(f"→ {a.out} ({Path(a.out).stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
