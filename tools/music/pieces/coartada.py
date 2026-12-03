"""«La coartada no cuadra»: ostinato de detective en mi menor, corcheas rectas. Para cuando el caso avanza.
El contrabajo repite un riff con la quinta disminuida; la trompeta con sordina y el clarinete grave se
pasan el tema, el vibráfono lleva el puente y el trémolo de cuerdas aprieta antes de la última vuelta."""
from mclib import (MUTED_TPT, Bass, Phrasing, Score, Section, Voicer, bars, brushes, comp, improvise, lead, pad, pn, scale_pcs, walk_form)

META = dict(id='coartada', title='La coartada no cuadra', moods=['hot'], seed=58, levels={'drums': -28.0, 11: -22.0, 71: -22.5})

E8 = bars(['Em9', 'Em9', 'Em9', 'Em9', 'Am9', 'Am9', 'Em9', 'Em9'])
OUT = bars(['Em9', 'Em9', 'Em9', 'Em9', 'Am9', 'Am9', 'B7#5', 'Em9'])
BRIDGE = bars(['C7', 'C7', 'B7#5', 'B7#5', 'C7', 'C7', 'B7b9', 'B7b9'])
SOLO = bars(['Em9', 'Em9', 'Em9', 'Em9', 'Am9', 'Am9', 'B7#5', 'B7b9'])

RIFF = [[(0, 0.9, 0), (1, 0.45, 3), (1.5, 0.45, 5), (2, 0.45, 6), (2.5, 0.9, 7), (3.5, 0.45, 10)],
        [(0, 0.45, 12), (0.5, 0.45, 10), (1, 0.9, 7), (2, 0.45, 5), (2.5, 0.45, 3), (3, 0.9, 0)]]
DOM = [(0, 0.9, 0), (1, 0.45, 7), (1.5, 0.45, 10), (2, 0.9, 12), (3, 0.45, 10), (3.5, 0.45, 7)]

MEL = [
    [(0.5, 0.5, 'B4'), (1, 1, 'E5'), (2, 0.5, 'D5'), (2.5, 1.5, 'B4')],
    [(1, 0.5, 'G4'), (1.5, 0.5, 'A4'), (2, 0.5, 'Bb4'), (2.5, 1.5, 'B4')],
    [(0.5, 0.5, 'B4'), (1, 1, 'E5'), (2, 0.5, 'G5'), (2.5, 1, 'F#5'), (3.5, 0.5, 'E5')],
    [(0, 3, 'D5')],
    [(0.5, 0.5, 'C5'), (1, 1, 'E5'), (2, 0.5, 'D5'), (2.5, 1.5, 'C5')],
    [(1, 0.5, 'A4'), (1.5, 0.5, 'C5'), (2, 0.5, 'D5'), (2.5, 1.5, 'Eb5')],
    [(0, 2, 'E5'), (2, 0.5, 'D5'), (2.5, 0.5, 'B4'), (3, 1, 'G4')],
    [(0, 3, 'E4')],
]
MEL_OUT = [list(b) for b in MEL]
MEL_OUT[6] = [(0, 2, 'D#5'), (2, 0.5, 'C5'), (2.5, 0.5, 'B4'), (3, 1, 'A4')]
MEL_OUT[7] = [(0, 3.5, 'E5')]
VIB_B = [
    [(0, 1.5, 'G4'), (1.5, 0.5, 'Bb4'), (2, 2, 'E5')],
    [(0, 1, 'D5'), (1, 1, 'C5'), (2, 2, 'Bb4')],
    [(0, 1.5, 'A4'), (1.5, 0.5, 'B4'), (2, 2, 'D#5')],
    [(0, 1, 'G5'), (1, 1, 'F#5'), (2, 2, 'D#5')],
    [(0, 1.5, 'G4'), (1.5, 0.5, 'Bb4'), (2, 2, 'E5')],
    [(0, 1, 'G5'), (1, 1, 'E5'), (2, 2, 'Bb4')],
    [(0, 1, 'A4'), (1, 1, 'C5'), (2, 1, 'D#5'), (3, 1, 'F#5')],
    [(0, 3, 'A5')],
]
CLAR_B = [[(0, 4, 'E4')], [(0, 4, 'E4')], [(0, 4, 'D#4')], [(0, 4, 'D#4')], [(0, 4, 'E4')], [(0, 2, 'G4'), (2, 2, 'E4')], [(0, 4, 'D#4')], [(0, 4, 'F#4')]]

VIBES = Phrasing(late=4, sd=7, vel=(56, 76), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0.05)
CLAR = Phrasing(late=10, sd=9, vel=(56, 74), cc=(70, 100), scoop=0, fall=0, vibrato=24, grace=0.05)
BASS, PIANO, VIB, TPT, TREM, CLA, DR = 0, 1, 2, 3, 4, 5, 9


def compose(seed: int) -> Score:
    s = Score(104, seed, swing=0.5)
    s.inst(BASS, 32, vol=112, pan=60)
    s.inst(PIANO, 0, bank=8, vol=92, pan=46)
    s.inst(VIB, 11, vol=100, pan=80)
    s.inst(TPT, 59, vol=96, pan=54)
    s.inst(TREM, 44, vol=80, pan=70)
    s.inst(CLA, 71, vol=96, pan=36)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, lo=28, hi=52)
    v = Voicer(47, 66, span=12, center=56)
    form = [Section('intro', bars(['Em9'] * 4), None, 0.75), Section('A1', E8, MEL, 0.85), Section('B', BRIDGE, VIB_B, 0.85),
            Section('A2', E8, MEL, 0.9), Section('solo', SOLO, None, 0.85), Section('break', bars(['Em9'] * 4), None, 0.8),
            Section('out', OUT, MEL_OUT, 1.0), Section('end', bars(['Em9']), None, 0.8)]
    solo = False
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        c = cs[0]
        if sec.name == 'end':
            bass.play(b, 4, pn('E2'), 84)
            bass.play(b, 4, pn('E1') + 12 if pn('E1') < 28 else pn('E1'), 70)
            for p, d in ((pn('E3'), 0), (pn('B3'), 0.02), (pn('D4'), 0.04), (pn('F#4'), 0.06), (pn('G4'), 0.08)):
                s.note(PIANO, b + d, 4, p, 60)
            s.cc(PIANO, b + 0.1, 64, 100)
            s.note(TREM, b, 3.5, pn('B5'), 40)
            s.swell(TREM, b, 3.5, 90, 20, shape='down')
            s.note(DR, b, 3, 40, 40)
            s.note(DR, b, 0.4, 36, 50)
            continue
        if sec.name == 'B':
            bass.pattern(b, c, DOM, 80 * e)
        else:
            bass.pattern(b, c, RIFF[i % 2], 82 * e)
        # Piano: el riff doblado en la intro y el corte; golpes secos en las A; acordes largos en el puente.
        if sec.name in ('intro', 'break') and i >= 2 - (sec.name == 'break') * 2:
            r = pn('E3') if c.root == 4 else pn('B2')
            for st, d, iv in RIFF[i % 2]:
                s.note(PIANO, b + st, d, r + iv, 46 * e, 6)
        elif sec.name == 'B':
            comp(s, PIANO, b, cs, v, 44 * e, ('whole',))
        elif sec.name != 'intro':
            comp(s, PIANO, b, cs, v, 50 * e, ('stab', 'stab2'), pedal=False, roll=(2, 6))
        # Batería.
        if sec.name == 'break':
            s.note(DR, b, 3.9, 40, 30 + 6 * i)
            for st in (0, 2):
                s.note(DR, b + st, 0.3, 36, 40 + 5 * i)
            if i == 3:
                for j in range(8):
                    s.note(DR, b + 2 + j / 4, 0.1, 38, 30 + 5 * j)
        else:
            brushes(s, DR, b, e * (0.8 if sec.name == 'B' else 1), 'train')
            if i % 4 == 0:
                s.note(DR, b, 0.3, 36, 36 * e)
        # Cuerdas en trémolo: en el puente y apretando en el corte.
        if sec.name == 'B':
            pad(s, TREM, b, cs, 44 * e, lo=64, hi=84, swell=(40, 80))
        if sec.name == 'break':
            for p in (pn('B4'), pn('E5'), pn('F5')):
                s.note(TREM, b, 3.95, p, 40 + 6 * i, 8)
            s.swell(TREM, b, 4, 30 + 20 * i, 50 + 20 * i, shape='up')
        # Tema.
        if sec.melody and sec.melody[i]:
            if sec.name == 'B':
                lead(s, VIB, b, sec.melody[i], e, VIBES)
                lead(s, CLA, b, CLAR_B[i], e * 0.8, CLAR)
            elif sec.name == 'A2' and i < 4:
                lead(s, CLA, b, [(st, d, pn(n) - 12) for st, d, n in sec.melody[i]], e, CLAR)
            else:
                lead(s, TPT, b, sec.melody[i], e, MUTED_TPT)
        if sec.name == 'solo' and not solo:
            solo = True
            improvise(s, VIB, b, sec.prog, scale_pcs('E'), pn('E4'), pn('E6'), e, VIBES, swing_cells=STRAIGHT, start=pn('B4'))
    return s


STRAIGHT = [
    [(0, 0.5), (0.5, 0.5), (1, 1), (2, 0.5), (2.5, 1), (4, 2)],
    [(0.5, 0.5), (1, 0.5), (1.5, 0.5), (2, 0.5), (2.5, 0.5), (3, 1.5), (5, 2)],
    [(0, 1.5), (1.5, 0.5), (2, 1), (3, 1), (4, 1), (5, 2.5)],
    [(1, 0.5), (1.5, 0.5), (2, 0.5), (2.5, 0.5), (3, 1), (4, 3)],
]
