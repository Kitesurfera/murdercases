# 🕵️ Expediente Nocturno

Juego web **cooperativo** de casos de asesinato, con estética policiaca. De 2 a 6 personas se reúnen en una sala y **cada móvil se convierte en un especialista distinto**: nadie ve el caso entero, así que hay que hablar, compartir pistas y cruzar datos para acusar al culpable.

> Estado: **Fase 1 terminada** (base jugable + multijugador + tutorial + casos generados). Ver la [hoja de ruta](#hoja-de-ruta).

## Cómo se juega

1. Una persona abre un caso en **Casos → Abrir sala**. Si hay una tele o un portátil a mano, puede usar **Abrir en pantalla compartida**.
2. Los demás escanean el **QR** o escriben el **código de 4 letras**.
3. Cada jugador elige uno o varios **roles**. Con menos de 6 jugadores, alguien lleva varios, y «Repartir el resto» completa el reparto.
4. Cada móvil muestra **solo las tareas de su rol**:

| Rol | Qué hace |
|---|---|
| 🎖️ Inspector/a jefe | Lee el parte, coordina y hace la **acusación final** (2 intentos) |
| 🔬 Forense | Autopsia, hora de la muerte, mano del agresor, laboratorio |
| 🔦 Criminalista | Abre su maletín con un código y rastrea la escena **a oscuras con la linterna** |
| 🎙️ Interrogador/a | Notas de los sospechosos y **careos**: presenta la prueba que desmonta una mentira |
| 💻 Analista digital | Desbloquea el móvil de la víctima y revisa las cámaras |
| 🗂️ Archivista | Fichas de todos: datos que solo ve quien tiene este rol |

5. Las pistas 📌 van al **tablón compartido**. Las pistas 🔒 solo las ve quien las encuentra y **hay que decirlas en voz alta**: el PIN de un móvil está en la ficha que tiene otra persona, el número de expediente lo tiene el inspector…
6. Al resolver un caso, cada móvil guarda una **chapa** en **Logros** y la central asigna **un caso nuevo de dificultad y duración parecidas**. Es un caso generado: el mismo para todo el equipo.

Idiomas: español, inglés, francés y portugués (en **Ajustes**). La interfaz, el tutorial y los casos generados están traducidos.

## Desarrollo local

```bash
npm install
```

```bash
npm run dev
```

Abre la URL que muestra Vite. Para jugar con varios móviles en la misma red, abre la app con la **IP de tu ordenador** (p. ej. `http://192.168.1.20:5173`), no con `localhost`. En local las salas se guardan en memoria; no hace falta configurar nada.

```bash
npm test
```

```bash
npm run e2e
```

`npm test` comprueba los casos y el servidor: que todo caso sea resoluble y tenga un único culpable posible, y una partida completa jugada por la API. `npm run e2e` juega el tutorial entero con dos móviles y una tele emulados (necesita `npm run dev` en marcha y Playwright).

## Despliegue en Vercel

Vercel no admite servidores de WebSockets permanentes, así que el servidor del juego es una **función de Vercel** (`api/game.ts`). El estado de cada sala se guarda en **Upstash Redis**, y los móviles se sincronizan consultando cada 1,5 s.

1. Importa el repositorio en [vercel.com/new](https://vercel.com/new). Detecta Vite solo (también está en `vercel.json`).
2. En el proyecto: **Storage → Create Database → Upstash for Redis** (plan gratuito) y conéctala al proyecto. Vercel añade solas las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`; también valen `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`.
3. **Redeploy** para que la función lea las variables.
4. Comprueba **Ajustes → Servidor** en la app: debe decir «Conectado a la base de datos».

Sin Redis la app funciona, pero cada función de Vercel tendría su propia memoria y las salas se perderían: la sala de espera lo avisa.

**Consumo:** cada móvil abierto hace una lectura de Redis cada 1,5 s mientras la pestaña está visible (≈ 2.400 por hora y jugador). Con 6 móviles y una tele son unas 17.000 por hora de partida; revisa los límites de tu plan de Upstash.

## Estructura

```
api/game.ts              Función de Vercel (solo delega en server/)
server/handler.ts        HTTP: GET sondeo, POST acciones
server/game.ts           Lógica pura de la sala (roles, tareas, acusación)
server/store.ts          Upstash Redis por REST con compare-and-set, o memoria
src/game/types.ts        Tipos compartidos cliente/servidor
src/game/engine.ts       Estado de tareas, pistas, puntuación, validación de casos
src/game/cases/          Casos escritos a mano (tutorial «Ascensor 7»)
src/game/gen/            Generador de casos con semilla
  skeleton.ts            Lógica neutra: culpable único, coartadas, pruebas por rol
  render.ts              Esqueleto → caso jugable
  text/{es,en,fr,pt}.ts  Textos y gramática de cada idioma
src/screens/             Inicio, sala, juego, tareas y pantalla compartida
src/ui/                  Chapas SVG, fichas policiales, documentos, modales
src/i18n/strings.ts      Textos de la interfaz (4 idiomas)
```

Los casos generados se identifican por `{seed, difficulty, minutes, v}`. Con la misma semilla, el mismo caso aparece igual en todos los móviles y en el servidor, en cualquier idioma. `v` es la versión del generador: si cambia su lógica, sube `GEN_VERSION` para no alterar casos ya asignados.

## Hoja de ruta

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Base, multijugador, sala con QR, roles, tutorial, chapas y casos generados | ✅ |
| 2 | Motor de casos ampliado: línea temporal en el tablón, sistema de ayudas, puntuaciones | ⏳ |
| 3 | Minijuegos por rol: autopsia, huellas, cifrados, interrogatorios ramificados, CCTV fotograma a fotograma | ⏳ |
| 4 | Realidad aumentada **mixta**: escena en la mesa con WebXR en Android; marcadores imprimibles y vista 3D con giroscopio en iPhone; linterna UV; kit de pruebas en PDF | ⏳ |
| 5 | Casos escritos a mano: *El último brindis*, *El chef no sale de la cocina*, *La función debe continuar*, *La maldición de la sala 12*, *Carnaval*, *Faro de Punta Negra*, *Código Medianoche*, *Cinta VHS, 1987* | ⏳ |
| 6 | Pulido: sonido ambiente, modo sin conexión, más idiomas | ⏳ |
