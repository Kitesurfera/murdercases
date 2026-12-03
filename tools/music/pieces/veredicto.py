"""«Veredicto»: tensión para la votación y la acusación (re menor, corcheas rectas). Ostinato grave de piano,
tictac de tacos de madera, contrabajo con arco, el chelo con el tema, trémolos de cuerda y timbales que
crecen. Dos vueltas de 16 compases: la segunda con todo."""
import math

from mclib import Score, pn

META = dict(id='veredicto', title='Veredicto', moods=['verdict'], seed=3)

HARM = ['D', 'Bb', 'G', 'A']  # Dm · Bb/D · Gm/D · A7/C#
OST = {
    'D': ['D2', 'A2', 'D3', 'E3', 'F3', 'E3', 'D3', 'A2'],
    'Bb': ['D2', 'Bb2', 'D3', 'E3', 'F3', 'E3', 'D3', 'Bb2'],
    'G': ['D2', 'Bb2', 'D3', 'E3', 'G3', 'E3', 'D3', 'Bb2'],
    'A': ['C#2', 'A2', 'C#3', 'E3', 'G3', 'E3', 'C#3', 'A2'],
}
LOW = {'D': 'D2', 'Bb': 'D2', 'G': 'D2', 'A': 'C#2'}
THEME = [
    [(0, 3, 'D3'), (3, 1, 'E3')],
    [(0, 2, 'F3'), (2, 1, 'E3'), (3, 1, 'D3')],
    [(0, 3, 'G3'), (3, 1, 'F3')],
    [(0, 4, 'E3')],
    [(0, 2, 'A3'), (2, 2, 'Bb3')],
    [(0, 3, 'A3'), (3, 1, 'G3')],
    [(0, 2, 'F3'), (2, 2, 'E3')],
    [(0, 4, 'C#3')],
]
TOP = {'D': ['A4', 'D5', 'F5'], 'Bb': ['Bb4', 'D5', 'F5'], 'G': ['Bb4', 'D5', 'G5'], 'A': ['A4', 'C#5', 'G5']}
PIANO, ARCO, CELLO, TREM, TIMP, PIZZ, PERC = 0, 1, 2, 3, 4, 5, 9


def compose(seed: int) -> Score:
    s = Score(96, seed, swing=0.5)
    s.inst(PIANO, 0, bank=8, vol=100, pan=50)
    s.inst(ARCO, 43, vol=100, pan=58)
    s.inst(CELLO, 42, vol=104, pan=72)
    s.inst(TREM, 44, vol=84, pan=64)
    s.inst(TIMP, 47, vol=96, pan=64)
    s.inst(PIZZ, 45, vol=86, pan=40)
    s.inst(PERC, 48, vol=90)  # kit de orquesta: tacos de madera
    for bar in range(32):
        lap, k = divmod(bar, 16)
        root = HARM[k % 4]
        b = s.bar(bar)
        e = 0.75 + 0.25 * lap + 0.15 * (k / 15)
        for i, name in enumerate(OST[root]):
            s.note(PIANO, b + i * 0.5, 0.46, pn(name), (52 + (10 if i in (0, 3) else 0)) * e, 5)
        s.cc(PIANO, b, 64, 0)
        s.cc(PIANO, b + 0.02, 64, 60)
        if k % 2 == 0:
            s.note(ARCO, b, 7.8, pn(LOW[root]), 70 * e, 4)
            for j in range(17):
                s.cc(ARCO, b + j * 0.5, 11, 60 + 50 * math.sin(math.pi * j / 16))
        for q in range(4):
            s.note(PERC, b + q, 0.1, 76 if q % 2 == 0 else 77, (48 if q % 2 == 0 else 40) * e, 3)
            if lap == 1 and k >= 8:
                s.note(PERC, b + q + 0.5, 0.08, 77, 26 * e, 3)
        up = 12 if (lap == 1 and k >= 8) else 0
        for st, d, name in THEME[k % 8]:
            s.note(CELLO, b + st, d * 0.97, pn(name) + up, 78 * e, 10)
            for j in range(9):
                x = j / 8
                s.cc(CELLO, b + st + d * x * 0.95, 11, 70 + 45 * math.sin(math.pi * min(1, x * 1.3)) * (1 - 0.2 * x))
            if d >= 2:
                for j in range(5):
                    s.cc(CELLO, b + st + d * (0.4 + 0.1 * j), 1, 12 * j)
                s.cc(CELLO, b + st + d, 1, 0)
        if k >= 8 and k % 2 == 1:
            for i, iv in enumerate([7, 12, 15]):
                p = pn('D3') + iv if root != 'A' else pn('A2') + [4, 7, 12][i]
                s.note(PIZZ, b + 2.5 + i * 0.5, 0.3, p, 58 * e, 6)
        if lap == 1 or k % 8 >= 4:
            for p in TOP[root]:
                s.note(TREM, b, 3.95, pn(p), 56 * e, 8)
            for j in range(9):
                s.cc(TREM, b + j * 0.5, 11, 50 + 60 * (j / 8) * (0.6 + 0.4 * e))
        if k % 4 == 3:
            for j in range(12):
                s.note(TIMP, b + 2 + j / 6, 0.15, pn('D2') if root != 'A' else pn('A1'), (40 + 5 * j) * e, 3)
        if k % 4 == 0 and bar > 0:
            s.note(TIMP, b, 0.8, pn('D2'), 92 * e, 2)
    b = s.bar(32)
    s.note(TIMP, b, 2, pn('D2'), 100, 2)
    s.note(ARCO, b, 6, pn('D2'), 80, 2)
    s.note(PIANO, b, 6, pn('D2'), 70, 2)
    s.note(PIANO, b, 6, pn('A2'), 60, 2)
    s.note(TREM, b, 4, pn('D5'), 40, 2)
    for j in range(9):
        s.cc(TREM, b + j * 0.5, 11, 90 - 10 * j)
    return s
