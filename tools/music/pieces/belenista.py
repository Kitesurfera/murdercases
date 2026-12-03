"""«Nieve sobre el belén»: villancico de cine negro en mi menor (3/4), tema de la campaña «El Belenista».
El arpa arpegia, la celesta canta una melodía nueva con aire de villancico, el chelo la retoma cálido con
un coro suave, cascabeles lejanos, y al final el glockenspiel y la celesta en octavas."""
from mclib import (STRINGY, Phrasing, Score, Section, bars, lead, pad, pn, walk_form)

META = dict(id='belenista', title='Nieve sobre el belén', moods=['calm', 'hot'], campaign='belenista', seed=103,
            levels={8: -21.0, 9: -24.0, 46: -25.0, 42: -21.0, 43: -24.0, 52: -27.0, 'drums': -31.0})

A = bars(['Em', 'Am', 'B7', 'Em', 'C', 'Am', 'F#m7b5 B7', 'Em',
          'Em', 'G', 'C', 'Am', 'Em', 'B7', 'Em', 'B7#5'])
INTRO = bars(['Em', 'C', 'Am', 'B7'])
END = bars(['C', 'B7', 'Em'])

THEME = [
    [(0, 1, 'B4'), (1, 1, 'G4'), (2, 1, 'E4')],
    [(0, 2, 'A4'), (2, 1, 'C5')],
    [(0, 1, 'B4'), (1, 1, 'A4'), (2, 1, 'F#4')],
    [(0, 2.5, 'G4')],
    [(0, 1, 'E5'), (1, 1, 'D5'), (2, 1, 'C5')],
    [(0, 2, 'A4'), (2, 1, 'B4')],
    [(0, 1, 'C5'), (1, 1, 'A4'), (2, 1, 'D#4')],
    [(0, 2.5, 'E4')],
    [(0, 1, 'G4'), (1, 1, 'B4'), (2, 1, 'E5')],
    [(0, 2, 'D5'), (2, 1, 'B4')],
    [(0, 1, 'C5'), (1, 1, 'E5'), (2, 1, 'G5')],
    [(0, 2, 'E5'), (2, 1, 'C5')],
    [(0, 1, 'B4'), (1, 1, 'G4'), (2, 1, 'B4')],
    [(0, 2, 'A4'), (2, 1, 'F#4')],
    [(0, 2.5, 'E4')],
    [(1, 1, 'F#4'), (2, 1, 'D#4')],
]

BELL = Phrasing(late=2, sd=5, vel=(48, 64), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0)
CELLO = Phrasing(late=10, sd=9, vel=(58, 78), cc=(68, 110), scoop=0.04, fall=0, vibrato=44, grace=0.04)
HARP, CEL, GLK, CLO, ARCO, CHOIR, DR = 0, 1, 2, 3, 4, 5, 9


def harp(s: Score, b: float, cs, e: float):
    """Arpegio de seis corcheas por compás (dos acordes: tres y tres)."""
    for j in range(6):
        c = cs[0] if len(cs) == 1 or j < 3 else cs[1]
        r = pn('E2') + (c.root - 4) % 12
        if r > pn('C3'):
            r -= 12
        iv = [0, 7, 12 + c.tones[1], 19, 24, 12 + c.tones[1]][j]
        s.note(HARP, b + j * 0.5, 1.4, r + iv, (40 + (8 if j == 0 else 0)) * e, 5)


def bells(s: Score, b: float, e: float):
    for st, vel in ((0, 26), (1, 18), (2, 20)):
        s.note(DR, b + st, 0.3, 83, vel * e, 6)


def compose(seed: int) -> Score:
    s = Score(84, seed, bpb=3, swing=0.5)
    s.inst(HARP, 46, vol=100, pan=40)
    s.inst(CEL, 8, vol=100, pan=74)
    s.inst(GLK, 9, vol=90, pan=84)
    s.inst(CLO, 42, vol=100, pan=58)
    s.inst(ARCO, 43, vol=96, pan=62)
    s.inst(CHOIR, 52, vol=80, pan=64)
    s.inst(DR, 48, vol=90)
    form = [Section('intro', INTRO, None, 0.7), Section('A', A, THEME, 0.8), Section('B', A, THEME, 0.9),
            Section('A2', A[8:], THEME[8:], 0.95), Section('end', END, None, 0.75)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        c = cs[0]
        root = pn('E2') + (c.root - 4) % 12
        if sec.name == 'end':
            if i < 2:
                harp(s, b, cs, 0.7)
                s.note(ARCO, b, 2.9, root, 60)
                lead(s, CEL, b, [[(0, 1, 'E5'), (1, 1, 'D5'), (2, 1, 'C5')], [(0, 1, 'B4'), (1, 1, 'A4'), (2, 1, 'D#5')]][i], 0.75, BELL)
                pad(s, CHOIR, b, cs, 40, lo=55, hi=72, swell=(50, 80))
            else:
                for j, n in enumerate(('E2', 'B2', 'E3', 'G3', 'B3', 'E4', 'G4', 'B4')):
                    s.note(HARP, b + j * 0.12, 6, pn(n), 44 - 2 * j, 3)
                s.note(ARCO, b, 6, pn('E2'), 56)
                s.swell(ARCO, b, 6, 90, 20, shape='down')
                lead(s, CEL, b + 1, [(0, 3, 'E5')], 0.7, BELL)
                lead(s, GLK, b + 1, [(0, 3, 'B5')], 0.6, BELL)
                bells(s, b, 0.6)
            continue
        harp(s, b, cs, e if sec.name != 'B' else e * 0.85)
        if sec.name == 'intro':
            if i % 2 == 0:
                bells(s, b, 0.7)
            continue
        # Graves: el contrabajo con arco sostiene la fundamental.
        s.note(ARCO, b, 2.9, root, 58 * e, 6)
        s.swell(ARCO, b, 3, 60, 96)
        if i % 4 == 0:
            bells(s, b, e)
        mel = sec.melody[i] if sec.melody and i < len(sec.melody) else None
        if not mel:
            continue
        if sec.name == 'A':
            lead(s, CEL, b, mel, e, BELL)
        elif sec.name == 'B':
            lead(s, CLO, b, [(st, d, pn(n) - 12) for st, d, n in mel], e, CELLO)
            pad(s, CHOIR, b, cs, 40 * e, lo=55, hi=74, swell=(46, 84))
            # La celesta contesta en las notas largas del chelo.
            if mel[-1][1] >= 2:
                for q, pc in enumerate(sorted(c.pcs())[:3]):
                    s.note(CEL, b + 1.5 + q * 0.5, 0.5, pn('C5') + pc + (12 if pc < 4 else 0), 40, 4)
        else:
            lead(s, CEL, b, mel, e, BELL)
            lead(s, GLK, b, [(st, d, pn(n) + 12) for st, d, n in mel], e * 0.8, BELL)
            pad(s, CHOIR, b, cs, 42 * e, lo=55, hi=74, swell=(50, 90))
    return s


assert STRINGY  # (el fraseo de cuerdas de la librería; aquí el chelo usa uno propio)
