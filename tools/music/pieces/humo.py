"""«Humo en el despacho»: balada de jazz de cine negro en re menor (AABA). Para investigar.
Piano, contrabajo y escobillas; el saxo tenor (suave, oscuro) lleva el tema en las A, la trompeta con
sordina el puente, y las cuerdas entran al final. Acaba de verdad: después viene un silencio."""
from mclib import (Bass, MUTED_TPT, SOFT_SAX, Score, Voicer, bars, brushes, chord, comp, lead, pad, pn, scale_pcs, walk_form, Section)

META = dict(id='humo', title='Humo en el despacho', moods=['calm'], seed=7)

INTRO = bars(['Dm DmM7', 'Dm7 Dm6', 'Dm DmM7', 'Dm7 Dm6'])
A = bars(['Dm DmM7', 'Dm7 Dm6', 'Gm7', 'Gm6', 'Bbmaj7', 'Em7b5 A7b9', 'Dm7', 'Em7b5 A7b9'])
B = bars(['Gm7', 'C7', 'Fmaj7', 'Bbmaj7', 'Em7b5', 'A7b9', 'Dm7', 'Em7b5 A7b9'])
END = bars(['Dm9', 'Dm9'])

MEL_A = [
    [(0, 1.5, 'A4'), (1.67, 0.33, 'Bb4'), (2, 2.0, 'A4')],
    [(0.67, 0.33, 'G4'), (1, 1, 'F4'), (2, 0.67, 'E4'), (2.67, 1.33, 'D4')],
    [(0.67, 0.33, 'D4'), (1, 1.5, 'G4'), (2.67, 0.33, 'F4'), (3, 1, 'D4')],
    [(0, 2, 'E4'), (2.67, 0.33, 'D4'), (3, 1, 'Bb3')],
    [(0, 3.2, 'A3'), (3.67, 0.33, 'F4')],
    [(0, 1, 'G4'), (1, 0.67, 'Bb4'), (1.67, 0.33, 'A4'), (2, 0.67, 'G4'), (2.67, 0.33, 'F4'), (3, 1, 'E4')],
    [(0, 2.6, 'D4')],
    [(2, 0.67, 'E4'), (2.67, 0.33, 'F4'), (3, 0.67, 'G4'), (3.67, 0.33, 'G#4')],
]
MEL_A2 = [list(b) for b in MEL_A]
MEL_A2[4] = [(0, 2, 'A3'), (2.67, 0.33, 'C4'), (3, 0.67, 'D4'), (3.67, 0.33, 'F4')]
MEL_A2[6] = [(0, 1.67, 'D4'), (1.67, 0.33, 'E4'), (2, 2, 'F4')]
MEL_A2[7] = [(0.67, 0.33, 'E4'), (1, 2.6, 'C#4')]
MEL_A3 = [list(b) for b in MEL_A]
MEL_A3[0] = [(0, 0.67, 'A4'), (0.67, 0.33, 'C5'), (1, 0.67, 'Bb4'), (1.67, 0.33, 'A4'), (2, 2, 'A4')]
MEL_A3[6] = [(0, 4, 'D4')]
MEL_A3[7] = []
MEL_B = [
    [(0.67, 0.33, 'Bb4'), (1, 1, 'D5'), (2, 0.67, 'C5'), (2.67, 0.33, 'Bb4'), (3, 1, 'G4')],
    [(0, 2, 'Bb4'), (2.67, 0.33, 'A4'), (3, 1, 'G4')],
    [(0, 3, 'A4'), (3.67, 0.33, 'C5')],
    [(0, 1.5, 'D5'), (1.67, 0.33, 'C5'), (2, 2, 'A4')],
    [(0, 1, 'G4'), (1, 1, 'Bb4'), (2, 1, 'D5'), (3, 1, 'C5')],
    [(0, 2, 'Bb4'), (2, 0.67, 'A4'), (2.67, 0.33, 'G4'), (3, 1, 'E4')],
    [(0, 1, 'F4'), (1, 0.67, 'E4'), (1.67, 2.33, 'D4')],
    [(2.67, 0.33, 'E4'), (3, 0.67, 'F4'), (3.67, 0.33, 'G#4')],  # el saxo vuelve con la anacrusa
]

BASS, PIANO, SAX, TPT, STR, DR = 0, 1, 2, 3, 4, 9


def compose(seed: int) -> Score:
    s = Score(76, seed)
    s.inst(BASS, 32, vol=110, pan=58)
    s.inst(PIANO, 0, bank=8, vol=96, pan=44)
    s.inst(SAX, 66, vol=100, pan=78)
    s.inst(TPT, 59, vol=96, pan=52)
    s.inst(STR, 49, vol=70, pan=64)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('D'))
    v = Voicer(49, 72, center=60)
    form = [Section('intro', INTRO, None, 0.75), Section('A1', A, MEL_A, 0.82), Section('A2', A, MEL_A2, 0.9), Section('B', B, MEL_B, 0.95),
            Section('A3', A, MEL_A3, 0.95), Section('end', END, None, 0.7)]
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        last = i == len(sec.prog) - 1
        if sec.name == 'end':
            if i == 0:
                bass.play(b, 7.5, pn('D2'), 70)
                for p, d in ((pn('F3'), 0), (pn('A3'), 0.04), (pn('C4'), 0.08), (pn('E4'), 0.12), (pn('A4'), 0.2)):
                    s.note(PIANO, b + d, 7.5, p, 48)
                s.cc(PIANO, b + 0.1, 64, 100)
                s.note(DR, b, 3.5, 40, 34)
                s.note(DR, b, 0.4, 53, 30)
                pad(s, STR, b, cs, 40, swell=(80, 30))
            continue
        if sec.name in ('intro', 'A1'):
            bass.two(b, cs, nxt, 80 * e)
        else:
            bass.walk(b, cs, nxt, 84 * e)
        if sec.name == 'intro' or len(cs) == 2:
            comp(s, PIANO, b, cs, v, 52 * e, ('whole',))
        else:
            comp(s, PIANO, b, cs, v, 52 * e, ('whole', 'charleston') if sec.name == 'A1' else ('whole', 'charleston', 'anticip', 'two'))
        style = 'ballad' if sec.name in ('intro', 'A1') else 'swing'
        brushes(s, DR, b, e, style, fill=last and sec.name != 'A3', ride=sec.name == 'A3')
        if sec.name in ('B', 'A3'):
            pad(s, STR, b, cs, 50 * e)
        if sec.melody and sec.melody[i]:
            if sec.name == 'B':
                if i < 7:
                    lead(s, TPT, b, sec.melody[i], e, MUTED_TPT)
                else:
                    lead(s, SAX, b, sec.melody[i], e, SOFT_SAX)
            else:
                lead(s, SAX, b, sec.melody[i], e, SOFT_SAX)
    return s
