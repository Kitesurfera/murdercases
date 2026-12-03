"""«La segunda copa»: trío de piano a medio tempo en fa menor, sin viento. Para investigar sin cansar:
el piano toca el tema y luego improvisa con suavidad (una frase de dos compases y respira), el contrabajo
camina y las escobillas barren. Es la pieza más discreta de todas."""
from mclib import (CLEAN, Bass, Phrasing, Score, Section, Voicer, bars, brushes, comp, improvise, lead, pn, scale_pcs, walk_form)

META = dict(id='segunda_copa', title='La segunda copa', moods=['calm'], seed=21, levels={'ch1': -26.5, 'ch2': -21.5, 'drums': -29.0})

# Forma de 16 compases (A–A'): ii–V hacia fa menor, desvío a la♭ mayor y vuelta con el V alterado.
A = bars(['Fm9', 'Fm9', 'Bbm7', 'Eb7', 'Abmaj7', 'Dbmaj7', 'Gm7b5', 'C7b9',
          'Fm9', 'Fm9', 'Bbm7', 'Eb7', 'Abmaj7', 'Dbmaj7', 'Gm7b5 C7b9', 'Fm9'])
INTRO = bars(['Dbmaj7', 'C7#5', 'Dbmaj7', 'C7b9'])
END = bars(['Dbmaj7', 'Fm9'])

PIANO_TONE = Phrasing(late=4, sd=8, vel=(50, 70), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0.12)

# Tema (mano derecha): melodía sencilla, con muchas notas largas.
THEME = [
    [(0, 1.5, 'C5'), (1.67, 0.33, 'Bb4'), (2, 1, 'Ab4'), (3, 1, 'G4')],
    [(0, 3, 'Ab4')],
    [(0.67, 0.33, 'F4'), (1, 1, 'Db5'), (2, 1.5, 'C5'), (3.67, 0.33, 'Bb4')],
    [(0, 3, 'G4'), (3, 1, 'Bb4')],
    [(0, 1.5, 'C5'), (1.67, 0.33, 'Bb4'), (2, 2, 'G4')],
    [(0, 1, 'F4'), (1, 1, 'Ab4'), (2, 2, 'C5')],
    [(0, 1.5, 'Db5'), (1.67, 0.33, 'C5'), (2, 1, 'Bb4'), (3, 1, 'Db5')],
    [(0, 3.5, 'E4')],
    [(0, 1.5, 'C5'), (1.67, 0.33, 'Bb4'), (2, 1, 'Ab4'), (3, 1, 'G4')],
    [(0, 3, 'Ab4')],
    [(0.67, 0.33, 'F4'), (1, 1, 'Db5'), (2, 1.5, 'C5'), (3.67, 0.33, 'Bb4')],
    [(0, 2, 'G4'), (2.67, 0.33, 'Ab4'), (3, 1, 'Bb4')],
    [(0, 2, 'C5'), (2, 1, 'Eb5'), (3, 1, 'C5')],
    [(0, 3, 'F5')],
    [(0, 1, 'Db5'), (1, 1, 'C5'), (2, 1, 'Bb4'), (3, 1, 'E4')],
    [(0, 3.5, 'F4')],
]

BASS, LH, RH, DR = 0, 1, 2, 9


def compose(seed: int) -> Score:
    s = Score(92, seed)
    s.inst(BASS, 32, vol=110, pan=60)
    s.inst(LH, 0, bank=8, vol=100, pan=58)
    s.inst(RH, 0, bank=8, vol=100, pan=70)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('F'))
    v = Voicer(48, 67, span=12, center=57)
    form = [Section('intro', INTRO, None, 0.7), Section('head', A, THEME, 0.85), Section('solo', A, None, 0.9),
            Section('head2', A[:8] + bars(['Fm9', 'Fm9']), THEME[:8] + [[(0, 4, 'F4')], []], 0.8), Section('end', END, None, 0.6)]
    solo_done = False
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        if sec.name == 'end':
            if i == 0:
                comp(s, LH, b, cs, v, 46, ('whole',))
                bass.play(b, 3.6, bass.near(cs[0].root), 66)
                brushes(s, DR, b, 0.5, 'ballad')
                for st, n in ((0.5, 'Ab4'), (1, 'C5'), (1.5, 'F5'), (2, 'Eb5')):
                    s.note(RH, b + st, 0.5 if st < 2 else 2, pn(n), 44, 6)
            else:
                bass.play(b, 6, pn('F1') + 12, 62)
                for p, d in ((pn('Ab3'), 0), (pn('C4'), 0.04), (pn('Eb4'), 0.08), (pn('G4'), 0.12), (pn('C5'), 0.2)):
                    s.note(LH, b + d, 6, p, 44)
                s.cc(LH, b + 0.1, 64, 100)
                s.note(DR, b, 3.5, 40, 30)
            continue
        if sec.name == 'intro':
            bass.two(b, cs, nxt, 70)
            comp(s, LH, b, cs, v, 50, ('whole',))
            brushes(s, DR, b, 0.55, 'ballad')
            continue
        bass.walk(b, cs, nxt, 78 * e)
        comp(s, LH, b, cs, v, 48 * e, ('charleston', 'anticip', 'two', 'sparse'))
        brushes(s, DR, b, e * 0.85, 'swing', fill=(i % 8 == 7 and sec.name != 'head2'))
        if sec.melody and i < len(sec.melody) and sec.melody[i]:
            # Tema en octavas suaves (mano derecha), como lo tocaría un pianista de bar.
            lead(s, RH, b, sec.melody[i], e, PIANO_TONE)
            if sec.name == 'head' and i >= 8:
                lead(s, RH, b, [(st, d, pn(n) - 12) for st, d, n in sec.melody[i]], e * 0.7, PIANO_TONE)
        if sec.name == 'solo' and not solo_done:
            solo_done = True
            improvise(s, RH, b, sec.prog, scale_pcs('F'), pn('F4'), pn('Db6'), e * 0.9, PIANO_TONE, start=pn('C5'))
    return s
