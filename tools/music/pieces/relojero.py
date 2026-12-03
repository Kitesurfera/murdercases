"""«El taller del relojero»: vals de jazz en la menor, tema de la campaña «El Relojero».
Un reloj que hace tictac, la caja de música abre el tema, el clarinete lo canta, la celesta contesta, y el
contrabajo y las escobillas llevan el compás de tres. Para investigar y cuando el caso avanza."""
from mclib import (Bass, Phrasing, Score, Section, Voicer, bars, brushes, comp, lead, pad, pn, scale_pcs, walk_form)

META = dict(id='relojero', title='El taller del relojero', moods=['calm', 'hot'], campaign='relojero', seed=71, levels={71: -21.0, 10: -24.0, 8: -25.0, 'drums': -29.0})

# 16 compases de vals: la menor con la cadena de quintas y un desvío a fa mayor.
A = bars(['Am9', 'Am9', 'Dm9', 'Dm9', 'G7', 'Cmaj7', 'Fmaj7', 'Fmaj7',
          'Bm7b5', 'E7b9', 'Am9', 'Am9', 'Dm9', 'E7#5', 'Am9', 'E7b9'])
INTRO = bars(['Am9', 'Am9', 'Fmaj7', 'E7#5'])
END = bars(['Fmaj7', 'E7b9', 'Am9', 'Am9'])

# Tema (16 compases de 3/4): arpegios que suben como un muelle y bajan por grados.
THEME = [
    [(0, 1, 'E4'), (1, 1, 'A4'), (2, 1, 'C5')],
    [(0, 2.5, 'B4')],
    [(0, 1, 'F4'), (1, 1, 'A4'), (2, 1, 'D5')],
    [(0, 2.5, 'C5')],
    [(0, 1, 'B4'), (1, 0.5, 'A4'), (1.5, 0.5, 'G4'), (2, 1, 'F4')],
    [(0, 2.5, 'E4')],
    [(0, 1, 'A4'), (1, 1, 'C5'), (2, 1, 'E5')],
    [(0, 2.5, 'D5')],
    [(0, 1, 'D5'), (1, 1, 'C5'), (2, 1, 'A4')],
    [(0, 1.5, 'G#4'), (1.5, 0.5, 'B4'), (2, 1, 'D5')],
    [(0, 2.5, 'C5')],
    [(2, 1, 'E4')],
    [(0, 1, 'F4'), (1, 1, 'A4'), (2, 1, 'C5')],
    [(0, 1, 'B4'), (1, 1, 'G#4'), (2, 1, 'E4')],
    [(0, 2.5, 'A4')],
    [],
]

BOX = Phrasing(late=0, sd=4, vel=(46, 60), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0)
CLAR = Phrasing(late=10, sd=9, vel=(56, 76), cc=(70, 104), scoop=0, fall=0, vibrato=26, grace=0.08)
CEL = Phrasing(late=2, sd=5, vel=(44, 58), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0)
BASS, PIANO, CLA, BOXC, CELC, STR, DR = 0, 1, 2, 3, 4, 5, 9


def tick(s: Score, b: float, e: float, n: int = 3):
    """El reloj: tacos de madera en cada negra (agudo, grave, grave)."""
    for q in range(n):
        s.note(DR, b + q, 0.08, 76 if q == 0 else 77, (34 if q == 0 else 26) * e, 2)


def compose(seed: int) -> Score:
    s = Score(132, seed, bpb=3, swing=0.62)
    s.inst(BASS, 32, vol=110, pan=60)
    s.inst(PIANO, 0, bank=8, vol=90, pan=46)
    s.inst(CLA, 71, vol=100, pan=74)
    s.inst(BOXC, 10, vol=96, pan=86)
    s.inst(CELC, 8, vol=96, pan=30)
    s.inst(STR, 49, vol=70, pan=64)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('A'))
    v = Voicer(50, 70, span=12, center=59)
    form = [Section('intro', INTRO, None, 0.7), Section('box', A, THEME, 0.75), Section('clar', A, THEME, 0.85),
            Section('cel', A[:8], None, 0.8), Section('clar2', A[8:], THEME[8:], 0.9), Section('end', END, None, 0.7)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        c = cs[0]
        if sec.name == 'end':
            if i < 3:
                bass.pattern(b, c, [(0, 2.8, 0)], 70)
                comp(s, PIANO, b, cs, v, 42, ('waltz2',))
                brushes(s, DR, b, 0.6, 'waltz')
                tick(s, b, 0.8)
                melody = [[(0, 1, 'C5'), (1, 1, 'A4'), (2, 1, 'F4')], [(0, 1, 'E4'), (1, 1, 'G#4'), (2, 1, 'B4')], [(0, 3, 'A4')]][i]
                lead(s, CLA, b, melody, 0.7, CLAR)
            else:
                bass.play(b, 5, pn('A1') + 12, 60)
                for d, n in enumerate(('A3', 'C4', 'E4', 'B4')):
                    s.note(PIANO, b + d * 0.05, 5, pn(n), 40)
                s.cc(PIANO, b + 0.1, 64, 100)
                for d, n in enumerate(('E5', 'A5', 'C6', 'E6')):
                    s.note(BOXC, b + d * 0.5, 2, pn(n), 40 - 4 * d, 2)
                tick(s, b, 0.7, 2)
            continue
        if sec.name == 'intro':
            # Solo el reloj y la caja de música dando cuerda (arpegio que se frena).
            tick(s, b, 0.9)
            for q, iv in enumerate((0, 7, 12)):
                s.note(BOXC, b + q, 0.9, pn('A4') + ((c.root - 9) % 12) + iv, 40, 3)
            if i >= 2:
                bass.pattern(b, c, [(0, 2.8, 0)], 60)
            continue
        bass.pattern(b, c, [(0, 0.95, 0), (1, 0.9, 7), (2, 0.9, 12 if i % 2 else 7)], 72 * e)
        comp(s, PIANO, b, cs, v, 44 * e, ('waltz', 'waltz2') if sec.name != 'box' else ('waltz2',))
        brushes(s, DR, b, e * 0.85, 'waltz', fill=(i % 8 == 7))
        tick(s, b, e * 0.7)
        if sec.name in ('clar', 'clar2') and i >= 8:
            pad(s, STR, b, cs, 42 * e, swell=(48, 84))
        mel = sec.melody[i] if sec.melody and i < len(sec.melody) else None
        if sec.name == 'box' and mel:
            lead(s, BOXC, b, [(st, d, pn(n) + 12) for st, d, n in mel], e, BOX)
        elif sec.name in ('clar', 'clar2') and mel:
            lead(s, CLA, b, mel, e, CLAR)
            # La celesta contesta en los huecos (notas largas del clarinete).
            if mel[-1][1] >= 2.5 and s.rng.random() < 0.7:
                top = sorted(c.pcs())
                for q, pc in enumerate(top[:3]):
                    s.note(CELC, b + 1.5 + q * 0.5, 0.45, pn('C6') + (pc - 0) % 12 - 12 + (12 if pc < 4 else 0), 44, 4)
        elif sec.name == 'cel':
            # La celesta varía el tema una octava arriba, con notas de paso.
            src = THEME[i]
            if src:
                lead(s, CELC, b, [(st, d * 0.9, pn(n) + 12) for st, d, n in src], e, CEL)
    return s
