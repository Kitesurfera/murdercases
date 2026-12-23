// Generado por tools/music/sfx.py: no editar a mano.
export interface SfxSample {
  id: string;
  file: string;
  seconds: number;
  /** dB para igualar la sonoridad de todos los efectos. */
  gain: number;
  kb: number;
}

export const SFX_SAMPLES: SfxSample[] = [
  {
    "id": "clue",
    "file": "/sfx/clue.57a1aed0.mp3",
    "seconds": 3.1,
    "gain": -1.22,
    "kb": 25.2
  },
  {
    "id": "unlock",
    "file": "/sfx/unlock.06ce1ba8.mp3",
    "seconds": 3.4,
    "gain": 1.17,
    "kb": 27.2
  },
  {
    "id": "success",
    "file": "/sfx/success.21448863.mp3",
    "seconds": 1.8,
    "gain": -1.21,
    "kb": 15.0
  },
  {
    "id": "error",
    "file": "/sfx/error.d2c0f034.mp3",
    "seconds": 1.2,
    "gain": -6.35,
    "kb": 9.9
  },
  {
    "id": "stamp",
    "file": "/sfx/stamp.586932cf.mp3",
    "seconds": 2.7,
    "gain": -0.96,
    "kb": 21.9
  },
  {
    "id": "solved",
    "file": "/sfx/solved.6e452d02.mp3",
    "seconds": 5.4,
    "gain": -1.2,
    "kb": 42.7
  },
  {
    "id": "wrong",
    "file": "/sfx/wrong.d68fb41c.mp3",
    "seconds": 4.0,
    "gain": -2.02,
    "kb": 31.5
  },
  {
    "id": "twist",
    "file": "/sfx/twist.5ca4fc8a.mp3",
    "seconds": 5.1,
    "gain": -2.9,
    "kb": 40.7
  }
];
