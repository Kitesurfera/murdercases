# 🕵️ Murdercase

Juego web **cooperativo** de casos de asesinato, con estética policiaca. De 2 a 6 personas se reúnen en una sala y **cada móvil se convierte en un especialista distinto**: nadie ve el caso entero, así que hay que hablar, compartir pistas y cruzar datos para acusar al culpable.

> Estado: **fases 1 a 51 terminadas**, con un editor para hacerse el avatar y retratos dibujados con más detalle (Fases 50 y 51), giros de la trama en los casos difíciles (Fase 49), movimientos humanos de verdad en la reconstrucción del crimen (Fase 48), la fotografía forense de la escena, también con la cámara del móvil (Fase 45), el cielo, la luz y el tiempo de la hora del crimen en la ventana de las salas 3D (Fase 44), sonido 3D con grabaciones reales en las salas y la lente RA (Fase 43), un informe final de cada partida (Fase 42), voces grabadas con IA en todos los casos escritos en español (Fase 39; en los demás idiomas, solo el tutorial) y voces de Azure en los casos generados en español (Fase 40), con la tele como tablón (T1–T3), partidas a distancia (cada uno en su casa, con radio del equipo y walkie-talkie), cinco campañas que se adaptan al nivel del equipo, balística, manchas de sangre, hora de la muerte por el método compuesto, informática forense, documentos falsificados, insectos, toxicología, huellas de calzado, antenas, zumbido de la red, retrato robot, ADN, pelos y fibras, microscopio de comparación, marcas de herramienta, música y efectos grabados con instrumentos de verdad, el expediente de cada detective, la campaña de Difuntos «La Santa Compaña» y dos pasadas de realismo visual: por todas las tareas y por todo lo demás. Ver la [hoja de ruta](#hoja-de-ruta).

## Cómo se juega

1. Una persona abre un caso en **Casos → Abrir sala**. Si hay una tele o un portátil a mano, puede usar **Abrir en pantalla compartida**.
2. Los demás escanean el **QR** o escriben el **código de 4 letras**.
3. Cada jugador elige uno o varios **roles**. Con menos de 6 jugadores, alguien lleva varios, y «Repartir el resto» completa el reparto.
4. Cada móvil muestra **solo las tareas de su rol**:

| Rol | Qué hace |
|---|---|
| 🎖️ Inspector/a jefe | Abre la **puerta precintada** de la escena (lee el número del precinto con la linterna y lo teclea), **reconstruye la noche** y hace la **acusación final** (2 intentos) |
| 🔬 Forense | **Autopsia interactiva** (marcar lo relevante sobre el cuerpo), hora de la muerte, mano del agresor, laboratorio y **comparación de huellas** |
| 🔦 Criminalista | Entra en la escena y **anda por ella en primera persona** a oscuras, con linterna y luz ultravioleta: coge cada prueba, la gira en la mano y la marca. También puede buscar con la **lente RA** o en el dibujo |
| 🎙️ Interrogador/a | **Entrevistas con preguntas** (si los nervios llegan a 100, piden un abogado) y **careos**: presenta la prueba que desmonta una mentira |
| 💻 Analista digital | Desbloquea el móvil, revisa las cámaras **fotograma a fotograma** (y lee estaturas en el marco de la puerta), descifra **notas con la rueda de César** y empareja el **registro de llamadas** |
| 🗂️ Archivista | Fichas de todos: datos que solo ve quien tiene este rol |

5. Las pistas 📌 van al **tablón compartido** (la pestaña **🧷 Pistas** del móvil). Las pistas 🔒 solo las ve quien las encuentra y **hay que decirlas en voz alta**: el PIN de un móvil está en la ficha que tiene otra persona, el número de expediente lo tiene el inspector…
6. **Pistas → Cronología**: cuando el inspector reconstruye la noche, todo el equipo ve una línea temporal con la hora de la muerte marcada en rojo, también en la pantalla compartida.
7. **Ayudas progresivas**: cada tarea tiene dos pistas (de la más vaga a la más concreta) y, como último recurso, la solución. Cada nivel cuesta puntos.
8. **Puntuación**: puntos por tareas (menos errores y ayudas), acusación, bonus de tiempo y multiplicador de dificultad, con desglose por rol y distinciones (🥇 Placa de oro, 💎 Impecable, 🦅 Ojo de halcón, ⚡ Relámpago, 🎯 A la primera).
9. **Minijuegos**: los casos generados incluyen siempre autopsia y entrevistas, y además uno de estos módulos por nivel de dificultad: huellas, nota cifrada, cámara y registro de llamadas (Leyenda los trae todos).
10. Al resolver un caso, cada móvil guarda una **chapa** en **Logros**. Los casos nuevos se piden al **🎲 Generador de casos** (la primera ficha de **Casos**, o **Generar otro caso** en el resultado): se elige el **nivel** y la **duración** (corta, normal o larga) y sale un caso de un escenario que no esté ya en la lista. Un caso corto trae un minijuego menos y uno largo, uno más. Cualquier caso que no apetezca, generado o escrito, se **elimina** con la 🗑️ de su expediente (o desde su ficha): va a la **Papelera** que hay al final de la lista, no vuelve al sincronizar la cuenta y se puede recuperar.
11. **Expediente del detective** (en **Logros**): cada partida terminada, resuelta o no, entra en tu expediente. Ver más abajo.
12. Los casos resueltos salen de la lista y pasan al **🗄️ Archivo** que hay al final de **Casos** (plegado, con las estrellas y el sello ✔ de cada uno), así que la lista solo enseña lo que queda por resolver. Desde el archivo se puede abrir cualquiera para volver a jugarlo.
13. **🎓 Academia** (su propia pestaña): cursos de las técnicas difíciles de cada rol, con lección, prácticas sin límite y examen. Aprobar da un diploma. Ver [Academia](#academia).

Idiomas: español, inglés, francés, portugués, italiano y alemán (en **Ajustes**). Todo está traducido: la interfaz, los casos generados y los trece casos escritos a mano.

### Detalles pensados para jugar con el móvil en la mano

- **Informe inicial**: al empezar, cada móvil muestra el parte del caso tecleado a máquina y la misión de sus roles.
- **Tareas ordenadas**: primero las abiertas, luego las bloqueadas y las resueltas plegadas. Cada tarea bloqueada dice qué la abre: «Se abre después de:» con la tarea que falta y quién la tiene, en su color (o «tú»). La misión del rol se pliega sola tras la primera tarea resuelta. Cada chip de rol y la pestaña **Tareas** muestran cuántas quedan abiertas.
- **Avisos**: cuando otro jugador desbloquea una tarea tuya, sale un aviso con sonido.
- **Sonidos** grabados con los mismos instrumentos que la música: pista nueva (vibráfono y celesta), tarea desbloqueada (arpa), acierto (piano y vibráfono), fallo (piano y contrabajo, corto y sin burla), sello y voto (timbal), **giro en el caso** (golpe de orquesta), **caso resuelto** (trompeta con sordina que se abre en mayor) y **acusación equivocada** (trémolo de cuerdas y timbal). Pesan unos 220 KB en total, se descargan con el primer toque y se guardan para jugar sin red; mientras tanto suenan las versiones sintetizadas, que siguen siendo las de las teclas, los toques, la sirena y la cámara. Sirven de respuesta en el iPhone, donde Safari no vibra. Se apagan en **Ajustes**.
- **Volver a la sala**: si se cierra la app o se bloquea el móvil, la portada ofrece volver a la partida en curso.
- **Recargar no borra nada**: la partida vive en el servidor, y lo que llevas hecho dentro de cada tarea (preguntas del interrogatorio, pruebas encontradas, zonas de la autopsia, orden y parejas, rueda de cifrado, fotograma, cifras tecleadas, la acusación a medias), además de la pestaña, el rol y la tarea abierta, se guarda en el móvil por sala y por tarea. Así tampoco se puede recargar para devolver a cero los nervios de un sospechoso.
- **Confirmaciones propias** (pedir ayuda, ver la solución, acusar), con el aspecto del juego en vez del diálogo del sistema.
- **iPhone a pantalla completa**: respeta la isla dinámica y la barra de inicio y los botones miden al menos 44 px. Se puede añadir a la pantalla de inicio.
- **Móvil en horizontal**: las pestañas pasan a una barra a la izquierda (con el botón de notas abajo), el progreso y los roles comparten fila y la misión empieza plegada, así que la primera tarea se ve sin desplazarse.
- **Sala de espera compacta**: el QR se sigue viendo entero junto al código, con **Compartir**, **Abrir tele** y **Ayuda tele** debajo en tres botones. Abajo, cuántos roles quedan libres (al empezar se reparten solos).
- **Pantalla compartida** ajustada a la tele: cabe entera en 720p, 1080p y 4K, sin desplazamiento (ver [La tele](#la-tele)).
- **Pantallas anchas** (portátil, monitor, iPad tumbado o una tele que no hace de tablón): la app usa todo el ancho en vez de una columna de móvil. La portada pone unirse y el aviso de temporada en una fila y las carpetas y las campañas en varias columnas; los ajustes van en dos columnas; la sala de espera deja el caso y el QR a la izquierda y el equipo y los roles a la derecha; en la partida, las tareas van en dos columnas. Si la pantalla es baja (una tele a 960×540), la cabecera se encoge para que se vean los casos sin desplazarse. En un portátil la portada también ofrece **📺 Esta pantalla es la tele**.
- **Accesibilidad**: contraste AA, etiquetas para lectores de pantalla y movimiento reducido si el sistema lo pide.

### Giros de la trama

Un giro es el momento en que una pista **que resuelve** le da la vuelta al caso. Cuántos hay depende del nivel: **ninguno** en Novato y Detective, **tres** en Inspector y **cuatro** en Leyenda. Dos o tres salen de las pruebas (`TWISTS_BY_LEVEL` en `src/game/twists.ts`) y uno, de una llamada.

- **Solo pistas decisivas**: la coartada que saca de la lista al sospechoso que más lo parecía y las pruebas que señalan a quien lo hizo. En los 17 casos escritos difíciles están elegidos a mano; en los generados y en los capítulos que suben de nivel salen de los datos del informe final (siempre una coartada y una prueba; en Leyenda, también la mentira que se cae).
- **La llamada** (`src/game/story.ts`): cuando el equipo lleva una cuarta parte de las tareas, alguien llama y le da una coartada a quien lo hizo: la viuda, el pianista, la empresa de la alarma… La nota avisa de que está sin comprobar. Hacia los dos tercios llega otra llamada que la tira («Desmentida»), y la primera se queda en el corcho apagada y con su tampón. Cada caso escrito difícil tiene las suyas (`src/game/storyText.ts`, en los seis idiomas); los generados, una de tres historias que valen para cualquier escenario. En el faro y en el refugio de montaña llegan por radio.
  - No sale de ninguna tarea ni la encuentra nadie: el momento depende solo de lo que está resuelto y en qué orden (`storyMoments` en `src/game/engine.ts`), así que es el mismo en todos los aparatos.
  - Juega limpio: no hace falta para resolver el caso, la mentira se cae siempre antes de que se acaben las tareas, no llega a la vez que otro giro y no dice ninguna hora, para no adelantar la de la muerte.
- **No dicen quién es culpable**: el sello solo nombra lo que ha pasado con la prueba. Si la pista no nombra a nadie (unas iniciales en un cuaderno), en la escena sale la víctima que lo escribió, no la persona a la que se refiere.
- **Diecinueve escenas** (`src/ui/TwistArt.tsx`), dibujadas con los datos del caso y no con ilustraciones de relleno. El narrador espera a que salga el texto para no adelantar la sorpresa, y la escena no se va hasta que acaba. En modo ligero, o si el aparato pide menos movimiento, sale la escena ya montada.
- **En los móviles**: todos vibran. Con tele, una tarjeta de cinco segundos («Mirad la tele»); sin tele, la escena entera, que se cierra con un toque. La nota lleva ⚡ en el tablón y desde ahí se puede volver a ver.
- **En el informe final**: un capítulo por giro en el móvil; al tocarlo, la escena se vuelve a ver.

### La tele

La tele es opcional, pero no es un espejo del móvil: es el tablón de la comisaría, para mirarlo todos juntos desde el sofá.

- **Escenario de 1920×1080** que se escala a cualquier pantalla (720p, 1080p, 4K). En pantallas más altas que 16:9 crece hacia abajo (hasta 1920×1500) y en vertical pasa a 1200 de ancho. Nada se sale ni hay que desplazarse ni pasar páginas. La letra está pensada para leerse a unos 3 m (notas de 21 a 30 px, la pista nueva a 36–58 px) y cada nota baja de tamaño hasta caber en su hueco.
- **Lo nuevo en grande**: cada pista nueva ocupa la tele hasta que el narrador acaba de leerla (la voz sale con la nota, no antes), con quién la encontró, y luego vuela al tablón. Si llegan varias, esperan su turno (+N).
- **Tablón de un vistazo, con letra grande (Fase 47)** (en una tele): cada nota lleva un **titular** corto en vez de la pista entera, y ningún texto del tablón baja de 28 px en una pantalla de 1920. Para que se lea desde el sofá, se quedan las que caben (12 con la cronología al lado, 15 a todo lo ancho): las que tienen un **hilo** y las **más nuevas** (`boardCap` y `pickNotes` en `src/lib/tvLayout.ts`). Las demás están enteras en los móviles, y una línea dice cuántas son. Con la cronología abierta, las pistas con hora se leen allí. El equipo y sus notas se ven mientras hay seis pistas o menos; luego el corcho ocupa todo el ancho.
- **Titulares en los seis idiomas**: los 39 casos escritos llevan los suyos escritos a mano (1.041 por idioma, de 64 letras como mucho) en `src/game/cases/headlines/`; los generados los sacan de sus plantillas. Los españoles van con la app; los demás viajan con las traducciones de su idioma y solo se descargan si se juega en él. La hora no va en el titular: la tele la pone al pie. Al escribir un caso nuevo hay que añadir sus titulares en los seis ficheros; si faltara uno, la tele recorta el texto de la pista. `tests/headline.test.ts` avisa si falta alguno, si sobra, si se repite o si es largo.
- **Los nombres de las fichas, enteros**: la tele mide los nombres del caso con su letra (`namesFit` en `src/lib/tvLayout.ts`). Si alguno no cabe junto a la foto, todos pasan debajo de ella, en letra estrecha y sin apellido; con pocas pistas, donde la foto ya va encima, solo cambia la letra. No se achica ni se corta con «…».
- **⚡ Giros de la trama (Fase 49)**: en los casos difíciles, cuando el equipo encuentra una de las pistas que le dan la vuelta al caso, la tele se queda a oscuras, cae el título con un golpe de orquesta y sale la escena con las pruebas de verdad de ese caso: la huella y la ficha unidas por sus puntos, la bala que rueda hasta casar en el microscopio, la hora retocada bajo la luz ultravioleta, la declaración tachada, la coartada en la línea de la noche o el teléfono que suena con la llamada que lo cambia todo. Al final cae el sello (COINCIDE, MINTIÓ, COARTADA, DESMENTIDA…). Ver «Giros de la trama».
- **Tablón con hilos**: los sospechosos arriba y las notas debajo. Desde el móvil, en la pestaña **Pistas**, el botón 🧵 de cada pista la relaciona con un sospechoso (o corta el hilo). En la tele se tiende un hilo rojo de la chincheta al sospechoso. Los hilos van por encima de las notas, pero por los huecos: suben por el pasillo de encima de su fila y por el hueco entre columnas más a mano hasta el pasillo de debajo de las fichas, así que no tapan el texto (`stringRoute` en `src/lib/tvLayout.ts`). Las fichas muestran también quién está marcado como sospechoso o descartado.
- **Tablón por páginas en un iPad o un ordenador**: si el tablón no es una Smart TV, las pistas se reparten en **páginas más grandes** (8 por página tumbado, 6 de pie; la primera, con las más nuevas), y la **cronología** (cuando se abre) y **👥 Quién hace qué** van en las suyas. Las páginas **pasan solas** cada 15 s y también se **deslizan** con el dedo o arrastrando con el ratón (el gesto en vertical no cuenta); las **pestañas** de abajo llevan a cada una y la barrita de la activa se llena hasta que pasa. Tras pasarla a mano, espera 40 s. En un ordenador, Av Pág / Re Pág (o las flechas). Una pista nueva vuelve a la primera página. Aquí los **hilos van tendidos por encima** de las notas, de la chincheta a la ficha, con su comba (`sagPath` en `src/lib/tvPages.ts`). El botón **📑 Tablón por páginas** de los controles lo quita o lo pone, y se recuerda. Una Smart TV sigue con todo en una página, porque con el mando no se puede deslizar (`src/screens/TvPaged.tsx`).
- **En un iPad**: al abrir el enlace de una sala (o «Abrir sala» desde el iPad), pregunta si será la **pantalla del tablón** (lo mismo que la tele, para todos) o una **pantalla de jugador**. Se recuerda por sala. El tablón va por páginas (ver arriba); en una sola página se adapta al iPad tumbado (3×3 notas) o de pie (2×3, con la cronología y las notas debajo), y los botones miden al menos 44 px reales para el dedo. Se puede cambiar: «Usar como jugador» en el tablón, o «Usar este iPad como tablón» en la sala de espera. Las tabletas Android hacen lo mismo.
- **Quién hace qué**: a la derecha del tablón, cada jugador con sus roles, cuántas tareas lleva (y una barra), cuántas tiene por hacer o bloqueadas y la última que resolvió («Hace 3 min: …»). Con muchos jugadores se compacta en filas, y cuando se abre la cronología queda en una tira de chapas. Las notas del equipo se ven debajo mientras quepan enteras.
- **Sala de espera**: el título del caso se lee entero; los botones de la tele (pantalla completa, sonido, ayuda…) van debajo del equipo.
- **Avisos**: hilos nuevos, notas del equipo y la cronología desbloqueada salen en un aviso arriba. La cinta de abajo solo sale en el tutorial (con los consejos) y en el tablón por páginas (hace de radio).
- **📺 Enviar a la tele**: con una tele abierta en la sala (avisa cada 20 s), cada tarea que se puede ver en grande tiene el botón **Enviar a la tele**: documentos, autopsia, huellas, cifrado, cámara, careo, interrogatorio, ordenar y emparejar (los candados, la búsqueda, la maqueta 3D y las manchas siguen solo en el móvil). Lo enviado ocupa el sitio del tablón hasta que se quita o se cierra la tarea; solo se ve una cosa a la vez y la última que se manda gana. La radio lo cuenta.
- **Interrogatorio en directo**: si hay tele, el interrogatorio sale solo en directo. La tele enseña al sospechoso, sus nervios y cada pregunta con su respuesta en grande, y la dice con su voz. Los demás ven en su móvil el aviso **🎙️ En directo** y pueden **sugerir preguntas** (solo las que ya se pueden hacer); al interrogador le salen marcadas con quién las sugiere, y en la tele, en «El equipo sugiere».
- **Pruebas que solo se ven en la tele**: con tele, la grabación de la cámara solo se ve allí y el móvil del analista hace de mando (fotograma a fotograma; «Ver también aquí» si hace falta). El careo suena en la tele como una grabación, con la voz del sospechoso, y el móvil la vuelve a poner con **Reproducir en la tele**. Sin tele, todo sigue en el móvil como siempre.
- **🎬 Apertura de película**: si la tele estaba en la sala de espera cuando empieza la partida, presenta el caso como el principio de una película: «Murdercase presenta», el título en grande, el parte como subtítulos mientras el narrador lo lee, la víctima, los sospechosos uno a uno y el equipo. Sale una vez por partida en cada tele, se salta con **Saltar** (o Atrás en el mando; la flecha derecha pasa de escena) y se corta sola en cuanto alguien envía algo a la tele, abre una votación o sale una pista nueva. Se quita desde la sala de espera de la tele (**Apertura de película**).
- **🗳️ Votación secreta antes de acusar**: desde **Acusar**, cualquiera abre la votación. Cada uno vota en secreto quién cree que fue (y puede cambiar el voto hasta que se revele): el servidor solo dice quién ha votado, nunca a quién, hasta abrir los sobres. Se abren solos cuando han votado todos los que están conectados, o antes con **Abrir los sobres ya**. La tele enseña los sobres sellados y luego los votos cayendo uno a uno bajo cada sospechoso, y el narrador dice a quién señala el equipo; en los móviles sale el recuento y el inspector puede **Usar en la acusación**. Al acusar, la votación se cierra. En **Ajustes → Votación antes de acusar** se puede cambiar a **En equipo**: sin sobres, los votos se ven en directo en los móviles y en la tele (quién ha votado a quién, quién va ganando y quién falta), se pueden discutir y cambiar, y termina sola con todos los votos o antes con **Dar el resultado ya**. Vale para las votaciones que abre ese jugador.
- **⚖️ Reconstrucción final**: al cerrarse el caso, la tele cuenta lo que pasó como subtítulos (con las fichas del método y el móvil) mientras el narrador lo lee, y hace una **rueda de reconocimiento**: los inocentes se apartan uno a uno y el sello **«CULPABLE»** cae sobre quien fue (si la acusación falló, dice a quién acusasteis y que se os escapó). Si el caso tiene habitación, detrás de los subtítulos se ve el crimen **reconstruido en 3D** con maniquíes (ver [Reconstrucción en 3D](#reconstrucción-en-3d-fase-46)). Después, las **puntuaciones en el escenario de la tele**: el culpable, el sello del caso, la chapa, tiempo, pistas, errores, intentos, puntuación, el equipo con sus tareas, las distinciones y el siguiente capítulo. **Ver la reconstrucción otra vez** la repite.
- **🔑 Las pistas clave**: justo antes de la reconstrucción salen, en grande y de una en una, las dos o tres pistas que lo decidieron, con quién las sacó y en qué minuto. Y nada más: el informe entero (dónde os equivocasteis y los premios) se abre desde las puntuaciones con **📋 Informe de la partida** (ver [Informe final de la partida](#informe-final-de-la-partida-fase-42)).
- **🖼️ El cartel del caso**: al terminar, cada móvil tiene **Guardar el cartel**: una imagen de 1080×1620 como el póster de una película, con el culpable y el sello, el título, el equipo como reparto (cada uno en su color), los créditos por rol, las estrellas, «Caso cerrado» y la ficha (expediente, tiempo y fecha). En el iPhone, **Compartir → Guardar imagen** lo lleva a Fotos; en otros, **Descargar**. La tele lo enseña en pequeño junto a las puntuaciones.
- **Cómo conectarla** (botón en la tele y en la sala de espera del móvil): portátil por HDMI, navegador de la Smart TV (en `/tv` se escribe el código de 4 letras con el mando), AirPlay y Chromecast.
- **La tele no inicia sesión**: el navegador de una Smart TV (Samsung, LG, Sony, Philips, Hisense, Fire TV, Android TV, Chromecast…) se reconoce solo y va directo a `/tv`, el tablón, sin la pantalla de acceso; con un enlace de sala va directo a esa sala. Ofrece **↩ Volver a la sala ABCD** si la tele ya estaba en una partida (durante 8 h). Un portátil por HDMI no se puede reconocer, así que la pantalla de acceso tiene **📺 Esta pantalla es la tele** (salvo en los móviles) y se recuerda. Si se equivoca, **📱 No es una tele** en `/tv` lo deshace.
- **Mando a distancia**: las flechas pasan de un botón a otro, OK pulsa y Atrás cierra. Los controles se esconden solos si nadie toca nada.
- **Pantalla completa** y la pantalla no se apaga mientras está abierta (si el navegador lo permite).
- **Modo ligero**: sin animaciones ni sombras, para Smart TV lentas. Se activa solo en los navegadores de tele y se puede cambiar.

### Informe final de la partida (Fase 42)

El final es corto (fase 56): **dos o tres pistas clave y la reconstrucción**, en la tele y en el móvil. Quien quiera más tiene el informe entero: en el móvil, plegado bajo las pistas clave; en la tele, con el botón de las puntuaciones; y guardado en el móvil, en la ficha del caso. Se saca del registro de la sala; el servidor no guarda nada nuevo.

- **🏅 Un premio para cada uno**: nadie se queda sin premio y nadie sale como el peor. Los premios salen de lo que hizo cada cual: **La pista decisiva** (encontró una de las pruebas que destaparon al culpable), **Caso cerrado** (señaló al culpable), **Primera pista**, **Incansable** (más tareas que nadie), **La más difícil**, **Pulso firme** (varias tareas sin un error), **Sin chuleta** (sin pedir ayuda), **Tejedor de hilos** (ató hilos en el tablón) y **El remate** (la última tarea antes de acusar). Se reparten de mayor a menor mérito sin repetir; al que no le toca ninguno le toca el de su rol (**Olfato de sabueso**, **Bisturí de oro**, **Lupa de oro**, **Tercer grado**, **Cerebro digital**, **Memoria de elefante**) o **Espíritu de equipo**.
- **🔑 Así lo resolvisteis**: las dos o tres primeras pistas decisivas del caso (van por importancia) que encontrasteis, en el orden en que salieron, con quién y en qué minuto. Si no llegasteis ni a dos, completan las que no visteis.
- **🧭 Dónde os equivocasteis**: por cada inocente al que acusasteis (o al que señaló la votación), lo que lo dejaba libre y estaba en el tablón (en verde), lo que lo dejaba libre y no llegasteis a encontrar (con borde discontinuo) y **lo que os despistó**: el señuelo del caso que apuntaba a él y las pistas que le atasteis con un hilo. Si fuisteis directos al culpable, lo dice; y los señuelos que encontrasteis sin picar salen como **Señuelos que no os engañaron**.
- **🎞️ La investigación, paso a paso**: cada tarea resuelta, error, pista pedida, hilo, votación y acusación, con su minuto y el color de quien lo hizo; las tareas que dieron una pista decisiva van marcadas.
- **En la tele**, al pedirlo: una escena por cada error (el inocente con su sello y las tres columnas de notas) y los premios, que se dan la vuelta uno a uno. Con el mando, la flecha derecha pasa de escena y Atrás lo salta. En las puntuaciones, cada jugador tiene su premio al lado del nombre.
- **En el archivo**: el móvil guarda los informes de las últimas 24 partidas (solo en ese móvil); en la ficha del caso, **Informe de vuestra última partida** abre el último.
- **Qué prueba deja libre a quién**: en los 39 casos escritos está anotado a mano (`src/game/cases/report.ts`: las pruebas decisivas, las que dejan libre a cada inocente y los señuelos); en los generados sale del propio generador al montar el caso (coartadas, cámaras, fotos, testigos, rasgos que no encajan y móviles de los inocentes como señuelo), sin cambiar nada más del caso. Las pruebas comprueban que cada inocente de cada caso escrito, y de 25 casos generados de cada nivel, tiene algo que lo deja libre.

### Reconstrucción en 3D (Fases 46 y 48)

Al cerrarse el caso, el crimen se repite en la habitación de la maqueta, con todo lo que se encontró, y con dos **maniquíes sin cara**: la víctima en gris y el culpable en rojo, cada uno con su estatura. Lo que se ve sale de lo que el equipo averiguó; no hay nada grabado a mano.

- **El guion** (`src/ar/recon.ts`, puro): el arma del caso decide la escena: golpe, puñalada, disparo, estrangulamiento, asfixia, empujón, veneno o, cuando el culpable no estaba (el gas, el humo), la víctima sola. La víctima está donde la sangre dice que recibió la herida y acaba donde se encontró el cuerpo. Quien dispara lo hace desde donde apuntan las trayectorias y a la distancia de la autopsia, y por la espalda si la herida está detrás. El culpable entra por la puerta de la habitación, que se abre hacia el lado donde no da a nadie y se cierra al salir. El reloj de pared marca la hora del crimen, y la ventana, su cielo y su tiempo (fase 44).
- **El golpe se ve llegar y la escena funde a negro con el impacto**, sin sangre: quien lo recibe empieza a doblarse y ya no se ve más. Al volver, la víctima está en el suelo y cada prueba cae junto a su marcador, con su número y su nombre en pantalla.
- **La cámara la lleva el guion**: plano general desde donde se ve a los dos y la puerta, plano de los dos al acercarse, desde arriba sobre el cuerpo al fundido, una vuelta lenta alrededor del cuerpo mientras caen las pruebas y, al final, toda la habitación con los marcadores. Evita los muebles (también la lámpara de pie y la mesilla), que la víctima tape al culpable, que alguien pase pegado a la cámara (se desvanece) y que una estantería o un armario llene medio plano, ya sea porque está cerca o porque se ve de canto o de espaldas, mire hacia donde mire el plano general mientras dura. En el plano de los dos caben las dos cabezas. Si al moverse atravesaría algo, corta.
- **Los movimientos son de personas de verdad** (fase 48): capturas de la [Universal Animation Library](https://quaternius.itch.io/universal-animation-library) 1 y 2 de Quaternius, con licencia **CC0**, y sus dos cuerpos, de hombre y de mujer. `tools/mocap/build.mjs` elige, recorta y comprime 18 movimientos en un solo archivo (`src/ar/mocap/maniquies.bin`, 405 KB; 240 KB por la red), que también funciona sin conexión.
- **Encima de cada captura** (`src/ar/reconMoves.ts`, `src/ar/mocap.ts`), lo que un movimiento grabado suelto no puede saber: cada uno mira a quien tiene delante (o se vuelve primero con la cabeza al oír la puerta), las manos llegan al cuello, al hombro, al vaso o a los brazos del otro, la barra da en la cabeza, el cuchillo en el tronco y el cañón apunta al pecho, con su fogonazo. Quien recibe el golpe se protege antes y reacciona a la vez que le llega. El pie apoyado se queda clavado en el suelo, y al girar dan pasitos. Todo depende solo del instante, así que se puede saltar a cualquier punto.
- **De reserva**, los maniquíes sencillos de la fase 46 (`src/ar/mannequin.ts`): si el archivo no se puede cargar en 12 segundos, la escena se cuenta con ellos.
- **En la tele**, a pantalla completa detrás de los subtítulos de la historia, dura lo mismo que tarda el narrador en contarla (`src/lib/storyTime.ts`). La imagen se sube (el centro, al 37,5 % de arriba) para que los subtítulos no tapen las manos ni el arma, y las fichas del método y el móvil van en la banda negra de arriba, como un rótulo de cine. La flecha derecha pasa al subtítulo siguiente y la reconstrucción salta con él. Se carga durante el título, y en la rueda de reconocimiento ya no está. En el **modo ligero** de las teles lentas no sale.
- **El golpe cae cuando la voz lo cuenta**: durante el título se mide lo que dura la grabación de cada párrafo y con eso se escribe el guion. Dónde se cuenta el golpe está en `src/game/cases/strikes.ts` (casos escritos) y en `solution.strike` (generados). Mientras el narrador explica el motivo, la víctima va de un mueble a otro y la cámara cambia de plano cada ocho segundos o así. Si la imagen se retrasa un poco, aprieta el paso; si se adelanta, espera.
- **En el móvil**, bajo el informe de la partida, la tarjeta **🎬 Reconstrucción en 3D**: un cartel con **▶ Ver cómo pasó** que no descarga nada hasta tocarlo, y **↺ Otra vez** al acabar. La misma tarjeta está en el **archivo**, en la ficha del caso.
- **Ahorra batería**: parada (en pausa o al final) no se vuelve a pintar, ni siquiera la lluvia o el reloj. Antes, una tele sin tarjeta gráfica acumulaba esos fotogramas detrás del título y se quedaba trabada casi un minuto al empezar la historia.

Las pruebas (`tests/recon.test.ts`, `tests/reconPlayer.test.ts`, `tests/reconMoves.test.ts`, `tests/storyTime.test.ts`) recorren los 40 casos escritos con habitación y casos generados de cada nivel. Comprueban que la víctima acaba donde se encontró, que las pruebas caen en su marcador y que el culpable empuña el arma del caso y no se la lleva. También que la puerta no da a nadie y se abre del todo, que las manos no atraviesan al otro, que la cámara no atraviesa muebles y que ve a la víctima al empezar, que ningún mueble llena el plano general y que en el plano de los dos caben las dos cabezas, también con la imagen subida de la tele. Con los movimientos reales, además: que nadie se hunde ni flota, que el pie apoyado no patina y que cada golpe llega a su sitio justo cuando toca.

### Jugar a distancia

En la sala de espera, **Dónde jugáis**: **🛋️ En la misma habitación** (como siempre: las pistas se dicen en voz alta) o **🌍 A distancia** (cada uno en su casa). A distancia, lo que en el salón se hace hablando pasa por la app:

- **Invitación por enlace**: en vez del QR, **📨 Enviar invitación** abre el menú de compartir del móvil (WhatsApp, Telegram, correo…) con un mensaje listo y el enlace; **📋 Copiar enlace** lo copia. Cada casa puede poner su propia tele con el código de la sala.
- **📞 Llamada**: se pega el enlace de la videollamada que ya uséis (WhatsApp, FaceTime, Meet, Zoom…; vale sin «https://») y todos lo tienen a un toque en la sala de espera y en la cabecera de la partida. Solo enlaces `https://` de verdad.
- **📨 Pasar una pista 🔒**: cada pista privada lleva **Pasar**. La hoja dice a quién le hace falta (**⭐ La necesita para «…»**, calculado mirando qué candado abre el dato de la pista, también fechas como «14 de marzo» → 1403), quién la tiene ya y quién está conectado (punto verde). Se puede pasar a una persona o a todo el equipo. A quien la recibe le sale arriba **«Ana te ha pasado una pista»** con el botón para abrir el candado donde sirve, y queda en **📨 Te han pasado** (desde donde se puede reenviar).
- **🙋 Pedir el dato**: dentro de un candado (o de la cámara o el cifrado) cuyo dato encuentra otro rol, el panel **Pedir el dato** lo pide a alguien o a todos. A quien se lo piden le sale **«Bea te pide el dato de «Móvil de la víctima»»** con sus pistas que lo contestan, para pasarlas con un toque, o **No lo tengo** (que se lo dice por la radio). Cuando llega, sale dentro del candado: **Te lo han pasado**.
- **📻 Radio del equipo**: la pestaña Radio pasa a ser una conversación con lo que ocurre en el caso, los mensajes del equipo y las pistas que se pasan. **Para:** todos o una persona (🔒 solo la ve ella). Con **@nombre** se menciona a alguien y le avisa. La pestaña cuenta lo que no se ha leído.
- **🎙️ Walkie-talkie**: con el cuadro de texto vacío, **Hablar** se mantiene pulsado para hablar (también en la cabecera y en cada hoja), con contador y nivel del micro; arrastrar fuera cancela. Se graba a 8 kHz en ADPCM (4 KB/s, 20 s como mucho), el servidor lo guarda aparte 8 h y la sala solo lleva su id. En los demás móviles suena solo, uno detrás de otro, con efecto de radio (filtro de banda, un poco de saturación, ruido al abrir y el «pip» al soltar). En el iPhone, la sesión de audio pasa a grabar y reproducir mientras se habla.
- **👀 Mirad esto**: en el tablón, cada pista y cada sospechoso tienen 👀. Los demás ven arriba **«Ana: Mirad esto»** con **Ver**, que lleva al tablón con la nota resaltada. También en la tele de cada casa. Dura 25 s.
- **Interrogatorio en directo sin tele**: el interrogatorio se emite al equipo (**📡 Emitir al equipo**); los demás lo siguen en su móvil con **👁 Seguir el interrogatorio** (nervios, todo lo preguntado y contestado, con la voz del sospechoso) y sugieren preguntas desde ahí. Las respuestas suenan en el móvil de quien interroga.
- **Avisos que no se pierden**: lo que te piden, lo que te pasan y «Mirad esto» van pegados bajo la cabecera aunque se baje por la lista o la radio. Lo ya visto no vuelve tras recargar, y lo que ya no sirve (una petición de una tarea resuelta) desaparece solo.
- **Si alguien se desconecta**: tras dos minutos sin señal sale **«Bea lleva un rato sin conexión»** con **Llevar sus roles**; cuando vuelve, avisa. En **👥 Equipo**, cada uno con su punto de conexión.
- **Cambiar a mitad de partida**: en **👥 Equipo**, **🌍 Jugar a distancia** cambia de modo sin perder nada (si alguien se va a casa, se sigue jugando).
- **Tutorial**: la guía dice **«Pásaselo a Bea»** y **«Pídeselo a Ana»** con su botón, y la tele da el consejo de pasar las pistas por la app.
- **Música**: a distancia suena en todos los móviles (cada uno la calla con 🎷).

### Notas

Un botón redondo **📝** está en todas las pantallas de la partida (no en la portada de acceso, ni en la sala de espera, ni en la tele):

- **Mías**: un bloc de papel rayado para apuntar PINs, horas o sospechas. Solo lo ves tú y se guarda en el móvil, uno general y otro para cada sala; sobrevive a recargar.
- **Equipo** (dentro de una sala): notas que ve todo el mundo en la sala, con el nombre y el color de quien las escribe. Cada cual borra las suyas. Cuando un compañero comparte algo, el botón muestra un globo con las nuevas. La pantalla compartida enseña las últimas.
- El botón **se arrastra** arriba o abajo si tapa algo, y recuerda dónde lo dejaste.

### Expediente del detective

En **Logros**, arriba del todo, está tu ficha: retrato, rango, experiencia y lo que te falta para el siguiente rango. **Abrir el expediente** enseña el resto.

- **Rango por experiencia.** Nueve rangos, de *Cadete* a *Leyenda*. Cada caso resuelto da experiencia según su dificultad (100, 160, 250 o 400), con extras por estrellas, por no pedir ayudas y por cada distinción. Un caso perdido también cuenta, aunque poco. Cada diploma de la [Academia](#academia) suma 100.
- **Tu avatar (fase 51).** Se toca la foto (o **Cambiar mi avatar** en Ajustes, al entrar en una sala y en la sala de espera) y se abre el editor: el retrato en grande, que respira y parpadea, y nueve pestañas con todo en miniaturas dibujadas: cara, ojos, nariz y boca, pelo, barba, detalles, ropa, sombrero, gesto y fondo. Hay 28 peinados, **20 colores de pelo**, **11 de ojos**, 10 tonos de piel, 18 prendas en 16 colores, 9 sombreros, 8 gestos y 12 fondos, con botones de *Al azar*, *Deshacer* y *Como estaba*.
- **Se guarda solo** a cada toque, en el móvil y en la cuenta, como un código de 24 caracteres (`src/game/avatar.ts`). Ese código viaja a la sala, y el equipo ve tu cara junto a tu nombre en los móviles, en la radio y en la tele (sala de espera, apertura, votación, tablón y puntuaciones). Quien no toca nada tiene el suyo, siempre el mismo.
- **Especialidades.** Once, según el tipo de tareas que resuelves: autopsia, hora de la muerte, interrogatorio, huellas, escena, sangre, balística, cámaras, códigos, hilos y análisis digital (móviles, mensajes y fotos). Cada una sube de grado (I, II, III) con 5, 15 y 40 tareas.
- **Roles.** Una tabla con las partidas, tareas, errores, ayudas y acierto de cada rol, y tu rol favorito.
- **Récords y rachas.** Partidas, casos resueltos, estrellas, racha actual y mejor racha, y por cada caso tu mejor tiempo, estrellas y puntuación. La ficha de un caso que ya resolviste enseña **🏆 Tu récord**.
- **Diplomas de la Academia.** Una pared con un marco por curso: los aprobados cuelgan en su marco con la fecha (al tocarlos se abre el diploma entero) y los que faltan quedan como hueco. Debajo, un botón a la Academia. La ficha de Logros cuenta los diplomas junto a casos, estrellas y racha.
- **Distinciones** ganadas, con cuántas veces.
- **Casos pendientes**: los que perdiste y aún no has resuelto, con **↻ Reintentar** para abrirlos.
- **Ficha para compartir**: una imagen de 1080 × 1350 con tu retrato, rango, números, especialidades y distinciones, para guardar o compartir.

Las chapas de antes del expediente cuentan como partidas resueltas. El expediente se guarda en el móvil y, con cuenta, se sincroniza entre dispositivos.

### Academia

La pestaña **🎓 Academia** enseña las técnicas difíciles de cada rol, una por curso. Hay diez cursos en tres roles:

- **Forense**: manchas de sangre, distancia de disparo, hora de la muerte, insectos, toxicología y ADN.
- **Criminalista**: trayectoria de bala y microscopio de comparación.
- **Analista digital**: antenas de telefonía y zumbido de la red (ENF).

Cada curso tiene tres partes:

1. **Lección.** Cuatro pasos cortos. Cada paso trae una figura dibujada con los mismos instrumentos de la partida:
   - las gotas a 90°, 60°, 35° y 18°, los hilos vistos desde arriba y desde el lado, y la pared con las proyecciones;
   - la herida antes y después de limpiarla y la gráfica de los disparos de prueba;
   - las curvas de enfriamiento con su factor corrector, el nomograma de Henssge y el cruce de los signos;
   - las cuatro moscas, los espiráculos con la lupa y la suma de grados-hora;
   - el cromatograma, la recta de calibrado, los niveles en escala logarítmica y la semivida;
   - los electroferogramas y cuántos marcadores encajan;
   - las varillas en la pared con su inclinómetro, los láseres cruzándose en la planta, la altura del cañón en el alzado y las dos caras del cristal;
   - la base de la bala con sus campos, el campo del microscopio sin alinear y alineado, y la gemela que no llega a casar;
   - la ciudad de noche en 3D donde cada antena ilumina las calles en las que pudo estar el móvil;
   - el espectro de la grabación con el zumbido y sus armónicos, el registro de la red y la curva deslizando hasta engancharse.

   Al final, **Ver un ejemplo resuelto** enseña la tarea entera con todos los pasos hechos.
2. **Práctica.** La tarea real de la partida, con datos nuevos cada vez. Se elige **A mano** (el nivel en que la tarea pide las cuentas) o **La app calcula**. Las pistas salen una a una y, al final, la solución. **Otro ejercicio** da datos nuevos. No hay límite.
3. **Examen.** Tres ejercicios nuevos, a mano y sin pistas. Cada uno se entrega una sola vez y se corrige al momento; un fallo enseña la solución. Con los tres bien se gana el **diploma**: un certificado con tu nombre, el curso, el rol, la fecha, la firma de la dirección y el sello. Un curso solo da un diploma: repetir el examen sirve para practicar.

Los ejercicios salen del mismo generador que los casos (`src/game/academy.ts`): se busca un caso con esa técnica, en el nivel de la práctica, a partir de la semilla del ejercicio. Así la tarea, la corrección, las pistas y la solución son exactamente las de una partida. Los diplomas se guardan en el perfil y, con cuenta, se sincronizan (uno por curso, se queda la fecha más antigua). Cada diploma suma 100 de experiencia al [Expediente](#expediente-del-detective) y cuelga en su pared de diplomas.

Los diplomas también se ven **junto al nombre** en la sala de espera y en el equipo de la partida: un distintivo 🎓 con cuántos tienes, que al tocarlo enseña los cursos (un toque fuera lo cierra). En la tele salen directamente los iconos de cada curso. Cada móvil manda sus diplomas al crear la sala o entrar en ella, y el servidor solo guarda los cursos que existen. No cambian nada de las partidas.

```bash
npm run e2e:academy
```

### Retratos y autopsia

- **Cada personaje tiene su retrato** de ficha policial, dibujado al vuelo a partir de su semilla: forma de la cara, ojos, nariz, boca, peinado, barba, arrugas según la edad, gafas, pendientes y ropa de su oficio (chef con gorro, capitana con gorra, médico con fonendo, técnico con cascos…). Son infinitos, como los casos. En el interrogatorio, la cara reacciona a los nervios (sudor, cejas) y se enfada al pedir abogado.
- **La sala de interrogatorios (Fase 61)**: el interrogatorio y el careo pasan en una sala dibujada (`src/ui/IvRoom.tsx`): el sospechoso sentado a la mesa, con la ropa de su retrato, la lámpara, el cristal, el vaso y la grabadora (cuaderno y tintero en los casos antiguos, según `src/ar/era.ts`). La postura sale de los nervios (`sitPose`): manos juntas, dedos inquietos, mano a la cara, brazos cruzados al pedir abogado; y la luz se cierra con ellos. Cada pregunta enseña su tono (suave, directa o dura) según lo que sube los nervios. En el careo, la prueba buena cae en la mesa con el sello «¡Contradicción!»; con una equivocada, el sospechoso se cruza de brazos. En la tele ocupa toda la imagen, vista desde detrás del cristal. Los rótulos y la prueba en la mesa están en `src/ui/IvHud.tsx`.
- **La llegada y la detención (Fase 62)**: en la tele, la apertura pasa en la calle del crimen, en 3D: llega el coche patrulla, sale la fachada con el título, y mientras se lee el parte la cámara recorre el lugar hasta la puerta precintada, donde empieza la inspección. La calle se deduce del caso (`streetOf` en `src/ar/nightPlan.ts`): una de diez fachadas (`src/ar/nightFronts.ts`), el nombre del lugar en el rótulo, y su hora, su tiempo y su época (también el coche y la cinta, en el idioma de la partida), así que vale igual para los generados. Si el caso se resuelve, tras la rueda de reconocimiento la persona culpable sale entre dos agentes y la prensa saca la foto (`src/ar/night.ts`, plano `arrest`). Se carga aparte (`src/ar/NightView.tsx`) y solo con tarjeta gráfica (`src/lib/gpu.ts`): en el modo ligero de la tele, o si va lenta, salen fotos fijas de la misma calle y de la misma detención (`public/street/`, una por caso y por lugar y hora de los generados; se rehacen con `node tools/street/stills.mjs` contra un `npm run dev`, y `tests/night.test.ts` avisa si falta alguna). Muestra en desarrollo: `/dev/night?case=<id|semilla>&shot=arrive|wide|tape|windows|door|hold|arrest&arrest`.
- **Cámara, huellas, cifrado y cerraduras (Fase 63)**: la **grabación** es una escena 3D (`src/ar/cctv.ts`, cargada aparte en `src/ui/CctvView.tsx`): la persona anda con movimientos reales por el pasillo, el tren, la calle, el jardín o la nieve, se rebobina sin saltos, y para medirla se arrastra un travesaño por la imagen (`heightAt` deshace la curva de la lente; lo alto de la capucha da siempre la estatura del caso). Sin tarjeta gráfica queda el dibujo. Las **huellas** (`src/ui/lab/Prints.tsx`) se empolvan con la brocha y se comparan poniendo el calco encima de cada ficha; el **cifrado** (`src/ui/lab/Cipher.tsx`) es una rueda de latón que se gira con el dedo; y cada **código** (`src/ui/lab/Lock.tsx`) se marca en su aparato según el icono de la tarea: móvil, caja fuerte (de disco en los casos antiguos), maletín u ordenador. Sus textos, en `src/i18n/lab.ts`.
- **El dictamen y las técnicas, rehechas (Fase 64)**: las preguntas de elegir son un **informe** (`src/ui/lab/Verdict.tsx`) con los hallazgos ya reunidos y una herramienta según lo que se pregunte (`toolOf` en `src/game/verdict.ts`): reloj, retratos, golpe visto desde arriba o certificado de defunción. Lo decide mirando las opciones, así que vale para cualquier caso futuro. Se marca y se **firma**. También cambian el calzado (suela transparente sobre la huella hundida), el zumbido (osciloscopio y hoja transparente), el retrato robot (tiras dibujadas), los tóxicos (cursor en la recta, sin cuentas) y la hora de la muerte (cámara térmica).
- **Recrear el crimen (Fase 65)**: en «Acusar», el equipo monta la escena en 3D con lo que ha averiguado cada rol. Las piezas (`piecesOf` en `src/game/theory.ts`) salen de los datos del caso: cómo, por dónde, postura, distancia, con qué, estatura y hora, cada una abierta por la tarea que la averigua y puesta por su rol. Vale para los escritos y los generados sin tocar sus datos; en un caso escrito nuevo solo hay que decir cuál de las pruebas de la escena es el arma (`WEAPON`). La sala guarda `theory` (acción `theory`: `pick` y `run`), y `reconScript` acepta `look` (lo que cree el equipo) y `stillAt` da el instante que lo cuenta. En el móvil, `src/screens/Theory.tsx`; en la tele, `src/screens/TvTheory.tsx`. Al encajar, el «cómo» queda demostrado.
- **Caras vivas (Fase 41A)**: en el interrogatorio y en el careo, en el móvil y en la tele, el sospechoso respira, balancea un poco la cabeza, parpadea, mueve los ojos y traga saliva (se ve subir la nuez). Todo sigue al medidor de nervios: tranquilo, respira despacio, parpadea cada 2,5–6 s y mira a la cámara; nervioso, respira deprisa, parpadea el doble, aparta la mirada abajo y a los lados, traga saliva cada pocos segundos, se ruboriza y le cae el sudor por la frente; enfadado, clava la mirada. Cuando una pregunta le aprieta (los nervios suben de golpe) da un respingo.
  - **El gesto de la mentira, solo en los niveles fáciles (1 y 2)**: en el careo, al decir su declaración (que es mentira) aparta la mirada abajo y a un lado, aprieta los labios, vuelve a la cámara con dos parpadeos y traga saliva; dura unos dos segundos y se repite cada vez que suena su voz. En los niveles 3 y 4 no hay gesto: la cara sigue a los nervios y no delata nada. En los interrogatorios nunca hay gesto, porque los interrogados dicen la verdad.
  - **Labios con la voz (Fase 41B)**: mientras habla, la boca se abre y se cierra con su voz. Con voz grabada (los paquetes de los casos escritos y las voces de Azure de los generados), la boca sale del propio audio: cuánto se abre, de la energía de cada instante (relativa a lo más fuerte de la frase, así da igual el volumen); si se estira (e, i, s) o se redondea (o, u), del timbre, agudo o grave, comparado con su propia voz; en las eses los dientes casi se juntan. Se calcula una vez por frase al sonar (unos milisegundos) y va un pelín por delante del sonido, como los labios de verdad, descontando lo que tarda el audio en salir por el altavoz. Medido con una grabación real del tutorial: la apertura de la boca y el sonido grabado en el navegador coinciden con una correlación de 0,87, con la boca 40 ms por delante. Con la voz del aparato no hay audio que mirar: la boca sale del texto, letra a letra (m, b y p cierran; f y v muerden el labio; las comas y los puntos cierran un momento), al ritmo de la voz, y se pone en hora con cada aviso de palabra del navegador (`onboundary`). Al hablar se ven el hueco de la boca y los dientes de arriba, baja el labio de abajo con la barbilla (y la perilla), y las cejas acompañan. Mientras habla no traga saliva ni aprieta los labios: en el careo de nivel fácil, el gesto de la mentira deja los labios apretados y el tragar saliva para cuando acaba la frase. El cálculo está en `src/lib/lipsync.ts` y las pruebas en `tests/lipsync.test.ts`; en desarrollo, `/dev/gallery?talk` (interrogatorio del tutorial con sus voces) o `/dev/gallery?talk&confront` (careo).
  - Va con temporizadores y animaciones CSS, no con un bucle por fotograma; el grano de la foto va en una capa aparte para no repintarlo con cada respiración. Con «Reducir movimiento» en el sistema, la cara se queda quieta (pero suda y se ruboriza igual). Los números están en `src/ui/faceMotion.ts`, el motor en `src/ui/LiveFace.ts` y las pruebas en `tests/face-motion.test.ts`. Para verlas en desarrollo: `/dev/gallery?live` (cuatro caras con distintos nervios) o `/dev/gallery?live&one=212&g=f&tells` (una, con el gesto).
- **Los retratos tienen color de pelo y de ojos** (fase 50), y **no chivan pistas**: en los casos en que el color del pelo es una pista, todas las fichas van en blanco y negro con la misma tinta. En el resto, el pelo es el que dice la ficha del personaje. El color de ojos no es pista en ningún caso. La cabeza está siempre a la misma altura y nadie sale fumando, porque la estatura y el tabaco sí lo son. En el retrato robot, la cara a medio montar no lleva colores.
- **La autopsia muestra a la víctima del caso** en una mesa de acero vista desde arriba: su misma cara, piel y peinado, con la palidez y las livideces de la muerte, etiqueta en el pie y bandeja con sus efectos personales. Lleva dibujado exactamente lo que dicen los hallazgos: golpe en la sien (del lado correcto, o en la nuca), puñalada, surco y petequias de estrangulamiento (con lazo, o huellas de dedos si fue a mano), labios y uñas azulados por veneno, pierna fracturada, sangre bajo las uñas, y los señuelos (cicatriz de apendicitis, tatuaje de brújula, reloj parado en el tutorial). La víctima aparece en blanco y negro con crespón.
- **La autopsia es en 3D** (fase 53): la sala, con su foco, el carro del instrumental y la bandeja de los efectos, y la víctima de cada caso en la mesa: su piel, su edad, su complexión, su pelo y su barba, con los ojos cerrados y siempre tapada con una sábana (las mujeres, también el pecho). El cuerpo no tiene detalle bajo la sábana: la cadera es un volumen liso.
  - **Se mira de verdad**: un dedo gira, dos acercan; al tocar una zona (en el cuerpo o en los botones de debajo) la cámara va a ella y, si el hallazgo está en la espalda, el cuerpo se da la vuelta. Cada señal está donde dice el caso: heridas de arma blanca y de bala con su testigo métrico, golpes, surcos, dedos en el cuello, petequias, labios azulados o rojo cereza, uñas, tatuajes, cicatrices, el reloj parado y el botón arrancado en la mano; en la bandeja, lo que llevaba en los bolsillos (31 objetos).
  - **El escáner** (botón 🩻) hace la autopsia virtual: un barrido de luz deja el cuerpo transparente y un deslizador va de la piel a los órganos y a los huesos. Lo que importa se enciende en rojo: el recorrido de la hoja o de la bala, el hueso roto, los pulmones encharcados o el estómago con el veneno.
  - **En la tele**, la cámara gira despacio sola. Hasta que el equipo resuelve la tarea no enseña nada; después visita cada hallazgo, primero la piel y luego por dentro.
  - `src/ar/autopsyMarks.ts` traduce las marcas del caso (las mismas del dibujo), `autopsyShader.ts` pinta la piel, `autopsyPose.ts` pone la postura y `autopsy.ts` monta la sala. Los modelos (`src/ar/autopsy/`, 1,4 MB por la red; el interior solo se descarga al encender el escáner) los hace `tools/autopsy/build.sh` con Blender y se guardan para jugar sin conexión. Sin WebGL sale el dibujo de siempre. En desarrollo: `/dev/gallery?autopsy&case=vhs-1987` o `&gen=1234`.
  - **Créditos**: la anatomía es de [BodyParts3D](https://lifesciencedb.jp/bp3d/), © The Database Center for Life Science, con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplificada y adaptada (se dice también en Ajustes). Las orejas son de [Human Base Meshes](https://www.blender.org/download/demo-files/#assets) de Blender Studio (CC0).

## Casos escritos a mano

Además de los casos generados, hay trece casos con historia propia. Cada uno tiene su víctima en la mesa de autopsias, sus retratos y algún giro que no sale en los generados. Todos se pueden jugar en los seis idiomas.

| Caso | Dificultad | Tiempo | Lo que lo hace distinto |
|---|---|---|---|
| 🛗 *Ascensor 7* | Novato | 25 min | Tutorial guiado: un poco de cada rol, y el juego va diciendo qué hacer |
| 🥂 *El último brindis* | Novato | 25 min | Una copa envenenada en una boda en una bodega: la toxicología dice cuándo se bebió el veneno |
| 🔪 *El chef no sale de la cocina* | Detective | 35 min | Cámara frigorífica cerrada por dentro, y una sartén recién fregada… salvo el mango |
| 🎟️ *La función debe continuar* | Detective | 45 min | Un actor muere en escena: el arma de atrezo era real; balística y libro de regiduría |
| 🏺 *La maldición de la sala 12* | Detective | 50 min | Una «maldición» en la exposición egipcia: vitrina rota, cuaderno cifrado y registro de alarmas |
| 🎭 *Carnaval* | Experto | 60 min | Baile de máscaras: los disfraces tapan las caras y el marcapasos de la víctima da la hora |
| 🗼 *Faro de Punta Negra* | Experto | 60 min | Isla aislada por la tormenta: el ritmo de la luz del faro, una cámara de fototrampeo y el libro del farero |
| 🤖 *Código Medianoche* | Experto | 75 min | La IA de la empresa es testigo: sus grabaciones de voz y el sistema de extinción de la sala de servidores |
| 📼 *Cinta VHS, 1987* | Leyenda | 90 min | Caso archivado que se reabre: ADN nuevo de muestras de 1987, la cinta de vídeo de una verbena y las mentiras de seis testigos |
| 🚂 *Último tren a Coruña* | Novato | 25 min | Un joyero muerto en el coche cama durante los túneles: la cámara del pasillo, una huella en la botella y un aviso de la policía portuguesa |
| ♟️ *Jaque mate* | Detective | 40 min | Veneno en la infusión de la campeona: el tablero electrónico registra quién paró los relojes, y su libreta está cifrada |
| 🪁 *Viento de levante* | Experto | 60 min | Kitesurf en Tarifa: un quick release relleno de resina y un reloj GPS que «navega» 45 minutos sin moverse de una boya |
| 🏔️ *Ventisca en el refugio* | Leyenda | 95 min | Refugio aislado por la nieve: la hora a la que dejó de nevar data las huellas, y las botas del botero dicen de quién son |

### El tutorial guiado

*Ascensor 7* no es solo el caso más corto: va llevando de la mano. Arriba de cada móvil, la tarjeta **«👉 Ahora te toca»** dice qué hacer a continuación, con el progreso de tus tareas («Tus tareas: 3 de 10»):

- **Abre esta tarea**, con una línea de cómo se juega (la linterna sigue al dedo, el número del precinto va en el candado…). La tarea se resalta en la lista y el botón **Abrir** cambia de rol si es de otro de tus roles. Primero salen las que dan un dato a otro o abren tareas ajenas; las que esperan un código, al final.
- **Díselo en voz alta**: cuando encuentras una pista 🔒 que necesita otro (la fecha de nacimiento, para el móvil de la víctima), la tarjeta la enseña, dice a quién (por su nombre) y para qué tarea. Se marca con **«✓ Ya se lo he dicho»**.
- **Pídeselo**: si tu tarea se abre con un dato que encuentra otro, dice a quién pedírselo.
- **Espera**: si solo te queda lo bloqueado, dice qué falta y quién lo tiene, y te manda mientras al tablón.
- **Al terminar**, al tablón a relacionar pistas con sospechosos (🧵); el inspector, en cuanto está la cronología, a **votar y acusar**.

Si cambia el paso mientras has bajado por la lista, la tarjeta vuelve a la vista. Además, sale un **consejo la primera vez** que aparece cada cosa —una tarea bloqueada, las ayudas («Pedir pista»), el tablón y la acusación— y no vuelve al cerrarlo con «Entendido». Dentro de cada tarea, una línea explica cómo se juega. En la tele, la cinta de abajo deja la radio y da el **consejo que toca** según va la partida: empezad por lo que no está bloqueado, decid en voz alta las pistas 🔒, tended hilos, la cronología llegará, ya podéis acusar. La lógica está en `src/game/tutorial.ts` y la interfaz en `src/ui/Guide.tsx`.

**Guía para quien juega por primera vez, en cualquier caso.** Si alguien entra en un caso normal sin haber terminado nunca ninguno (ni chapas ni partidas en su expediente, aunque el resto del equipo ya sepa jugar), la app le lleva de la mano solo a esa persona:

- En la sala de espera, un aviso; al empezar, una **bienvenida** con su nombre y lo que hace cada uno de sus roles.
- Un **recorrido por la pantalla** con un foco sobre cada parte de verdad: sus roles, la guía, las tareas, lo que solo ve esa persona, tablón, radio, acusar, equipo y notas. Sale una vez y se puede repasar.
- La tarjeta **«Ahora te toca»**, que va primero a los roles que aún no ha estrenado, le dice cuándo contar una pista 🔒 o a quién pedir un código, y al resolver la primera tarea de cada rol se despide («Ya te manejas») o sigue si se le pide.
- **«Cómo se hace»**, en pasos cortos, dentro de las 35 herramientas: abierto la primera vez que usa cada una y plegado después. También los consejos de tareas bloqueadas, ayudas, tablón y acusación.

«Ya sé jugar» la quita, y en Ajustes → «Guía dentro de los casos» se elige al empezar, siempre o nunca (viaja con la cuenta). Lógica en `src/game/coach.ts`, interfaz en `src/ui/Coach.tsx`, textos en `src/i18n/coach.ts`; se prueba con `tests/coach.test.ts` y `npm run e2e:coach`.

## Campañas

Las campañas son casos que se juegan en orden, con un villano que se repite. Cada capítulo es un caso completo, con su culpable, pero al resolverlo se añade una pista al **expediente del villano**. En el último capítulo el archivista tiene el expediente entero y el equipo lo cruza con los sospechosos para descubrir quién es.

- Las campañas tienen su propia pestaña, **🗃️ Campañas**, para que la lista de **Casos** empiece por los casos sueltos (el primero se ve sin deslizar). Los capítulos no salen en la lista de casos.
- Cada campaña es una caja con su color: portada, la **línea de capítulos** (como un mapa de metro: los resueltos con ✔, el que toca latiendo y los cerrados con borde discontinuo; se tocan para abrir la ficha) y un botón grande para **jugar el capítulo que toca**. La lista de capítulos y el expediente del villano van plegados en **Capítulos y expediente**.
- Un capítulo se abre al resolver el anterior. Cuenta lo resuelto en el móvil que abre la sala (o en su cuenta).
- Al terminar un capítulo, la pantalla de resultado enseña la pista nueva y el botón **Siguiente capítulo**. **Logros** tiene una medalla por campaña.
- Todas están en los seis idiomas.

### El nivel se adapta al equipo

Cada capítulo está escrito para un nivel, pero se juega al del equipo. Se puede cambiar en **Ajustes → Nivel de las campañas**: **Adaptativo** (por defecto) o **Como está escrito**. Vale para las salas que abre ese móvil.

- **Al abrir la sala.** Cada móvil con cuenta manda el rango de su [Expediente](#expediente-del-detective); los invitados no cuentan. Con el rango medio, el capítulo baja un nivel (Cadete o Agente), se queda (Detective, Subinspector/a o Inspector/a), sube uno (Inspector/a jefe o Comisario/a) o sube dos (Comisario/a principal o Leyenda). En la sala de espera el nivel previsto **cambia en directo** según quién entra, y la línea de debajo del título lo explica: «Nivel del capítulo: Inspector · rango medio del equipo: Leyenda · escrito: Novato». Al empezar queda fijado y el parte lo dice.
- **Qué cambia con el nivel.** Cálculos: las técnicas forenses pasan a cálculo a mano en Inspector y Leyenda, y la app hace las cuentas en Novato y Detective. Opciones señuelo: por debajo del nivel escrito se quitan respuestas falsas en preguntas, cámaras y huellas. Ayudas: por debajo, la primera pista de cada tarea es gratis; por encima cuestan la mitad más y no hay último nivel con la solución. Tiempo y experiencia: el tiempo objetivo se escala (un 15 % por nivel) y la experiencia, los puntos y la chapa son los del nivel jugado. La tarjeta de la campaña y la ficha del capítulo enseñan el nivel que te tocaría a ti (⇅).
- **Durante la partida** (como mucho un ajuste por partida, con aviso en los móviles, la radio y la tele):
  - *Os atascáis* (tres errores y más errores que tareas resueltas, o el 60 % del tiempo con menos del 40 % hecho): las técnicas que aún están bloqueadas pasan a que la app haga las cuentas, las preguntas bloqueadas pierden respuestas falsas y la primera pista de cada tarea pasa a ser gratis.
  - *Vais sobrados* (sin errores ni pistas, al menos un tercio hecho en menos de la mitad del tiempo que os tocaría): **modo experto**, las técnicas bloqueadas pasan a cálculo a mano y las pistas cuestan la mitad más.
  - En una técnica abierta con cálculo a mano, tras dos errores o una pista aparece **🧮 Que la app haga las cuentas**: la prueba vuelve a empezar en automático sin cerrar la ficha. Cuesta como una pista y cuenta como ayuda.
  - Nunca cambia una tarea que alguien tenga abierta ni la respuesta buena; el servidor comprueba las respuestas contra el caso tal y como se juega.

Por dentro (`src/game/adapt.ts`): el nivel se guarda en la referencia del caso (`CaseRef.lvl`), así que todos los móviles, la tele, el servidor y la puntuación construyen el mismo caso; con el nivel escrito el caso es idéntico al original. Los ajustes en directo van en `RoomState.live` (modo de cálculo y señuelos por tarea, el ajuste del equipo y las veces que la app hizo las cuentas).

### «La firma del Relojero»

En cada escena del crimen aparece un engranaje de latón numerado: alguien vende asesinatos cronometrados al minuto y los firma.

| Capítulo | Dificultad | Tiempo | Dónde | Lo que añade al expediente |
|---|---|---|---|---|
| 1 · *El primer engranaje* | Novato | 25 min | Fallas de Valencia | Restaura relojes antiguos |
| 2 · *Bulerías para un muerto* | Detective | 35 min | Sacromonte (Granada) | Voz grave con acento gallego |
| 3 · *Acero de Toledo* | Detective | 45 min | Toledo | Le falta la última falange del meñique izquierdo |
| 4 · *Banca rota* | Experto | 60 min | Casino de Santander | Mide entre 1,85 y 1,90 m |
| 5 · *La hora del Relojero* | Leyenda | 90 min | Madrid | Quién es |

### «Europa Express»

Alguien vende asesinatos con billete de tren: en cada escena aparece un billete perforado con una estrella, firmado «el Revisor».

| Capítulo | Dificultad | Tiempo | Dónde | Lo que añade al expediente |
|---|---|---|---|---|
| 1 · *Billete de ida* | Novato | 25 min | Estación Internacional de Canfranc | Es zurdo |
| 2 · *Último café en París* | Detective | 35 min | Le Train Bleu, Gare de Lyon | Trabajó en los trenes nocturnos |
| 3 · *Coche cama a Venecia* | Detective | 45 min | Tren nocturno París–Venecia | Cojea, con un alza en el zapato derecho |
| 4 · *Alud en el Albula* | Experto | 60 min | Tren panorámico Coira–St. Moritz | Es una mujer |
| 5 · *Última parada* | Leyenda | 90 min | Tren nocturno Zúrich–Viena | Quién es |

### «Barcelona, 1929»

La Exposición Internacional llena Barcelona de dinero, y una timba clandestina cobra las deudas de juego con la vida de otro. En cada crimen aparece un naipe: el as de espadas.

| Capítulo | Dificultad | Tiempo | Dónde | Lo que añade al expediente |
|---|---|---|---|---|
| 1 · *La fuente mágica* | Novato | 25 min | La Exposición, en Montjuïc | Fuma puros |
| 2 · *Tosca* | Detective | 35 min | Gran Teatre del Liceu | Tiene acento argentino |
| 3 · *El Gato Negro* | Detective | 45 min | Un cabaret del Paralelo | Conduce un Hispano-Suiza negro |
| 4 · *Desde el Tibidabo* | Experto | 60 min | Gran Hotel La Florida | Le falta el meñique izquierdo |
| 5 · *Fin de fiesta* | Leyenda | 90 min | Palacio Nacional, en la gala de clausura | Quién es |

### Campañas especiales de temporada

Solo se juegan en sus fechas, como un evento que vuelve cada año. En temporada salen las primeras en **Campañas**, con «Solo hasta el 7 de enero», y **Casos** muestra un aviso de una línea que lleva a ellas. Fuera de ella se ven cerradas al final de la lista, con la cuenta atrás («Vuelve el 1 de diciembre · Faltan 266 días»), y la ficha de cada capítulo dice cuándo vuelve en vez de dejar abrir sala. Lo resuelto se guarda de un año a otro. La fecha es la del aparato.

**«El Belenista»**: Navidad y Reyes, del 1 de diciembre al 7 de enero. En cada crimen aparece una figura del belén: alguien envía crímenes envueltos para regalo, firmados «tu Amigo Invisible».

| Capítulo | Dificultad | Tiempo | Dónde | Lo que añade al expediente |
|---|---|---|---|---|
| 1 · *El Gordo* | Novato | 25 min | Un bar de Lavapiés el día de la Lotería | Es artesano belenista |
| 2 · *Nochebuena* | Detective | 40 min | Un pazo de la Ribeira Sacra, con queimada | Es zurdo |
| 3 · *Las campanadas* | Experto | 55 min | Un plató de Barcelona en Nochevieja | Su furgoneta blanca acaba en 12 |
| 4 · *Noche de Reyes* | Leyenda | 75 min | La cabalgata de Alcoy | Quién es |

**«Cupido»**: San Valentín, del 1 al 15 de febrero. Junto a cada víctima aparece un sobre rojo con un corazón atravesado por una flecha y una carta de amor escrita a mano.

| Capítulo | Dificultad | Tiempo | Dónde | Lo que añade al expediente |
|---|---|---|---|---|
| 1 · *Rosas rojas* | Novato | 25 min | Una floristería de Triana la víspera de San Valentín | Es calígrafo |
| 2 · *Cena para dos* | Detective | 40 min | Un restaurante en un ático del Passeig de Gràcia | Lleva un anillo-sello con un corazón alado |
| 3 · *Los Amantes* | Experto | 55 min | Las Bodas de Isabel de Segura, en Teruel | Quién es |

**«La Santa Compaña»**: Difuntos, del 24 de octubre al 2 de noviembre. La sequía vacía el embalse de Lousadela (Ourense) y asoma el pueblo que se anegó en 1964. Cada víctima es heredera de quien firmó la expropiación, y en cada crimen aparecen una vela de cera y una esquela con su nombre: «Xa vén a Compaña». Las frases en gallego se explican la primera vez que salen. Cada capítulo trae una de las técnicas de las fases 33 y 34, y el último las junta:

| Capítulo | Dificultad | Tiempo | Dónde | Técnicas | Lo que añade al expediente |
|---|---|---|---|---|---|
| 1 · *Samaín* | Novato | 25 min | Casa Grande de Lousadela | Marcas de herramienta en la puerta forzada | Las esquelas se imprimen con tipos de plomo |
| 2 · *A Compaña* | Detective | 40 min | El cruceiro, en la procesión de las ánimas | ADN y fibras (la app hace las cuentas) | Quien lleva la cruz es una mujer |
| 3 · *O encoro* | Experto | 55 min | La presa | Marcas de herramienta en la compuerta y microscopio de comparación (a mano) | Las velas son de la cerería del pueblo ahogado |
| 4 · *Quen leva a cruz* | Leyenda | 75 min | El pazo del ingeniero de la presa | ADN, fibras y microscopio (a mano) | Quién es |

En el capítulo 4 la víctima tiene en las muñecas los **cardenales de unos dedos** (una marca nueva del cuerpo, `grip`): alguien la sujetó. La campaña tiene su tema, «Procesión de ánimas»: una marcha lenta en re dórico con campana, gaita, coro de hombres, pandeireta y bombo.

Por dentro (`src/game/campaign.ts`): cada campaña es una lista de capítulos y, si es especial, una temporada `{ from: [mes, día], to: [mes, día] }`, que puede cruzar el año. En desarrollo se puede fingir otra fecha con `localStorage['mc:today'] = '2027-03-10'`; el e2e lo usa para comprobar que fuera de temporada no se puede abrir sala.

```bash
CASES=relojero-1,relojero-2,relojero-3,relojero-4,relojero-5 npm run e2e
```

```bash
CASES=belenista-1,belenista-2,belenista-3,belenista-4 npm run e2e
```

```bash
CASES=cupido-1,cupido-2,cupido-3 npm run e2e
```

```bash
CASES=compana-1,compana-2,compana-3,compana-4 npm run e2e
```

```bash
CASES=europa-1,europa-2,europa-3,europa-4,europa-5,barcelona-1,barcelona-2,barcelona-3,barcelona-4,barcelona-5 npm run e2e
```

Los capítulos se ajustan en directo (véase [El nivel se adapta al equipo](#el-nivel-se-adapta-al-equipo)): el e2e resuelve tan deprisa que el juego suele subir el nivel a mitad de partida, y las tareas que aún estaban cerradas pasan a hacer las cuentas a mano. Por eso el resolutor lee el ajuste de la sala (`live`) antes de cada tarea y la resuelve tal y como se juega en ese momento.

## Sonido

La música y los efectos principales están **grabados con instrumentos de verdad** (MP3 que se guardan para jugar sin conexión). El ambiente de cada caso y los sonidos cortos (toque, tecla, sirena, obturador) se sintetizan en el aparato con Web Audio.

- **Efectos** al tocar, acertar, fallar, encontrar pistas, abrir candados, sellar el voto, resolver el caso o fallar la acusación. Los de pista, tarea desbloqueada, acierto, fallo, sello, caso resuelto y acusación equivocada son grabaciones cortas (unos 220 KB entre todos) que se descargan con el primer toque; mientras llegan, suena su versión sintetizada.
- **Ambiente de cada caso**, con una base de música negra muy suave: lluvia y truenos lejanos, mar y gaviotas, viento con rachas, murmullo de gente y copas, zumbido de máquinas, el traqueteo del tren o una sala en silencio con un reloj. En los casos generados depende del escenario. Suena en la sala y, más fuerte, en la pantalla compartida (que muestra **🔊 Activar sonido** hasta que alguien la toca, porque los navegadores no dejan sonar sin un gesto). Todos los ambientes están igualados a un volumen parecido.
- **🎷 Música policiaca** mientras se resuelve el caso: piezas de jazz de cine negro compuestas para el juego y tocadas con instrumentos de verdad (contrabajo, piano, escobillas, saxo tenor suave, trompeta con sordina, vibráfono, guitarra, clarinete, cuerdas, timbales). Van por ambientes: **tranquilas** mientras se investiga («Humo en el despacho», «La segunda copa», «Lluvia en el cristal»), **más movidas** cuando el caso pasa de la mitad («Pista caliente», «La coartada no cuadra») y **«Veredicto»** en cuanto se abre la votación, con un fundido cruzado. Cada **campaña tiene su tema**, que suena una de cada tres piezas en sus capítulos (y nunca fuera de ellos): un vals de jazz con caja de música y tictac para «El Relojero» («El taller del relojero»), jazz manouche con violín, acordeón y el traqueteo del tren para «Europa Express» («Coche cama»), una habanera con guitarra española y castañuelas para «Barcelona, 1929» («Noche en el Paralelo»), un villancico negro con celesta, arpa, chelo y cascabeles para «El Belenista» («Nieve sobre el belén») y un bolero con vibráfono y trompeta con sordina para San Valentín («Bolero para un sospechoso»). Para que no canse en partidas de una hora, las piezas se turnan sin repetirse y entre una y otra hay un silencio en el que solo queda el ambiente del caso (de 40 a 90 s al investigar, de 15 a 35 s con el caso avanzado). Baja sola cuando habla una voz. Para que no se pisen varios móviles desfasados, suena **en la tele** y, si no hay tele, **solo en un móvil** (el primero que entró), que tiene el botón 🎷 arriba para callarla. Los archivos (unos 1,7 MB por pieza) solo se descargan con la música puesta y se guardan para jugar sin conexión. Se quita en **Ajustes → Música policiaca** y en la tele con su botón.
- **Ajustes**: sonido sí/no, ambiente sí/no, música sí/no, **Probar sonido** y, en iPhone, **Con el iPhone en silencio: Sonar igual / Callar**.

### Sonido 3D en las salas (Fase 43)

En la maqueta, en la escena a tamaño real, en las salas de la sangre y de la balística y en la lente RA, **cada cosa suena desde su sitio** con grabaciones reales, y el oído va con la cámara (Web Audio, `PannerNode` con HRTF): al girar la maqueta, la lluvia sigue en la ventana; al acercarse al reloj, el tic-tac se oye más cerca y a su lado.

- **Qué suena** (`src/ar/soundPlan.ts`, puro): lo deciden el ambiente del caso, su época y su habitación. La lluvia golpea el cristal de la ventana; el mar, el viento, los grillos o el tráfico entran por ella, apagados por el cristal; la fiesta o el público, tras la puerta, muy apagados; el tren y las máquinas, en todo el cuarto. Reloj de pared en las casas antiguas, en las noches en silencio y en algunas salas más (no en el tren); estufa de leña en las casas de piedra y el refugio; un grifo que gotea al otro lado de la puerta; de vez en cuando, alguien que pasa por el pasillo (el volumen sube y baja y los pasos cruzan la puerta de un lado a otro). En el ascensor, solo la maquinaria del techo. Si la habitación no tiene ventana, lo de fuera llega a través de la pared, más bajo y más apagado.
- **Lo que se ve, va con lo que suena**: el reloj de pared (esfera con números romanos en las casas antiguas) mueve el segundero con cada tic que suena, y la estufa de hierro tiene las llamas y los troncos tras el cristal, que titilan y alumbran el cuarto (más con la linterna, a oscuras). La habitación les busca sitio: el reloj a 1,95 m en una pared libre; la estufa contra la pared del fondo o la de la izquierda, sin tapar el cuerpo ni los muebles (si un cuadro estorba, se mueve).
- **A tamaño real**, al andar por dentro de la habitación se oyen los pasos propios (uno cada 70 cm). En la maqueta, que vista a un metro queda a escala a 8 m de la habitación, el oído se acerca como quien se asoma a la puerta y conserva la dirección.
- **En la lente RA** la habitación suena alrededor de la escena: la ventana a tu espalda, la puerta a un lado, el reloj y la estufa al otro, fijos en el suelo de tu casa. El oído va con el giroscopio: al girar el móvil, la lluvia pasa de un oído al otro.
- **Niveles**: las grabaciones están igualadas a −20 LUFS (la estufa, a −26; el reloj, el grifo y los pasos, por su pico), y la salida lleva un limitador: medido en el navegador, la maqueta suena a unos −24 LUFS y dentro de la habitación a unos −22, sin saturar. Mientras suena la habitación, el ambiente sintetizado del caso baja al 18 %; cuando habla una voz, todo baja; al cerrar la maqueta o la lente, o al salir de la pantalla, se calla.
- **Sin conexión**: al entrar en la sala se descargan las grabaciones del caso (con el sonido y el ambiente activados) y el service worker las guarda en su caché (`murdercase-scene`).

**Las grabaciones** son de [Freesound](https://freesound.org) con licencia **CC0** (dominio público; se comprueba en la página de cada una al descargarla), 2184 KB en total:

| Sonido | Grabación | Bucle | Tamaño |
|---|---|---|---|
| Lluvia en el cristal | [«RAIN on glass window.wav»](https://freesound.org/s/648529/), de nicoproson | 24,0 s | 189 KB |
| Mar | [«Distant waves, rough seas, and gentle winds. North coast of Peru»](https://freesound.org/s/855794/), de Chris.sonido.peru | 26,0 s | 204 KB |
| Viento | [«AMB_Wind_Howling_empty Church close to window_48kHz.wav»](https://freesound.org/s/557380/), de Tonmeister88 | 24,0 s | 189 KB |
| Tráfico lejano | [«city ambience, pedestrian subway, outside, night, distant traffic»](https://freesound.org/s/332783/), de be_a_hero_not_a_patriot | 24,0 s | 189 KB |
| Gente al otro lado de la puerta | [«G28-10-Indoor Crowd Murmur - Constant.wav»](https://freesound.org/s/438369/), de craigsmith | 24,0 s | 189 KB |
| Zumbido de nevera y máquinas | [«Fridge hum, kitchen (2012).wav»](https://freesound.org/s/616830/), de TRP | 20,0 s | 158 KB |
| Traqueteo del tren | [«Riding Train interior recording»](https://freesound.org/s/525058/), de gecop | 24,0 s | 189 KB |
| Grillos de noche | [«Crickets at night»](https://freesound.org/s/750836/), de LukaCafuka | 24,0 s | 189 KB |
| Estufa de leña | [«Fireplace crackling wood little flame.wav»](https://freesound.org/s/484338/), de BonnyOrbit | 24,0 s | 189 KB |
| Reloj de pared | [«1min Clock Ticking - CC0»](https://freesound.org/s/813355/), de bulkmoerls | 8,0 s | 64 KB |
| Grifo que gotea | [«Dripping Tap»](https://freesound.org/s/465608/), de nobarknoonan | 10,8 s | 86 KB |
| Pasos | [«Footsteps on a wooden floor.wav»](https://freesound.org/s/536770/), de doctorphil | 6,0 s | 48 KB |
| Trueno cercano (Fase 44) | [«Thunderstorm lightning strike»](https://freesound.org/s/243614/), de foad | 20,0 s, una vez | 158 KB |
| Trueno lejano (Fase 44) | [«THUNDER long rumbling - no Rain - 4-CHANNEL-44kHz.wav»](https://freesound.org/s/367702/), de BlueDelta | 18,0 s, una vez | 142 KB |

`tools/scene/build.py` las descarga, elige el tramo de cada una, lo convierte en un **bucle sin costura** (fundido cruzado de igual potencia), iguala el volumen y deja MP3 mono de 64 kbps en `public/scene/` con su nombre con huella, `tools/scene/scene.json` y la lista `src/lib/sceneSamples.ts`. Los MP3 añaden un retardo al principio que cada navegador descuenta o no, así que cada archivo empieza con una marca (una muestra sola y un silencio), el final del bucle y, tras el bucle, su principio: el juego encuentra la marca y sabe dónde empieza el bucle exacto, lo descuente o no el descodificador (probado con los dos). Para el reloj, el grifo y los pasos guarda también dónde cae cada golpe (las agujas del reloj y los pasos propios lo usan).

```bash
python3 -I tools/scene/build.py                  # todas (descarga a una caché temporal)
python3 -I tools/scene/build.py ~/scene-cache rain  # solo una, descargando a una carpeta que ya existe
python3 -I tools/scene/build.py ~/scene-cache thunder rumble  # los truenos: suenan una vez (con fundidos), no en bucle
```

Lo que hace falta para que suene bien en el iPhone (Safari y app añadida a la pantalla de inicio):

| Problema | Solución |
|---|---|
| Web Audio no suena hasta que tocas la pantalla | El audio se crea y se reanuda en cada toque |
| Con el interruptor lateral en silencio, iOS calla Web Audio (lo trata como sonido «ambiente») | `navigator.audioSession.type = 'playback'` (Safari 16.4+), que lo trata como un vídeo; en iOS más antiguos, un `<audio>` silencioso en bucle. Con «Callar» se respeta el interruptor |
| Al volver de segundo plano, sobre todo en la app de inicio, el audio se queda «interrupted» o mudo | Se suspende al salir, se reanuda al volver y, si no responde, se rehace en el siguiente toque (con su ambiente) |
| Safari no vibra (`navigator.vibrate` no existe) | Un interruptor HTML (`<input type="checkbox" switch>`) da un toque del motor háptico (iOS 17.4–26.4; en versiones más nuevas Apple lo limitó y no hace nada) |

### Clima y luz de la hora del crimen (Fase 44)

La ventana de la habitación 3D (maqueta, tamaño real y salas de sangre y balística) **enseña el cielo de la hora del crimen** y deja entrar su luz.

- **La hora y la fecha** (`src/ar/sky.ts`, puro): la hora es la de la pista de la hora de la muerte (si da un intervalo, la mitad); el mes, el de la temporada de la campaña (Navidad, San Valentín, Difuntos) o el del caso (la ventisca, en enero). Con eso sale la altura del sol con su salida y puesta de cada mes en España, y la fase: noche, amanecer, día o atardecer. Sin hora, la noche de ciudad de siempre (las 23:00).
- **El paisaje** (`src/ar/windowView.ts`), pintado para cada caso: ciudad (edificios con su tono y ventanas encendidas según la hora, campanario o torre de cristal según la época, balcones, antenas, la farola de noche), campo (lomas, casas de piedra con luz, pinos, luces del pueblo y la niebla), mar (olas, el reflejo del sol o de la luna, el faro con su haz) o nieve. Cielo con estrellas y la luna en su fase (solo la parte iluminada), nubes y, si llueve, cielo cubierto y bruma.
- **La luz que entra**: un foco lejano detrás de la ventana que solo pasa por el hueco de la pared (las paredes tienen el hueco de verdad). De día despejado, el sol dibuja en el suelo la mancha de la ventana con la sombra del marco, la cruceta y las cortinas, más cálida al caer la tarde; de noche con luna, una mancha azulada; de día nublado, una claridad suave. Con la linterna o la luz UV, las cortinas se entornan y el sol entra menos.
- **Lluvia en el cristal** (`src/ar/rainGlass.ts`, un shader propio): gotas quietas que aparecen y se secan, y regueros que resbalan dejando su rastro; el paisaje se ve borroso y refractado a través de cada gota. En la ventisca, copos contra el cristal.
- **Tormenta**: cuando llueve, cada 15–37 s cae un rayo. El relámpago son dos o tres destellos que iluminan la habitación por la ventana (y el rayo se ve en el cielo); el trueno llega después, desde la ventana: medio segundo a 1,8 s si ha caído cerca, de 2,5 a 7 s si lejos (más apagado). Si la habitación no tiene ventana, solo se oye.
- **Polvo en la luz** (`src/ar/dust.ts`): miles de motas flotan muy despacio por la habitación y solo se ven donde les da una luz fuerte: en el haz de la linterna (moradas con la UV) y en el rayo de sol o de luna, que así se ve como una columna de luz desde la ventana hasta el suelo. Casi todas apenas se ven y unas pocas brillan al girar. Con el relámpago, la columna se enciende un instante.

## Voces

Los casos escritos y las campañas suenan con **voces grabadas con IA** (Fase 39): el narrador y una voz propia para cada sospechoso, grabadas de antemano con modelos de voz neuronal libres y guardadas como archivos. Los casos generados, y cualquier frase que no esté grabada, usan las voces que trae el aparato (Web Speech API, `speechSynthesis`). En Ajustes, **Voces realistas** permite volver a la voz del aparato también en los casos escritos.

Todos los casos escritos y las campañas están grabados en **español**. En inglés, francés, portugués, italiano y alemán solo está grabado el tutorial «Ascensor 7» (y la prueba de voz); el resto de los casos usa en esos idiomas la voz del aparato, como antes de la Fase 39. Se decidió así para no dedicar unas 20 horas a grabarlos.

- **Interrogatorios y careos**: cada respuesta del sospechoso suena en el móvil de quien interroga, en la sala de interrogatorios y más nerviosa cuanto más sube el medidor. En un careo, la declaración suena como una grabación en cinta al abrirlo, y la réplica, al presentarle la prueba buena. **🔊 Repetir** la vuelve a decir.
- **Narrador en la tele**: lee el parte al empezar, cada **pista nueva** del tablón («Nueva pista: …») y el **desenlace**. Mientras habla, el ambiente baja.
- **La pantalla lleva a la voz** (`src/lib/tvScenes.ts`): en la tele, la voz y la imagen no van cada una por su lado. Sale el texto, medio segundo después el narrador lo lee y, hasta que no acaba, no viene la escena siguiente: vale para el título, cada párrafo del parte y de la historia, cada pista en grande y los giros. Al saltar una escena con el mando, la voz salta con ella. Si no hay voz (apagada, sin permiso del navegador o sin voz del idioma), cada escena dura lo que se tarda en leerla. Si la voz no puede empezar en diez segundos, se deja.
- **Sin tele**: en Ajustes, **Narrador en este móvil** hace que un móvil lea lo mismo que la tele. Basta con uno.
- **🔊 Escuchar** en el parte y en el desenlace de cada móvil, aunque la voz automática esté apagada.
- **Ajustes**: voces sí/no, narrador en este móvil y **Probar voz**.

Cada personaje tiene su voz. De las voces del idioma, en su variante (es-ES, en-GB, fr-FR, pt-PT, it-IT, de-DE), se elige una de su sexo cuando el nombre de la voz lo dice («Mónica», «Jorge», «Google UK English Male»…). La semilla es su nombre, así que suena igual en todos los móviles. Además, cada personaje tiene su propio tono y velocidad, y si no hay voz de su sexo se corrige con el tono. El narrador va algo más grave y lento (`src/lib/voice.ts`, `src/lib/narration.ts`).

### Voces grabadas

- **Qué se graba**: todo lo que la app dice en voz alta en un caso escrito (`src/lib/voiceLines.ts`): el parte, el parte de cada rol, cada pista del tablón, el desenlace, la votación, y las respuestas, la negativa final y los careos de cada sospechoso. Más unas frases comunes por idioma («Nueva pista:», «Caso resuelto», la prueba de voz).
- **Cómo se encuentra**: cada frase tiene una clave que sale de quién la dice y de su texto (`src/lib/voiceKey.ts`). Si se cambia el texto, la clave ya no está y esa frase la dice el aparato: nunca suena una grabación que no corresponde. `tests/voice-pack.test.ts` avisa de las frases que hay que volver a grabar.
- **Cómo se descarga**: por idioma y caso hay un índice (`public/voice/<idioma>/<caso>.json`) y un paquete (`<caso>.<huella>.mp3`, 1–2 MB) con un MP3 completo por frase, uno detrás de otro. Al entrar en la sala se descarga el paquete entero, el service worker lo guarda y luego suena sin conexión. De cada frase solo se descodifica su trozo (`src/lib/voicePack.ts`).
- **Cómo suena**: por Web Audio, como el ambiente: en iPhone suena también con el interruptor de silencio (si «Sonar igual» está puesto). Si el paquete tarda más de 4 s, la frase la dice el aparato. Mientras habla, la música baja.

Las voces (`tools/voices/`):

| Idioma | Narrador | Sospechosos |
|---|---|---|
| Español (de España) | Kokoro (em_santa) con la «z» corregida | Kokoro: mezclas de las voces españolas con otras para tener más timbres, con la «z» corregida; una de Piper grabada en España |
| Inglés | Kokoro (voz británica) | Kokoro: voces británicas y americanas |
| Francés | Kokoro (ff_siwis, la única francesa de Kokoro: narra una mujer) | Mujeres: Kokoro y Piper; hombres: Piper (tom, pierre) y Kokoro con fonética francesa |
| Italiano | Kokoro (im_nicola) | Kokoro: if_sara y voces latinas con fonética italiana; una de Piper |
| Portugués | Kokoro (pm_santa) con fonética de Portugal: se entiende el doble que tugão, la única voz nativa de Piper | Kokoro con fonética de Portugal (vocales reducidas, «s» final como «x») |
| Alemán | Piper (thorsten) | Piper (kerstin, eva_k, ramona, karlsson, pavoque) y dos de Kokoro con fonética alemana |

Cada sospechoso recibe una voz del grupo de su sexo, distinta de las de los demás sospechosos de su caso (y de otra voz de origen si se puede), que encaja con su edad. Además lleva un ajuste propio que sale de su nombre: se graba más lento y se acelera remuestreando, así que sube o baja a la vez el tono y el «tamaño» de la voz, sin artefactos. El reparto se guarda en `tools/voices/cast.json`: grabar otra vez no cambia la voz de nadie, y un personaje que sale en varios capítulos suena igual en todos.

```bash
python3 -m venv ~/.venvs/voices && ~/.venvs/voices/bin/pip install -r tools/voices/requirements.txt   # y ffmpeg
node tools/voices/export.mjs es                                  # frases → tools/voices/.work/lines-es.json
~/.venvs/voices/bin/python tools/voices/render.py es --case=ascensor-7   # sin --case: todos los casos
~/.venvs/voices/bin/python tools/voices/check.py es --case=ascensor-7    # comprobación con Whisper
```

Los modelos (Kokoro 82M y las voces de Piper que hagan falta) se descargan una vez a `~/.cache/murdercase-voices`. Antes de grabar, el texto se pasa a palabras como se lee en cada idioma (`tools/voices/textnorm.py`): horas («21:50» → «veintiuna cincuenta», «21 h 50», «21:50 Uhr»), decimales, miles, euros, ordinales («1.er», «13e», «13°», «13. Stock»), meses abreviados, números romanos y siglas que se deletrean («ADN», «GPS»); las demás mayúsculas se leen como palabra («PIN», «CANFRANC»). En español, los números concuerdan con lo que cuentan («treinta y una familias», «quinientas pesetas», «veintiún años»); el Morse se deletrea («B. I. E. I. T. O. Bieito»), y «=», «→», «&», «@» y «calibre .38» se leen con palabras. Los nombres gallegos y catalanes que el fonetizador lee como si fueran castellano («Xoán», «Uxía», «Abaixo», «Puig», «Roig») llevan su pronunciación escrita a mano en fonemas (`LEXICON` en `tools/voices/engines.py`): «Shoán», «Ushía», «Puch». Cada frase se recorta, se iguala de volumen por los tramos con voz (no por el pico) y se guarda en MP3 mono de 24 kHz a 40 kbps. Las frases grabadas se guardan en `tools/voices/.work/clips/`: al volver a grabar solo se generan las nuevas o cambiadas. Como no se pueden escuchar las 2.500 frases de cada idioma, `check.py` hace que Whisper transcriba cada grabación y la compara con el texto.

**La «z» de España** (`tools/voices/castellano.py`). Las voces españolas de Kokoro aprendieron con hablantes de América y sesean: aunque el texto les llegue con θ, dicen «s». Medido con pares como casa/caza o coser/cocer, no separan las dos (≈0 dB en la banda de 4–11 kHz, igual que una voz mexicana), y las voces de Piper grabadas en España sí (13–19 dB). Ni darles los fonemas a mano ni mezclarlas con voces británicas lo cambia, así que se arregla sobre el audio ya grabado:

1. Un reconocedor de fonemas (wav2vec2 de espeak, que distingue θ, s y f) alinea la frase con lo que debía decir y da el tramo de cada «z», «ce» y «ci».
2. En ese tramo la «s» pasa a ser una «z»: el espectro de más de 1,2 kHz se aplana, sin el pico sibilante, y baja unos decibelios, con rampas para que no se note el empalme.
3. Para cada «z» se prueban seis atenuaciones y se queda la que el reconocedor oye más claramente como «z», y no como «s» (poca atenuación) ni como «f» (demasiada).

En el tutorial, el reconocedor oye «z» en 60 de 75 (antes, en 13), y Whisper entiende igual las frases (6 % de palabras mal reconocidas). En todos los casos y campañas en español (2.425 frases y 3.850 «z»), la oye en el 79 % (antes, en el 19 %), y Whisper se equivoca en el 6,6 % de las palabras, casi siempre en nombres propios y en cómo escribe las horas («21 a 15»). El arreglo añade unos 5 s por frase al grabar. `render.py` lo aplica solo al español grabado con Kokoro, y el total sale al final de cada grabación.

### Interpretación y ambiente

Las grabaciones son siempre las mismas; lo que cambia según el momento se pone al sonar, con Web Audio (`src/lib/voiceFx.ts`):

| Momento | Cómo suena |
|---|---|
| Interrogatorio | En la sala de interrogatorios: un eco corto de sala pequeña de paredes duras (≈0,4 s, unos 11 dB por debajo de la voz, que pierde los agudos antes que los graves). Con los **nervios** del medidor, la voz sube y se acelera hasta un 3 % y tiembla a 6–7 Hz (hasta ±28 centésimas de tono y ±7 % de volumen). Por debajo de 30 de nervios no se nota |
| Careo: la declaración | Es una **grabación en cinta**: el «clac» del play, el soplido de la cinta, banda estrecha (240 Hz–4,3 kHz, con filtros de 24 dB/octava), los picos algo saturados y el vaivén de la cinta (±6 centésimas) |
| Careo: la réplica | En la sala, ya pillado (nervios 72) |
| Desenlace y votación | El narrador **más lento y grave**: estas frases se graban así (`tone: 'verdict'` en `voiceLines.ts`, `TONES` en `tools/voices/voices.py`) |
| Acotaciones | En una réplica como «…se lo juro.» *Se sube el cuello de la bata: tiene un arañazo fresco*, lo de dentro de las comillas lo dice el sospechoso y el gesto lo cuenta el narrador, tras una pausa, fuera de la sala y algo más bajo (`splitStage` en `src/lib/speechText.ts`; las grabaciones se separan igual) |

Con la voz del aparato (que no pasa por Web Audio) solo se cambian el tono y la velocidad con los nervios y el veredicto, y el volumen de las acotaciones. Todo esto se comprobó pasando las grabaciones por la cadena real de Chromium (`OfflineAudioContext`): Whisper las entiende igual con nervios y en cinta que sin efectos.

### Voces de Azure en los casos generados (Fase 40)

Los casos generados no se pueden grabar de antemano: el generador escribe sus frases al crear el caso, con millones de combinaciones. En español se graban **al momento** con las voces neuronales de España de **Azure AI Speech** (plan gratuito F0: dicen la «z» de serie), mientras el equipo elige roles y lee el parte. En los demás idiomas habla la voz del aparato.

- **Solo frases de casos de verdad**: el móvil manda la referencia del caso (semilla, nivel, duración y versión del generador) y el servidor lo rehace y saca sus frases con `caseVoiceLines`, igual que para los casos escritos (`server/tts.ts`, `/api/voice`). No acepta textos sueltos, así que nadie puede gastar la cuota con frases inventadas.
- **Por tandas**: el plan gratuito admite 20 peticiones por minuto, así que las frases de cada voz van juntas en una petición (máximo unos 1.800 caracteres y 30 frases), separadas por 1,5 s de silencio. El audio se corta por esos silencios (los n−1 más largos, y cada frase tiene que durar lo que le toca por su texto) y cada frase queda como un MP3 aparte, como en los paquetes de los casos escritos. Un caso son entre 7 y 12 peticiones. Si una tanda no se puede cortar, esas frases las dice el aparato.
- **En orden**: primero el parte, luego los interrogatorios, las pistas y el final. Cada llamada graba hasta dos tandas; cada aparato de la sala pregunta hasta tenerlas todas y, si hay varios, cada uno graba una distinta (un cerrojo en Redis). Lo que aún no esté lo dice la voz del aparato.
- **Reparto**: cada sospechoso tiene una voz de su sexo, distinta de las demás y del narrador, elegida por su nombre. Los mayores de 65 hablan algo más despacio y el veredicto suena más lento y grave. El narrador de Azure dice también «Nueva pista:» y las demás frases comunes, para no mezclar dos narradores.
- **Guardado**: cada tanda se guarda 7 días en Redis, con una clave que sale de su contenido (las frases comunes se graban una sola vez para todos los casos), y el service worker la guarda para jugar sin conexión (las 60 últimas).
- **Texto para Azure** (`sayEs`): lo que se lee mal tal cual se arregla antes de mandarlo, como hace `textnorm.py` para Kokoro: las horas en palabras y de 24 («15:10» → «quince diez», no «las tres y diez»), sin marcas de género («Interrogador/a» → «Interrogador», no «barra a»), los rangos («17:30–18:15» → «… a …») y «≈ 45 cm» → «unos 45 cm».
- **Cuota**: se cuentan los caracteres que Azure cobra (todo el SSML menos `<speak>` y `<voice>`) y se para en 480.000 al mes, antes de los 500.000 gratuitos: el plan gratuito no cobra nunca. Un caso generado son entre 4.500 y 11.000 caracteres según el nivel, así que da para unos 60 casos al mes. Ajustes dice cuántos quedan (a 8.000 por caso).

Medido en producción con el Azure de verdad (Suecia Central, 16-12-2026), con `node tools/voices/azure.mjs prod <nivel>`, que crea un caso y lo pide a `/api/voice` como un móvil en partida:

| | Nivel 3 (*Vía muerta*) | Nivel 4 (*Las Adelfas*) |
|---|---|---|
| Tandas / frases | 10 / 92 | 12 / 111 |
| Caracteres | 8.581 | 11.026 |
| Primer parte listo | 9,4 s | 8,5 s |
| Caso entero | 40 s | 53 s |
| Whisper (WER medio) | 0,071 (antes de `sayEs`) | 0,050 |

La «z»: con el mismo reconocedor de fonemas que mide `castellano.py`, en las 230 «z/ce/ci» de los dos casos se oye θ en el 86 %; las mismas frases con Kokoro sin el arreglo, en el 28 %. Las voces de Azure de España no sesean y no necesitan el arreglo.

**Muestras para elegir narrador**: `POST /api/voice {sample, kbps?}` graba un parte fijo (con «z», «ce» y «ci») con una de las 20 voces de España: las 16 de siempre y las 4 «Multilingual» (Tristán, Arabella, Isidora y Ximena), más nuevas y expresivas y también gratis. Las HD no entran en el plan gratuito. Cada muestra se graba una vez (unos 300 caracteres de la cuota) y se sirve como una tanda más; `node tools/voices/azure.mjs prod-samples` las descarga todas. Medidas el 16-12-2026, las 20 dicen la «z» (5 o 6 de 6) y Whisper las entiende igual (WER 0–0,08).

Para activarlas, en Vercel → Settings → Environment Variables:

| Variable | Valor |
|---|---|
| `AZURE_SPEECH_KEY` | La «KEY 1» del recurso Speech de Azure (plan Free F0) |
| `AZURE_SPEECH_REGION` | Su región: `swedencentral` (Suecia Central, donde está el nuestro) |
| `AZURE_TTS_MONTHLY_CHARS` | Opcional: tope de caracteres al mes (480000) |
| `AZURE_TTS_NARRATOR` | Opcional: la voz del narrador (`es-ES-AlvaroNeural`; cualquiera de las de España, p. ej. `es-ES-EliasNeural`) |

Sin la clave, `/api/voice` contesta «apagado» y todo sigue con la voz del aparato. Con la clave en el entorno, `node tools/voices/azure.mjs voices | samples | case` lista las voces de España, graba el mismo parte con cada una y graba un caso generado entero como en producción; sin clave, `node tools/voices/azure.mjs prod [nivel]` hace lo mismo a través de la web desplegada. Todo queda listo para Whisper (`python tools/voices/check.py es --root=<carpeta>`).

Lo que hay que saber de las voces del aparato en cada navegador:

| Problema | Solución |
|---|---|
| iPhone: la voz no arranca sin un toque | En el primer toque se dice una frase muda; desde ahí ya puede hablar sola |
| iPhone: el interruptor de silencio puede callar las voces | A diferencia de Web Audio, no hay forma web de saltárselo. Ajustes lo avisa: hay que quitar el modo silencio |
| Chrome: no deja hablar a una página que nadie ha tocado | La tele enseña **🔊 Activar sonido** hasta que alguien la toca |
| Chrome corta las frases de más de unos 15 s | El texto se trocea por frases y se encola |
| Chrome carga la lista de voces tarde | Se vuelve a leer con `voiceschanged` |
| No hay voces del idioma | Se lee con la voz que tenga el navegador. «Probar voz» lo avisa |

El e2e sustituye `speechSynthesis` por una voz simulada que apunta lo que se dice y con qué voz. Así comprueba el parte, las pistas y el desenlace en la tele, la voz de cada sospechoso, el botón «Escuchar» y los ajustes.

## Sin conexión

- La primera visita guarda la app entera en el móvil (service worker generado al compilar, con la lista de todos los archivos). Después **abre sin red**, también desde la pantalla de inicio.
- **📱 Jugar solo en este móvil** (en la ficha de cada caso): la sala vive en el teléfono, con la misma lógica que el servidor, y el jugador lleva los seis papeles. Sirve sin conexión, para practicar o para pasarse el móvil. La partida sobrevive a recargar, aparece como «Partida en curso» en el inicio y da su chapa al resolverla.
- Sin red, la app lo avisa y desactiva abrir salas de varios móviles (necesitan el servidor).

## Realidad aumentada

Safari en iPhone **no soporta WebXR**, que es el estándar de RA en la web, y 8th Wall cerró en 2026. Se valoraron todas las alternativas:

| Opción | iPhone | Por qué sí o por qué no |
|---|---|---|
| WebXR | ❌ | Safari iOS no lo implementa |
| 8th Wall | ❌ | No admite proyectos nuevos y cierra del todo en febrero de 2027 |
| App Clips (Variant Launch, Zappar) | ✅ | De pago o con marca de agua y lanzan una mini-app aparte |
| SDK comerciales (Zappar, Blippar) | ✅ | Licencia y cuenta |
| Marcadores impresos (MindAR, AR.js) | ✅ | TensorFlow pesa y el seguimiento es irregular. En la fase 8 se usan tarjetas con QR y un lector ligero (ver «Tarjetas impresas») |
| **AR Quick Look** (USDZ de Apple) | ✅ | **Elegida**: ARKit nativo, gratis, desde Safari |
| **Cámara + giroscopio** (propio) | ✅ | **Elegida**: gratis, sin dependencias y totalmente interactiva |

Se usan las dos elegidas, porque se complementan:

1. **Lente RA del criminalista** (`src/ar/`). Es la cámara trasera, a oscuras, con una linterna en el centro. Las pruebas de la escena se reparten a 360° alrededor del jugador, que gira sobre sí mismo con el móvil. Una prueba solo se ve dentro del haz de la linterna; se toca para fotografiarla. Un medidor de «señal» y la vibración avisan cuando hay una cerca. Usa el giroscopio (3 grados de libertad): detecta giros, no desplazamientos. Si no hay cámara, giroscopio o permiso, se sigue con la escena a oscuras en pantalla.
   Desde la fase 14 la escena está **a tamaño real sobre tu suelo** (`src/ar/lensScene.ts`, three.js). Con el móvil a la altura de los ojos (1,45 m), el cuerpo tapado con una sábana y la sangre que asoma por debajo quedan a poco más de un metro delante de ti, y el cordón policial te rodea a 2,8 m. Lo que en el dibujo de la escena está abajo va al suelo, a entre 0,9 y 2,1 m, y hay que mirar hacia abajo; lo de arriba, a la altura de un mueble o de una pared. Las pruebas cercanas se ven más grandes, y al fotografiar una aparece en el suelo un cono amarillo con su número. Si el móvil no tiene WebGL, la lente funciona igual sin la capa 3D.

   **La lente en 3D** (fase 37C; `src/ar/lensBody.ts`):

   - **Bajo la sábana está la víctima** de la maqueta. La tela cae sobre su forma: la cabeza, el pecho, los brazos, las piernas. Asoman las suelas y, si tiene los brazos abiertos, una mano. La sangre del método sale por debajo, y la tela está calada en ese sitio. Un veneno no deja ni charco ni mancha.
   - **Las pruebas del suelo son el objeto de verdad**, a su tamaño y con su sombra: el abrecartas con la punta ensangrentada, la copa, el casquillo… Las gotas, las pisadas y los surcos van pintados en el suelo, alejándose de ti. Ninguna queda debajo del cuerpo: si caía ahí, se aparta. Lo que está en un mueble o en una pared sigue siendo un emoji, porque en tu suelo no hay muebles.
   - **La linterna es un foco de luz** que sale del móvil. Las pruebas aparecen y se iluminan al pasarles el haz, y un aro avisa de que ya se pueden tocar. El acero y el cristal brillan con los reflejos de una habitación.
   - **Con la luz UV**, un rastro de sangre limpiado brilla en azul en el suelo, como el luminol, solo donde da el haz.
2. **La puerta precintada y el paseo** (fase 59). El número del precinto, el maletín de la científica y la búsqueda de pruebas eran tres pasos sueltos; ahora son uno. `src/game/seal.ts` los funde al montar cualquier caso, escrito o generado, sin tocar cómo están escritos.
   - **La puerta** (`src/ar/walk/door.ts`, `src/ar/DoorView.tsx`) es la del lugar: compartimento, ascensor, escotilla de barco, puerta de tablas, doble de palacio, metálica, de casa o carpa de la científica. Se lee el precinto con la linterna, se teclea, se corta, y al abrirse se ve la escena de verdad (`peek.ts`).
   - **El paseo** (`src/ar/walk/engine.ts`, `src/ar/WalkView.tsx`): palanca para andar y dedo para mirar (en el ordenador, WASD y ratón). No se atraviesan paredes, muebles ni a la víctima (`src/game/walk.ts`). Lo que falta destella al darle la luz; se examina en la mano y queda su marcador. Los rastros limpiados solo salen con la luz ultravioleta.
   - **En la tele**, la **cámara de pecho** de quien anda (`src/ar/WalkTv.tsx`): su nombre, REC, la hora y un poco de ojo de pez. Los demás avisan desde su móvil («¡A la izquierda!», «¡Mira abajo!»), y el aviso sale en la tele y en el móvil de quien anda.
   - Si el aparato no puede con el 3D, se pasa solo al dibujo con linterna. `npm run e2e:walk` lo prueba con dos móviles y una tele.
3. **La mesa de trabajo** (fase 60; `src/screens/DeskTasks.tsx`). Las tareas de papeles ya no son leer y pulsar un botón:
   - **Leer es subrayar.** Con el rotulador se marca la frase, la fila o el mensaje que importa (uno o dos por documento). Qué vale lo calcula `src/game/keyline.ts` comparando el documento con las pistas que descubre, en cualquier idioma y también en los casos generados; no hay nada que escribir en cada caso. Fallar no penaliza: a la segunda se tacha la mitad de lo que no es, y a la cuarta queda solo lo bueno. Si el documento es una ficha en la que importa todo, sigue el botón «Anotado».
   - **Ordenar** es colgar los hechos de un hilo, y se cambian de dos en dos. **Emparejar** es unir cada fila con su pareja con hilos de colores, con la cara si es un sospechoso. Al fallar se dice cuántas piezas no encajan (una, dos o más), no cuáles, y no se borra nada; a la segunda quedan clavadas las que están bien.
   - **Una deducción** se sella: «Confirmado» o «Descartado».
   - **¿A quién afecta?** Cada prueba nueva se une ahí mismo a un sospechoso, con el hilo del tablón (`src/ui/Affects.tsx`). El juego no dice si es acertado.
3. **Maqueta 3D del inspector.** El móvil genera una maqueta de la escena a escala de mesa (50 cm) con three.js. model-viewer la abre con **AR Quick Look** en iPhone (convierte el GLB a USDZ en el propio móvil), con WebXR en Android y, si no hay RA, como 3D que se gira con el dedo. El número del precinto que abre el maletín del criminalista está en la cinta policial pegada **detrás** de la pared del fondo, así que hay que rodear la maqueta. Hay un número señuelo dentro.
   **El visor de la maqueta** (fase 37D; `src/ar/sceneViewer.ts`). En la pantalla, la maqueta y la escena a tamaño real (también la de las manchas de sangre y la de las trayectorias) se ven en un visor 3D propio, hecho con three.js; model-viewer sigue montado debajo, invisible, solo para abrir la RA. El visor sabe hacer más cosas:
   - **Marcadores que se tocan.** Cada cono numerado lleva un aro encima. Al tocarlo, la cámara vuela hasta él y su prueba, y sale su ficha. Si la científica aún no ha terminado la búsqueda, la ficha dice que esa prueba está sin documentar. Al cerrar la ficha, la cámara vuelve a la vista de toda la escena. Un aro tapado por una pared o un mueble no se ve.
   - **Luz encendida, linterna o luz UV.** 💡 enciende una lámpara de techo que proyecta sombras. 🔦 apaga la habitación: solo queda la ventana de noche y una linterna en la mano, que apunta adonde señala el dedo o el ratón y también proyecta sombras. Los aros solo se ven cuando les da el haz. 🟣 cambia la linterna por luz UV, y el rastro que alguien limpió brilla en azul con el luminol, junto a su marcador. Ese brillo no va en el modelo de la RA.
   - **Cinta métrica.** 📏 mide entre dos puntos que se tocan, en metros reales: en la maqueta de mesa tiene en cuenta la escala (1:7; el ascensor, 1:4).
   - **Pantalla completa.** ⛶ amplía el visor. En la página, el dedo en vertical desplaza la página, como pasaba con model-viewer; a pantalla completa, gira la escena en cualquier sentido.
   - El botón de RA sale solo si model-viewer dice que el móvil la tiene, y abre AR Quick Look o WebXR igual que antes. Si el móvil no puede crear el visor propio, se ve model-viewer como antes, con sus controles y su botón.
4. **La escena a tamaño real** (fase 14). En la misma tarea, el botón **🚶 Tamaño real** cambia la maqueta por la habitación a escala 1:1 (`buildRoom` en `src/ar/diorama.ts`), para colocarla en el suelo y **entrar caminando**. Es la misma escena, con la misma semilla: el cuerpo, los muebles, los marcadores, el número señuelo y el precinto están en el mismo sitio, pero con medidas reales. La habitación mide 3,6 × 3,6 m con paredes de 2,5 m, y el ascensor 2,2 × 2,2 m. Los muebles van contra las paredes, el cuerpo mide lo que mediría la víctima (1,58–1,84 m) y tiene al lado el testigo métrico en L de las fotos, y los conos de pruebas miden unos 15 cm. Se abre con `ar-scale="fixed"`, así que en la RA no se puede encoger: en el iPhone, AR Quick Look sigue tus pasos con ARKit; en Android, Scene Viewer o WebXR. Hay que agacharse junto al cuerpo y salir por detrás de la pared del fondo para leer el precinto. Hace falta un sitio despejado de unos 4 × 4 m (3 × 3 m para el ascensor), aunque las paredes virtuales también se pueden atravesar. Sin RA, la escena se ve en 3D desde fuera y se puede girar.

**Una habitación de verdad** (fase 37A). La maqueta y la escena a tamaño real se construyen igual, pieza a pieza en código (`src/ar/furniture.ts`), con fotos de materiales CC0 de [Poly Haven](https://polyhaven.com/) (`src/ar/tex/`, unos 380 KB):

- **Suelo y paredes.** Tarima, espiga, moqueta, baldosa o linóleo según el color del suelo del caso, y yeso, papel pintado o acero cepillado en las paredes. El suelo lleva sombras de contacto suaves bajo cada mueble y bajo el cuerpo, ya horneadas en la textura (AR Quick Look no proyecta sombras de muebles).
- **Muebles con detalle.** Cama con cabecero, sábanas y almohada; mesa con patas torneadas, mantel o camino y sus sillas; escritorio con cajones, papeles, lámpara y máquina de escribir, monitor de tubo o pantalla plana; sofá (chéster con botones en 1929); estantería con lomos de libros y algún adorno; cajas de madera.
- **Lo que tiene cualquier cuarto.** Puerta con marco, manilla e interruptor; ventana con vista nocturna de la ciudad, cortinas y radiador; rodapié, cuadro, alfombra, mesilla y lámpara de pie donde caben. Nada tapa el cristal con los orificios de bala ni la placa del número señuelo, que se aparta si coinciden.
- **El ascensor** es de acero cepillado, con juntas, zócalo, espejo, pasamanos y la botonera con el piso en una pantalla roja.
- **La época del caso** (`src/ar/era.ts`): caoba, papel pintado de damasco y latón en «Barcelona, 1929»; zigzag, linóleo y monitor beige en «VHS 1987»; nogal y zócalo de madera en las casas de aldea; roble claro y acero en el resto.
- La maqueta va sobre una peana de madera con una placa de latón que solo dice la escala (`1:7`). En el iPhone, la escena a tamaño real pesa de 2,7 a 4 MB en USDZ.

Las pistas no cambian: el cuerpo, los marcadores, el número señuelo y el precinto siguen en el mismo sitio, y las pruebas de `tests/realscale.test.ts` lo comprueban.

**La imagen, de cine** (fase 58). Todas las escenas en 3D (las 14 de `places/`, las habitaciones genéricas y las de los casos generados, también los que se generen mañana) pasan por el mismo revelado:

- `src/ar/cine.ts`: la escena se pinta con toda su gama de luz y después se revela. Sombras donde los objetos se tocan, resplandor de lámparas, hogueras y pantallas, curva de película con sombras frías y luces cálidas, viñeta y un grano muy leve. Al sol la cámara cierra el diafragma; con la linterna o la luz UV, el ojo se acostumbra a la oscuridad.
- `src/ar/gloss.ts`: los suelos reflejan lo que tienen encima según su pulido. Un lugar con `wet` tiene además charcos.
- `src/ar/fall.ts`: lluvia o nieve de verdad alrededor (`fall`), salvo bajo techo.
- **Según el aparato**: completa en móviles y ordenadores, ligera en las teles inteligentes (sin reflejos ni sombras de contacto) y apagada si WebGL va por software. Si los fotogramas tardan más de 45 ms, baja sola un escalón. En la lente RA no se usa, porque el fondo es la cámara.
- Para verlo: `/dev/gallery?place=<caso>&look=off|lite|full`.

**Cada crimen, en su lugar** (fase 52, por tandas). La habitación deja de ser la misma para todos: la escena es el sitio de la historia y alrededor está lo que la rodea (`src/ar/places/`, texturas CC0 de Poly Haven en `src/ar/places/tex/`, unos 1,2 MB que se descargan solo las que usa cada lugar).

| Lugar | Casos | Alrededor |
|---|---|---|
| Coche cama | «Último tren a Coruña», «Europa Express» 3 y 5, generados del tren | El pasillo con su alfombra, el compartimento vecino, el costado con la librea de cada línea, los bogies y la vía |
| Bodega | «El último brindis» (ladrillo), «El Belenista» 1 y «La Santa Compaña» 1 (granito) | Las bóvedas vecinas, las hileras de barricas numeradas, la escalera y los botelleros |
| Teatro | «La función debe continuar» (un salón), «Barcelona, 1929» 2 (el castillo de Tosca), generados del teatro (salón, castillo o bosque) | La boca con su telón, las candilejas, el patio de butacas, los hombros y las varas con focos |
| Despacho y biblioteca | «Carnaval» (la biblioteca del palacio), «Jaque mate» (la sala del torneo), «Barcelona, 1929» 3 (el despacho del cabaré), «El Relojero» 4 (la dirección del casino), «La Santa Compaña» 4 (el pazo), generados de la mansión | Librerías hasta el techo con su escalera, chimenea encendida, tableros a media partida con su mural, caja fuerte y mueble bar, mesa de ruleta |
| Refugio de montaña | «Ventisca en el refugio», generados del refugio | Troncos, estufa de leña, litera, mochilas y raquetas; fuera, la nieve con las pisadas, los abetos, la leñera, los esquís y el trineo |
| Museo | «La maldición de la sala 12» (la exposición egipcia), «Barcelona, 1929» 5 (la galería del Salón Oval), generados del museo (pintura o Egipto) | Los ataúdes pintados, los vasos canopos y el papiro; la balaustrada, los balcones con cortinas y cordones; los cuadros con su lámpara |
| Talleres | «El Relojero» 1, 3 y 5, «Cupido» 1, «Europa Express» 1 | Pirotecnia reventada, fragua, torre del reloj, floristería y lampistería de Canfranc |
| Salas técnicas | «El chef» (cámara frigorífica y cocina), «Código medianoche», «Barcelona, 1929» 1 | Servidores, y las bombas de la Fuente Mágica |
| Salones y platós | «El Relojero» 2, «El Belenista» 2 y 3, «Europa Express» 2, generados del hotel y del estudio | Cueva del Sacromonte, cena de Nochebuena, Le Train Bleu, camerino de las campanadas |
| Cubiertas y miradores | «Europa Express» 4, «La Santa Compaña» 3, generados del yate | Tren del Albula tras el alud, casa de compuertas |
| Terrazas | «Barcelona, 1929» 4, «Cupido» 2 | La del hotel La Florida con la ciudad encendida abajo, y el ático del Passeig de Gràcia en San Valentín |
| Plazas en fiesta | «Cupido» 3, «El Belenista» 4, «La Santa Compaña» 2 | Claustro mudéjar de Teruel con su mercado medieval, carroza de Baltasar en plena cabalgata, cruceiro de Lousadela con las ánimas |
| Junto al mar | «Faro de Punta Negra», «Cinta VHS, 1987», «Viento de levante» | La linterna del faro en la tormenta, el cobertizo de barcas la noche de San Juan y la carpa de la copa de kite en Tarifa |

- `src/game/places.ts` dice qué lugar toca: por caso en los escritos y por ambientación en los generados. Un caso sin lugar propio sigue en la habitación de siempre, y también si el lugar no se pudo descargar.
- El lugar cambia el decorado y nunca lo que se investiga. `tests/places.test.ts` compara cada escena con la habitación de siempre: el cuerpo, los marcadores, los orificios, las varillas y los rastros están en el mismo punto, el precinto se lee por detrás y la placa se ve desde dentro.
- Lo de alrededor se ve en el visor 3D y en la reconstrucción. A la RA va solo la habitación, para que quepa en la mesa o en el suelo y pese poco (de 1 a 3 MB). Si el móvil va lento, el visor baja la nitidez y, si no basta, quita lo de alrededor.
- Al aire libre (`yard.ts`) hay un cielo pintado en redondo, como en los dioramas de los museos: solo se ve por dentro, así que al girar la maqueta nunca tapa la escena.
- El reloj y la estufa solo suenan donde los hay: en el refugio, el fuego se oye desde su estufa.
- Un mueble alto en el lado abierto de la escena, que taparía el crimen de espaldas, sale bajo (librería de 95 cm o vitrina de mesa) y con la misma planta.

**La víctima y las pruebas en 3D** (fase 37B):

- **La víctima es una persona** (`src/ar/figure.ts`), no un muñeco. Va vestida como en su ficha: traje con camisa y corbata, vestido de noche, chaqueta de cocinero, bata de médico, mono de trabajo, ropa de deporte… Tiene la piel y el pelo de su retrato, y la palidez de un cadáver. La altura va con el sexo (1,58–1,84 m). Está boca arriba o boca abajo, con los brazos y las piernas en una postura que cambia con cada caso. Ninguna herida se ve.
- **La sangre va con el método.** Un golpe en la cabeza o una fractura dejan un charco bajo la cabeza. Una puñalada o un disparo lo dejan bajo el torso, con el borde más seco. Un veneno no deja sangre. Junto al cuerpo está el testigo métrico en L, con tramos de 5 cm.
- **Las pruebas aparecen cuando el criminalista las encuentra** (`src/ar/evidence3d.ts`). Mientras no resuelva la búsqueda de la escena, en la maqueta solo hay conos numerados. Después, cada prueba aparece junto a su cono, a su tamaño real: casquillo, colilla, cuchillo con la punta ensangrentada, copa volcada con su mancha de vino, botella, pistola o revólver, llaves, pastillas, jeringuilla, gafas, nota escrita a mano, mapa, pluma… Son más de 80 modelos hechos en código. Lo que no tiene modelo va en una bolsa de pruebas con su precinto y su etiqueta. Las gotas de sangre, las pisadas (con sangre si la hay), los tacones y los surcos de arrastre se pintan en el suelo. Lo que está en algo fijo, como una puerta forzada o un pestillo, solo lleva su cono. Ninguna prueba cae sobre el cuerpo, los muebles u otra prueba.
- **En las tarjetas impresas** se levanta el objeto 3D de la prueba, que gira sobre la tarjeta, en vez del emoji. Una pisada o unas gotas salen pintadas sobre un trozo de baldosa.

**Requisitos en el iPhone:**
- HTTPS. En Vercel ya lo hay; en local, `npm run dev:https` y aceptar el certificado de prueba.
- Safari, con el permiso de movimiento y orientación, que se pide al tocar «Buscar con la cámara».
- Permiso de cámara.

AR Quick Look necesita iOS 12 o superior; las maquetas generadas al vuelo funcionan de forma fiable desde iOS 17.5.

### Luminol (luz ultravioleta)

Algunas pruebas, como un rastro de sangre limpiado o el mango de un arma lavada, **no se ven con la luz normal**. El criminalista tiene un botón **🟣 Luz UV** en la escena, en la lente RA y en el lector de tarjetas: al encenderlo, el haz de la linterna se vuelve violeta, lo demás se apaga y los rastros brillan. Mientras quede alguno por revelar, una línea avisa de que hay rastros que a simple vista no se ven, sin decir dónde. Con tarjetas impresas, la tarjeta de un rastro dice «A simple vista, nada. ¿Y con luz UV?» hasta que se enciende.

En un caso se marca con `uv: true` en el objeto de la escena (`SearchItem`). El tutorial (*Ascensor 7*) enseña la luz con el rastro del pasillo, y *Ventisca* la usa en el mango del hacha.

```bash
npm run e2e:ar
```

Esta prueba simula la lente en Chromium con una cámara falsa y eventos de giroscopio sintéticos; mira también hacia el suelo para encontrar las pruebas que están ahí. El e2e principal comprueba además que la maqueta y la escena a tamaño real se exportan a USDZ en el navegador, y que la segunda tiene la escala fija. `tests/realscale.test.ts` comprueba que nada se sale de la habitación, que el precinto queda por fuera de la pared del fondo, que el cuerpo mide como una persona y que la cámara 3D de la lente ve cada prueba justo donde la lente la dibuja.

### Manchas de sangre (análisis de salpicaduras)

Desde la fase 15, en los casos de **varios golpes** el forense tiene la tarea **🩸 Manchas de sangre** (`src/screens/BloodTask.tsx`). Desde la fase 69 se hace sin cuentas ni tablas, en tres pasos:

1. **El anillo.** Cada mancha sale en una foto. Se arrastra el borde de un anillo hasta que abraza la mancha, sin la cola. Cuanto más alargado queda, más de lado llegó la gota: un dibujo la enseña cayendo, y su hilo sale solo en la sala con esa inclinación.
2. **El maniquí.** La sala se ve en perspectiva, se gira con el dedo y se puede mirar desde arriba. La herida estaba donde se cruzan los hilos, así que se prueba un maniquí de pie, sentado o tendido hasta que los hilos le llegan a la herida. En los casos fáciles se coloca solo y la app cuenta los hilos que llegan; en los difíciles (dificultad 3 o más) hay que arrastrarlo hasta el cruce y juzgarlo a ojo.
3. **La pared.** Si el arma lanzó líneas de gotas al echarla atrás, se repasa cada una con el dedo. El primer golpe no deja línea, porque el arma aún estaba limpia, así que hubo al menos líneas + 1 golpes.

La sala es `src/ui/Room3.tsx`: dibuja en SVG, sin three.js, la misma habitación que la maqueta (`roomLayout`), con muebles, silueta de tiza, maniquí articulado y lo que cada tarea ponga encima. Sirve para cualquier caso, también los generados. Con el teclado se gira con las flechas y se mueve el maniquí con Mayúsculas y las flechas.

El botón **Ver los hilos en la escena** abre la habitación a tamaño real con las manchas en el suelo, los hilos rojos tendidos hasta la zona de origen y los rastros en la pared (`addBloodstains` en `src/ar/diorama.ts`). En el iPhone se ve con AR Quick Look: te puedes agachar junto a los hilos.

La geometría es pura y determinista (`src/game/blood.ts`). Las manchas caen en suelo libre, nunca bajo un mueble, y sus ángulos salen del origen real. `tests/blood.test.ts` comprueba en cientos de combinaciones que los hilos convergen cerca del origen y que al maniquí solo le llegan todos los hilos en la postura correcta. Los casos generados la tienen desde la versión 2 del generador (solo en los golpes: el primer golpe casi no salpica, y las puñaladas no suelen dejar salpicadura de impacto). Entre los casos escritos la tienen *Billete de ida* (Europa Express 1) y *La hora del Relojero* (Relojero 5).

```bash
npm run e2e:blood
```

Esta prueba resuelve la tarea en la interfaz, como un jugador, en un caso fácil y en otro difícil, y exporta a USDZ la escena con los hilos.

### Balística (trayectorias y distancia de disparo)

Desde la fase 16, en los casos con **disparo** hay dos tareas de balística (`src/screens/BallisticsTask.tsx`). En la fase 70 se rehicieron: no hay tablas, calibre ni calculadora, y todo se hace con la vista y el dedo.

**🔦 Trayectorias** (criminalista):

1. **El arañazo.** La bala arañó la pared antes de entrar. Se gira la varilla hasta ponerla sobre el arañazo y su láser se enciende en la habitación.
2. **El tirador.** La sala (`Room3`, la misma de la sangre) se gira con el dedo. Se arrastra a quien disparó hasta donde se cruzan los láseres y se prueba de pie, agachado o tumbado. En automático los láseres se ponen verdes cuando dan en la pistola (`rodGap` < 20 cm); en manual hay que verlo.
3. **El cristal** (dificultad 2 o más, cuando hay ventana). Se le da la vuelta: el lado con el agujero desconchado es por donde salió la bala. Al pasar el dedo por las grietas se ve cuáles se paran en otra que ya estaba, y eso da el orden de los disparos.

El botón **Ver el láser en la escena** abre la habitación a tamaño real con las varillas en los orificios, los láseres rojos hasta la boca del cañón, la silueta del tirador y, si la hay, la ventana con el cristal agrietado (`addBallistics` en `src/ar/diorama.ts`). En el iPhone se ve con AR Quick Look.

**🎯 Distancia de disparo** (forense):

1. **La gasa.** Se frota la herida: el hollín se va y ensucia la gasa; los puntitos de pólvora se quedan. Lo que se ha visto queda apuntado solo.
2. **Disparos de prueba.** El arma corre por un carril con las distancias posibles y se dispara a una piel de prueba. La herida y el disparo se ven en dos medias fotos a la misma escala; cuando son iguales, esa es la distancia. En automático la app dice si se parecen; en manual, no.

La tarea recuerda también que la ropa o el pelo pueden frenar la pólvora.

El modelo es puro y determinista (`src/game/ballistics.ts`). Los orificios están en paredes libres, no detrás de un mueble. Las inclinaciones salen de la boca del cañón real, y el tatuaje crece casi en línea recta con la distancia (más en un revólver que en una pistola). `tests/ballistics.test.ts` comprueba en cientos de combinaciones que los láseres se cruzan cerca del tirador y que la postura y la distancia salen bien con el error máximo que se acepta. Los casos generados tienen el método «disparo» desde la **versión 3 del generador**. Los casos de las versiones 1 y 2 se generan igual que antes.

Desde la fase 17, los tres casos escritos con disparo tienen la distancia de disparo, en los seis idiomas:

- ***Tosca*** (Barcelona 2): el pelotón dispara desde unos diez metros con fusiles Mauser. Sin hollín ni tatuaje, y con la camisa sin chamuscar, se descarta un fogueo de cerca. El «¿Desde dónde?» del forense espera a este resultado.
- ***La función debe continuar***: el revólver de 1957 se disparó en escena, desde varios metros. No fue una salva de cerca.
- ***Banca rota*** (Relojero 4): la pistola de 6,35 estaba apoyada en el pecho. La boca del cañón dejó su marca en la piel.

Las tres víctimas llevaban camisa, así que cada tarea trae su propio aviso: la tela frena parte de la pólvora, pero un disparo de cerca la habría chamuscado (o, con el cañón apoyado, la marca llega a la piel). El modelo incluye el fusil (hollín hasta 25 cm, tatuaje hasta 80 cm). Las trayectorias no se usan en estos casos, porque necesitan varios orificios de un mismo tirador y en los tres hubo un solo disparo. Siguen en los casos generados.

```bash
npm run e2e:ballistics
```

Esta prueba resuelve las dos tareas en la interfaz en tres casos generados: uno fácil (la app hace las cuentas), uno intermedio (ventana y herida a distancia) y uno difícil (inclinómetro, tangentes e interpolación a mano). Además exporta a USDZ la escena con las varillas y el láser.

### Hora de la muerte (método compuesto)

Desde la fase 19, en los casos generados **Inspector** y **Leyenda** el forense no calcula la hora de la muerte con una regla de «un grado por hora». La saca con el método que se usa en las salas de autopsias: el **nomograma de Henssge** cruzado con los **signos del cadáver** (`src/screens/DeathTimeTask.tsx`). El cuerpo lleva entre 3 y 7,5 horas muerto, así que el resultado es una ventana de 2 a 6 horas, no una hora exacta.

1. **Medidas.** El informe trae la hora del examen, la temperatura rectal, la del aire y el peso, y dice cómo estaba el cuerpo (desnudo o vestido, cuántas capas, si había corriente). Se elige el **dibujo** que lo cuenta y la app corrige el peso con el factor de la tabla (de 0,75 a 1,4): «se enfría como uno de 80 kg».
2. **Enfriamiento** (fase 64; antes, el nomograma de Henssge, que queda como lámina en la Academia). Una **cámara térmica** enseña el cuerpo con la misma ecuación: al mover las horas se enfría, y se para sola cuando el termómetro marca lo medido. Eso da las horas y su margen del 95 % (± 2,8, 3,2, 4,5 o 7 h).
3. **Signos.** Se examina cada uno, se ve en un **dibujo que se mueve** (`src/ui/lab/Body.tsx`) y su estado da un intervalo en la tabla del manual: rigidez y si vuelve al romperla, livideces y si desaparecen al apretar, el martillo sobre el bíceps (Zsako), el estímulo eléctrico en el párpado, el colirio en la pupila y los ojos (mancha negra de la esclerótica).
4. **Cruce.** Todos los intervalos se pasan a la hora del reloj. La muerte está donde se solapan, y se elige la ventana entre cuatro. Las otras tres son errores típicos: quedarse solo con el nomograma, olvidar el factor de la ropa o leer mal el arco.

En **Inspector** la app elige el dibujo, encuentra las horas y pone la fila de cada signo. Hay que examinar y cruzar. En **Leyenda** se hace todo a mano: el dibujo, las horas y decir qué se ha visto en cada signo. Hay ocho tipos de signo: el caso Inspector trae cuatro y el Leyenda, seis.

La ventana va a la pista ✝ y a la cronología, en el móvil y en la tele («15:40–19:30»). Las coartadas de los sospechosos cubren toda la ventana. Por eso la muerte ya no entra en «Reconstruir la noche»: no se sabe la hora exacta. El modelo es puro (`src/game/deathtime.ts`): la ecuación de Henssge de dos exponenciales con 37,2 °C de partida, los límites del 95 % y la tabla de signos de Madea con valores orientativos. `tests/deathtime.test.ts` comprueba que leer el nomograma deshace el enfriamiento, que en cientos de casos al azar la hora real cae dentro de la ventana y las opciones se separan al menos 30 minutos, y que los casos generados tienen un único culpable con las coartadas que cubren la ventana. Es la **versión 4 del generador**. Los casos Novato y Detective, y los de las versiones 1 a 3, salen igual que antes.

```bash
npm run e2e:deathtime
```

Esta prueba resuelve la tarea en la interfaz en un caso Inspector y en dos Leyenda (en el móvil y a lo ancho). En Leyenda comprueba también que una fila equivocada de la tabla o un arco equivocado no dejan seguir, y al final que la pista dice la ventana. La partida completa (`npm run e2e`) y la auditoría también la recorren.

### Informática forense (analista)

Desde la fase 20, en los casos generados **Inspector** y **Leyenda** el analista ya no abre el móvil de la víctima con la fecha de nacimiento. Trabaja como un perito informático, con tres tareas (`src/screens/DigitalTask.tsx`). Todas las ambientaciones generadas son actuales: hotel, yate, mansión, teatro, museo, tren, refugio y plató.

1. **Patrón de desbloqueo por las manchas.** Se arrastra una **linterna** alrededor del móvil. Con la luz de frente el cristal solo deslumbra; al llevarla hacia un lado (unos 70°) brilla la grasa que dejó el dedo. Las rayas son los tramos del patrón; el borrón más grande, donde empezó. Las rayas que llegan al borde son de despertar el móvil o bajar los avisos, y no cuentan. El patrón se dibuja arrastrando el dedo y se comprueba al levantarlo, como en Android: al menos cuatro puntos, sin repetir y sin saltar un punto sin tocar. Con cinco fallos, el móvil se bloquea 30 segundos. Los patrones generados nunca pasan por encima de otro punto, así que con los tramos y el inicio solo hay una lectura.
2. **Mensajes borrados.** El móvil de la víctima, con sus burbujas numeradas. Se toca entre los dos mensajes donde se salta un número y se abre el hueco. Debajo están los restos de la memoria, a medio borrar: solo encajan los que llevan un número que falta (los otros son versiones viejas o fichas de contactos), y al encajar el mensaje se recompone letra a letra. Los mensajes recuperados son los de los móviles de los sospechosos. La memoria guarda la hora de Greenwich: con dos relojes y la hoja del calendario se pone la del móvil. En Leyenda hay que decidir si era hora de invierno o de verano (del último domingo de marzo al último de octubre).
3. **Fotos del grupo.** Varios sospechosos mandaron una foto al grupo para que se viera dónde estaban: salen ellos, en el sitio. Se **gira** cada una y por detrás pone cuándo se hizo; una línea de tiempo enseña cuánto pasó hasta que se mandó, y se le pone el sello: «Vale de coartada» o «Es de antes». La del culpable se hizo horas antes. En Leyenda le cambiaron la fecha con una app: la hora buena es la del satélite, y la foto está recortada: al **tirar de la esquina** aparece el reloj de la pared. Una foto buena lleva un filtro puesto después, que no la invalida. La luz de la ventana es la de la hora en que se hizo de verdad.

Las tres tareas dan pistas: los móviles de los sospechosos (como antes) y qué foto no sirve de coartada. El modelo es puro (`src/game/digital.ts`): reglas del patrón, manchas, huecos en la numeración, horario de verano europeo, hora Unix y EXIF. Los textos están en los seis idiomas (`src/game/digitalText.ts`) y sirven también para los casos escritos. `tests/digital.test.ts` comprueba las reglas de Android, que 400 patrones al azar se leen de una sola manera, los cambios de hora de 2025 y que los casos generados se validan en los seis idiomas con un único culpable. Es la **versión 5 del generador**. Los casos Novato y Detective, y los de las versiones 1 a 4, salen igual que antes.

```bash
npm run e2e:digital
```

Esta prueba resuelve las tres tareas en la interfaz en un caso Inspector y en dos Leyenda (en el móvil y a lo ancho). Comprueba que con la luz de frente no se ve nada, que las manchas dan un solo patrón, que un intento malo gasta un intento, que una fila sin hueco, una versión vieja o un huso equivocado no dejan seguir, que el conversor y la hora del móvil cuadran, que la miniatura enseña la hora real y que un veredicto equivocado no vale. La partida completa (`npm run e2e`) y la auditoría también las recorren.

### Documentos (archivista)

Desde la fase 21, en los casos generados **Inspector** y **Leyenda** aparece una autorización falsa: la víctima «autoriza» al culpable a disponer de sus cuentas. El archivista la estudia como un perito calígrafo y documentoscopista, con tres tareas (`src/screens/DocumentTask.tsx`). La primera se abre al leer la ficha de la víctima.

1. **Firma dudosa.** Una mesa de luz con la firma dudosa. En el archivo hay tres firmas auténticas de la víctima (cuatro en Leyenda): DNI, contrato de alquiler, una carta a la familia, un cheque. Cada una se arrastra encima de la dudosa y se encienden los trozos que coinciden, con su tanto por ciento. Nadie firma dos veces igual, así que si una se enciende entera, la dudosa es un calco de esa. En Leyenda hay que afinar más al soltarla. Después se pasa la lupa: al pararse sobre una señal queda anotada (trazo tembloroso, principio y final en seco y levantamientos de pluma; la mano suelta da trazo rápido y finales en punta).
2. **De dónde salió.** Según el caso, una de estas dos:
   - **Puntos amarillos de la impresora.** Las impresoras láser de color esconden una rejilla de puntos amarillos casi invisibles. Con la luz azul, que sigue al dedo, se ven oscuros. Encima se arrastra una plantilla de cartulina con ventanas: su columna roja va sobre la única columna llena, y las ventanas dan la hora, la fecha y el número de serie. En Leyenda, la hora y los minutos salen tocando los puntos encendidos, que suman lo que valen (64, 32, 16, 8, 4, 2 o 1). Con el número se busca la impresora que lo lleva en la placa (la del culpable, la de otros dos sospechosos y la de recepción).
   - **Máquina de escribir.** Cada máquina tiene tipos gastados o torcidos: una letra que sube o baja, que se inclina, que sale partida, flojita o empastada. En la carta se tocan las letras raras (dos en Inspector, tres en Leyenda) y luego se escriben en cuatro máquinas, tecla a tecla, para ver cuál las hace igual. Dos máquinas nunca comparten un defecto, así que solo una encaja.
3. **Libro de registro (solo Leyenda).** En el libro de entradas y salidas del sitio de su coartada, el culpable retocó su hora de salida. A media luz no se nota: la lámpara ultravioleta sigue al dedo y la hora retocada brilla de otro color. Después se frota con tóner la hoja de debajo, donde el bolígrafo dejó marca, y sale en oscuro la hora original.

Las tareas dan pistas: de qué documento se calcó la firma, qué impresora o qué máquina se usó (y a qué hora se imprimió) y la hora real a la que el culpable se fue. El modelo es puro (`src/game/documents.ts`): firmas con su variación natural y el calco, la rejilla de puntos con sus paridades, los defectos de las máquinas y la visibilidad de los surcos según el ángulo de la luz. Los textos están en los seis idiomas (`src/game/docText.ts`) y sirven también para los casos escritos. `tests/documents.test.ts` comprueba que nadie firma dos veces igual y el calco solo coincide con su plantilla, que la rejilla se lee igual que se escribió (y un punto de más rompe la paridad), que las letras de la carta señalan una sola máquina y que los casos generados se validan en los seis idiomas. Es la **versión 7 del generador**. Los casos Novato y Detective, y los de las versiones 1 a 6, salen igual que antes.

```bash
npm run e2e:documents
```

Esta prueba resuelve las tareas en la interfaz en dos casos Inspector y dos Leyenda (en el móvil y a lo ancho), uno con impresora y otro con máquina de escribir en cada nivel. Comprueba que solo la plantilla del calco coincide entera, que la lupa no encuentra nada en el papel en blanco, que la lámpara sigue al dedo, que otra hora, otra impresora o una letra que sale bien no valen, que la plantilla fuera de su sitio no lee, que a medio frotar aún no hay hora y que no se puede firmar sin probar las teclas. La partida completa (`npm run e2e`) y la auditoría también las recorren.

### Insectos del cadáver (forense)

Desde la fase 23, algunos casos generados empiezan de otra manera: el asesino escondió el cuerpo y no aparece hasta días después (en un trastero del sótano, el foso del escenario, el furgón de equipajes…). El cuerpo ya está a la temperatura del lugar, así que el nomograma no sirve. El forense saca la hora por el **contenido gástrico** (lo que queda de la última comida y a qué hora terminó) y el día por los **insectos**, como un entomólogo forense (`src/screens/InsectsTask.tsx`):

1. **La mosca.** Media mosca es la que se atrapó junto al cuerpo; la otra media es la que se toca en la caja del laboratorio. Si casan, es la misma. Hay cuatro especies: la moscarda azul (*Calliphora vicina*, de tiempo fresco), la mosca verde (*Lucilia sericata*), la verde rayada (*Chrysomya albiceps*, de calor) y la mosca de la carne (*Sarcophaga*, gris y sin brillo, que deja larvas en vez de huevos).
2. **Las larvas.** Cada plato se pone bajo la lupa: las rayitas de detrás (los espiráculos) dicen la edad (una, dos o tres) y la mancha oscura del buche, si aún come. Con eso se coloca en la línea de la vida, de huevo a cápsula; las grandes se miden arrastrando la marca de una regla. La que queda más a la derecha es la más vieja, y es la que cuenta. En Leyenda hay cápsulas debajo del cuerpo y larvas grandes encima para despistar.
3. **Rebobinar.** Se arrastra el tiempo hacia atrás desde la recogida, en tramos de 6 horas, con el cielo de ese rato y las temperaturas debajo. Cada tramo le quita a la larva el calor que sumó (lo que la temperatura pasa del umbral de su especie) y encoge en el plato; donde solo quedan huevos, llegaron las moscas. Si se pasa, el plato queda vacío. La víctima ya estaba muerta como tarde entonces.

En **Novato** y **Detective** cada larva se coloca sola al mirarla y no hay corrección del lugar. En **Inspector** y **Leyenda** se colocan y se miden a mano, y antes de rebobinar hay que decir qué temperatura hacía donde estaba el cuerpo (más calor o más fresco que en la calle, según la nota). Por dentro son los grados-hora de siempre: la respuesta de cada caso no ha cambiado.

La pista 🪰 dice el día y el tramo de horas en que llegaron las moscas («el viernes 10, entre las 06:00 y las 12:00»), y «Reconstruir la noche» la espera: sin ella no se sabe de qué noche hablamos. El contenido gástrico da la hora (en Inspector y Leyenda, con media hora de margen, y las coartadas cubren esa ventana). El modelo es puro (`src/game/insects.ts`): datos de desarrollo redondeados de las cuatro especies, grados-hora acumulados, temperaturas con su ciclo de día y noche, y las muestras que encajan en el bloque de la puesta. Los textos están en los seis idiomas (`src/game/insectText.ts` y `src/game/gen/text/hidden.ts`). A diferencia de las otras cinco técnicas nuevas, los insectos se quedan en los casos generados: no encajan en las intrigas cerradas de una noche de los casos escritos (un cuerpo congelado y hallado a las pocas horas no cría moscas), y en los generados el cuerpo escondido ya trae temperaturas templadas por construcción. `tests/insects.test.ts` comprueba la clave, el orden de las fases, que la respuesta coincide con sumar hacia delante desde la puesta, que las trampas dan otros bloques y que los casos con el cuerpo escondido se validan en los seis idiomas, con las moscas después de la muerte y antes de la recogida. Desde la fase 29 va en la **versión 8 del generador**, ya estrenada: `techSet` reparte las seis técnicas nuevas por los casos (como mucho dos por caso), así que esta sale en una parte de ellos. Los casos de las versiones 1 a 7 salen igual que antes.

```bash
npm run e2e:insects
```

Esta prueba resuelve la tarea en la interfaz en un caso Detective, uno Leyenda con pupas (en el móvil) y uno Inspector en inglés a lo ancho. Comprueba que otra mosca, una edad que no cuadra con la lupa, una marca que no llega a la punta o una temperatura equivocada no dejan seguir, que a medio rebobinar aún hay una larva, que los huevos aparecen justo en el tramo de la puesta y que la pista dice el día y la hora.

### Análisis toxicológico (forense)

Desde la fase 24, en algunos casos generados la víctima estaba **sedada**: el asesino le echó algo en la bebida horas antes para que no pudiera defenderse. El forense lo saca del análisis de sangre, como en un laboratorio de toxicología (`src/screens/ToxTask.tsx`):

1. **Cromatograma.** Cada sustancia sale de la columna a su **tiempo de retención** (en minutos), como un pico. Con la tabla de referencia se nombra cada pico; con la ficha médica de la víctima (fuma, toma café, un analgésico para la espalda…) se descartan los que son de su vida diaria. Queda la sustancia que no cuadra: un sedante (GHB, zolpidem, midazolam o zopiclona). En la tabla hay otra que sale casi al mismo tiempo (GBL, zaleplón, alprazolam, clonazepam), así que hay que mirar bien los decimales.
2. **Recta de calibrado.** El laboratorio añade a la muestra un **patrón interno**. El área del pico de la sustancia entre la del patrón interno da un cociente; la recta de calibrado (hecha con patrones de concentración conocida) lo pasa a mg/L. En pantalla se lee moviendo un cursor por la recta, sin hacer cuentas.
3. **Umbrales.** Cada sustancia tiene un umbral tóxico y uno letal: comparando lo medido se sabe si la dosis era terapéutica, tóxica o letal.
4. **Semivida.** Tras la muerte el cuerpo ya no elimina la sustancia, así que lo medido es lo que había al morir. Desde la dosis inicial (estimada por los restos del vaso y el peso), cada **semivida** la concentración se queda en la mitad: contando cuántas mitades hay hasta lo medido y multiplicando por la semivida de la sustancia sale cuánto antes de morir se la dieron.

En **Novato** y **Detective** la app nombra los picos, hace las cuentas y dibuja la escalera de mitades. En **Inspector** y **Leyenda** se eligen a mano la sustancia (entre toda la tabla), el cociente de áreas, la concentración, el nivel y las semividas. Las opciones equivocadas salen de errores típicos: una semivida de más o de menos.

La pista 🧪 dice la sustancia, la dosis y cuánto antes de morir se la dieron; si se sabe la hora de la muerte (o su ventana), también a qué hora fue, y ese momento entra en «Reconstruir la noche». El modelo es puro (`src/game/tox.ts`): tabla de sustancias con tiempos de retención, semividas y umbrales, picos gaussianos sobre la línea base, recta de calibrado y las semividas hacia atrás. Los textos están en los seis idiomas (`src/game/toxText.ts`) y la tarea sirve también para los casos escritos; desde la fase 30 sale en «Los Amantes» (GHB en el vino de la fiesta, que explica por qué la víctima no se defendió). `tests/tox.test.ts` comprueba la identificación con la parecida al lado, el cociente y la recta, los tres niveles, las semividas y que los casos con la víctima sedada se validan en los seis idiomas. Desde la fase 29 va en la **versión 8 del generador**, ya estrenada: `techSet` la reparte por los casos (como mucho dos técnicas nuevas por caso). Nunca sale en los envenenamientos. Los casos de las versiones 1 a 7 salen igual que antes.

```bash
npm run e2e:tox
```

Esta prueba resuelve la tarea en la interfaz en un caso Detective, uno Leyenda (en el móvil) y uno Inspector en inglés a lo ancho. Comprueba que la parecida o lo de la ficha médica no valen como respuesta, que un cociente, una concentración, un nivel o unas semividas equivocados no dejan seguir, y que la pista dice la sustancia y cuánto antes de morir se la dieron.

### Huellas de calzado (criminalista)

Desde la fase 25, en algunos casos generados el asesino dejó una **huella de suela** marcada junto al cuerpo y un rastro que se aleja. El criminalista la trabaja como en el laboratorio (`src/screens/ShoeTask.tsx`):

1. **Catálogo de suelas.** El dibujo de la suela (características de clase: espiga, gofre, barras, tacos o panal) señala la marca y el modelo. En el catálogo hay otro modelo de la **misma familia** casi idéntico (la trampa), así que hay que mirar los detalles.
2. **Desgaste.** La suela se gasta por donde más se pisa (talón por fuera o por dentro, puntera, o pareja), y ese mismo desgaste aparece en el rastro: son de un solo zapato.
3. **Zancada.** En el rastro, la longitud del paso es ~43 % de la estatura, así que se estima cuánto medía quien caminó (en una banda de 10 cm).
4. **Talla.** La longitud de la huella da la talla EU (talla ≈ 1,5 × longitud − 2).

En **Novato** y **Detective** la app estima la estatura por el paso; en **Inspector** y **Leyenda** se hace a mano. El catálogo, el desgaste y la talla se eligen tocando.

La pista 👟 dice el modelo, la talla y la estatura aproximada por el paso. El modelo es puro (`src/game/shoe.ts`): catálogo de diez modelos en cinco familias de dibujo (dos por familia, para que siempre haya un parecido), talla por la longitud, estatura por el paso y bandas de 10 cm. Los textos están en los seis idiomas (`src/game/shoeText.ts`) y la tarea sirve también para los casos escritos; desde la fase 30 sale en «Viento de levante» (la huella de bota del 44 en la arena). La talla es un dato que el caso ya seguía (el número de calzado del culpable), así que la huella **sustituye** el dato suelto de la escena por la tarea, sin cambiar la solución. `tests/shoe.test.ts` comprueba que la talla y la longitud se corresponden, que cada modelo tiene un solo parecido de su familia, que la huella sale del culpable (talla y paso) y que los casos con huella se validan en los seis idiomas. Desde la fase 29 va en la **versión 8 del generador**, ya estrenada: `techSet` la reparte por los casos (como mucho dos técnicas nuevas por caso). Los casos de las versiones 1 a 7 salen igual que antes.

```bash
npm run e2e:shoe
```

Esta prueba resuelve la tarea en la interfaz en un caso Detective, uno Leyenda (en el móvil) y uno Inspector en inglés a lo ancho. Comprueba que el modelo parecido no vale como respuesta, que un desgaste o una estatura equivocados no dejan seguir, y que la pista dice el modelo, la talla y la estatura por el paso.

### Antenas de telefonía (analista)

Desde la fase 26, en algunos casos generados el móvil del asesino **dejó rastro en la red** la noche del crimen. El analista lo localiza cruzando las antenas (estaciones base) a las que se conectó, como en un análisis de llamadas (`src/screens/AntennaTask.tsx`):

1. **Una ciudad de noche en 3D** (`src/ui/city/`): calles, río, puentes, parque y edificios con ventanas encendidas, tres torres (A, B y C) y los sitios donde pudo estar el móvil, numerados. Sin WebGL sale un plano sencillo.
2. **Cada antena ilumina las calles donde pudo estar el móvil**: sabe hacia qué lado estaba y a qué distancia (un arco de luz). Se empieza por la más lejana, así que el cerco se va cerrando, y los sitios que quedan a oscuras se tachan.
3. **Donde coinciden las tres luces, ahí estaba.** Solo queda un sitio.

En **Novato** y **Detective** basta con preguntar a cada antena; en **Inspector** y **Leyenda** se apunta a mano: el lado en una brújula y la distancia con un mando (cada paso de la señal, el avance de tiempo o *timing advance*, son 550 m), y nadie tacha por ti. Los sitios son de la ciudad (el estadio, la estación…), no habitaciones del mismo edificio.

La pista 📡 dice que el móvil del culpable se conectó junto a la escena sobre la hora de la muerte. El modelo es puro (`src/game/antenna.ts`): sectores por la geometría, distancia por el avance de tiempo, bandas de cerca/media/lejos y un generador que reparte las antenas con sectores limpios y señuelos que coinciden con una o dos antenas pero nunca con las tres. Los textos están en los seis idiomas (`src/game/antennaText.ts`) y la tarea sirve también para los casos escritos; desde la fase 30 sale en «Código Medianoche» (el móvil del culpable situado junto a la sede a medianoche). `tests/antenna.test.ts` comprueba que el sector y la banda salen de la geometría, que solo la escena cae en el cruce de las tres antenas, que miles de casos salen válidos y que los casos con antenas se validan en los seis idiomas. Desde la fase 29 va en la **versión 8 del generador**, ya estrenada: `techSet` la reparte por los casos (como mucho dos técnicas nuevas por caso). Los casos de las versiones 1 a 7 salen igual que antes.

```bash
npm run e2e:antenna
```

Esta prueba resuelve la tarea en la interfaz en un caso Detective, uno Leyenda (en el móvil) y uno Inspector en inglés a lo ancho. Comprueba que una distancia o un anillo equivocados no dejan seguir, y que la pista sitúa el móvil del culpable en la escena.

### Zumbido de la red (analista)

Desde la fase 27, en algunos casos generados el analista **data una grabación** del culpable (una nota de voz, un vídeo) por el zumbido de la red eléctrica. La corriente de casa zumba a 50 Hz (Europa) o 60 Hz (América), pero la red nunca va clavada: la frecuencia baila unos miliherzios según el consumo, y la operadora lo apunta minuto a minuto. Cualquier grabación cerca de un enchufe cuela ese zumbido (`src/screens/EnfTask.tsx`):

1. **Zumbido.** La red zumba en la grabación a 50 o 60 Hz: dice la zona (red europea o americana) y qué registro usar.
2. **Enganche.** La curva de frecuencia de la grabación es ese mismo baile; se desliza por el registro de la operadora hasta que encaja (desajuste 0). Solo encaja en un minuto.
3. **Momento.** Ahí empieza la grabación: su hora es la de verdad, entre varias horas marcadas.

En **Novato** y **Detective** la app lee el zumbido y engancha la curva; en **Inspector** y **Leyenda** se hace a mano (la frecuencia y el minuto que encaja, deslizando con − y +). La hora se elige tocando.

La pista 〰️ dice a qué hora se grabó de verdad la grabación del culpable (la hora de la muerte), rompiendo su coartada. El modelo es puro (`src/game/enf.ts`): un registro de la red con relieve, una curva que encaja en un solo minuto (desajuste 0) y señuelos que quedan claramente lejos, para que el enganche sea único. Los textos están en los seis idiomas (`src/game/enfText.ts`) y la tarea sirve también para los casos escritos; desde la fase 30 sale en «Las campanadas» (datar el vídeo del pasillo de atrezo por la frecuencia de la red). `tests/enf.test.ts` comprueba que la curva sale del registro y encaja en un solo minuto, que miles de casos salen válidos en 50 y 60 Hz, y que los casos con el zumbido se validan en los seis idiomas. Desde la fase 29 va en la **versión 8 del generador**, ya estrenada: `techSet` la reparte por los casos (como mucho dos técnicas nuevas por caso). Los casos de las versiones 1 a 7 salen igual que antes.

```bash
npm run e2e:enf
```

Esta prueba resuelve la tarea en la interfaz en un caso Detective, uno Leyenda (en el móvil) y uno Inspector en inglés a lo ancho. Comprueba que un zumbido equivocado no deja seguir, que la curva se desliza hasta encajar (desajuste 0) y que la pista data la grabación del culpable en la hora de la muerte.

### Retrato robot (interrogador)

Desde la fase 28, en algunos casos generados un **testigo vio huir a alguien** y lo describe. El interrogador arma el **montaje** (retrato robot) con la misma cara que dibuja las fichas policiales, así que, bien armado, se parece a la ficha del culpable (`src/screens/CompositeTask.tsx`). Son cuatro rasgos toscos, los que un testigo recuerda de verdad:

1. **Pelo.** Rizado, corto, largo o calvo.
2. **Ojos.** Rasgados, redondos, caídos o entornados.
3. **Nariz.** Recta, ancha, aguileña o respingona.
4. **Un detalle.** Gafas, barba, bigote o sin más señas.

En **Novato** y **Detective** la app apunta junto a cada ranura lo que dijo el testigo (👁️); en **Inspector** y **Leyenda** hay que sacarlo de la declaración y montarlo a mano. El montaje se dibuja en vivo según se eligen los rasgos.

La pista 👤 describe a quien huía (su pelo, ojos, nariz y detalle); en la acusación, esa descripción cuadra con una sola ficha. El retrato **no resuelve** el caso: solo lo hay cuando esos cuatro rasgos distinguen al culpable del resto de sospechosos (si no, el caso sale sin él), así que corrobora sin señalar a dedo. El modelo es puro (`src/game/composite.ts`): la cara base es la del culpable, cada ranura trae sus cuatro opciones y el montaje solo cuadra con una ficha. Los textos están en los seis idiomas (`src/game/compositeText.ts`) y la tarea sirve también para los casos escritos; desde la fase 30 sale en «Fin de fiesta» (el camarero describe a quien bajó de la galería y el montaje solo encaja con un invitado). `tests/composite.test.ts` comprueba que cada rasgo sale de la cara, que el montaje es de ida y vuelta, que solo se arma cuando el culpable es único, y que los casos con retrato se validan en los seis idiomas. Desde la fase 29 va en la **versión 8 del generador**, ya estrenada: `techSet` la reparte por los casos (como mucho dos técnicas nuevas por caso) y solo sale cuando los rasgos distinguen al culpable. Los casos de las versiones 1 a 7 salen igual que antes.

```bash
npm run e2e:composite
```

Esta prueba arma el retrato en la interfaz en un caso Detective (automático), uno Leyenda (a mano, en el móvil) y uno Inspector en inglés a lo ancho. Comprueba que el culpable es el único que encaja en el montaje, que en manual un rasgo equivocado no cuadra, y que la pista describe a quien huía.

### ADN (forense)

Desde la fase 33, cuando hubo **forcejeo** (golpe, arma blanca o estrangulamiento), la víctima pudo arañar a quien la atacó: bajo sus uñas queda piel. En la fase 74 se rehízo sin picos ni números (`src/screens/DnaTask.tsx`):

1. **Las uñas.** Se pasa el bastoncillo por debajo de cada una para recoger la piel.
2. **La placa de luz.** Cada fila es un trozo de ADN (D3S1358, vWA, FGA, TH01…) y la muestra se ve como bandas que brillan.
3. **Las láminas.** Se elige a alguien y se arrastra su lámina, un acetato con marcos, encima de la muestra. Si la piel es suya hay **luz en todos los marcos**; un solo marco a oscuras lo descarta. Solo hay una persona que encaje.

En **Novato** y **Detective** la app pinta los marcos en verde o en rojo y descarta a quien no encaja (4 filas). En **Inspector** y **Leyenda** la muestra es una **mezcla**: salen también las bandas de la víctima (las más brillantes), su lámina va la primera para compararla y los inocentes **casi encajan** (fallan en una sola fila de 5 o 6). El modelo es puro (`src/game/dna.ts`): diez marcadores con sus rangos, brillo por copias y `dnaErrors` exige que encaje una sola persona. Los textos están en los seis idiomas (`src/game/dnaText.ts` y `src/i18n/dnax.ts`) y la tarea sirve también para los casos escritos.

```bash
npm run e2e:dna
```

### Pelos y fibras (criminalista)

También con forcejeo, y cuando el color de pelo es prueba en el caso, el criminalista busca el pelo de quien atacó en la manga de la víctima (`src/screens/FibresTask.tsx`). En la fase 71 se rehízo sin chuletas ni listas:

1. **La cinta.** Se arrastra por la manga y los pelos se le quedan pegados.
2. **El microscopio.** Cada resto se arrastra bajo la lente, de la caña a la raíz. Los de **animal** tienen una escalera por dentro, los **hilos** de la ropa no tienen raíz, los que se cayeron solos la tienen redonda y el **arrancado** trae piel pegada. Se reparten en cuatro bandejas: de la víctima, de un animal, de su ropa y de otra persona.
3. **Los mechones.** El pelo arrancado se ve en media foto y cada muestra en la otra media: cuando parecen un solo pelo, ese es el color.

En **Novato** y **Detective** (4 restos) la app dice qué es cada uno al verle la raíz y lo pone en su bandeja. En **Inspector** y **Leyenda** (6 restos) se reparten a mano, y si uno no va ahí se explica por qué; en Leyenda, además, hay un pelo humano de otra persona que se cayó solo, de trampa, y hay que decir cuál arrancaron. Al usar esta tarea, la escena deja de traer el pelo suelto: la pista del color sale de aquí. El modelo es puro (`src/game/fibres.ts`) y los textos están en los seis idiomas (`src/game/fibresText.ts` y `src/i18n/fibx.ts`).

```bash
npm run e2e:fibres
```

Las dos técnicas van en la **versión 10 del generador**: `techSet` las mete en el mismo reparto que las seis de la fase 29 (con el mismo tope por nivel: una en Novato, dos en Detective e Inspector, tres en Leyenda), pero solo cuando la historia las admite (`techFits`). Los casos de las versiones 1 a 9 salen igual que antes, byte a byte. `tests/dna.test.ts` y `tests/fibres.test.ts` comprueban el modelo, los textos, que solo salen con forcejeo y que los casos con ellas se validan y tienen solución única en los seis idiomas.

### Microscopio de comparación (criminalista)

Desde la fase 34, cuando hubo un **disparo**, el forense saca la bala del cuerpo y el criminalista la compara con **balas de prueba** disparadas en el laboratorio con las armas requisadas a los sospechosos (`src/screens/MicroscopeTask.tsx`). En esos casos el arma no aparece en la escena (se la llevó quien disparó): queda un casquillo del 9 mm.

1. **El tanque.** Se elige un arma requisada: el laboratorio la dispara en un tanque de agua y recupera la bala entera.
2. **Dos medias balas.** A la izquierda, la del cuerpo, con la punta abierta por el impacto; a la derecha, la de prueba. Los **surcos anchos** (cuántos y hacia dónde se inclinan) dicen si es la misma clase de cañón.
3. **Girar.** Se arrastra la bala arriba o abajo (o con las flechas). Con el arma buena, en un solo giro, cada raya sigue al otro lado con su mismo grosor y las dos mitades parecen una sola bala. El anillo de la esquina va pintando lo que ya se ha girado.

En **Novato** y **Detective** la app descarta las armas de otra clase y las que han dado la vuelta entera, y la buena se engancha al pasar cerca. En **Inspector** y **Leyenda** todo es a ojo, la mitad de los inocentes comparten clase con el culpable y la bala del cuerpo viene **aplastada** en un tramo. El modelo es puro (`src/game/microscope.ts`): cinco pistolas de 9 mm, unas sesenta estrías por cañón con tres grosores, y `microErrors` exige que solo un arma y un giro alineen. Los textos están en los seis idiomas (`src/game/microscopeText.ts` y `src/i18n/microx.ts`).

```bash
npm run e2e:microscope
```

### Marcas de herramienta (inspector)

Cuando el culpable **forzó** algo (una puerta, una ventana o un cajón; no en los envenenamientos ni en las caídas), la punta de la herramienta dejó su huella en la madera. El inspector la compara con las herramientas requisadas (`src/screens/ToolmarkTask.tsx`). Desde la fase 72 no hay calibre ni medidas:

1. **La punta.** Se coge una herramienta y se empuja dentro de la marca: no cabe, baila o encaja.
2. **El plomo.** Se arrastra por una plancha de plomo, justo debajo de la marca. Las **mellas** del filo, que se ven en el dibujo, van dejando rayas.
3. **Las rayas.** Con la buena, todas las de la marca siguen en el plomo; basta una que se corte para descartarla.

En **Novato** y **Detective** la app descarta las que bailan y pinta en verde o en rojo las rayas. En **Inspector** y **Leyenda** se compara a ojo, pasando un hilo rojo: la gemela de la misma anchura falla por una sola mella y otra herramienta se queda a un milímetro. El modelo es puro (`src/game/toolmark.ts`) y los textos, con el destornillador, el formón y la palanqueta, están en los seis idiomas (`src/game/toolmarkText.ts` y `src/i18n/toolx.ts`).

```bash
npm run e2e:toolmark
```

Las dos técnicas van en la **versión 11 del generador**, con la misma regla que la 10: entran en el reparto (y en el mismo tope por nivel) solo si la historia las admite. El sorteo de la versión 10 no cambia, así que sus casos salen igual, byte a byte, como los de la 1 a la 9. `tests/microscope.test.ts` y `tests/toolmark.test.ts` comprueban el modelo, los textos, cuándo salen y que los casos con ellas se validan y tienen solución única en los seis idiomas.

### Fotografía forense (criminalista)

Antes de tocar nada, el criminalista hace el **reportaje fotográfico** de la escena, con el protocolo de la policía científica (`src/screens/PhotoTask.tsx`). De cada marcador pedido hacen falta tres fotos:

1. **Plano general** (situación): la habitación entera, desde dentro y con la cámara a la altura de los ojos (1,2–2,3 m).
2. **Plano medio** (relación): la prueba en el centro, con lo que tiene alrededor.
3. **Detalle**: la cámara perpendicular al suelo (como mucho 15° de desvío), la **escala en L** al lado de la prueba y el número del marcador a la vista.

La cámara está en el visor de la escena a tamaño real (`src/ar/sceneViewer.ts`): focal de 24 a 105 mm, foto vertical o apaisada, flash y escala. El visor muestra el encuadre con la altura, la distancia, la inclinación y el tipo de plano, como en el visor de una cámara (`src/ar/finder.ts`). Un **instructor** juzga cada foto en el momento (`judgePhoto` en `src/game/photo.ts`, el mismo en el servidor): si el marcador no sale o queda tapado, si la prueba no está centrada, si el general está hecho agachado o desde fuera, si el detalle está torcido o le falta la escala, o si sale negra (luz apagada y sin flash). Las buenas van al expediente del equipo con su casilla en la lista. Cuando están todas, la tarea se resuelve sola.

Cada foto se guarda como **lo que hizo el fotógrafo**, no como imagen: dónde estaba la cámara, hacia dónde miraba, la focal, el flash y la escala (unos cientos de bytes). Las fotos de los demás se **revelan** en el móvil con la misma escena 3D (`src/ar/darkroom.ts`) y salen como polaroids en el tablón y en la tele, también sin red.

**Con la cámara del móvil** (fase 45C; `src/ar/PhotoLens.tsx`): en un móvil con giroscopio, «📱 Fotografiar con la cámara del móvil (RA)» pone la habitación sobre tu suelo, a tamaño real, encima de la imagen de la cámara. Las paredes y los muebles pegados a ellas desaparecen (se ve tu casa), el suelo solo deja las sombras y una línea amarilla marca dónde acaba la habitación. Para moverse por ella se toca su **plano** (arriba a la derecha): vas andando hasta ese punto, salvo que haya un mueble o el cuerpo (`src/ar/lensPose.ts`). Al mirar al suelo te inclinas hacia delante hasta casi medio metro, como quien se asoma sobre la prueba, y 🧎 te agacha (pero el plano general agachado no vale). La foto lleva la imagen de la cámara detrás de la escena. En horizontal, la barra de la cámara va a la derecha y el plano y el veredicto, a la izquierda.

```bash
npm run e2e:photo
npm run e2e:photo-lens
```

**En qué casos sale.** Es la **versión 12 del generador**: el criminalista hace el reportaje después de buscar en la escena (con los marcadores ya puestos), en la sala de la maqueta del inspector, con su sangre y sus disparos si los hay. Sale desde Detective, salvo en los casos cortos: dos marcadores en Detective y tres en Inspector y Leyenda. Se piden marcadores con sitio alrededor: los que quedan a 15 cm o más del mueble más cercano, por orden, y solo si no llegan, los más despejados de los demás (un marcador metido bajo el sofá no se puede fotografiar de cerca). No da pista (documenta la escena; puntúa como una tarea) y no tira de ninguna secuencia aleatoria, así que el resto del caso sale igual que en la versión 11. En los casos escritos va en *Viento de levante*, *Carnaval*, *Código medianoche*, *Punta Negra*, *Ventisca*, *VHS 1987* y *La hora del Relojero* (con la sangre del suelo de la sala de máquinas). Los textos están en los seis idiomas (`src/game/photoText.ts`).

`tests/photo.test.ts` comprueba el juez (cada problema, por separado), la lista, el reportaje de ejemplo y en qué casos sale (escritos y generados, en los seis idiomas), y `tests/photoLens.test.ts`, cómo se pasa del giroscopio a la habitación, la inclinación al mirar al suelo, la altura de los ojos y dónde se puede estar.

### Las técnicas nuevas en los casos escritos

Desde la fase 22, la hora de la muerte, la informática forense y los documentos también están en los casos escritos difíciles, donde encajan con la historia. Usan los mismos modelos y pantallas que los casos generados, en los seis idiomas:

- ***Cinta VHS, 1987*** (Leyenda): la carta de junio de 1987 en la que Carmen «renunciaba» a Discos Faro es falsa. La firma está calcada del contrato del grupo con el bar del puerto, y la carta se escribió con la Olivetti del local de ensayo.
- ***Carnaval*** (Inspector): la carta del escritorio que deshereda a Íñigo lleva la firma de Rodrigo calcada del acuerdo prenupcial. Los puntos amarillos dicen que salió a las 23:41 de la impresora del vestidor de Victoria.
- ***Código Medianoche*** (Inspector): en la base de datos del móvil de Sofía falta un mensaje. El diario lo guarda: a las 23:52 Nerea la citó en la sala de servidores y le pidió que lo borrara.
- ***La hora del Relojero*** (Relojero 5, Leyenda): el forense calcula la hora de la muerte por el método compuesto (temperatura rectal, nomograma y signos). La ventana va de las 20:55 a las 02:20 y deja dentro las 23:47 del reloj.
- ***Última parada*** (Europa Express 5, Leyenda): el móvil de Dieter ya no se abre con un PIN, sino con el patrón que dejan las manchas de grasa. Son tenues y hay señuelos.
- ***Viento de levante*** (Inspector): en el grupo de la Copa, Sergio manda a las 11:46 una foto del chiringuito «para que se vea dónde está». El EXIF dice que la hizo a las 10:14, justo después del mensaje de Nerea.

`tests/written-techniques.test.ts` comprueba que cada caso tiene sus tareas, con la misma respuesta y los textos traducidos en los seis idiomas, que la ventana de «La hora del Relojero» contiene la hora de la muerte y que en «Viento de levante» solo la foto de Sergio no sirve de coartada.

```bash
npm run e2e:written
```

Esta prueba resuelve las tareas nuevas de los seis casos en la interfaz, con los mismos solucionadores que los casos generados. Las tareas previas se resuelven por la API. «Última parada» se juega en inglés y «Viento de levante», en alemán, para ver que los textos traducidos llegan a la tarea y a sus pistas.

Desde la fase 35 el ADN, las fibras, el microscopio de comparación y las marcas de herramienta salen en los cuatro capítulos de [«La Santa Compaña»](#campañas-especiales-de-temporada). La misma prueba los resuelve en español, inglés, alemán y francés, y `e2e/adapted.mjs` comprueba que pasan de cálculo a mano a automático (y al revés) cuando el equipo se atasca o va sobrado. Los datos de estas pruebas (marcadores y alelos, colores y raíces, estrías, muescas) no pasan por los diccionarios del caso: son datos, y la pantalla los nombra en cada idioma. Solo se traducen el enunciado, las pistas y la conclusión.

### Realismo visual

Las pantallas de las tareas imitan el instrumento o el papel de verdad: la carcasa de los aparatos, el papel milimetrado del cromatógrafo y del zumbido de la red, la pared de yeso con los orificios, la huella latente levantada con polvo y cinta, las fichas decadactilares entintadas, la cámara de seguridad con su ruido y su viñeta, la mesa de autopsias de acero, la tira del polígrafo en los interrogatorios, el papel con grano de los documentos, la tinta de bolígrafo y la de la cinta de la máquina de escribir, la pantalla del móvil con grasa y rayas, el visor forense de la base de datos, las fotos del móvil con grano y la regla de cartulina del cifrado.

La fase 36 repasó con el mismo criterio todo lo demás, desde la fase 1:

- **Papeles oficiales.** El parte y el informe final llevan el membrete del cuerpo que instruye el caso (Policía Nacional por defecto; Guardia Civil, Mossos d'Esquadra, la policía de Barcelona en 1929 o la de cada país en «Europa Express», según dónde pasa), el número de diligencias, el sello de tinta y la firma del instructor (`src/game/agency.ts`, `src/ui/Official.tsx`). El emblema es genérico: no copia el de ningún cuerpo real.
- **Fotos.** Los sospechosos salen con foto de carné (fondo claro), la víctima con una foto de pared y solo el culpable ya detenido con la reseña policial de la regla de alturas.
- **El tablón.** Cada pista va en el papel de quien la sacó: ficha de archivo, hoja impresa del analista, informe del laboratorio con su franja, etiqueta de cartón del criminalista, hoja de libreta del interrogador y el pósit del inspector. La chincheta lleva el color del jugador.
- **Sin silueta de tiza**, que la policía no dibuja: en la maqueta hay un testigo métrico en L junto al cuerpo y en la lente RA el cuerpo está tapado con una sábana.
- **Las tarjetas impresas** son etiquetas de bolsa de pruebas: precinto rojo «INDICIO · NO ABRIR» y casillas de la cadena de custodia (quién la recogió y a qué hora).
- **El carné profesional** del detective en Logros: tarjeta de plástico con fondo de seguridad (ondas y roseta de torno), foto con sello holográfico, categoría, número y firma. En el expediente, la foto va sujeta con un clip.
- **El interrogatorio** se ve en la sala (con la grabación en marcha y la hora al segundo; también en la tele) y lo dicho queda en la transcripción de la declaración, a máquina, con el contador de la grabación. Los chats de los móviles siguen en burbujas, porque así se ven de verdad.

Es solo presentación: los casos, las pistas y las respuestas no cambian. La regla es que el realismo nunca esconde ni se inventa una pista. La regla de alturas de la cámara y los defectos de la máquina de escribir siguen nítidos, y la piel del cadáver lleva una textura neutra para que no se confunda con un hematoma.

Para comparar antes y después, `node e2e/shots-tasks.mjs` hace capturas de cada tipo de tarea (`SET`, `LABEL`, `OUT`, `MAXSEED`; con `LIT=1`, la escena se ve con la luz UV y las pruebas encontradas) y `SHOTS=fig` en las pruebas e2e guarda solo la figura clave de cada paso.

## Tarjetas impresas

Es opcional: al abrir la sala, cualquiera puede activar **«Partida con tarjetas impresas»**. Entonces las pruebas de la escena no se buscan en la pantalla, sino en papel:

1. **Imprimir tarjetas** abre una hoja A4 con una tarjeta por prueba y dos de despiste, cada una con un número y un código QR, en forma de etiqueta de bolsa de pruebas (precinto y casillas de la cadena de custodia). No llevan nada que destripe el caso, así que da igual quién las recorte y las esconda por la habitación. Las tarjetas son del caso, no de la sala: sirven para volver a jugarlo.
2. El criminalista toca **Escanear tarjetas** y apunta el móvil a cada tarjeta que encuentra. La prueba aparece **pegada encima de la tarjeta, en perspectiva**, y la sigue al moverla. Si es de despiste, pone «Aquí no hay nada»; si es de otro caso, lo dice.
3. **Sin impresora**, la hoja se puede abrir en la tele, un portátil u otro móvil (trae un QR para abrirla) y escanear las tarjetas desde la pantalla. Si la cámara falla, «Jugar esta escena sin tarjetas» vuelve a la escena de siempre. La última ayuda dice en qué tarjetas están las pruebas que faltan.

**Objetos 3D sobre la tarjeta.** Encima de cada tarjeta aparece además una peana de la que sube un haz de luz, con la prueba flotando arriba en una insignia que siempre mira al móvil (se lee desde cualquier ángulo) y el cono amarillo numerado de la policía científica. No es un dibujo plano: al rodear la tarjeta con el móvil, la peana, el haz y el cono se ven desde otro lado. El color del aro dice qué es: amarillo, prueba; verde, ya encontrada; gris, despiste u otra escena; rojo, otro caso; violeta, rastro que solo se ve con luz UV.

Por dentro (`src/ar/CardScanner.tsx`, `src/game/cards.ts`): la cámara trasera se lee unas 14 veces por segundo con **jsQR** (unos 130 KB, solo se descarga al abrir el lector) sobre un fotograma reducido. Con las cuatro esquinas del QR se calcula una homografía (`src/ar/homography.ts`) que se aplica como `matrix3d` de CSS a la capa con la prueba. Funciona en el Safari del iPhone y sin conexión.

Para el objeto 3D, `src/ar/pose.ts` saca la posición y la orientación de la tarjeta de esa misma homografía (K⁻¹·H = λ·[r1 r2 t], con una focal estimada de la cámara del móvil) y `src/ar/card3d.ts` dibuja la escena con three.js sobre un lienzo transparente, con una cámara del mismo campo de visión. Si el navegador no tiene WebGL, queda la capa plana de siempre. Las pruebas de `tests/pose.test.ts` comprueban que la pose recupera la orientación y que las esquinas reproyectadas caen donde estaban.

```bash
CASES=all CARDS=1 npm run e2e
```

`CARDS=1` juega los casos con tarjetas: una cámara simulada enseña cada tarjeta (algo girada y moviéndose), primero una de despiste y, en los casos con dos escenas, una de la otra escena. Comprueba también la hoja para imprimir.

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

```bash
npm run audit
```

```bash
npm run e2e:reload
```

`npm run e2e:reload` deja a medias un interrogatorio y una autopsia, cambia de pestaña, recarga y comprueba que todo sigue igual.

```bash
npm run e2e:notes
```

```bash
npm run e2e:audio
```

`npm run e2e:audio` emula lo que importa de un iPhone (sesión de audio, sin `navigator.vibrate`, un audio que se queda «interrupted») y comprueba que suena con el interruptor de silencio, que vibra, que pone el ambiente del caso y que se recupera.

```bash
npm run build && npx vite preview --host 127.0.0.1 --port 4173
```

```bash
npm run e2e:offline
```

`npm run e2e:offline` (con la versión compilada) guarda la app, corta la red, recarga, juega un caso en el móvil y comprueba que sigue tras recargar sin red.

```bash
CASES=all E2E_LANG=de npm run e2e
```

```bash
AUDIT_LANG=de npm run audit
```

`CASES=all` juega de principio a fin los casos escritos a mano (o solo los que se listen, `CASES=carnaval,ventisca`), y `E2E_LANG` lo hace en otro idioma, con los botones de ese idioma. `AUDIT_LANG` pasa la auditoría de pantallas en otro idioma: el alemán, con sus palabras largas, es el que más desborda.

`npm run e2e:notes` prueba la herramienta «Notas» con dos móviles y la tele: que el botón no salga en la portada ni en la sala de espera y sea redondo, bloc general y de sala tras recargar, notas del equipo, globo de nuevas, borrar las propias y arrastrar el botón.

`npm run e2e:autopsy` prueba la autopsia en 3D en el móvil y en la tele: ir a cada zona, la vuelta al cuerpo cuando la herida está en la espalda, marcar y soltar, el escáner con sus tres capas, y que sin WebGL salga el dibujo y se pueda resolver igual. Con `SHOTS=1` guarda capturas.

`npm run e2e:cast` prueba «Enviar a la tele» con una tele y dos móviles: el interrogatorio en directo con una pregunta sugerida desde el otro móvil (y que desaparece al hacerla), la cámara que solo se ve en la tele con el móvil de mando, la autopsia enviada y quitada a mano, el careo que suena en la tele y se vuelve a poner, y que sin tele todo sigue en el móvil. También la música: con tele suena solo en la tele; sin tele, solo en el primer móvil, que la calla con 🎷. Con `SHOTS=1` guarda capturas en `e2e/shots/tv2/`.

`npm run e2e:recon` prueba la reconstrucción 3D en «Carnaval» (`CASE=` cambia el caso): tres jugadores lo resuelven por la API y acusan a la culpable. En la tele, la reconstrucción se carga detrás del título y la historia llega sin atascarse; se pinta la habitación entera, dura lo que la historia y el subtítulo queda abajo, por encima de la banda negra. La flecha derecha sigue con la misma reconstrucción, el número de cada prueba no tapa ni el subtítulo ni las fichas, y en la rueda de reconocimiento ya no hay 3D (y se libera). En el móvil, el cartel no carga nada hasta tocarlo; luego se reproduce y «Otra vez» la vuelve a empezar. En la ficha del caso, el archivo también la trae. Con `SHOTS=1` guarda capturas en `e2e/shots/recon/`.

`npm run e2e:tvsync` mira una partida por la tele con las grabaciones de verdad (`CASE=` cambia el caso; tarda algo más de un minuto, porque la voz va a su ritmo) y apunta cuándo sale cada texto y cuándo empieza y acaba su voz. Comprueba que la voz nunca sale antes que su texto, que no pasa de párrafo antes que la imagen y que el golpe de la reconstrucción 3D cae cuando se cuenta.

`npm run e2e:headlines` abre la tele a media partida en inglés, francés, portugués, italiano y alemán (un caso distinto en cada uno) y comprueba que cada nota del corcho lleva el titular escrito en ese idioma.

`npm run e2e:names` busca nombres cortados en las fichas de la tele, en los casos con más sospechosos y nombres más largos, apaisada y de pie, al principio, a media partida y al final.

`npm run e2e:report` prueba el final con tres jugadores en «El último brindis»: fallan un código, piden una pista, atan el señuelo a un inocente y lo acusan antes de dar con la culpable. En la tele salen dos o tres pistas clave (enteras y sin salirse), la reconstrucción y las puntuaciones, sin informe de por medio; al pedirlo, «dónde os equivocasteis» con la prueba que lo dejaba libre y el señuelo, y un premio distinto para cada uno. En el móvil, a la vista solo las pistas clave y, plegado, el informe con los 22 pasos; en la ficha del caso, el informe guardado. Con `SHOTS=1` guarda capturas en `e2e/shots/report/` (la partida, que el robot juega en segundos, se estira a unos 38 minutos).

`npm run e2e:scene` prueba el sonido 3D en «El Belenista II» (lluvia, reloj, estufa y grifo) y en «El último brindis» (gente y tráfico): que se descargue y suene lo que dice el plan, que el segundero avance con los tics, que al girar la maqueta cambie el equilibrio entre los oídos, que no sature, que a tamaño real se oigan los pasos propios al cruzar la habitación y que al cerrar se calle; y, en la lente RA, con cámara y giroscopio simulados, que la lluvia de la ventana pase de un oído al otro al girar el móvil. Lo que suena se graba conectando un registrador a la salida de Web Audio. Con `SHOTS=1` guarda fotos del reloj y la estufa en `e2e/shots/scene/`, y con `REC=1` grabaciones en estéreo (WAV) de la maqueta girando, de una vuelta dentro de la habitación y de la lente; `CASES=belenista-2` o `CASES=lente` prueba solo una parte.

`npm run e2e:twists` prueba los giros con «La cinta de 1987» (una tele y un móvil, en dos partidas a la vez: las pruebas y las dos llamadas) y «Ventisca en el refugio» (un móvil sin tele): cada giro sale en la tele con su sello, nada se sale ni se corta, el móvil vibra y enseña la tarjeta, la nota se queda en el corcho, la escena se vuelve a ver desde el tablón y el informe los cuenta. Comprueba también que un caso fácil no tiene ninguno y que al abrir la tele a mitad de partida no se repiten.

`npm run e2e:recreate` prueba la recreación con dos móviles y una tele en «La hora del Relojero» (`CASE=` y `D=` para otro caso, también una semilla generada; `L=` idioma): piezas cerradas, cada una de su rol, una mal a propósito que la tele y el móvil dicen con qué prueba choca, y al corregirla el sello y el «cómo» demostrado.

### Conseguir los papeles
Los documentos de Archivo (y las cartas y libretas de Análisis) hay que conseguirlos antes de leerlos: buscar la carpeta en el **archivador**, abrir el **sobre** con el abrecartas, juntar los **trozos** o quitar el **polvo** con el dedo. Se reparte solo dentro de cada caso para no repetir (`unwrapOf` en `src/game/unwrap.ts`), también en los generados; el tutorial queda como estaba. No cambia el documento ni la solución, y al recargar no se repite. Todo se puede hacer con el teclado. Componentes en `src/ui/Unwrap.tsx`, textos en `src/i18n/unwrap.ts`. `npm run e2e:unwrap` lo prueba (`CASES=id,semilla`, `L=`, `VW=`, `VH=`).

### Prueba y manual
Algunas pruebas llegan cerradas: un **maletín con signos**, una **muestra sin revelar** (reactivos) o una **caja con alarma** (cables). Quien lleva la tarea ve el aparato y otra persona recibe en su móvil el aviso y la página del manual, así que hay que hablar. Hay una prueba cerrada en los casos de nivel 1 y 2, y dos en los de nivel 3 y 4 (si hay tareas de dos tipos). Sale del id del caso (`src/game/duo.ts`), también en los generados; el tutorial y las partidas empezadas antes no tienen ninguna. Las reglas cambian en cada caso. Un fallo cuesta como cualquier error y rearma el aparato de otra forma, con el mismo manual. Se puede forzar sin el manual (cuesta como dos fallos), y si solo queda una persona ve el manual debajo. El manual lo tiene siempre alguien que no lleva la tarea (`duoReader`), aunque cambien los roles. Estado en `RoomState.duo`, acción `duo` en `server/game.ts`, componentes en `src/ui/Duo.tsx`, textos en `src/i18n/duo.ts`. El servidor no exige haberla abierto para aceptar la solución.
`npm run e2e:duo` lo prueba con dos móviles (`CASES=id,semilla-nivel`, `L=`, `VW=`, `VH=`). Las demás pruebas de `e2e/` van con esto apagado (`e2e/browser.mjs` pone `mc:duo=0`).

### El informe con huecos
Antes de acusar, el equipo rellena en Acusar el informe del caso: a quién se acusa, cómo murió, el motivo, la prueba que señala a esa persona y qué deja fuera a cada sospechoso (una fila siempre se queda en «Nada: sigue bajo sospecha»). Lo rellena cualquiera desde su móvil, con el nombre de quien puso cada cosa. Al presentarlo, el juego solo dice **«Dos fallos o menos»** o **«Más de dos fallos»**: ni cuántos ni cuáles. Se puede presentar tres veces, y una más por cada acusación fallida. No es obligatorio: si no se ha presentado, al acusar se avisa.
Se abre cuando están resueltas las tareas que dan esas pruebas (`formNeeds`). Todo sale del caso (`src/game/form.ts`, con los datos de `src/game/reportData.ts`), también en los generados; el tutorial no lo tiene. Si varias pruebas sirven para un hueco, valen todas. Las pruebas privadas no se piden. Con el crimen recreado, el «cómo» ya viene puesto. La acusación sale rellena con lo del informe y, al terminar, se ve la hoja corregida, con 25 puntos por cada hueco bien puesto (solo si se presentó). Estado en `RoomState.form`, acción `form` en `server/game.ts`, componentes en `src/ui/CaseForm.tsx` (también la lectura en la tele), textos en `src/i18n/form.ts`.
`npm run e2e:form` lo prueba con dos móviles y una tele (`CASE=id` o `semilla-nivel`, `L=`, `VW=`, `VH=`, `TV=0`).

### La acusación equivocada
Cuando se acusa a quien no fue, la tele lo cuenta como una escena (`src/screens/TvWrong.tsx`): la **sala de interrogatorios** («lo niega todo; y esta vez, dice la verdad»), la **prueba que le exculpa** y el **periódico de la mañana** con el error en portada y la acusación que queda. La prueba depende de lo que lleve el equipo (`alibiOf` en `src/game/report.ts`): si ya estaba en el tablón, sale; si es privada, dice quién la guarda; si falta, qué rol la tiene pendiente. En el móvil, en Acusar, queda su ficha con el sello «En libertad» y la misma prueba (`src/ui/Freed.tsx`). Los textos, en `src/i18n/wrongx.ts`.

`npm run e2e:wrong` lo prueba con una tele y un móvil (`CASES=caso:end|start|mid`, `TV=1920x1080`, `L=` idioma).

`npm run e2e:tv3` prueba la Tele 3 con una tele y dos móviles: la apertura (título, parte, víctima, sospechosos y equipo; se salta y no se repite al recargar), la votación secreta (el voto de cada uno no se ve en los demás móviles hasta abrir los sobres, se puede cambiar y los sobres se abren solos con todos los votos), la votación en equipo elegida en Ajustes (los votos se ven en directo y se termina antes con «Dar el resultado ya»), la reconstrucción con el sello sobre el culpable, las puntuaciones sin desbordes en la tele y el cartel de 1080×1620 en la tele y en el móvil. Con `SHOTS=1` guarda capturas (y el cartel) en `e2e/shots/tv3/`.

`npm run e2e:music` prueba la música en una tele: que descargue y toque una pieza tranquila con su volumen (en un capítulo de campaña, su tema; `CASE=relojero-2` cambia el caso), que al acabar venga un silencio y otra distinta (ya descargada), que con medio caso resuelto la siguiente sea movida, que la votación entre al momento con «Veredicto» y al cerrarla vuelva el silencio, y que se quite y se ponga desde la tele. En un móvil, que los efectos grabados se descarguen con el primer toque y suenen con la pista de otro jugador, la acusación equivocada y el caso resuelto.

`npm run e2e:deathtime` prueba la hora de la muerte en un caso Inspector y en dos Leyenda (véase [Hora de la muerte](#hora-de-la-muerte-método-compuesto)).

`npm run e2e:digital` prueba el patrón, los mensajes borrados y las fotos en un caso Inspector y en dos Leyenda (véase [Informática forense](#informática-forense-analista)).

`npm run e2e:documents` prueba la firma calcada, los puntos de impresora, la máquina de escribir y el registro retocado en dos casos Inspector y dos Leyenda (véase [Documentos](#documentos-archivista)).

`npm run e2e:written` prueba las técnicas nuevas en los seis casos escritos difíciles (véase [Las técnicas nuevas en los casos escritos](#las-técnicas-nuevas-en-los-casos-escritos)).

`npm run e2e:insects` prueba la tarea de insectos en tres casos generados v8 con el cuerpo escondido: Detective, Leyenda con pupas e Inspector en inglés (véase [Insectos del cadáver](#insectos-del-cadáver-forense)).

`npm run e2e:tox` prueba la tarea de toxicología en tres casos generados v8 con la víctima sedada: Detective, Leyenda e Inspector en inglés (véase [Análisis toxicológico](#análisis-toxicológico-forense)).

`npm run e2e:shoe` prueba la tarea de huella de calzado en tres casos generados v8 con huella: Detective, Leyenda e Inspector en inglés (véase [Huellas de calzado](#huellas-de-calzado-criminalista)).

`npm run e2e:antenna` prueba la tarea de antenas de telefonía en tres casos generados v8 con la conexión del móvil: Detective (alcance automático), Leyenda (cálculo manual) e Inspector en inglés (cálculo manual) (véase [Antenas de telefonía](#antenas-de-telefonía-analista)).

`npm run e2e:enf` prueba la tarea del zumbido de la red en tres casos generados v8 con la grabación del culpable: Detective (enganche automático), Leyenda (enganche manual) e Inspector en inglés (enganche manual) (véase [Zumbido de la red](#zumbido-de-la-red-analista)).

`npm run e2e:remote` juega a distancia con tres móviles: sala con invitación y enlace de llamada, la guía que pasa una pista 🔒 y la bandeja que abre el candado con ella, pedir un dato y pasarlo desde la petición, mención y mensaje privado en la radio, walkie-talkie con el micrófono falso de Chromium (y cancelar arrastrando), el mensaje de voz que se escucha en otro móvil, interrogatorio seguido desde casa con sugerencias, «Mirad esto» en el móvil y en la tele, cambiar de modo a mitad de partida, recargar y la pantalla estrecha.

`npm run e2e:composite` arma el retrato robot en tres casos generados v8 con testigo: Detective (automático), Leyenda (a mano) e Inspector en inglés (a mano) (véase [Retrato robot](#retrato-robot-interrogador)).

`npm run e2e:dna` prueba la tarea de ADN en cuatro casos generados v10 con arañazo: pasa el bastoncillo por las cuatro uñas, arrastra la lámina de la víctima (en la mezcla), la de alguien que casi encaja y la buena, y comprueba los marcos con y sin luz; en Detective y Leyenda entrega antes la equivocada, que resta (véase [ADN](#adn-forense)).

`npm run e2e:fibres` prueba la tarea de pelos y fibras en cuatro casos generados v10: pasa la cinta con el ratón hasta llevarse todos los restos, arrastra cada uno hasta verle la raíz, lo pone en su bandeja (y prueba una equivocada), descarta la trampa de Leyenda y compara los mechones, con un color equivocado antes de acertar (véase [Pelos y fibras](#pelos-y-fibras-criminalista)).

`npm run e2e:microscope` prueba el microscopio en cuatro casos generados v11 con disparo: dispara las armas en el tanque, arrastra para girar la bala y la afina con las flechas hasta que las rayas siguen; en Detective y Leyenda entrega antes un arma de la misma clase, que resta (véase [Microscopio de comparación](#microscopio-de-comparación-criminalista)).

`npm run e2e:toolmark` prueba las marcas de herramienta en cuatro casos generados v11: empuja cada punta en la marca (no cabe, baila o encaja), raya el plomo con las que encajan y, en Detective y Leyenda, entrega antes la gemela de la misma anchura (véase [Marcas de herramienta](#marcas-de-herramienta-inspector)).

`npm run e2e:academy` prueba la Academia (arranca su propio servidor):
- recorre las lecciones de los diez cursos (Forense, Criminalista y Analista digital), cada paso con su figura y el ejemplo resuelto;
- en la práctica pide las pistas hasta la solución, cambia de ejercicio y resuelve uno a mano y otro con «La app calcula»;
- suspende un examen con un fallo;
- aprueba el examen de cada curso con los mismos solucionadores que las partidas y comprueba que el diploma se guarda una sola vez;
- abre la pared de diplomas del Expediente (todos colgados, uno abierto entero, el botón a la Academia) y el distintivo 🎓 junto al nombre en el equipo de una partida;
- repasa las lecciones y las cinco pestañas en alemán, que no se salgan de la pantalla.

`npm run e2e:genvoices` prueba las voces de Azure de los casos generados con un Azure de mentira (arranca su propio servidor de desarrollo): al entrar en la sala se descargan las tandas, el sospechoso contesta con su voz grabada, Azure solo recibe frases del caso, un segundo móvil no vuelve a grabar nada y Ajustes dice cuántos casos quedan. `npm run e2e:voices` prueba las voces grabadas: en Ajustes, «Voces realistas» activadas y la prueba de voz con la grabación del narrador (y con la voz del aparato al quitarlas); en una partida del tutorial, el paquete del caso se descarga al entrar y el sospechoso contesta en el interrogatorio con su grabación; una frase sin grabar la dice el aparato. `npm run e2e` (partida completa) comprueba la voz del aparato con las voces realistas quitadas.

`npm run e2e:levels` prueba el nivel adaptado con una cuenta de rango Leyenda: la tarjeta de la campaña y la ficha del capítulo con el nivel que le toca, la sala de espera cambiando en directo cuando entra una Cadete, el nivel fijado al empezar en el parte y «Como está escrito» en Ajustes.

`npm run e2e:live` prueba el ajuste en directo: «Que la app haga las cuentas» en la hora de la muerte de «Relojero 5» (tras dos errores, pasa a automático y se resuelve así) y un equipo atascado en «Relojero 4» (aviso en el móvil y en la tele; la balística bloqueada pasa a automático).

`npm run e2e:adapted` resuelve en el navegador cada técnica con cálculo de los capítulos en sus dos modos: como está escrita y en el otro modo por el camino de una partida de verdad (Cadetes que bajan el capítulo, Leyendas que lo suben o un equipo atascado en los capítulos de Leyenda).

`npm run e2e:dossier` prueba el expediente: dos partidas de verdad (una resuelta y otra perdida) entran en el expediente con su experiencia y su rango, el avatar hecho en el editor sobrevive a una recarga, la hoja enseña récords, especialidades, roles y el caso pendiente, la ficha para compartir mide 1080 × 1350 y «Reintentar» abre el caso perdido.

`npm run e2e:tutorial` juega el tutorial con dos móviles y una tele siguiendo la tarjeta: la tarea señalada y el cambio de rol al abrirla, decir en voz alta el precinto y la fecha de nacimiento (con el nombre de quien los necesita), pedir el código, esperar lo bloqueado, al tablón y a acusar; que la tarjeta vuelva a la vista al cambiar el paso, que los consejos salgan una vez y no vuelvan al recargar, los consejos de la tele (y que quepan en la cinta), sin desbordes a 320 px, y que un caso normal no lleve guía. Con `SHOTS=1` guarda capturas en `e2e/shots/`.

`npm run e2e:tv` prueba la tele: que el escenario quepa a 720p, 1080p y 4K sin salirse, el título entero en la sala de espera, el panel «Quién hace qué», la pista nueva en grande y legible, un hilo tendido y cortado desde el móvil, el tablón con muchas pistas (todas a la vez, sin páginas, la última en grande, sin notas montadas ni texto que se salga, a 720p, 1080p y 960×540), el mando a distancia, la ayuda para conectar, `/tv` con el código y el modo ligero en una Smart TV. La Smart TV entra sin iniciar sesión (también con un enlace de sala), ofrece volver a su sala y «No es una tele» lo deshace; un portátil usa «Esta pantalla es la tele». También prueba un iPad: la pregunta tablón o jugador, el **tablón por páginas** (una pestaña por página, pocas pistas por página y más grandes, que pase sola, que se deslice con toques de verdad hacia los dos lados y no con un gesto vertical, que el hilo salga de la chincheta y la página del equipo), en un ordenador con Av Pág y arrastrando con el ratón, y el tablón de una sola página de pie y tumbado sin salirse, que se recuerde la elección y que se pueda cambiar en los dos sentidos (y que un móvil no pregunte).

`npm run audit` recorre todas las pantallas (incluidas las hojas de cada tipo de tarea y la tele) en iPhone SE, iPhone 15, iPhone Pro Max, en horizontal y en un portátil (1366×768). Busca desbordes, botones de menos de 40 px, errores de consola y fallos de accesibilidad (axe, WCAG 2 AA), y deja capturas e informe en `e2e/shots/audit/`. `VIEWPORTS=se,land` limita los tamaños.

`npm run audit:scenes` completa la anterior con las pantallas que llegan durante la partida: el paseo hasta la escena, los papeles del archivo, cada tipo de tarea antes y después de resolverla, «Recrear el crimen», la ficha de quien queda en libertad y, en la tele, la llegada, el interrogatorio y el final. `VIEWPORTS` y `PARTS` eligen tamaños y partes, `KINDS` limita las tareas y `AUDIT_LANG` cambia el idioma.

`npm test` comprueba los casos y el servidor: que todo caso sea resoluble y tenga un único culpable posible, y una partida completa jugada por la API (con ayudas, errores y puntuación). `npm run e2e` juega con dos móviles y una tele emulados el tutorial, un caso pedido al generador (nivel y duración) y un caso Leyenda con todos los minijuegos; también descarta un caso generado. El resolutor es genérico: lee los datos del caso con Vite, así que vale para cualquier caso. Necesita `npm run dev` en marcha y Playwright.

## Fotos de portada (fase 82)

Cada caso enseña su lugar: una copia sujeta con un clip en la lista, y la foto grande en su ficha, en la sala de espera, al unirse y de fondo en la tele. Son capturas del mismo 3D del juego, sin víctima, sin pruebas y sin la placa del número (puede ser una clave).

- `npm run covers [id…]` las saca (`tools/covers/shoot.mjs`, con `/dev/gallery?cover=…`): los 39 casos escritos y las variantes de los 8 escenarios del generador, así que los casos que se generen también tienen foto. Dos tamaños en `public/covers/`; en total, unos 3 MB que se bajan según se ven.
- Al añadir un caso: apuntar su id en `AT` (desde dónde se mira) y lanzar la orden. Sin foto, se queda el icono (`tests/covers.test.ts` avisa).

## Abrir rápido (fase 81)

La app baja por partes: el arranque, la pantalla que pide la dirección (portada, sala o tele), un idioma y el caso que se juega. El resto llega en segundo plano, con la portada ya en pantalla.

- **Portada de carga:** va dentro de `index.html` (huella, título y luces) y se ve antes de que baje nada. `firstPaintPlugin` (`vite.config.mts`) pone la hoja de estilos detrás y adelanta la descarga de la pantalla que toca.
- **Regla:** nada de `src/` puede importar `game/catalog` ni `i18n/strings` (lo comprueba `tests/case-files.test.ts`): arrastrarían los 39 casos y los seis idiomas.
- **Al tocar el título, el lema, el sitio o el nivel de un caso:** `npm run cards`. Si se olvida, falla la misma prueba.
- **Versión nueva con la app abierta:** si un archivo de la versión anterior ya no está, la app se recarga sola una vez; la partida sigue donde estaba.

Medido con un móvil lento (procesador ×4 más lento), primera visita:

| | Antes | Ahora |
| --- | --- | --- |
| 4G floja: se ve algo | 7,9 s | 0,3 s |
| 4G floja: se puede tocar | 7,9 s | 3,4 s |
| 4G normal: se puede tocar | 2,5 s | 1,1 s |
| Descarga hasta poder tocar | 1.303 KB | 502 KB |

## Despliegue en Vercel

Vercel no admite servidores de WebSockets permanentes, así que el servidor del juego son dos **funciones de Vercel** (`api/game.ts` para las salas y `api/account.ts` para las cuentas). El estado de cada sala se guarda en **Upstash Redis**, y los móviles se sincronizan consultando cada 1,5 s.

1. Importa el repositorio en [vercel.com/new](https://vercel.com/new). Detecta Vite solo (también está en `vercel.json`).
2. En el proyecto: **Storage → Create Database → Upstash for Redis** (plan gratuito) y conéctala al proyecto. Vercel añade solas las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN`; también valen `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`.
3. **Redeploy** para que la función lea las variables.
4. Comprueba **Ajustes → Servidor** en la app: debe decir «Conectado a la base de datos».

**Sin Redis, en Vercel se pierde todo al recargar**: cada recarga puede caer en otra instancia de la función, con su propia memoria, y la sala o la cuenta «desaparecen». Por eso, si la app detecta que está en Vercel sin base de datos, muestra un aviso rojo en la portada y en la pantalla de acceso, y no deja crear cuentas (se perderían). En local (`npm run dev`) la memoria basta para probar.

### Cuentas

Al abrir la app se pide **crear una cuenta o entrar** (nombre de detective y contraseña). La cuenta guarda en Redis las chapas, el expediente, los casos generados (y los descartados), el perfil (con el retrato) y la partida en curso, y cada móvil se sincroniza solo: al abrir la app, tras cada cambio y al volver a primer plano. Las dos copias se **fusionan** (no se pisan), así que se puede jugar desde varios móviles. La cuenta también fija el identificador de jugador: al recargar o cambiar de móvil vuelves a la sala con tus mismos roles.

- Contraseñas con PBKDF2-SHA256 (120.000 iteraciones) y sal propia; sesiones de 180 días; 10 intentos fallidos bloquean el inicio de sesión 15 minutos.
- «Jugar sin cuenta» sigue disponible (el progreso queda solo en ese navegador). La pantalla compartida de la tele no pide cuenta.
- Cerrar sesión deja el móvil limpio para otra persona; el progreso sigue en la cuenta.

**Consumo:** cada móvil abierto hace una lectura de Redis cada 1,5 s mientras la pestaña está visible (≈ 2.400 por hora y jugador). Con 6 móviles y una tele son unas 17.000 por hora de partida; revisa los límites de tu plan de Upstash.

## Traducciones

Los casos escritos a mano se escriben en español. Cada traducción es un diccionario por caso e idioma (`src/game/cases/i18n/<idioma>/<caso>.ts`) que asocia la huella de cada texto español (un hash corto) con su traducción. Al cargar un caso, `localizeCase` recorre el caso español y cambia cada texto por el suyo; los identificadores, respuestas y nombres propios no se tocan. Los mensajes cifrados se vuelven a cifrar a partir del texto traducido, con el mismo desplazamiento (en alemán, las diéresis van como ae/oe/ue).

Cada móvil descarga solo el diccionario de su idioma, al abrir la app o al cambiar de idioma. Sin conexión, el modo offline ya los tiene guardados.

Si se cambia un texto español, su hash cambia y `npm test` falla y dice qué texto falta por traducir. Para sacar los textos de un caso:

```bash
EXTRACT=carnaval OUT=/tmp/i18n npx vitest run tests/i18n-extract.test.ts
```

Las pruebas exigen además que cada diccionario no tenga huecos ni sobrantes, que el caso traducido siga siendo resoluble y que los trece casos se puedan jugar en los seis idiomas.

## Estructura

```
api/game.ts              Función de Vercel (solo delega en server/)
server/handler.ts        HTTP: GET sondeo, POST acciones
server/game.ts           Lógica pura de la sala (roles, tareas, acusación)
server/store.ts          Upstash Redis por REST con compare-and-set, o memoria
src/game/types.ts        Tipos compartidos cliente/servidor
src/game/engine.ts       Estado de tareas, pistas, ayudas, cronología, validación de casos
src/game/score.ts        Puntuación por rol y distinciones
src/game/cases/          Casos escritos a mano (tutorial, fases 5 y 6, campañas: relojero, europa y barcelona 1…5, belenista1…4, cupido1…3)
src/game/campaign.ts     Campañas y temporadas: capítulos abiertos, siguiente capítulo, cuenta atrás y medallas
src/game/adapt.ts        Campañas adaptativas: nivel del equipo, cálculos, señuelos, ayudas, tiempo y ajuste en directo
src/lib/today.ts         La fecha de hoy (en desarrollo se puede fingir otra)
  i18n/<idioma>/         Diccionarios de traducción de cada caso
src/game/i18n.ts         Traducción de casos: huellas de texto y localizeCase
src/game/caseBook.ts     Registro de casos (vacío: cada uno se apunta al cargarse) y casos generados
src/game/catalog.ts      Los 39 casos y los seis idiomas de golpe: servidor, pruebas y desarrollo (la app no lo importa)
src/game/cases/cards/    Ficha de portada de cada caso por idioma (se genera con npm run cards)
src/lib/caseDicts.ts     Carga del idioma elegido (interfaz, titulares, textos del generador)
src/lib/caseFiles.ts     Carga de cada caso cuando hace falta (ensureCase) y su ficha mientras tanto (cardCase)
src/ui/Cover.tsx         Fotos de portada de los casos
src/screens/index.ts     Las pantallas, cada una en su descarga, y la recarga si hay versión nueva
src/game/gen/            Generador de casos con semilla
  skeleton.ts            Lógica neutra: culpable único, coartadas, pruebas por rol
  render.ts              Esqueleto → caso jugable
  text/{es,en,fr,pt,it,de}.ts  Textos y gramática de cada idioma
src/screens/             Inicio, sala, juego, tareas y pantalla compartida
src/screens/Tv.tsx       La tele: escenario escalado, sala de espera, partida, ayuda y /tv
src/screens/TvBoard.tsx  Tablón de la tele con titulares, hilos, cronología y notas del equipo
src/screens/TvSpotlight.tsx  La pista nueva en grande y los avisos
src/screens/TvCast.tsx   Lo que un móvil envía a la tele: pruebas en grande, cámara, careo e interrogatorio en directo
src/game/cast.ts         Qué se puede enviar a la tele, si hay tele y qué se está viendo
src/ui/Cast.tsx          «Enviar a la tele» en el móvil y el aviso «En directo» con las sugerencias
src/game/remote.ts       A distancia (puro): qué pista 🔒 abre qué candado, quién tiene qué, peticiones y enlaces de llamada
src/ui/Remote.tsx        A distancia: sala, invitación, llamada, pasar y pedir, bandeja, radio del equipo, walkie, «Mirad esto»
src/lib/walkie.ts        Walkie-talkie: grabar, ADPCM a 8 kHz, y reproducir con efecto de radio y en cola
src/game/vote.ts         Votación (secreta o en equipo): quién vota, recuento y lo que cada móvil ve antes de abrir los sobres
src/ui/Vote.tsx          Votación en el móvil: aviso, votar, recuento (en directo si es en equipo) y «Usar en la acusación»
src/screens/TvVote.tsx   Votación en la tele: sobres sellados y votos que caen al abrirlos, o votos en directo si es en equipo
src/screens/TvOpening.tsx  Apertura de película al empezar
src/screens/TvFinale.tsx   El final en la tele: pistas clave, reconstrucción con la rueda y el sello, y puntuaciones
src/screens/TvReport.tsx   Informe en la tele, si se pide: dónde os equivocasteis y premios
src/game/report.ts       Informe de la partida (puro): momentos, pistas clave, errores, señuelos y premios
src/game/cases/report.ts Qué prueba destapa al culpable, cuál deja libre a cada inocente y los señuelos (casos escritos)
src/ui/ReportView.tsx    Informe en el móvil y en el archivo
src/lib/reports.ts       Informes guardados en el móvil (las últimas 24 partidas)
src/lib/storyTime.ts     Lo que tarda el narrador en contar la historia (subtítulos de la tele y duración de la reconstrucción 3D)
src/ui/ReconCard.tsx     La reconstrucción 3D en el móvil y en el archivo: el cartel «Ver cómo pasó» y «Otra vez»
src/lib/poster.ts        El cartel del caso (1080×1620) dibujado en un lienzo
src/game/dossier.ts      Expediente: registro de cada partida, experiencia, rangos, especialidades, récords y rachas
src/ui/Dossier.tsx       Expediente en Logros: ficha, retrato, especialidades, roles, récords y casos pendientes
src/lib/dossierCard.ts   La ficha del detective para compartir (1080×1350) dibujada en un lienzo
src/ui/PosterButton.tsx  «Guardar el cartel»: compartir o descargar
src/lib/tvDevice.ts      La tele como aparato: escala, pantalla completa, mando, modo ligero, letra que cabe
src/lib/tvLayout.ts      Reparto del tablón en páginas, tamaño de cada nota y por dónde van los hilos
src/lib/tvPages.ts       Tablón por páginas (iPad u ordenador): páginas, deslizar e hilos tendidos
src/screens/TvPaged.tsx  Tablón por páginas: pestañas, pasan solas y se deslizan
src/ui/ScreenChoice.tsx  En un iPad: ¿pantalla del tablón o de jugador?
src/ui/TvHelp.tsx        Cómo poner la partida en la tele
src/screens/Minigames.tsx  Autopsia, huellas, cifrado, cámara e interrogatorio
src/screens/BloodTask.tsx  Manchas de sangre: calibre, ángulos, hilos, origen y golpes
src/game/blood.ts        Geometría de las salpicaduras (manchas, convergencia, altura de origen)
src/screens/BallisticsTask.tsx  Balística: arañazo y varillas, tirador y láseres, cristal, gasa y disparos de prueba
src/game/ballistics.ts   Modelo balístico (orificios, tirador, cristal, tatuaje y disparos de prueba)
src/screens/DeathTimeTask.tsx  Hora de la muerte: dibujos de la ropa, cámara térmica, signos dibujados y cruce
src/game/deathtime.ts    Modelo de Henssge, tabla de signos, ventana, opciones y geometría del nomograma
src/screens/DigitalTask.tsx  Informática forense: patrón por las manchas y el dibujo de las fotos
src/screens/PhoneTask.tsx    Mensajes borrados (el móvil y los restos de la memoria) y fotos del grupo (girar, estirar y sellar)
src/i18n/phone.ts        Textos de esas dos herramientas en los seis idiomas
src/game/digital.ts      Reglas del patrón, manchas, huecos en los _id, horario de verano, hora Unix y EXIF
src/game/digitalText.ts  Textos de las tareas digitales en seis idiomas y funciones que las montan
src/screens/DocumentTask.tsx  Documentos: mesa de luz y lupa, lámpara UV y tóner, plantilla de los puntos de impresora y máquinas de escribir
src/i18n/docu.ts         Textos de esas herramientas en los seis idiomas
src/game/documents.ts    Firmas y calcos, rejilla de puntos amarillos, defectos de las máquinas y luz rasante
src/game/docText.ts      Textos de las tareas de documentos en seis idiomas y funciones que las montan
src/screens/InsectsTask.tsx  Insectos: media mosca, larvas bajo la lupa, línea de la vida y tiempo hacia atrás
src/i18n/insx.ts         Textos de esa herramienta en los seis idiomas
src/game/insects.ts      Especies, fases, grados-hora acumulados, bloque de la puesta, opciones y muestras
src/game/insectText.ts   Textos de la tarea de insectos en seis idiomas y la función que la monta
src/game/tox.ts           Sustancias, cromatograma, recta de calibrado, semividas hacia atrás, opciones y errores
src/game/toxText.ts       Textos de la tarea de toxicología en seis idiomas y la función que la monta
src/game/shoe.ts          Catálogo de suelas, talla por la longitud, estatura por el paso, opciones y errores
src/game/shoeText.ts      Textos de la tarea de huellas de calzado en seis idiomas y la función que la monta
src/game/antenna.ts       Sectores por la geometría, distancia por el avance de tiempo, bandas, opciones y errores
src/game/antennaText.ts   Textos de la tarea de antenas de telefonía en seis idiomas y la función que la monta
src/game/enf.ts           Registro de la red, curva que encaja en un solo minuto (enganche único), opciones y errores
src/game/enfText.ts       Textos de la tarea del zumbido de la red en seis idiomas y la función que la monta
src/game/composite.ts     Retrato robot: cuatro rasgos toscos de la cara, montaje de ida y vuelta, plan único y errores
src/game/compositeText.ts Textos de la tarea del retrato robot en seis idiomas y la función que la monta
src/screens/CompositeTask.tsx  Retrato robot: declaración del testigo, montaje de la cara en vivo y las cuatro ranuras
src/game/dna.ts           ADN: diez marcadores STR, muestra (con o sin la víctima), alturas de pico, encaje por marcador y errores
src/game/dnaText.ts       Textos de la tarea de ADN en seis idiomas y la función que la monta
src/screens/DnaTask.tsx   ADN: el bastoncillo bajo las uñas y las láminas que se arrastran sobre la placa de luz
src/game/fibres.ts        Pelos y fibras: restos de la cinta (humano, animal, fibra; raíz arrancada o caída), trampa y errores
src/game/fibresText.ts    Textos de la tarea de pelos y fibras en seis idiomas y la función que la monta
src/screens/FibresTask.tsx Pelos y fibras: cinta que recoge los restos, microscopio, bandejas y mechones
src/game/microscope.ts    Microscopio de comparación: cinco pistolas (clase), estrías con grosor, concordancia por giro y errores
src/game/microscopeText.ts Textos del microscopio de comparación en seis idiomas y la función que la monta
src/screens/MicroscopeTask.tsx Microscopio: el tanque de agua, las dos medias balas que se giran arrastrando y las armas requisadas
src/game/toolmark.ts      Marcas de herramienta: anchuras por herramienta, mellas del filo, encaje con tolerancia y errores
src/game/toolmarkText.ts  Textos de las marcas de herramienta en seis idiomas y la función que la monta
src/screens/ToolmarkTask.tsx Marcas de herramienta: la punta en la marca, la plancha de plomo y las rayas que siguen
src/game/diplomas.ts     Academia: cursos por rol, tamaño del examen, experiencia por diploma; unir y limpiar diplomas
src/game/academy.ts      Academia: ejercicio de un curso a partir de una semilla (del generador de casos), corrección y semillas del examen
src/screens/Academy.tsx  Academia: cursos por rol, lección por pasos, práctica con pistas, examen y diploma
src/screens/AcademyFigures.tsx Figuras de las lecciones con los instrumentos de las tareas y gráficas sobre papel
src/ui/Diploma.tsx       Diplomas: el pergamino, el distintivo 🎓 junto al nombre (sala, equipo y tele) y la pared del Expediente
src/game/roomLayout.ts   Medidas reales de la habitación: muebles, cuerpo y marcadores
src/game/forensicText.ts Textos de las tareas periciales en los seis idiomas
src/ui/Fingerprint.tsx   Huellas dactilares procedurales en SVG
src/ar/orientation.ts    Matemática del giroscopio (W3C) y permisos de iOS
src/ar/ArLens.tsx        Lente RA a pantalla completa
src/ar/lensBody.ts       La víctima tapada con una sábana que cae sobre su forma, para la lente RA
src/ar/pool.ts           El charco de sangre junto al cuerpo (maqueta, tamaño real y lente)
src/ar/diorama.ts        Maqueta 3D procedural (three.js → GLB)
src/game/places.ts       Qué lugar propio tiene cada caso, y qué sonidos no hay en él
src/ar/places/           Los lugares en 3D: coche cama, bodega, teatro, despacho, refugio, museo, talleres, salas técnicas, salones, platós, yate, tren panorámico y presa, con sus texturas; se descarga solo el que toca
src/ar/DioramaView.tsx   La maqueta en pantalla (visor propio con sus herramientas) y model-viewer debajo para la RA
src/ar/sceneViewer.ts    Visor 3D propio: marcadores que se tocan, linterna, luz UV, cinta métrica, la luz de la ventana y la tormenta
src/ar/sky.ts            El cielo de la hora del crimen: altura del sol por mes, fase, luna, nubes y la luz que entra
src/ar/windowView.ts     El paisaje de la ventana (ciudad, campo, mar o nieve) a esa hora
src/ar/rainGlass.ts      Lluvia (o copos) en el cristal y el rayo del relámpago (shader)
src/ar/dust.ts           Polvo en el aire que brilla en la linterna y en el rayo de luz de la ventana
src/game/photo.ts        Fotografía forense: la foto como datos de cámara, el juez del protocolo, la lista y el reportaje de ejemplo
src/ar/finder.ts         El visor de la cámara: encuadre, focal, altura, distancia, inclinación y tipo de plano
src/ar/darkroom.ts       Cuarto oscuro: revela las fotos de los demás con la misma escena 3D, fuera de la pantalla
src/ar/PhotoLens.tsx     Fotos en la lente RA: la habitación sobre tu suelo, el plano para moverse, agacharse y disparar
src/ar/lensPose.ts       Lente de fotos: del giroscopio a la habitación, inclinarse sobre la prueba y dónde se puede estar
src/screens/PhotoTask.tsx Fotografía forense: la lista de fotos, la cámara del visor o de la lente y las polaroids del equipo
src/ar/soundPlan.ts      Qué suena en cada habitación y desde dónde (y alrededor de la lente RA)
src/ar/sceneSound.ts     Sonido 3D: grabaciones en bucle, HRTF, el oído con la cámara, reloj y pasos
src/lib/sceneSamples.ts  Lista de grabaciones de las salas (la genera tools/scene/build.py)
tools/mocap/             Movimientos y cuerpos CC0 de Quaternius → src/ar/mocap/maniquies.bin
tools/autopsy/           Cuerpo, esqueleto, órganos y paños de la autopsia (BodyParts3D, CC BY 4.0) → src/ar/autopsy/*.bin
tools/scene/             Grabaciones CC0 de Freesound → bucles sin costura en MP3 en public/scene
src/ar/luminol.ts        El rastro de luminol que brilla con la luz UV (lente RA y visor)
src/ar/autopsy.ts        La sala de autopsias y el escáner: luces, cámara, cuerpo, paños, objetos y capas
src/ar/autopsyMarks.ts   Qué se ve en el cuerpo y dónde, a partir de las marcas del caso
src/ar/autopsyShader.ts  Piel, pelo, paños, holograma y huesos
src/ar/autopsyPose.ts    La postura en la mesa, boca arriba o boca abajo
src/ar/autopsyTray.ts    Los objetos de los bolsillos, el reloj, el botón, la etiqueta y los tatuajes
src/ar/AutopsyView.tsx   La autopsia en pantalla: zonas, escáner, capas y la vuelta de la tele
src/ui/Morgue.tsx        La mesa de autopsias: 3D y, si no se puede, el dibujo
src/ar/recon.ts          Reconstrucción 3D: el guion del crimen (quién, dónde y cuándo, la puerta, el fundido, las pruebas y la cámara)
src/ar/mocap.ts          Los maniquíes con movimientos reales: lee el paquete, mezcla posturas y mueve manos y pies
src/ar/reconMoves.ts     Qué hace cada uno en cada crimen: gestos, miradas, manos, armas y pasos
src/ar/mannequin.ts      Los maniquíes sencillos, de reserva, y lo que llevan en la mano
src/ar/reconPlayer.ts    Reproduce el guion en la habitación: maniquíes, arma en la mano, puerta y cámara
src/ar/ReconView.tsx     La reconstrucción en pantalla (tele, móvil y archivo), con el fundido y el nombre de cada prueba
src/ar/furniture.ts      Muebles y objetos de la habitación (cama, mesa, escritorio, sofá, estantería, puerta, ventana…)
src/ar/textures.ts       Fotos de materiales CC0 (src/ar/tex/) con su tamaño real en metros
src/ar/era.ts            Época de cada caso para la decoración (1929, años 80, rústico, actual), la víctima, la sangre y las pruebas encontradas
src/ar/figure.ts         La víctima en 3D: cuerpo, ropa, pelo y postura
src/ar/evidence3d.ts     Las pruebas en 3D (más de 80 modelos), los rastros del suelo y dónde se colocan
src/ar/CardScanner.tsx   Lector de tarjetas impresas (jsQR + homografía)
src/ar/pose.ts           Pose 3D de la tarjeta a partir de su homografía
src/ar/card3d.ts         Objeto 3D sobre la tarjeta (three.js)
src/game/cards.ts        Tarjetas de cada caso: números, QR y despistes
src/screens/CardSheet.tsx  Hoja A4 de tarjetas para imprimir
src/ui/                  Chapas SVG, fichas policiales, documentos, modales y confirmaciones
src/lib/account.ts       Sesión y sincronización del progreso con la cuenta
src/lib/draft.ts         Trabajo a medias de cada tarea, a salvo de recargas
src/lib/notes.ts         Bloc personal de la herramienta «Notas»
src/lib/sfx.ts           Audio: efectos (grabados o sintetizados), preferencias y todo lo de iPhone
src/lib/ambient.ts       Ambientes sonoros sintetizados de cada caso
src/lib/music.ts         Música policiaca: reproductor con fundidos, silencios y ambientes
src/lib/musicPlan.ts     Qué pieza suena (sin repetir, tema de campaña) y cuánto silencio
src/lib/musicTracks.ts   Lista de piezas (la genera tools/music/build.py)
src/lib/sfxSamples.ts    Lista de efectos grabados (la genera tools/music/sfx.py)
tools/music/             Compositor: piezas en Python → MIDI → FluidSynth → MP3 en public/music
src/lib/voice.ts         Voces: cola de frases (grabación o voz del aparato), voz de cada personaje, trocear y decir
src/lib/voicePack.ts     Voces grabadas: índices y paquetes por caso, descodificar cada frase
src/lib/voiceKey.ts      Clave de una frase grabada (quién la dice y qué dice)
src/lib/voiceLines.ts    Todo lo que se dice en voz alta en un caso escrito
tools/voices/            Grabación de las voces: texto a palabras, reparto, Kokoro/Piper → MP3 en public/voice
src/lib/narration.ts     Narrador: parte, pistas nuevas y desenlace (en la tele, solo el parte cuando no hay apertura)
src/lib/tvScenes.ts      Las escenas de la tele con su voz: el texto, la voz detrás y la escena siguiente cuando acaba
src/game/cases/strikes.ts  Dónde cuenta el golpe la historia de cada caso escrito (para la reconstrucción 3D)
src/ui/Listen.tsx        Botón «Escuchar» / «Parar»
src/lib/localRoom.ts     Partidas en un solo móvil (sin servidor ni conexión)
src/ui/Notes.tsx         Botón flotante «Notas» y notas del equipo
server/account.ts        Cuentas: registro, acceso, sesiones y fusión del progreso
src/ui/face.ts           Rasgos deterministas de cada personaje
src/ui/Portrait.tsx      Retrato: luz, cuello, torso y fondo de cada tipo de foto
src/ui/Head.tsx          La cabeza: ojos, cejas, nariz, boca, barba, gafas, gestos y la cara viva
src/ui/Hair.tsx          Los 28 peinados y el pañuelo
src/ui/Wear.tsx          Ropa (la de cada oficio y la del avatar) y sombreros
src/game/avatar.ts       Avatar del jugador: rasgos, código corto, validación y al azar
src/i18n/avatar.ts       Nombres de cada rasgo del avatar en seis idiomas
src/ui/AvatarEditor.tsx  Editor del avatar (se carga al abrirlo)
src/ui/AvatarChip.tsx    La cara del jugador en redondo, junto a su nombre
src/ui/AvatarBack.tsx    Los doce fondos del avatar
src/ui/Corpse.tsx        Cadáver en la mesa de autopsias con las marcas del caso
e2e/                     Partidas completas, lente RA y auditoría de pantallas
src/i18n/strings/        Textos de la interfaz, un archivo por idioma (strings.ts los junta para el servidor y las pruebas)
```

Los casos generados se identifican por `{seed, difficulty, minutes, v}`. Con la misma semilla, el mismo caso aparece igual en todos los móviles y en el servidor, en cualquier idioma. `v` es la versión del generador: si cambia su lógica, sube `GEN_VERSION` para no alterar casos ya asignados. Desde la v6, `minutes` cuenta: en el tercio corto de su nivel el caso trae un minijuego menos y en el largo, uno más (hasta cuatro). Desde la v12, el criminalista hace además el reportaje fotográfico de la escena en Detective, Inspector y Leyenda, salvo en el tercio corto (véase [Fotografía forense](#fotografía-forense-criminalista)). Desde la v13, los de Inspector y Leyenda traen la llamada de los [giros de la trama](#giros-de-la-trama); las tareas son las mismas que en la v12.

## La música

Las piezas están escritas como partitura en Python (`tools/music/pieces/*.py`) con una pequeña librería (`tools/music/mclib.py`): acordes con buena conducción de voces, contrabajo que camina, escobillas, acompañamiento de piano, colchones de cuerda, líneas improvisadas y un fraseo humano para los solistas (swing, un poco por detrás del pulso, dinámica nota a nota, vibrato que entra tarde, alguna caída). Se guardan como MIDI y `tools/music/render.py` las toca pista a pista con [FluidSynth](https://www.fluidsynth.org/) y el banco de sonidos **MuseScore General** (licencia MIT), ecualiza y pone reverb a cada instrumento con sox, iguala los volúmenes, mezcla y deja un MP3 de 112 kbps. El saxo va más oscuro y más bajo que el resto de solistas.

```bash
sudo apt-get install fluidsynth musescore-general-soundfont sox ffmpeg && pip install mido
python3 tools/music/build.py              # todas las piezas
python3 tools/music/build.py humo         # solo una (el resto de la lista se conserva)
```

Cada pieza lleva en `META` su título y sus ambientes (`calm`, `hot`, `verdict`) y, si es el tema de una campaña, `campaign`. Los efectos se componen igual en `tools/music/sfx.py` (`python3 tools/music/sfx.py`), que deja MP3 cortos en `public/sfx/` y la lista en `src/lib/sfxSamples.ts`.

El script de la música escribe los MP3 con huella en el nombre en `public/music/` y la lista en `src/lib/musicTracks.ts`, con la sonoridad de cada pieza para que el reproductor las iguale. El service worker guarda la música en un almacén aparte que no se borra con cada versión de la app (solo las piezas que ya no existen).

## Hoja de ruta

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Base, multijugador, sala con QR, roles, tutorial, chapas y casos generados | ✅ |
| 2 | Cronología en el tablón, ayudas progresivas, puntuación por rol, registro de llamadas en casos generados | ✅ |
| 3 | Minijuegos por rol: autopsia, huellas, cifrados, interrogatorios con nervios, CCTV fotograma a fotograma | ✅ |
| 4 | Realidad aumentada en iPhone y Android: lente con cámara y giroscopio (luz UV) y maqueta 3D en la mesa (AR Quick Look / WebXR) | ✅ |
| 5 | Casos escritos a mano: *El último brindis*, *El chef no sale de la cocina*, *La función debe continuar*, *La maldición de la sala 12*, *Carnaval*, *Faro de Punta Negra*, *Código Medianoche*, *Cinta VHS, 1987* | ✅ |
| — | Pulido de usabilidad: informe inicial, avisos, sonidos, volver a la sala, horizontal, tele, accesibilidad | ✅ |
| 6 | Sonido en iPhone y ambiente de cada caso, modo sin conexión, herramienta «Notas», cuatro casos nuevos (en español) | ✅ |
| 7 | Los cuatro casos nuevos traducidos; italiano y alemán en toda la app (interfaz, casos generados y los trece casos escritos a mano) | ✅ |
| 8 | Tarjetas impresas con realidad aumentada para las pruebas de la escena (opcional) | ✅ |
| 9 | Campaña de cinco capítulos con un villano que se repite | ✅ |
| 10 | Narración por voz: parte y resolución, interrogatorios y pistas nuevas | ✅ |
| 11 | Varias campañas con temporada y la campaña de Navidad «El Belenista» | ✅ |
| 12 | Realidad aumentada: objetos 3D sobre las tarjetas y luminol | ✅ |
| 13 | Campaña de San Valentín «Cupido» y dos campañas nuevas de cinco capítulos: «Europa Express» y «Barcelona, 1929» | ✅ |
| 14 | Realidad aumentada: la escena del crimen a tamaño real, para entrar caminando, y la lente sobre tu suelo | ✅ |
| 15 | Análisis de manchas de sangre: calibre, ángulos, hilos y zona de origen, golpes por los rastros proyectados, hilos en 3D y RA | ✅ |
| T1 | La tele: escenario que cabe en cualquier pantalla, lo nuevo en grande, tablón con hilos, ayuda para conectar, mando y modo ligero | ✅ |
| T2 | La tele: enviar a la tele desde el móvil, interrogatorios en directo, pruebas que solo se ven en la tele | ✅ |
| T3 | La tele: apertura de película, votación antes de acusar, reconstrucción final y cartel para guardar | ✅ |
| 16 | Balística: trayectoria con varillas y láser en RA, distancia de disparo y cristales, método «disparo» en los casos generados | ✅ |
| 17 | Balística en los casos escritos con disparos, seis idiomas | ✅ |
| — | Mejoras: botón de notas redondo, qué abre cada tarea bloqueada, pestaña «Pistas», sala de espera compacta con el QR a la vista, móvil en horizontal, «Quién hace qué» y título entero en la tele | ✅ |
| — | Casos y campañas en pestañas distintas: la línea de capítulos, el siguiente capítulo en un botón y el aviso de temporada | ✅ |
| — | Archivo de casos resueltos, música policiaca durante la partida y la tele que entra sin iniciar sesión | ✅ |
| — | Pantallas anchas a lo ancho (portátil, monitor, tele) y el tablón de la tele entero de un vistazo, sin páginas | ✅ |
| — | Tutorial guiado: «Ahora te toca» en cada móvil, consejos la primera vez y consejos en la tele | ✅ |
| — | Música grabada 1: compositor, seis piezas con instrumentos de verdad, saxo más suave, silencios entre piezas y «Veredicto» en la votación | ✅ |
| — | Música grabada 2: un tema propio para cada una de las cinco campañas | ✅ |
| — | Música grabada 3: efectos con instrumentos de verdad, y sonidos de caso resuelto y de acusación equivocada | ✅ |
| 18 | Expediente del detective: rango por experiencia, retrato propio, especialidades, roles, récords y rachas, casos pendientes y ficha para compartir | ✅ |
| 19 | Hora de la muerte con el método compuesto: nomograma de Henssge, rigidez, livideces, córnea y signos supravitales | ✅ |
| 20 | Informática forense: patrón de desbloqueo por las manchas, mensajes borrados del diario de la base de datos y metadatos de fotos | ✅ |
| — | Generador de casos con nivel y duración (ya no se crean casos solos al resolver) y tablón por páginas en iPad y ordenador, con hilos por encima | ✅ |
| 21 | Documentos: firmas calcadas, luz UV y rasante, máquina de escribir y puntos amarillos de impresora | ✅ |
| 22 | Las técnicas nuevas en los casos escritos difíciles, seis idiomas | ✅ |
| 23 | Insectos del cadáver: clave de la especie, fases con la lupa, grados-hora y temperaturas; el cuerpo escondido con el contenido gástrico (generador v8) | ✅ |
| 24 | Análisis toxicológico: cromatograma, recta de calibrado, umbrales y semividas; la víctima sedada (generador v8) | ✅ |
| 25 | Huellas de calzado: catálogo de suelas, desgaste, estatura por el paso y talla por la longitud (generador v8) | ✅ |
| 26 | Antenas de telefonía: sector por la geometría, distancia por el avance de tiempo, bandas y cruce de tres antenas en la escena (generador v8) | ✅ |
| 27 | Zumbido de la red (ENF): la curva de frecuencia de la grabación engancha en el registro de la red y data la hora de verdad (generador v8) | ✅ |
| 28 | Retrato robot: el testigo describe cuatro rasgos y el interrogador arma el montaje con la cara del culpable, único que encaja (generador v8) | ✅ |
| 29 | Reparto variado: la versión 8 del generador se estrena y `techSet` reparte las seis técnicas nuevas (como mucho dos por caso) para variar el juego sin amontonar minijuegos | ✅ |
| 30 | Reparto variado en los casos escritos: cinco de las técnicas nuevas, una por caso y en los seis idiomas — huella en «Viento de levante», zumbido de la red en «Las campanadas», antenas en «Código Medianoche», toxicología en «Los Amantes» y retrato robot en «Fin de fiesta». Los insectos se quedan en los generados (no encajan en intrigas cerradas de una noche) | ✅ |
| 31 | Campañas adaptativas: el capítulo se juega al nivel del equipo (rango medio del Expediente) y se ajusta en directo si el equipo se atasca o va sobrado; «Que la app haga las cuentas»; interruptor en Ajustes | ✅ |
| — | Realismo visual en todas las tareas: instrumentos (A), escena y pruebas físicas (B), documentos e informática forense (C). Solo presentación | ✅ |
| 32 | Jugar a distancia: invitación por enlace y llamada, pasar pistas 🔒 y pedir datos, radio del equipo con menciones y mensajes privados, walkie-talkie, «Mirad esto», interrogatorio seguido desde casa, tele en cada casa, reconexión y cambio de modo a mitad de partida | ✅ |
| 33 | ADN (forense: electroferograma y carrusel de referencias; mezcla con la víctima en los difíciles) y pelos y fibras (criminalista: cinta adhesiva, microscopio y la raíz arrancada). Generador v10: solo con forcejeo, dentro del mismo tope de técnicas por nivel | ✅ |
| 34 | Microscopio de comparación (criminalista: el ocular partido, rodar la bala hasta que las estrías casan; bala deformada en los difíciles) y marcas de herramienta (inspector: la pinza sobre el molde y marcas de prueba en plomo). Generador v11: el microscopio solo con disparo (el arma no aparece, queda el casquillo) y las marcas solo si se forzó algo | ✅ |
| 35 | Campaña de Difuntos «La Santa Compaña» (24 de octubre a 2 de noviembre, cuatro capítulos en Ourense, seis idiomas): las técnicas de las fases 33 y 34 en los casos escritos, cardenales de dedos en el cuerpo y su tema musical | ✅ |
| 36 | Realismo en todo lo anterior: papeles oficiales con membrete, sello y firma; foto de carné, de pared y reseña solo del detenido; cada pista del tablón en su papel; sábana y testigo métrico en vez de tiza; tarjetas como etiquetas de bolsa de pruebas; carné profesional del detective; interrogatorio grabado y transcrito. Solo presentación | ✅ |
| 37A | Maqueta y escena a tamaño real como una habitación de verdad: texturas fotográficas CC0, muebles con detalle, puerta, ventana, rodapié, cuadro, alfombra y lámparas, ascensor de acero, sombras de contacto y decoración según la época del caso. Solo presentación | ✅ |
| 37B | La víctima vestida en 3D, con la sangre según el método (charco o nada). Las pruebas encontradas aparecen junto a sus conos como objetos a tamaño real (más de 80 modelos, bolsa de pruebas para el resto). Huellas y gotas pintadas en el suelo. El objeto 3D también sobre las tarjetas impresas. Solo presentación | ✅ |
| 37C | Lente RA en 3D: la víctima bajo una sábana que cae sobre su forma, con la sangre que sale por debajo; las pruebas del suelo como objetos con sombra, apartadas del cuerpo; la linterna como un foco que las ilumina al pasar; el luminol azul con la luz UV. Solo presentación | ✅ |
| 37D | Visor propio de la maqueta: tocar un marcador para acercarse a su prueba y ver su ficha; luz de techo, linterna y luz UV con sombras y luminol; cinta métrica en metros reales; pantalla completa. model-viewer queda debajo solo para la RA. Solo presentación | ✅ |
| 38A | Academia, pestaña nueva con los cursos de Forense: sangre, disparo, hora de la muerte, insectos, toxicología y ADN. Cada curso tiene lección con figuras, prácticas sin límite con pistas y un examen de tres ejercicios que da un diploma. Cada diploma suma 100 de experiencia al Expediente | ✅ |
| 38B | Academia: cursos de Criminalista (trayectoria de bala y microscopio de comparación) y de Analista digital (antenas de telefonía y zumbido de la red), con lección, prácticas y examen en los seis idiomas | ✅ |
| 38C | Diplomas a la vista: pared de diplomas en el Expediente (marcos colgados y huecos, el diploma entero al tocarlo) y distintivo 🎓 junto al nombre en la sala de espera, el equipo de la partida y la tele | ✅ |
| 39A | Voces grabadas con IA en los casos escritos: motor de grabación (Kokoro y Piper, el mejor en cada idioma), reparto con una voz propia por sospechoso, paquetes por caso que se guardan para jugar sin conexión, reproductor por Web Audio con la voz del aparato de reserva y «Voces realistas» en Ajustes. Piloto: el tutorial «Ascensor 7» en los seis idiomas | ✅ |
| 39B | Interpretación y ambiente de las voces: nervios en la voz del interrogado (temblor y más prisa según el medidor), eco de la sala de interrogatorios, declaraciones de los careos como cinta grabada, acotaciones contadas por el narrador y tono más grave en el veredicto | ✅ |
| 39C | Todos los casos escritos y campañas grabados en español (38 casos, 2.425 frases, unas 4 h de grabación), comprobados con Whisper (6,6 % de palabras mal reconocidas); lectura de Morse, símbolos, mayúsculas y concordancia de números, y nombres gallegos y catalanes con su pronunciación | ✅ |
| 39D | Los demás idiomas se quedan sin grabar: en inglés, francés, portugués, italiano y alemán solo suena grabado el tutorial, y el resto de los casos usa la voz del aparato (el texto de Ajustes lo dice en cada idioma) | ✅ |
| 40 | Voces de Azure (plan gratuito) en los casos generados en español: se graban al crear el caso, por tandas y en orden, solo con frases del caso, con tope de cuota mensual. Probadas en producción: el parte está listo en unos 9 s y el caso entero en menos de un minuto; dicen la «z» de España | ✅ |
| 41A | Caras vivas en el interrogatorio y el careo (móvil y tele): respiran, parpadean, miran, tragan saliva, se ruborizan y sudan según los nervios, y dan un respingo cuando una pregunta aprieta. En los niveles fáciles, gesto leve al decir la mentira del careo; en los difíciles, nada | ✅ |
| 41B | Labios con la voz: con voz grabada, la boca sale del propio audio (energía y timbre; correlación 0,87 con el sonido, 40 ms por delante); con la voz del aparato, del texto, ajustado con los avisos de palabra. Boca abierta con hueco, dientes y mandíbula | ✅ |
| 42 | Informe final de la partida (móvil, tele y archivo): un premio para cada uno, las pruebas que destaparon al culpable, dónde os equivocasteis (la prueba que dejaba libre al inocente y el señuelo que despistó) y la investigación paso a paso; en la tele, repetida con el tablón llenándose | ✅ |
| 43 | Sonido 3D con grabaciones reales (CC0, 1,9 MB, sin conexión) en la maqueta, la escena a tamaño real, las salas de sangre y balística y la lente RA: lluvia en la ventana, reloj de pared que mueve las agujas con los tics, estufa de leña encendida, grifo, tráfico, mar o gente tras la puerta, pasos en el pasillo y los propios; cada cosa desde su sitio y el oído con la cámara o el giroscopio | ✅ |
| 44 | Clima y luz de la hora del crimen en las salas 3D: el paisaje de la ventana a esa hora (ciudad, campo, mar o nieve; sol, luna en su fase, estrellas, nubes), la luz que entra por el hueco con la sombra del marco, lluvia que resbala por el cristal, tormenta con relámpagos que iluminan la sala y truenos grabados (CC0) que llegan después, y polvo que brilla en la linterna y en el rayo de sol | ✅ |
| 45 | Fotografía forense: cámara en las salas 3D (focal, flash, escala en L, visor con altura, distancia e inclinación), reportaje con el protocolo de la científica (general, medio y detalle perpendicular con escala) juzgado foto a foto, polaroids del equipo reveladas en cada móvil y en la tele, la misma tarea con la cámara del móvil en RA (plano para moverse, agacharse, inclinarse sobre la prueba) y la versión 12 del generador. De paso, los arreglos gramaticales del generador entienden las letras con acento («scène est» ya no sale «scèn’est») | ✅ |
| 46 | Reconstrucción 3D del crimen: la habitación de la maqueta con dos maniquíes (la víctima en gris y el culpable en rojo) que repiten lo que el equipo averiguó (el arma, dónde fue la herida, desde dónde y a qué distancia se disparó), con fundido a negro antes del golpe, las pruebas cayendo en su marcador y cámara de película que esquiva los muebles. En la tele, detrás de los subtítulos de la historia; en el móvil y en el archivo, «Ver cómo pasó» | ✅ |
| 47 | La tele se lee desde el sofá: titulares cortos en letra grande en vez de la pista entera (escritos a mano, en los seis idiomas, para los casos escritos), solo las notas que caben, y todo lo secundario fuera de la pantalla | ✅ |
| 48 | Movimientos humanos de verdad en la reconstrucción 3D: capturas CC0 con dos cuerpos, pies clavados al suelo, miradas, manos que llegan a donde tocan y golpe y reacción a la vez en los ocho tipos de crimen; el negro cae con el impacto; 405 KB, sin conexión y con los maniquíes sencillos de reserva | ✅ |
| 49 | Giros de la trama en Inspector y Leyenda: la pista decisiva se ve como una escena en la tele o en el móvil, con las pruebas de ese caso y su sello, y dos llamadas nuevas en cada caso difícil (una da una coartada, la otra la tira), en los seis idiomas y grabadas en español; versión 13 del generador | ✅ |
| 50 | Retratos dibujados con más detalle: luz y volumen, iris y pelo con color, peinados, barbas, gafas y sombreros nuevos; en blanco y negro cuando el pelo es una pista | ✅ |
| 51 | Avatar propio: editor en el perfil con 24 rasgos en miniaturas, guardado en la cuenta, y la cara de cada jugador en la sala, los móviles y la tele, en los seis idiomas | ✅ |
| 52A | Cada crimen en su lugar, primera tanda: coche cama, bodega y teatro, con lo que los rodea, en la maqueta, a tamaño real y en la reconstrucción (8 casos escritos y los generados del tren y del teatro); versión ligera para la RA y los móviles lentos | ✅ |
| 52B | Segunda tanda: despacho y biblioteca (seis variantes), refugio de montaña y museo (tres variantes); 16 casos escritos con lugar propio y cinco ambientes de los generados | ✅ |
| 52C | Tercera tanda, los talleres y las salas técnicas: pirotecnia reventada, fragua, torre del reloj, floristería, lampistería de Canfranc, cámara frigorífica con su cocina, sala de servidores y bombas de la Fuente Mágica; 24 casos escritos con lugar propio | ✅ |
| 52D | Cuarta tanda, los interiores que faltaban: cueva flamenca del Sacromonte, cena de Nochebuena en el pazo, Le Train Bleu, camerino y plató de las campanadas, tren panorámico del Albula tras el alud y casa de compuertas de Lousadela; hotel, estudio de televisión y yate de los casos generados. La ropa del cuerpo ya no se atraviesa con falda | ✅ |
| 52E | Quinta tanda, los ocho exteriores: terraza de La Florida, ático del Cel, claustro de Teruel, carroza de Baltasar, cruceiro de Lousadela, faro de Punta Negra, cobertizo de Villamar y playa de Tarifa. Los 38 casos escritos con sala tienen ya su lugar; «Ascensor 7» sigue en su cabina | ✅ |
| 53 | Autopsia en 3D: la sala con la víctima de cada caso, siempre tapada y con los ojos cerrados, cada hallazgo en su sitio (por delante y por la espalda), y un escáner que va de la piel a los órganos y los huesos con las lesiones encendidas; también en la tele | ✅ |
| 54 | Eliminar casos desde la lista (generados o escritos), con papelera para recuperarlos y sincronizada con la cuenta | ✅ |
| 55 | Guía para quien juega por primera vez, en cualquier caso: bienvenida con sus roles, recorrido por la pantalla con un foco, qué le toca ahora hasta estrenar cada uno de sus roles y «Cómo se hace» en las 35 herramientas, en los seis idiomas; se quita y se pone en Ajustes | ✅ |
| 56 | El final, corto: en la tele, dos o tres pistas clave, la reconstrucción y las puntuaciones (fuera la repetición minuto a minuto); en el móvil, el informe entero queda plegado | ✅ |

## Tablón del móvil (fase 83)

`ClueBoard` (`src/screens/Play.tsx`) enseña el titular de las pistas de más de 90 letras (`clueHeadline`, el mismo de la tele) y su texto debajo; con más de 150 sale plegado a tres líneas. El filtro (`data-board-filter`) aparece con cuatro pistas o más si alguna está relacionada: todas, las de cada sospechoso y las que nadie ha relacionado. Lo que se elige se guarda por partida (`useDraft`).

`npm run e2e:board` lo prueba con dos jugadores.

## «Algo va mal» (fase 84)

Botón para avisar de un fallo desde cualquier tarea, el bloc de notas, la hoja del equipo o Ajustes. El aviso se guarda en la misma base de datos que las salas (`server/fault.ts`, 180 días, 60 por hora como mucho).

- `GET /api/fault?list`: los 40 últimos, solo con lo que apunta la app (caso, tarea, minuto, aparato, errores). Lo escrito a mano no sale.
- `GET /api/fault?code=12-ABCDEF`: un aviso entero. El código solo lo tiene el móvil que lo mandó (Ajustes → «Algo va mal»).
- `src/lib/faults.ts` tacha los nombres del equipo y el código de la sala antes de mandarlo, y guarda en cola los avisos sin conexión.
- `Catch` (`src/ui/Fault.tsx`) recoge los errores de una pantalla o de una tarea: el resto sigue en pie y el aviso sale solo.
- Prueba: `npm run e2e:fault`.

## Caso exprés (fase 85)

Un caso generado de Novato recortado a diez minutos: `GenParams.express` (`src/game/gen/express.ts`). Se pide con `pickExpress()` desde la carpeta roja de Casos o con «Otro exprés» al terminar uno.

- Se queda con la puerta, la escena, el cuerpo, las cámaras, las fichas, la caja fuerte, las notas, una entrevista y el careo. El esqueleto no reparte técnicas nuevas, así que quién lo hizo lo dicen siempre la escena y las cámaras.
- Los motivos que contaba el móvil pasan a la caja fuerte; causa y hora de la muerte, al cuerpo si el forense ya tiene otra prueba.
- Lleva las dos llamadas de la historia (`story.ts`) aunque sea de Novato. Sin pruebas cerradas (`duo.ts`), informe (`form.ts`) ni recreación (`theory.ts`).
- Pruebas: `tests/express.test.ts` y `npm run e2e:express`.

## Suena el teléfono (fase 86)

A mitad de la partida llama alguien sin decir quién es, y suena un solo móvil: el de quien lleva el rol con menos tareas. Detrás de la voz se oye el sitio (campanas, una sirena de barco, un tren…). Quien atiende cuenta lo que oye; los demás tienen la lista de cabinas con su número. Con la buena, la patrulla encuentra a la persona y su declaración libra a un inocente al que apuntaban señuelos.

- `src/game/call.ts` añade la tarea `x-call` y la pista `c-x-call` al montar el caso, solo si `caseRef.call` es cierto. Lo pone el servidor al empezar (`{ type: 'start', call: true }`), así que las partidas en marcha y los casos sin llamada no cambian. No la llevan el tutorial, los casos de Novato, el exprés, `punta-negra`, `ventisca` ni Barcelona 1929.
- Suena con el 40 % de las demás tareas resueltas (`CALL_AT`). Hasta entonces no sale en la lista ni en la cuenta (`tasksInPlay`). `pickup` guarda quién ha contestado: la tele y el móvil dejan de sonar.
- Doce sitios con tres ruidos cada uno (`PLACES`), nunca los mismos tres. Hay `nivel + 2` cabinas, y se parecen más cuanto más difícil es el caso.
- `src/lib/callSound.ts` toca la voz y el fondo a la vez con Web Audio; el mando «Voz / Fondo» baja una y sube el otro. Las ayudas de la tarea nombran los ruidos, para quien no oye bien o juega sin sonido.
- `tools/calls/build.py` monta los fondos con grabaciones CC0 de Freesound (créditos en `tools/calls/calls.json`) y graba las voces de los seis idiomas con el entorno de `tools/voices`. Deja los MP3 en `public/calls/` y la lista en `src/lib/callSamples.ts`:

```bash
~/.venvs/voices/bin/python tools/calls/build.py ~/calls-cache bg
```

```bash
~/.venvs/voices/bin/python tools/calls/build.py ~/calls-cache voice es
```

- Pruebas: `tests/call.test.ts` y `npm run e2e:call`.

## Registro en casa (fase 87)

Más o menos a mitad del caso (el 45 % de las tareas), el tablón ofrece pedir una **orden de registro**: se elige a una persona y **dos pistas** del tablón contra ella. Si las dos valen, el juez firma y quien lleva criminalística entra en su casa con la linterna. Solo hay una orden por caso.

- `src/game/home.ts` prepara, al montar el caso, una casa por sospechoso (`x-home-<id>`, con su pista `c-x-home-<id>`), solo si `caseRef.home` es cierto. Lo pone el servidor al empezar (`{ type: 'start', home: true }`), como la llamada. No la llevan el tutorial, los casos de Novato, el exprés, `punta-negra` ni `ventisca`. Ninguna casa existe para nadie (`tasksInPlay`) hasta que `room.warrant` la abre.
- **El juez** (`judge`, `weakness`): vale una pista clave contra quien lo hizo, un señuelo que apunta a esa persona o una pista que la nombra (y no a más de dos a la vez). No vale la que la deja libre. Si no firma, dice cuál es la pista floja, cuenta como un error y se puede volver a pedir. La acción es `{ type: 'warrant', suspectId, clues }`.
- **Lo que se encuentra** (`src/game/homeText.ts`, en los seis idiomas): en casa de quien lo hizo, la coartada ensayada, una carta sin enviar o un cuaderno; en la de un inocente, por qué callaba. Lo demás son cosas de casa. No se puede fallar: solo se lleva lo que importa.
- **La casa** (`src/ar/home/build.ts`, sobre el plano de `src/game/homePlan.ts`): salón y dormitorio con los muebles, el papel pintado y la ventana de la época del caso, y el retrato de quien vive allí en el aparador. Se abren el abrigo, la librería, el cajón, el aparador, la maleta de debajo de la cama y el armario.
- Se anda con el mismo motor que la escena del crimen (`src/ar/walk/engine.ts`); los mandos comunes están en `src/ar/walk/controls.tsx`. `WalkSpot.open` abre el mueble y `within` impide alcanzarlo a través del tabique. Sin 3D, se elige dónde mirar en una lista.
- **En la tele**, el papel cae con su sello (`src/ui/Warrant.tsx`) y después se ve la casa por la cámara de pecho (`src/ar/HomeTv.tsx`), con los avisos de los demás.
- **En el informe** cuenta como pista clave o como exculpación, pero una casa donde no se entró no sale como que se escapó.
- Pruebas: `tests/home.test.ts` y `npm run e2e:home`.

## Vuestra comisaría (fase 88)

Un despacho en 3D, en Logros, que se llena con lo resuelto en este perfil: un objeto por caso en la vitrina, la foto del equipo, los diplomas, una placa por campaña y muebles que van llegando.

- `src/game/station.ts` (sin three): el objeto de cada caso escrito (`SOUVENIRS`), los que puede dejar uno generado (`SHOWABLE`, siempre de su propia escena), los huecos de la vitrina (`slotAt`: un objeto no cambia de sitio al llegar otros), los muebles (`PERKS`), el equipo (`mates`) y el plano.
- **Al añadir un caso escrito**, hay que darle su objeto en `SOUVENIRS`. Si no tiene modelo en `src/ar/evidence3d.ts`, se hace en `src/ar/station/souvenirs.ts`. La prueba falla si falta o si se repite.
- `src/ar/station/build.ts` monta el despacho, `tank.ts` los peces y `load.ts` las imágenes (foto, etiquetas, diplomas y placas). `StationView.tsx` usa el mismo motor de paseo que la escena (`WalkSpot.again`, `quiet`, `hung` y `hold`).
- La chapa guarda ahora el avatar de cada quien (`BadgeEntry.looks`), para la foto.
- `/?tab=achievements&go=station` la abre directamente. La última visita se guarda en `mc:station`: lo que llegó después destella.
- Sin 3D, la portada enseña los objetos en una fila.
- La portada (`public/covers/comisaria.webp`) es una captura del propio despacho lleno.
- Pruebas: `tests/station.test.ts` y `npm run e2e:station`.
