"""«Pista caliente»: blues menor en fa a medio tempo con swing. Para cuando el caso avanza.
La trompeta con sordina expone el tema, el saxo tenor (suave) lo dobla una octava abajo la segunda vez
y luego improvisa un coro; después el piano. Contrabajo caminando y escobillas con ride."""
from mclib import (MUTED_TPT, SOFT_SAX, Bass, Phrasing, Score, Section, Voicer, bars, brushes, comp, improvise, lead, pn, scale_pcs, walk_form)

META = dict(id='pista_caliente', title='Pista caliente', moods=['hot'], seed=45, levels={'drums': -27.0, 'ch1': -26.0, 'ch4': -22.0})

BLUES = bars(['Fm7', 'Bbm7', 'Fm7', 'Fm7', 'Bbm7', 'Bbm7', 'Fm7', 'Fm7', 'Db7', 'C7#5', 'Fm7', 'Gm7b5 C7b9'])
INTRO = bars(['Db7', 'C7#5', 'Fm7', 'Gm7b5 C7b9'])
END = bars(['Db7', 'C7b9', 'Fm9'])

HEAD = [
    [(0, 1, 'C5'), (1, 0.66, 'Ab4'), (1.66, 0.34, 'C5'), (2, 1.5, 'Eb5'), (3.66, 0.34, 'C5')],
    [(0, 2, 'Db5'), (2.66, 0.34, 'C5'), (3, 1, 'Bb4')],
    [(0, 1, 'C5'), (1, 0.66, 'Ab4'), (1.66, 0.34, 'C5'), (2, 1.5, 'F5'), (3.66, 0.34, 'Eb5')],
    [(0, 3, 'C5')],
    [(0, 1, 'F5'), (1, 0.66, 'Db5'), (1.66, 0.34, 'F5'), (2, 1.5, 'Ab5'), (3.66, 0.34, 'F5')],
    [(0, 2, 'F5'), (2.66, 0.34, 'Db5'), (3, 1, 'Bb4')],
    [(0, 1, 'C5'), (1, 0.66, 'Ab4'), (1.66, 0.34, 'C5'), (2, 1.5, 'Eb5'), (3.66, 0.34, 'C5')],
    [(0, 3, 'F4')],
    [(0, 1, 'Ab4'), (1, 1, 'B4'), (2, 1.5, 'Db5'), (3.66, 0.34, 'F5')],
    [(0, 2, 'E5'), (2, 0.66, 'Db5'), (2.66, 0.34, 'C5'), (3, 1, 'Bb4')],
    [(0, 1, 'Ab4'), (1, 1, 'G4'), (2, 2, 'F4')],
    [(2, 0.66, 'G4'), (2.66, 0.34, 'Ab4'), (3, 0.66, 'B4'), (3.66, 0.34, 'C5')],
]
PIANO_TONE = Phrasing(late=6, sd=8, vel=(54, 74), cc=(127, 127), scoop=0, fall=0, vibrato=0, grace=0.15)

BASS, PIANO, SAX, TPT, RH, DR = 0, 1, 2, 3, 4, 9


def compose(seed: int) -> Score:
    s = Score(126, seed)
    s.inst(BASS, 32, vol=110, pan=58)
    s.inst(PIANO, 0, bank=8, vol=96, pan=44)
    s.inst(SAX, 66, vol=100, pan=80)
    s.inst(TPT, 59, vol=96, pan=54)
    s.inst(RH, 0, bank=8, vol=100, pan=50)
    s.inst(DR, 40, vol=100)
    bass = Bass(s, BASS, scale=scale_pcs('F', 'dorian') | scale_pcs('F'))
    v = Voicer(50, 72, center=60)
    blues = scale_pcs('F', 'blues') | scale_pcs('F', 'dorian')
    form = [Section('intro', INTRO, None, 0.75), Section('head1', BLUES, HEAD, 0.85), Section('head2', BLUES, HEAD, 0.9),
            Section('sax', BLUES, None, 0.95), Section('piano', BLUES, None, 0.85), Section('head3', BLUES, HEAD, 0.95),
            Section('end', END, None, 0.85)]
    started = set()
    for sec, i, cs, nxt, k in walk_form(form):
        b = s.bar(k)
        e = sec.energy
        if sec.name == 'end':
            if i < 2:
                bass.walk(b, cs, nxt, 80)
                comp(s, PIANO, b, cs, v, 52, ('charleston',))
                brushes(s, DR, b, 0.85, 'swing', ride=True, fill=i == 1)
                tag = [[(0, 1, 'Ab4'), (1, 1, 'B4'), (2, 1.5, 'Db5'), (3.66, 0.34, 'F5')], [(0, 2, 'E5'), (2, 0.66, 'Db5'), (2.66, 0.34, 'B4'), (3, 1, 'Bb4')]][i]
                lead(s, TPT, b, tag, 0.85, MUTED_TPT)
                lead(s, SAX, b, [(st, d, pn(n) - 12) for st, d, n in tag], 0.75, SOFT_SAX)
            else:
                bass.play(b, 6, pn('F1') + 12, 78)
                for p, d in ((pn('Ab3'), 0), (pn('Eb4'), 0.03), (pn('G4'), 0.06), (pn('C5'), 0.09)):
                    s.note(PIANO, b + d, 6, p, 56)
                s.cc(PIANO, b + 0.1, 64, 100)
                lead(s, TPT, b, [(0, 5, 'C5')], 0.8, MUTED_TPT)
                lead(s, SAX, b, [(0, 5, 'F3')], 0.7, SOFT_SAX)
                s.note(DR, b, 0.5, 49, 50)
                s.note(DR, b, 0.5, 36, 40)
            continue
        if sec.name == 'intro':
            bass.two(b, cs, nxt, 74)
            comp(s, PIANO, b, cs, v, 50, ('whole', 'charleston'))
            brushes(s, DR, b, 0.7, 'swing', fill=i == 3)
            continue
        bass.walk(b, cs, nxt, 80 * e)
        pats = ('charleston', 'anticip', 'two') if sec.name != 'piano' else ('sparse', 'whole', 'charleston')
        comp(s, PIANO, b, cs, v, (44 if sec.name == 'piano' else 50) * e, pats)
        brushes(s, DR, b, e, 'swing', ride=sec.name in ('sax', 'head3'), fill=i == 11)
        if sec.melody and sec.melody[i]:
            lead(s, TPT, b, sec.melody[i], e, MUTED_TPT)
            if sec.name in ('head2', 'head3'):
                lead(s, SAX, b, [(st, d, pn(n) - 12) for st, d, n in sec.melody[i]], e * 0.8, SOFT_SAX)
        if sec.name == 'sax' and 'sax' not in started:
            started.add('sax')
            improvise(s, SAX, b, sec.prog, blues, pn('C3'), pn('G4'), e * 0.85, SOFT_SAX, start=pn('C4'))
        if sec.name == 'piano' and 'piano' not in started:
            started.add('piano')
            improvise(s, RH, b, sec.prog, blues, pn('F4'), pn('F6'), e, PIANO_TONE, start=pn('C5'))
    return s
