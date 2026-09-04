"""빌더가 hiring-traps 의 두 스크립트와 같은 수를 내는지, 그리고 조각 함수가 맞게 도는지 본다.

재현 시험은 hiring-traps 저장소와 그 안의 PDF 가 있을 때만 돈다. 없으면 건너뛰고
그 사실을 적는다 -- 조용히 통과하지 않는다.
"""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "data"))
import build  # noqa: E402

HT = Path(os.environ.get("HIRING_TRAPS", Path(__file__).resolve().parents[2] / "hiring-traps"))
HAS_CORPUS = (HT / "fixtures/studio").is_dir() and any((HT / "fixtures/live").glob("*.pdf")) if HT.exists() else False


class 조각(unittest.TestCase):
    def test_quote_records_는_recheck_의_quotes_와_같은_수를_센다(self):
        data = {
            "date_bases": [{"basis": "접수마감일", "quote": "◦ 접수마감일 기준", "source_page": 2}],
            "documents": [{"name": "등본", "quote": "◦ 주민등록 등본", "source_page": 5},
                          {"name": "빈칸", "quote": "   ", "source_page": 5}],
            "nested": {"deep": [{"quote": "깊은 인용"}]},
        }
        recs = build.quote_records(data, "", [])
        self.assertEqual([r["quote"] for r in recs], ["◦ 접수마감일 기준", "◦ 주민등록 등본", "깊은 인용"])
        self.assertEqual(recs[0]["path"], "date_bases[0]")
        self.assertEqual(recs[0]["label"], "접수마감일")
        self.assertEqual(recs[0]["page"], 2)
        self.assertEqual(recs[2]["path"], "nested.deep[0]")

    def test_span_of_는_한_줄에_있으면_그_줄을_고른다(self):
        lines = [{"norm": "가나다"}, {"norm": "라마바"}, {"norm": "다라"}]
        joined = "".join(l["norm"] for l in lines)
        self.assertEqual(build.span_of("다라", lines, joined), [lines[2]])      # 걸치는 자리보다 한 줄 쪽
        self.assertEqual(build.span_of("나다라마", lines, joined), lines[:2])   # 두 줄에 걸침
        self.assertEqual(build.span_of("없는말", lines, joined), [])

    def test_band_는_0점05_를_경계로_가른다(self):
        self.assertEqual(build.band(-0.1), "작다")
        self.assertEqual(build.band(0.0), "본문")
        self.assertEqual(build.band(0.05), "본문")
        self.assertEqual(build.band(0.1), "크다")

    def test_전화번호는_가리고_문서번호는_안_가린다(self):
        self.assertEqual(build.mask_phone("문의 043-269-6114 인사팀"), "문의 043-****-**** 인사팀")
        self.assertEqual(build.mask_phone("문의 02 1234 5678"), "문의 02-****-****")
        self.assertEqual(build.mask_phone("공고번호 2026-0015 · 3046290"), "공고번호 2026-0015 · 3046290")
        self.assertEqual(build.mask_phone("최종합격자 발표일로부터 15일 이내"), "최종합격자 발표일로부터 15일 이내")

    def test_STRIP_네_단은_recheck_와_같은_순서로_줄어든다(self):
        s = "가 <b>나</b>\x01다"
        got = [fn(s) for _, fn in build.STRIP]
        self.assertEqual(got, ["가 <b>나</b>\x01다", "가<b>나</b>\x01다", "가나\x01다", "가나다"])


@unittest.skipUnless(HAS_CORPUS, f"hiring-traps 코퍼스가 없다 ({HT}) — 재현 시험 건너뜀")
class 재현(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.out = build.build(HT)

    def test_인용_793칸_문서_20건(self):
        self.assertEqual(self.out["totals"]["cells"], 793)
        self.assertEqual(len(self.out["documents"]), 20)

    def test_격자가_recheck_의_여덟_칸과_같다(self):
        g = self.out["totals"]["grid_missing"]
        self.assertEqual([g[f"기본|{s}"] for s, _ in build.STRIP], [550, 258, 171, 107])
        self.assertEqual([g[f"sort=True|{s}"] for s, _ in build.STRIP], [523, 357, 283, 283])

    def test_자리가_where_의_세_수와_같다(self):
        self.assertEqual(self.out["totals"]["seat"], {"한 줄": 317, "걸침": 305, "못 찾음": 171})

    def test_못_찾은_칸은_기본_태그_칸과_같은_칸이다(self):
        for c in self.out["cells"]:
            self.assertEqual(c["where"] is None, not c["grid"]["기본|+태그"], c["id"])

    def test_걸린_줄에_전화번호가_없다(self):
        for c in self.out["cells"]:
            if c["where"]:
                self.assertIsNone(build.PHONE.search(c["where"]["line"]), c["id"])

    def test_골든셋_세_건이_문서에_붙는다(self):
        self.assertEqual(sorted(self.out["golden"]), ["3046290", "3053375", "3060956"])
        self.assertEqual(sum(1 for d in self.out["documents"] if d["golden"]), 3)

    def test_JSON_으로_쓰고_다시_읽힌다(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "cells.json"
            code = build.main(["--hiring-traps", str(HT), "--out", str(p)])
            self.assertEqual(code, 0)
            back = json.load(open(p, encoding="utf-8"))
            self.assertEqual(len(back["cells"]), 793)


if __name__ == "__main__":
    unittest.main()
