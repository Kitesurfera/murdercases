// Generado por tools/music/build.py: no editar a mano.
export type MusicMood = 'calm' | 'hot' | 'verdict';
export interface MusicTrack {
  id: string;
  title: string;
  file: string;
  moods: MusicMood[];
  /** Tema propio de una campaña (suena en sus capítulos). */
  campaign?: string;
  seconds: number;
  /** dB para igualar la sonoridad de todas las piezas. */
  gain: number;
  kb: number;
}

export const MUSIC_TRACKS: MusicTrack[] = [
  {
    "id": "humo",
    "title": "Humo en el despacho",
    "file": "/music/humo.c3e9e0a0.mp3",
    "moods": [
      "calm"
    ],
    "seconds": 119.8,
    "gain": -1.81,
    "kb": 1639
  },
  {
    "id": "segunda_copa",
    "title": "La segunda copa",
    "file": "/music/segunda_copa.03a04738.mp3",
    "moods": [
      "calm"
    ],
    "seconds": 126.8,
    "gain": -1.99,
    "kb": 1734
  },
  {
    "id": "lluvia",
    "title": "Lluvia en el cristal",
    "file": "/music/lluvia.b33a2079.mp3",
    "moods": [
      "calm"
    ],
    "seconds": 124.9,
    "gain": -1.49,
    "kb": 1709
  },
  {
    "id": "pista_caliente",
    "title": "Pista caliente",
    "file": "/music/pista_caliente.cdc58b61.mp3",
    "moods": [
      "hot"
    ],
    "seconds": 128.8,
    "gain": -2.59,
    "kb": 1763
  },
  {
    "id": "coartada",
    "title": "La coartada no cuadra",
    "file": "/music/coartada.a2b0f2f9.mp3",
    "moods": [
      "hot"
    ],
    "seconds": 113.7,
    "gain": -0.26,
    "kb": 1556
  },
  {
    "id": "veredicto",
    "title": "Veredicto",
    "file": "/music/veredicto.d7319d41.mp3",
    "moods": [
      "verdict"
    ],
    "seconds": 84.3,
    "gain": -3.06,
    "kb": 1153
  },
  {
    "id": "relojero",
    "title": "El taller del relojero",
    "file": "/music/relojero.6df48f1e.mp3",
    "moods": [
      "calm",
      "hot"
    ],
    "campaign": "relojero",
    "seconds": 77.5,
    "gain": -2.73,
    "kb": 1060
  },
  {
    "id": "europa",
    "title": "Coche cama",
    "file": "/music/europa.4ce62721.mp3",
    "moods": [
      "calm",
      "hot"
    ],
    "campaign": "europa",
    "seconds": 112.7,
    "gain": -4.03,
    "kb": 1542
  },
  {
    "id": "barcelona",
    "title": "Noche en el Paralelo",
    "file": "/music/barcelona.ed4b0601.mp3",
    "moods": [
      "calm",
      "hot"
    ],
    "campaign": "barcelona",
    "seconds": 118.6,
    "gain": -3.61,
    "kb": 1623
  },
  {
    "id": "belenista",
    "title": "Nieve sobre el belén",
    "file": "/music/belenista.6b3bf27f.mp3",
    "moods": [
      "calm",
      "hot"
    ],
    "campaign": "belenista",
    "seconds": 103.4,
    "gain": -0.34,
    "kb": 1415
  },
  {
    "id": "cupido",
    "title": "Bolero para un sospechoso",
    "file": "/music/cupido.f3ae24cb.mp3",
    "moods": [
      "calm",
      "hot"
    ],
    "campaign": "cupido",
    "seconds": 124.9,
    "gain": -2.16,
    "kb": 1709
  },
  {
    "id": "compana",
    "title": "Procesión de ánimas",
    "file": "/music/compana.fac00257.mp3",
    "moods": [
      "calm",
      "hot"
    ],
    "campaign": "compana",
    "seconds": 121.5,
    "gain": -2.89,
    "kb": 1662
  }
];
