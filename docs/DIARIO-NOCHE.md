# Diario de la noche del 25 de diciembre de 2026

Lo que se cambia mientras duermes. Cada punto va en su propio commit: para deshacer uno, dime su número.

## Tus respuestas antes de dormir

- Publicar cada mejora en la web según pasa las pruebas.
- Paseo por la escena: A · Cámara de pecho.
- Llegada, detención e interrogatorios: directamente en el juego.
- Tareas de cada rol: rehacerlas a fondo.

## Cambios

### 1. Antenas de telefonía, rehechas
- **Antes:** un plano con sectores, anillos y números que no se entendía; los sitios eran habitaciones del mismo edificio a kilómetros de distancia.
- **Ahora:** una ciudad de noche en 3D. Preguntas a cada antena y se iluminan las calles donde pudo estar el móvil; los sitios a oscuras se tachan y donde coinciden las tres luces, ahí estaba. En los niveles altos se apunta a mano con brújula y distancia.
- También cambia en la Academia y en el giro de la tele.
- Commit: `2b8a8fb`.

### 2. Escenas del crimen con imagen de cine
- **Antes:** luz plana de maqueta, suelos mates, lluvia y nieve solo pintadas en el cristal.
- **Ahora:** las mismas escenas con luz de película: lámparas y hogueras que resplandecen, sombras donde los objetos se tocan, suelos que reflejan, adoquines mojados, y lluvia o nieve cayendo alrededor. Vale para todos los lugares, para la reconstrucción de los hechos y para los casos que se generen en el futuro.
- Se ajusta sola al aparato: si el móvil o la tele van justos, baja la calidad en vez de ir a tirones.
- **Sin probar en un aparato de verdad:** solo lo he visto en este ordenador. Mira cómo va en tu móvil y en la tele.
- Captura (izquierda, antes; derecha, ahora): `docs/noche/02-escenas.jpg`.
- Commit: `254a8e7`.

### 3. La puerta precintada y el paseo por la escena
- **Antes:** tres pasos sueltos: rodear la maqueta para leer el número, decírselo a la científica y que lo tecleara en su maletín. La búsqueda era un dibujo con linterna.
- **Ahora:** un solo momento. La inspección alumbra la puerta del lugar (tren, ascensor, barco, carpa…), lee el número del precinto y lo teclea; se corta la cinta, se abre la puerta y se ve la escena. La científica entra andando en primera persona, coge cada prueba, la gira en la mano y la marca.
- En la tele, la **cámara de pecho** de quien anda. El resto avisa desde su móvil: «¡A la izquierda!», «¡Mira abajo!».
- Vale para todos los casos, también los generados. La maqueta, el tamaño real, la lente RA y el dibujo de antes siguen ahí, en segundo plano.
- La tarea del maletín desaparece: cada caso tiene una tarea menos.
- He regrabado las frases del narrador que hablaban del maletín.
- **Sin probar en un aparato de verdad:** la palanca y el giro conviene probarlos en tu móvil.
- Capturas: `docs/noche/03-puerta.jpg` y `docs/noche/03-paseo.jpg`.
- Commit: `c01ac22`.

### 4. La mesa de trabajo: subrayar, ordenar, unir y sellar
- **Antes:** leer un documento era pulsar «Anotado»; ordenar se borraba entero al fallar; emparejar eran menús desplegables.
- **Ahora:**
  - Leer es **subrayar con rotulador** el dato que importa. Si no lo encuentras, se va tachando lo que no es. No resta puntos.
  - Ordenar es **colgar los hechos de un hilo**, y emparejar es **unirlos con hilos de colores** a la cara de cada sospechoso. Al fallar dice cuántos no encajan, como en *Golden Idol*, y no se pierde lo hecho.
  - Cada deducción se **sella**: confirmado o descartado.
  - Con cada prueba nueva, **«¿A quién afecta?»**: la unes a un sospechoso ahí mismo y el hilo sale en la tele. El juego no dice si aciertas.
- Vale para todos los casos, también los generados, en los seis idiomas. En las fichas donde importa todo sigue el botón de antes.
- Captura: `docs/noche/04-escritorio.jpg`.
- Commit: `abdf9b3`.

### 5. Botones encogidos en pantallas anchas (fallo)
- **Antes:** desde la autopsia en 3D, los botones no pasaban de 520 píxeles y se centraban solos en el ordenador, la tablet y el móvil en horizontal.
- **Ahora:** ocupan lo que deben.
- Commit: `9223229`.

### 6. La sala de interrogatorios
- **Antes:** la cara del sospechoso en un recuadro verdoso, una barra de nervios y una lista de preguntas iguales.
- **Ahora:** una sala de verdad, dibujada con el mismo estilo que los retratos: el sospechoso sentado a la mesa con su ropa, la lámpara, el cristal, el vaso de agua y la grabadora (en los casos antiguos, cuaderno y tintero).
- El cuerpo también habla: manos juntas, dedos inquietos, la mano a la cara, los brazos cruzados. La luz se cierra según suben los nervios.
- Cada pregunta dice su **tono** antes de hacerla: suave, directa o dura. Así se decide cuánto apretar en vez de adivinarlo.
- En el careo, la prueba buena cae **de golpe en la mesa** con el sello «¡Contradicción!». Con una equivocada, cruza los brazos: «¿Y eso qué tiene que ver conmigo?».
- En la tele ocupa toda la pantalla, vista desde detrás del cristal, con quien interroga de espaldas.
- Vale para todos los casos, también los generados.
- Captura: `docs/noche/05-sala.jpg`.
