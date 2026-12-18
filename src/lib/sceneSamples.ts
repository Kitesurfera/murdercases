// Generado por tools/scene/build.py: no editar a mano. Grabaciones de Freesound con licencia CC0.
export interface SceneSample {
  id: string;
  file: string;
  /** Duración del bucle (o del paseo, en los pasos), en segundos. */
  seconds: number;
  /** Desde la marca del principio hasta donde empieza el bucle, en segundos. */
  pre: number;
  /** Sonoridad del bucle (LUFS). */
  loudness: number;
  /** Golpes (pasos, tics, gotas): dónde empieza cada uno dentro del bucle o del paseo, en segundos. */
  hits?: number[];
  kb: number;
  credit: { freesound: number; author: string; title: string; url: string; license: string };
}

export const SCENE_SAMPLES: SceneSample[] = [
  {
    "id": "rain",
    "file": "/scene/rain.b0d63f72.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 189.0,
    "credit": {
      "freesound": 648529,
      "author": "nicoproson",
      "title": "RAIN on glass window.wav",
      "url": "https://freesound.org/s/648529/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "sea",
    "file": "/scene/sea.d15496d7.mp3",
    "seconds": 26.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 204.5,
    "credit": {
      "freesound": 855794,
      "author": "Chris.sonido.peru",
      "title": "Distant waves, rough seas, and gentle winds. North coast of Peru",
      "url": "https://freesound.org/s/855794/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "wind",
    "file": "/scene/wind.6068b883.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 189.0,
    "credit": {
      "freesound": 557380,
      "author": "Tonmeister88",
      "title": "AMB_Wind_Howling_empty Church close to window_48kHz.wav",
      "url": "https://freesound.org/s/557380/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "traffic",
    "file": "/scene/traffic.33d83809.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 189.0,
    "credit": {
      "freesound": 332783,
      "author": "be_a_hero_not_a_patriot",
      "title": "city ambience, pedestrian subway, outside, night, distant traffic",
      "url": "https://freesound.org/s/332783/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "crowd",
    "file": "/scene/crowd.7eb67cb9.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 189.0,
    "credit": {
      "freesound": 438369,
      "author": "craigsmith",
      "title": "G28-10-Indoor Crowd Murmur - Constant.wav",
      "url": "https://freesound.org/s/438369/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "hum",
    "file": "/scene/hum.b8935668.mp3",
    "seconds": 20.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 157.8,
    "credit": {
      "freesound": 616830,
      "author": "TRP",
      "title": "Fridge hum, kitchen (2012).wav",
      "url": "https://freesound.org/s/616830/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "train",
    "file": "/scene/train.aefb3af1.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 189.0,
    "credit": {
      "freesound": 525058,
      "author": "gecop",
      "title": "Riding Train interior recording",
      "url": "https://freesound.org/s/525058/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "night",
    "file": "/scene/night.cac1ac4d.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -20.0,
    "kb": 189.0,
    "credit": {
      "freesound": 750836,
      "author": "LukaCafuka",
      "title": "Crickets at night",
      "url": "https://freesound.org/s/750836/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "fire",
    "file": "/scene/fire.bd1fd0ba.mp3",
    "seconds": 24.0,
    "pre": 0.06966,
    "loudness": -26.0,
    "kb": 189.0,
    "credit": {
      "freesound": 484338,
      "author": "BonnyOrbit",
      "title": "Fireplace crackling wood little flame.wav",
      "url": "https://freesound.org/s/484338/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "clock",
    "file": "/scene/clock.a787f33b.mp3",
    "seconds": 8.0,
    "pre": 0.06966,
    "loudness": -31.3,
    "hits": [
      0.13,
      1.14,
      2.115,
      3.12,
      4.12,
      5.125,
      6.125,
      7.125
    ],
    "kb": 63.9,
    "credit": {
      "freesound": 813355,
      "author": "bulkmoerls",
      "title": "1min Clock Ticking - CC0",
      "url": "https://freesound.org/s/813355/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "drip",
    "file": "/scene/drip.d6807b84.mp3",
    "seconds": 10.85,
    "pre": 0.06966,
    "loudness": -28.1,
    "hits": [
      0.07,
      1.62,
      3.165,
      4.775,
      6.315,
      7.81,
      9.42
    ],
    "kb": 86.2,
    "credit": {
      "freesound": 465608,
      "author": "nobarknoonan",
      "title": "Dripping Tap",
      "url": "https://freesound.org/s/465608/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "steps",
    "file": "/scene/steps.7ebf4405.mp3",
    "seconds": 6.0,
    "pre": 0.06966,
    "loudness": -31.9,
    "hits": [
      0.095,
      0.835,
      1.53,
      2.83,
      3.49,
      4.185,
      4.82,
      5.315,
      5.94
    ],
    "kb": 48.4,
    "credit": {
      "freesound": 536770,
      "author": "doctorphil",
      "title": "Footsteps on a wooden floor.wav",
      "url": "https://freesound.org/s/536770/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "thunder",
    "file": "/scene/thunder.faa0e0f1.mp3",
    "seconds": 20.0,
    "pre": 0.06966,
    "loudness": -21.9,
    "kb": 157.8,
    "credit": {
      "freesound": 243614,
      "author": "foad",
      "title": "Thunderstorm lightning strike",
      "url": "https://freesound.org/s/243614/",
      "license": "CC0 1.0"
    }
  },
  {
    "id": "rumble",
    "file": "/scene/rumble.b3d58a0b.mp3",
    "seconds": 18.0,
    "pre": 0.06966,
    "loudness": -26.1,
    "kb": 142.1,
    "credit": {
      "freesound": 367702,
      "author": "BlueDelta",
      "title": "THUNDER long rumbling - no Rain - 4-CHANNEL-44kHz.wav",
      "url": "https://freesound.org/s/367702/",
      "license": "CC0 1.0"
    }
  }
];
