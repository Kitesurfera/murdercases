"""Toca un MIDI pista a pista con FluidSynth, trata cada instrumento con sox (ecualización y reverb propias),
lo nivela a un objetivo de volumen, mezcla, y deja un MP3 con el pico a -1 dB. Devuelve la sonoridad media
(para que el reproductor iguale todas las piezas) y la duración."""
from __future__ import annotations

import math
import os
import struct
import subprocess
import wave

import mido

SF = os.environ.get('MC_SOUNDFONT', '/usr/share/sounds/sf3/MuseScore_General_Full.sf3')

# programa GM: (RMS objetivo dBFS de la pista, cadena de sox). Los solistas mandan; el resto se queda debajo.
# El saxo va más oscuro y más bajo que en la primera prueba (pedido: «menos estridente»).
PROFILES: dict[object, tuple[float, str]] = {
    0: (-24.5, 'highpass 70 equalizer 300 1q -2 reverb 45 55 75 100 8 -5'),  # piano
    4: (-25.0, 'highpass 80 reverb 50 55 80 100 8 -4'),  # piano eléctrico
    8: (-25.0, 'highpass 200 reverb 60 50 90 100 15 -3'),  # celesta
    9: (-28.0, 'highpass 300 lowpass 9000 reverb 65 50 90 100 15 -2'),  # glockenspiel
    10: (-26.0, 'highpass 250 reverb 60 50 90 100 10 -3'),  # caja de música
    11: (-23.5, 'highpass 120 reverb 55 45 85 100 12 -3'),  # vibráfono
    21: (-21.5, 'highpass 120 lowpass 7000 equalizer 2500 1q -3 reverb 45 50 70 100 10 -5'),  # acordeón
    23: (-21.5, 'highpass 110 lowpass 7000 equalizer 2500 1q -3 reverb 50 50 80 100 10 -4'),  # bandoneón
    24: (-22.5, 'highpass 90 reverb 45 50 70 100 8 -5'),  # guitarra española
    25: (-25.0, 'highpass 100 equalizer 3000 1q -2 reverb 35 50 60 100 5 -7'),  # guitarra acústica
    26: (-23.5, 'highpass 90 reverb 40 50 70 100 8 -6'),  # guitarra de jazz
    32: (-20.5, 'highpass 32 equalizer 90 1q +1.5 equalizer 700 1q -2 reverb 25 60 50 40 0 -10'),  # contrabajo
    40: (-21.0, 'highpass 180 lowpass 8000 equalizer 3000 1q -2.5 reverb 60 50 90 100 18 -3'),  # violín
    42: (-20.0, 'highpass 60 equalizer 2500 1q -1 reverb 55 50 90 100 15 -3'),  # chelo
    43: (-21.0, 'highpass 30 equalizer 250 1q -1.5 reverb 50 50 80 100 10 -4'),  # contrabajo con arco
    44: (-26.0, 'highpass 150 lowpass 9000 reverb 80 50 100 100 20 -1'),  # trémolo
    45: (-26.0, 'highpass 80 reverb 55 50 90 100 10 -2'),  # pizzicato
    46: (-24.0, 'highpass 80 reverb 65 50 90 100 12 -2'),  # arpa
    47: (-23.0, 'highpass 35 reverb 60 50 100 100 5 -2'),  # timbales
    48: (-27.0, 'highpass 120 lowpass 9000 reverb 85 50 100 100 30 -1'),  # cuerdas
    49: (-27.0, 'highpass 120 lowpass 9000 reverb 85 50 100 100 30 -1'),  # cuerdas lentas
    52: (-28.0, 'highpass 150 lowpass 8000 reverb 85 50 100 100 25 -1'),  # coro
    56: (-21.0, 'highpass 150 lowpass 7000 equalizer 3000 1q -3 reverb 55 50 85 100 18 -4'),  # trompeta
    57: (-22.0, 'highpass 80 lowpass 6000 reverb 55 50 85 100 15 -4'),  # trombón
    59: (-20.0, 'highpass 150 lowpass 5000 lowpass 5000 equalizer 3200 1q -3 reverb 60 50 90 100 22 -3'),  # trompeta con sordina
    60: (-24.0, 'highpass 70 lowpass 6000 reverb 70 50 100 100 20 -2'),  # trompas
    65: (-21.0, 'highpass 110 lowpass 6800 equalizer 250 1q +1 equalizer 2800 1.2q -4 equalizer 4500 1q -3 reverb 50 45 80 100 18 -5'),  # alto
    66: (-21.0, 'highpass 90 lowpass 6500 equalizer 250 1q +1.5 equalizer 2800 1.2q -4 equalizer 4500 1q -3 reverb 50 45 80 100 18 -5'),  # tenor
    67: (-22.0, 'highpass 60 lowpass 6000 equalizer 2500 1q -3 reverb 45 45 70 100 12 -6'),  # barítono
    71: (-21.5, 'highpass 120 lowpass 7500 equalizer 3000 1q -2 reverb 55 45 80 100 15 -4'),  # clarinete
    73: (-22.5, 'highpass 200 lowpass 9000 reverb 60 45 85 100 15 -3'),  # flauta
    14: (-27.0, 'highpass 110 lowpass 9000 reverb 90 50 100 100 35 -1'),  # campana (tubular bells)
    19: (-30.0, 'highpass 45 lowpass 4500 reverb 85 50 100 100 30 -1'),  # órgano de iglesia (roncón)
    109: (-23.0, 'highpass 220 lowpass 5600 equalizer 3200 1q -5 equalizer 1600 1q -2 reverb 70 50 100 100 22 -2'),  # gaita, oscura
    'drums': (-27.5, 'highpass 45 equalizer 6000 1q -2 reverb 40 50 60 100 4 -8'),
}


def _rms_db(path: str, gate: float = 0.001) -> float:
    w = wave.open(path)
    nfr, chs = w.getnframes(), w.getnchannels()
    sw = w.getsampwidth()
    raw = w.readframes(nfr)
    if sw == 2:
        d = struct.unpack('<%dh' % (nfr * chs), raw)
        scale = 32768
    else:  # 32 bits
        d = struct.unpack('<%di' % (nfr * chs), raw)
        scale = 2147483648
    blk = int(w.getframerate() * 0.05) * chs
    vals = []
    for i in range(0, len(d), blk):
        seg = d[i:i + blk:2]
        if not seg:
            continue
        r = math.sqrt(sum(x * x for x in seg) / len(seg)) / scale
        if r > gate:
            vals.append(r * r)
    return 10 * math.log10(sum(vals) / len(vals)) if vals else -120.0


def render(midi_path: str, out_base: str, levels: dict | None = None, title: str = '', bitrate: str = '112k', tail: float = 0, mono: bool = False) -> dict:
    """`tail`: segundos de silencio añadidos a cada pista para que la reverb se apague (efectos cortos)."""
    src = mido.MidiFile(midi_path)
    work = out_base + '-stems'
    os.makedirs(work, exist_ok=True)
    used = sorted({m.channel for tr in src.tracks for m in tr if getattr(m, 'type', '') == 'note_on'})
    progs = {m.channel: m.program for tr in src.tracks for m in tr if getattr(m, 'type', '') == 'program_change'}
    stems = []
    for c in used:
        key = 'drums' if c == 9 else progs.get(c, 0)
        target, fx = PROFILES.get(key, (-24.0, 'reverb 50 50 80 100 10 -4'))
        if levels and f'ch{c}' in levels:
            target = levels[f'ch{c}']
        elif levels and key in levels:
            target = levels[key]
        m = mido.MidiFile(ticks_per_beat=src.ticks_per_beat)
        for tr in src.tracks:
            t2 = mido.MidiTrack()
            carry = 0
            for msg in tr:
                if hasattr(msg, 'channel') and msg.channel != c:
                    carry += msg.time
                    continue
                t2.append(msg.copy(time=msg.time + carry))
                carry = 0
            m.tracks.append(t2)
        mp = f'{work}/ch{c}.mid'
        m.save(mp)
        dry = f'{work}/ch{c}-dry.wav'
        subprocess.run(['fluidsynth', '-ni', '-g', '0.5', '-r', '44100', '-o', 'synth.reverb.active=0', '-o', 'synth.chorus.active=0', '-F', dry, SF, mp], check=True, capture_output=True)
        gain = target - _rms_db(dry)
        wet = f'{work}/ch{c}.wav'
        pad = ['pad', '0', str(tail)] if tail else []
        subprocess.run(['sox', '-V1', dry, '-e', 'floating-point', '-b', '32', wet] + pad + fx.split() + ['gain', f'{gain:.2f}'], check=True)
        stems.append(wet)
    mix = f'{work}/mix.wav'
    if len(stems) > 1:
        subprocess.run(['sox', '-V1', '-m'] + stems + ['-e', 'floating-point', '-b', '32', mix], check=True)
    else:
        subprocess.run(['sox', '-V1', stems[0], mix], check=True)
    wav = out_base + '.wav'
    # Máster: un poco de pegamento sin aplastar, el silencio del final recortado y pico a -1 dB.
    trim = f'{work}/trim.wav'
    subprocess.run(['sox', '-V1', mix, '-e', 'floating-point', '-b', '32', trim, 'gain', '-n', '-6', 'compand', '0.03,0.3', '-60,-60,-24,-20,-10,-8,0,-5', '-2', '-40',
                    '0.1', 'reverse', 'silence', '1', '0.05', '-62d', 'reverse'], check=True)
    subprocess.run(['sox', '-V1', trim, '-b', '16', wav, 'fade', 't', '0.02', '-0', '0.6', 'norm', '-1.0'], check=True)
    mp3 = out_base + '.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav] + (['-ac', '1'] if mono else []) + ['-codec:a', 'libmp3lame', '-b:a', bitrate, '-metadata', f'title={title}',
                    '-metadata', 'artist=Murdercase', mp3], check=True)
    w = wave.open(wav)
    seconds = w.getnframes() / w.getframerate()
    return {'mp3': mp3, 'wav': wav, 'seconds': round(seconds, 1), 'loudness': round(_rms_db(wav), 2)}
