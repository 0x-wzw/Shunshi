"""Batch Bazi for the cross-engine regression. stdin: JSON [[y,m,d,h],...]; stdout: JSON [[年,月,日,时],...]."""
import json
import sys

from celestial_computations.logos import BaziCalculator

calc = BaziCalculator()
out = []
for y, m, d, h in json.load(sys.stdin):
    fp = calc.calculate(y, m, d, h)
    out.append([p[0].character + p[1].character for p in (fp.year_pillar, fp.month_pillar, fp.day_pillar, fp.hour_pillar)])
json.dump(out, sys.stdout, ensure_ascii=False)
