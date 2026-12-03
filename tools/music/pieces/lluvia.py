"""«Lluvia en el cristal»: bossa lenta y oscura en do menor, corcheas rectas. Para investigar.
El vibráfono lleva el tema, la guitarra de jazz acompaña con el ritmo de bossa, el contrabajo hace
fundamental y quinta, y las escobillas barren. Gotas de celesta sueltas, como lluvia en la ventana."""
from mclib import CLEAN, Bass, Phrasing, Score, Section, Voicer, bars, brushes, comp, improvise, lead, pad, pn, scale_pcs, walk_form

META = dict(id='lluvia', title='Lluvia en el cristal', moods=['calm'], seed=33, levels={'drums': -28.0, 26: -26.0, 11: -21.0})

A = bars(['Cm9', 'Cm9', 'Abmaj7', 'Abmaj7', 'Fm9', 'Bbsus', 'Ebmaj7', 'Dm7b5 G7b9',
          'Cm9', 'Cm9', 'Abmaj7', 'Dbmaj7', 'Fm9', 'G7#5', 'Cm9', 'Dm7b5 G7b9'])
INTRO = bars(['Cm9', 'Abmaj7', 'Cm9', 'G7#5'])
END = bars(['Abmaj7', 'Cm9'])

VIBES = Phrasing(late=4, sd=7, vel=(52, 72), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0.06)

THEME = [
    [(0, 1.5, 'G4'), (1.5, 0.5, 'Bb4'), (2, 1.5, 'D5'), (3.5, 0.5, 'C5')],
    [(0, 3.5, 'Eb5')],
    [(0, 1, 'C5'), (1, 0.5, 'Bb4'), (1.5, 1.5, 'G4'), (3, 1, 'Eb4')],
    [(0, 3, 'C5')],
    [(0, 1.5, 'Ab4'), (1.5, 0.5, 'C5'), (2, 1.5, 'Eb5'), (3.5, 0.5, 'D5')],
    [(0, 2, 'C5'), (2, 1, 'Bb4'), (3, 1, 'F4')],
    [(0, 3.5, 'G4')],
    [(1, 0.5, 'F4'), (1.5, 0.5, 'G4'), (2, 1, 'Ab4'), (3, 1, 'B4')],
    [(0, 1.5, 'G4'), (1.5, 0.5, 'Bb4'), (2, 1.5, 'D5'), (3.5, 0.5, 'C5')],
    [(0, 3.5, 'Eb5')],
    [(0, 1, 'C5'), (1, 0.5, 'Bb4'), (1.5, 1.5, 'G4'), (3, 1, 'C5')],
    [(0, 3, 'F5')],
    [(0, 1.5, 'Eb5'), (1.5, 0.5, 'D5'), (2, 1.5, 'C5'), (3.5, 0.5, 'Ab4')],
    [(0, 2, 'B4'), (2, 2, 'Eb5')],
    [(0, 3.5, 'C5')],
    [],
]

BOSSA_BASS = [(0, 1.4, 0), (1.5, 0.45, 7), (2, 1.4, 7), (3.5, 0.45, 0)]
BASS, GTR, VIB, CEL, STR, DR = 0, 1, 2, 3, 4, 9


def drops(s: Score, ch: int, beat: float, c, n: int):
    """Gotas: notas agudas sueltas del acorde, sin ritmo fijo."""
    pcs = sorted(c.pcs())
    for _ in range(n):
        t = beat + s.rng.choice([0.5, 1, 1.5, 2.5, 3, 3.5]) + s.rng.uniform(-0.05, 0.05)
        p = 84 + (s.rng.choice(pcs) - 84) % 12 + s.rng.choice([0, 12])
        s.note(ch, t, 1.5, min(p, 98), s.rng.randint(24, 38), 10)


def compose(seed: int) -> Score:
    s = Score(74, seed, swing=0.5)
    s.inst(BASS, 32, vol=110, pan=60)
    s.inst(GTR, 26, vol=96, pan=40)
    s.inst(VIB, 11, vol=100, pan=78)
    s.inst(CEL, 8, vol=90, pan=90)
    s.inst(STR, 49, vol=70, pan=64)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('C'))
    v = Voicer(50, 70, span=13, center=60)
    form = [Section('intro', INTRO, None, 0.7), Section('head', A, THEME, 0.85), Section('solo', A[:8], None, 0.85),
            Section('head2', A[8:], THEME[8:], 0.8), Section('end', END, None, 0.6)]
    solo = False
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        if sec.name == 'end':
            if i == 0:
                bass.pattern(b, cs[0], [(0, 3.6, 0)], 64)
                comp(s, GTR, b, cs, v, 44, ('whole',), pedal=False, roll=(30, 50))
                brushes(s, DR, b, 0.5, 'latin')
                drops(s, CEL, b, cs[0], 2)
            else:
                bass.pattern(b, cs[0], [(0, 6, 0)], 60)
                for d, n in enumerate(('Eb4', 'G4', 'Bb4', 'D5')):
                    s.note(GTR, b + d * 0.08, 6, pn(n), 42, 4)
                s.note(VIB, b + 0.5, 4, pn('G5'), 40, 4)
                s.note(VIB, b + 1, 4, pn('C6'), 34, 4)
                s.note(DR, b, 3.5, 40, 28)
            continue
        if len(cs) == 1:
            bass.pattern(b, cs[0], BOSSA_BASS, 72 * e)
        else:
            bass.pattern(b, cs[0], [(0, 1.4, 0), (1.5, 0.45, 7)], 72 * e)
            bass.pattern(b + 2, cs[1], [(0, 1.4, 0), (1.5, 0.45, 7)], 72 * e)
        comp(s, GTR, b, cs, v, 50 * e, ('bossa', 'bossa2'), pedal=False, roll=(8, 18))
        brushes(s, DR, b, e, 'latin')
        if sec.name != 'intro' and s.rng.random() < 0.35:
            drops(s, CEL, b, cs[-1], 1)
        if sec.name == 'intro':
            drops(s, CEL, b, cs[0], 2)
        if sec.name in ('solo', 'head2'):
            pad(s, STR, b, cs, 44 * e, swell=(50, 90))
        if sec.melody and sec.melody[i]:
            lead(s, VIB, b, sec.melody[i], e, VIBES)
        if sec.name == 'solo' and not solo:
            solo = True
            improvise(s, VIB, b, sec.prog, scale_pcs('C'), pn('F4'), pn('Eb6'), e * 0.85, VIBES, swing_cells=STRAIGHT, start=pn('G4'))
    return s


STRAIGHT = [
    [(0, 1.5), (1.5, 0.5), (2, 1), (3, 1), (4, 3)],
    [(0.5, 0.5), (1, 0.5), (1.5, 1), (2.5, 0.5), (3, 2), (6, 1.5)],
    [(0, 2), (2, 1), (3, 1), (4, 1), (5, 2.5)],
    [(1, 0.5), (1.5, 0.5), (2, 0.5), (2.5, 0.5), (3, 1), (4, 3)],
]
