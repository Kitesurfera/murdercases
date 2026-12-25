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
- Commit: `665fc6a`.

### 7. La llegada de la policía y la detención, de cine
- **Antes:** la partida empezaba en la tele con textos sobre un fondo de lluvia y acababa en la rueda de reconocimiento.
- **Ahora:**
  - **Al empezar:** una calle en 3D. Llega el coche patrulla, el título sale sobre la fachada con su rótulo (Museo Nacional de Antigüedades, Teatro Alcázar…) y la cámara va hasta la puerta precintada, la misma que luego abrís.
  - **Al acertar:** la persona culpable sale entre dos agentes, hay fogonazos y la imagen se queda en blanco y negro, como la foto del periódico, con su nombre y el sello «Detención». Si falláis no sale.
- Hay diez fachadas y cada caso elige la suya, con su hora, su lluvia, nieve o sol, y su época (en Barcelona 1929, coches antiguos). También en los casos que se generen en el futuro.
- En las teles que llevan el modo ligero puesto de serie (la mayoría) no se mueve: sale una **foto fija** de esa misma calle y de esa misma detención. La película completa se ve quitando el modo ligero en los ajustes de la tele, o en un ordenador.
- Captura: `docs/noche/06-llegada.jpg`.
- Commit: `802909d`.

### 8. Cámara de seguridad, huellas, cifrado y cerraduras
- **Antes:** la grabación era un muñeco dibujado que saltaba de fotograma en fotograma; las huellas, elegir entre miniaturas; el cifrado, una barra; y todos los códigos, el mismo teclado gris.
- **Ahora:**
  - **Grabación:** un pasillo, un tren, una calle, un jardín o la nieve en 3D, con una persona encapuchada que anda de verdad. Se rebobina con el dedo, y para saber cuánto mide **arrastras un travesaño amarillo** hasta lo alto de la capucha. En 1929 es una película de noticiario.
  - **Huellas:** pasas la **brocha con polvo** hasta que sale la huella, y pones su **calco rojo encima de cada ficha**, girándolo, para ver si casa. Al acertar se marcan los 12 puntos.
  - **Cifrado:** una **rueda de latón** que giras con el dedo; el papel se va descifrando debajo.
  - **Códigos:** cada uno en su aparato: el móvil bloqueado, la caja fuerte (se gira la manivela y se abre la puerta), el maletín, el ordenador; en 1929, una caja de disco con teclas de esmalte.
- Vale para todos los casos, también los generados, y en los seis idiomas.
- **Sin probar en un aparato de verdad:** la brocha, el calco y la rueda conviene probarlos con el dedo en tu móvil.
- Captura: `docs/noche/07-laboratorio.jpg`.
- Commit: `dcb323c`.

### 9. Informes, calzado, zumbido, retrato robot, tóxicos y hora de la muerte
- **Antes:** «elige la respuesta» era una lista de botones; el catálogo de suelas casi no se veía (tinta clara sobre papel claro); y tóxicos y hora de la muerte pedían cuentas, tablas y un nomograma con cinco instrucciones.
- **Ahora:**
  - **Informes:** un papel con los hallazgos que ya tenéis y la pregunta. Si es una hora, se mueve un **reloj**; si es una persona, se elige su **retrato**; si es la mano o la causa, un dibujo o el certificado. Se **firma**, y sale el sello. El juego lo reconoce solo, también en los casos que se generen en el futuro.
  - **Calzado:** la huella hundida en el barro con su regla. La suela que pruebas se pone encima en transparente, y se ve en verde o rojo si casa.
  - **Zumbido:** un osciloscopio donde cuentas las ondas (y lo escuchas), y una hoja transparente que arrastras sobre el rollo hasta que las dos líneas son la misma.
  - **Retrato robot:** los rasgos se eligen en tiras dibujadas.
  - **Tóxicos:** tocas los picos en la pantalla y los comparas con frascos; la cantidad se lee moviendo un cursor, **sin cuentas**, y la sangre se vacía a la mitad en cada semivida.
  - **Hora de la muerte:** una **cámara térmica** en la que el cuerpo se enfría al mover las horas; paras cuando el termómetro marca lo medido. Los signos (rigidez, manchas, párpado, pupila…) son dibujos animados en vez de frases.
- El nomograma queda solo como lección en la Academia.
- La guía para jugadores nuevos explica ya las herramientas nuevas, en los seis idiomas.
- Captura: `docs/noche/08-tecnicas.jpg`.
- Commit: `6202ab7`.

### 10. Recrear el crimen: el equipo monta la escena en 3D
- **Antes:** la reconstrucción 3D solo se veía al final, ya resuelta. Las pruebas de cada rol acababan en una nota del corcho y no se juntaban en nada.
- **Ahora:** en la pestaña **Acusar** hay una mesa para **montar el crimen en 3D**:
  - Cada rol pone las piezas de lo que ha averiguado: qué le hicieron, por dónde le atacaron, cómo estaba la víctima, desde qué distancia dispararon, con qué, cuánto mide quien lo hizo y a qué hora. Hasta que no se resuelve la tarea que lo averigua, la pieza está cerrada y dice quién tiene que resolverla.
  - Al poner una pieza, **la escena cambia al momento**: los maniquíes hacen otra cosa, la silueta crece o encoge, cambia la luz de la ventana.
  - Con todas puestas, cualquiera la **reproduce**. Se ve en el móvil y a pantalla completa en la tele, y acaba con un sello: **«Encaja»** o **«No encaja»**. Si no encaja, dice qué prueba lo contradice, sin dar la respuesta.
  - Si encaja, el «cómo» queda **demostrado** en la acusación.
- **Vale para cualquier caso**, también los que se generen en el futuro: las piezas salen solas de los datos del caso. Está en todos los casos escritos (menos el tutorial) y en los generados de todos los niveles, en seis idiomas.
- No resta puntos ni es obligatoria: se puede acusar sin hacerla.
- De paso, en la película del final el culpable mide lo que midió la cámara (antes podía no coincidir).
- En teles lentas no sale la película, solo las piezas y el sello.
- Captura: `docs/noche/09-recrear.jpg`.
- Arreglado de paso: en la película del final, la voz del primer párrafo salía a veces 2 o 3 segundos tarde. Ahora sale medio segundo después de su texto.
- Arreglado después: al pulsar «Reproducir», el sello con el resultado asomaba un instante antes de la película; y en un móvil lento, al reproducirla por segunda vez, el resultado podía no salir nunca.
- Commit: `b8bb869` (y esos dos arreglos, en el siguiente).

### 11. Mensajes borrados y fotos del grupo
- **Antes:** una tabla de base de datos con números, un registro en hexadecimal, un conversor de horas y fichas de datos en inglés (`DateTimeOriginal`…).
- **Ahora:**
  - **Mensajes borrados:** el móvil de la víctima, con sus conversaciones. Los mensajes van numerados: tocas donde se salta un número, se abre el hueco y lo rellenas con los **restos de la memoria**. El mensaje se recompone letra a letra. La hora se pone con **dos relojes** y la hoja del calendario.
  - **Fotos del grupo:** cada sospechoso sale en su foto, en el sitio donde dice que estaba. La **giras** y por detrás pone cuándo se hizo; si está recortada, **tiras de la esquina** y aparece el reloj de la pared. Le pones el sello: «Vale de coartada» o «Es de antes».
- Las pistas son las mismas: los mensajes delatan a quien amenazaba, y la foto vieja deja sin coartada a quien la mandó.
- Vale para todos los casos, también los generados, y en los seis idiomas.
- Captura: `docs/noche/10-movil.jpg`.
- Commit: `aa2119c`.

### 12. Documentos: firma, libro retocado, impresora y máquina de escribir
- **Antes:** listas para marcar, una rejilla en la que había que sumar columnas (64, 32, 16…), tablas de números de serie y tres o cuatro pestañas por tarea.
- **Ahora:**
  - **Firma dudosa:** una **mesa de luz**. Arrastras cada firma auténtica encima de la dudosa y se enciende lo que coincide. Si se enciende entera, es un calco. Luego pasas la **lupa** y las señales se anotan solas.
  - **Libro de registro:** una **lámpara ultravioleta que sigue a tu dedo**. La hora retocada brilla distinto. Después **frotas con tóner la hoja de debajo** y sale la hora de verdad.
  - **Puntos de impresora:** una luz azul enseña los puntos; pones encima una **plantilla con ventanas** y buscas la impresora que lleva ese número en la placa.
  - **Máquina de escribir:** tocas las letras raras de la carta y las **escribes en cada máquina**, tecla a tecla, hasta dar con la que las hace igual.
- La impresora y la máquina llevan el retrato de su dueño: se ve enseguida a quién señala la prueba.
- Vale para todos los casos, también los generados, y en los seis idiomas.
- **Sin probar en un aparato de verdad:** conviene probar con el dedo la lámpara, la lupa y el tóner.
- Captura: `docs/noche/11-documentos.jpg`.
- Commit: `e5e9db4`.

### 13. Insectos: rebobinar el tiempo hasta los huevos
- **Antes:** una clave de preguntas, una lista de muestras, dos tablas de números y una suma de «grados-hora» bloque a bloque.
- **Ahora:**
  - **La mosca:** ves media mosca atrapada y tocas las de la caja del laboratorio hasta que las dos mitades casan.
  - **Las larvas:** pones cada plato bajo la lupa y la colocas en su edad, de huevo a cápsula. Las grandes se miden con una regla que arrastras.
  - **Rebobinar:** arrastras el tiempo hacia atrás. Cambia el cielo (día, noche), baja el calor y **la larva encoge hasta que solo quedan huevos**: ahí llegaron las moscas.
- Moscas y larvas dibujadas de nuevo, con más detalle.
- Las respuestas de los casos son las mismas. En los seis idiomas y también en la Academia.
- **Por si no te gusta:** si ver larvas da asco, se pueden hacer menos realistas sin tocar el juego.
- Captura: `docs/noche/12-insectos.jpg`.
- Commit: `036afa8`.

### 14. Manchas de sangre: anillo, maniquí y sala que se gira
- **Antes:** cinco pestañas. Había que medir cada mancha con un calibre (a lo largo y a lo ancho), calcular ángulos con una calculadora de senos y tangentes, y rellenar tablas.
- **Ahora:**
  - **El anillo:** lo estiras hasta que abraza la mancha. Un dibujo enseña cómo cayó esa gota y su **hilo rojo sale solo** en la sala.
  - **El maniquí:** la habitación del crimen se ve en perspectiva y **se gira con el dedo**. Pruebas el maniquí de pie, sentado o tumbado hasta que los hilos le llegan a la herida. En los casos difíciles tienes que llevarlo tú hasta donde se cruzan.
  - **La pared:** repasas con el dedo cada línea de gotas que lanzó el arma, y cuentas los golpes.
- **Herramienta nueva para el futuro:** esa sala que se gira (`Room3`) se dibuja sola a partir de cualquier caso, también los que se generen en la app. La voy a usar además para las trayectorias de bala.
- Las respuestas de los casos son las mismas. En los seis idiomas y también en la Academia.
- **Por si no te gusta:** ya no hay cuentas de senos y tangentes en esta tarea. Si alguien las echa de menos, se pueden recuperar solo para el nivel más alto.
- Captura: `docs/noche/13-sangre.jpg`.
- Commit: `bf86472`.

### 15. Balística: láseres, cristal y galería de tiro
- **Antes:** cuatro pestañas por tarea, con inclinómetro, planta, tabla de alturas con tangentes, calibre y una fórmula para repartir distancias.
- **Ahora, trayectorias:**
  - **El arañazo:** giras una varilla hasta ponerla sobre la marca que dejó la bala en la pared, y **se enciende su láser**.
  - **El tirador:** arrastras un maniquí con pistola hasta donde se cruzan los láseres y lo pruebas de pie, agachado o tumbado. En la postura buena, los láseres dan en el arma.
  - **La ventana:** le das la vuelta al cristal para ver por qué lado saltó, y repasas las grietas con el dedo para saber qué disparo fue antes.
- **Ahora, distancia de disparo:**
  - **La gasa:** frotas la herida. Si sale negra, hubo hollín.
  - **La galería de tiro:** mueves el arma por un carril y disparas a una piel de prueba. Cuando las dos medias fotos son iguales, esa es la distancia.
- Las respuestas de los casos son las mismas. En los seis idiomas y también en la Academia (cambié tres textos de las lecciones para que cuadren).
- **Arreglos en las manchas de sangre** (la del punto 14), que encontré al probar esta:
  - A veces un mueble tapaba el maniquí y no se podía coger. Ahora lleva un círculo amarillo por encima de todo.
  - En las manchas casi redondas, el anillo costaba mucho de encajar.
- Captura: `docs/noche/14-balistica.jpg`.
- Commit: `643ca4d`.

### 16. Pelos y fibras: cinta, microscopio y mechones
- **Antes:** había que frotar una cinta gris hasta el 75 %, tocar números en un cristal y leer una chuleta de cinco líneas para distinguir los restos.
- **Ahora:**
  - **La cinta:** la pasas por la manga y ves cómo los pelos se le quedan pegados.
  - **El microscopio:** arrastras cada pelo bajo la lente hasta verle la raíz. El de animal tiene una escalera por dentro, el hilo no tiene raíz y el arrancado trae piel pegada. Va cada uno a su bandeja.
  - **Los mechones:** media foto es el pelo y la otra media la muestra. Cuando parecen uno solo, ese es el color de quien atacó.
- En los niveles altos los repartes tú, y si te equivocas te explica por qué. En Leyenda sigue habiendo un pelo de otra persona para despistar.
- Las respuestas de los casos son las mismas. En los seis idiomas.
- Captura: `docs/noche/15-pelos.jpg`.
- Commit: `162bba3`.

### 17. Marcas de herramienta: la punta en la marca
- **Antes:** medías una marca con un calibre de medio en medio milímetro, apuntabas la medida y mantenías pulsada una placa gris.
- **Ahora:**
  - Ves la cerradura forzada y el hueco astillado en la madera (puerta, ventana o cajón).
  - Coges la herramienta de cada sospechoso y **empujas la punta dentro**: no cabe, baila o encaja.
  - Con las que encajan, **rayas una plancha de plomo** justo debajo. Las mellas del filo dejan rayas: con la buena, todas siguen las de la madera.
- En los niveles fáciles la app pinta las rayas en verde o en rojo. En los difíciles lo compruebas tú pasando un hilo rojo.
- Las respuestas de los casos son las mismas. En los seis idiomas. El giro de la tele que usa esta prueba también lleva los dibujos nuevos.
- Captura: `docs/noche/16-herramientas.jpg`.
- Commit: `08e43a4`.

### 18. Microscopio de comparación: el tanque y las dos medias balas
- **Antes:** un círculo marrón con rayas, los grados en números y una chuleta de texto para distinguir las clases de cañón.
- **Ahora:**
  - Eliges la pistola de un sospechoso y ves cómo el laboratorio **la dispara en un tanque de agua** para sacar su bala.
  - Bajo el microscopio aparecen **dos medias balas de cobre**: la del cuerpo, con la punta abierta por el golpe, y la de esa pistola.
  - Giras la bala con el dedo hasta que las rayas siguen de una mitad a la otra y **parecen una sola bala**.
- En los niveles fáciles la app descarta las que no pueden ser y la buena se engancha sola. En los difíciles es a ojo, y la bala viene aplastada en un trozo.
- Las respuestas de los casos son las mismas. En los seis idiomas. El giro de la tele y la Academia usan los dibujos nuevos.
- Captura: `docs/noche/17-microscopio.jpg`.
- Commit: `c613e83`.

### 19. ADN: la piel de las uñas y las láminas de luz
- **Antes:** una gráfica con picos y números («alelos») y un carrusel de fichas llenas de cifras.
- **Ahora:**
  - **Pasas un bastoncillo por debajo de las uñas** de la víctima para recoger la piel.
  - La muestra aparece como **bandas que brillan** sobre una placa oscura.
  - Arrastras encima la lámina de cada sospechoso, que lleva marcos: si la piel es suya, **hay luz en todos los marcos**. Un marco a oscuras lo descarta.
- En los difíciles también sale el ADN de la víctima (las bandas más brillantes) y varios sospechosos fallan por un solo marco.
- Las respuestas de los casos son las mismas. En los seis idiomas. La Academia y el giro de la tele usan los dibujos nuevos, y las lecciones ya hablan de bandas y marcos.
- Captura: `docs/noche/18-adn.jpg`.
- Commit: `1b22660`.

### 20. El patrón del móvil: la linterna alrededor
- **Antes:** una barra deslizante con grados y cuatro párrafos de instrucciones debajo del móvil.
- **Ahora:** mueves una **linterna de verdad alrededor del móvil**. De frente solo deslumbra; de lado brilla la grasa que dejó el dedo de la víctima y repites el dibujo. Los intentos son cinco luces.
- Las respuestas de los casos son las mismas. En los seis idiomas.
- Captura: `docs/noche/19-patron.jpg`.
- Commit: `cc624bc`.

### 21. Nuevo: acusar a quien no fue es una escena
- **Antes:** un aviso de una línea en el móvil. En la tele no pasaba nada.
- **Ahora, en la tele, tres planos:**
  - La sala de interrogatorios, «Dos horas después»: lo niega todo y esta vez dice la verdad.
  - La prueba que le exculpa: si ya la teníais en el tablón, sale en grande; si la guarda alguien, dice quién; si falta, qué rol la tiene pendiente.
  - El periódico de la mañana, girando hasta la pantalla: «La policía se equivoca», su foto con el sello «En libertad» y «Os queda una acusación».
- **En el móvil:** su ficha con el sello queda en la pestaña Acusar, con la prueba completa.
- La idea sale de estudiar *L.A. Noire* y *Golden Idol*: fallar tiene consecuencias y enseña algo, en vez de decir solo «mal».
- Captura: `docs/noche/20-error.jpg`.
- Commit: `bc38d6d`.

### 22. Archivo: los papeles hay que conseguirlos
- **Antes:** a quien llevaba Archivo le tocaban cuatro documentos por caso que solo había que leer. Era el papel más soso.
- **Ahora**, antes de leer cada uno:
  - **Archivador:** eliges el cajón por la inicial y sacas la carpeta.
  - **Sobre:** lo abres pasando el abrecartas por el borde.
  - **Trozos:** alguien lo rompió, y juntas los seis pedazos.
  - **Polvo:** lo limpias con el dedo.
- En los casos generados salen los cuatro, uno por documento. Después se subraya el dato importante, como ya hacía.
- Vale para todos los casos menos el tutorial, en los seis idiomas.
- Captura: `docs/noche/21-archivo.jpg`.
- Commit: `e0de6c9`.

### 23. Repaso de todas las pantallas (ya de día)
- Revisadas en siete tamaños: móvil pequeño, normal, grande y en horizontal, ordenador, y tele normal y Full HD. Además, en alemán a 320 px, que es donde peor cabe el texto.
- **Tele:**
  - Con cinco o seis sospechosos, la rueda final hacía dos filas y se cortaba por abajo: se perdían el cómo y el porqué. Ahora va en una fila.
- **Móvil en horizontal:**
  - «Recrear el crimen», interrogatorios, antenas, fotos del grupo y patrón del móvil, a dos columnas: la escena fija a un lado y lo que se toca al otro. Antes, el mapa de antenas tapaba la brújula y no se podía apuntar.
- **Móvil:**
  - Las fichas de filiación se cortaban por la derecha; ahora cada persona es una ficha con todos sus datos.
  - En «¿A quién afecta?» caben las cinco caras.
  - En «Recrear el crimen», al salir «No encaja» se ve la pieza que falla y por qué.
  - Los avisos ya no se amontonan sobre la herramienta: como mucho, dos a la vez.
  - Los rótulos del mapa de antenas y de las huellas no se pisan en pantallas estrechas.
- Captura: `docs/noche/22-repaso.jpg`.
- Commit: `e98e769`.

### 24. Nuevo: prueba y manual, para resolver hablando
- **Qué es:** algunas pruebas llegan cerradas. Una persona ve el aparato y otra tiene el manual en su móvil. Nadie puede abrirla sin hablar.
- **Tres aparatos:**
  - **Maletín con signos:** describes cuatro signos raros y te dicen en qué orden pulsarlos.
  - **Muestra sin revelar:** dices el color, el aspecto y la temperatura, y te dicen qué frasco echar. La muestra cambia con cada gota.
  - **Caja con alarma:** cuentas los colores de los cables, el número de serie y la luz, y te dicen cuál cortar.
- Una por caso en los fáciles y dos en los difíciles. En los difíciles hay signos que se parecen y frascos que suenan igual (B-7, D-7, P-7…).
- Las reglas del manual son distintas en cada caso. Si falláis, son 25 puntos menos y el aparato cambia.
- Si la otra persona no puede ayudar, se fuerza por 50 puntos.
- Vale para todos los casos menos el tutorial, también los que se generen, en los seis idiomas. Las partidas ya empezadas siguen igual.
- Captura: `docs/noche/23-manual.jpg`.
- Commit: `e4a049a`.

### 25. Nuevo: informe con huecos antes de acusar
- **Qué es:** en Acusar hay una hoja de comisaría para rellenar entre todos: a quién se acusa, cómo murió, el motivo, la prueba que le señala y qué deja fuera a cada sospechoso.
- Cada hueco se rellena desde cualquier móvil y se ve quién lo puso.
- **Al presentarlo**, la tele enseña la hoja y cae el sello: «Dos fallos o menos» o «Más de dos fallos». No dice cuántos ni cuáles.
- Se puede presentar tres veces, y una más por cada acusación fallida.
- La acusación sale ya rellena con lo del informe. No es obligatorio: si no lo habéis presentado, avisa y deja acusar.
- Al terminar se ve la hoja corregida, con 25 puntos por cada hueco bien puesto.
- Vale para todos los casos menos el tutorial, también los que se generen, en los seis idiomas.
- La idea sale de *Golden Idol* y *Obra Dinn*: hay que razonar el caso entero, y no vale probar suerte.
- Captura: `docs/noche/24-informe.jpg`.
- Commit: `15249c0`.

### 26. La app abre mucho más rápido
- **Antes:** la app bajaba entera al abrirla (los 39 casos, los seis idiomas y todas las herramientas) y hasta entonces la pantalla estaba en negro: 8 segundos con mala cobertura.
- **Ahora** baja solo lo que hace falta: la pantalla que abres, tu idioma y el caso que juegas. Lo demás llega después, sin que se note.
- **En vez del negro**, desde el primer instante se ve una portada: una huella que se dibuja sola, el título y las luces de la policía.
- Con mala cobertura se puede tocar a los 3,4 segundos (antes 7,9), y con 4G normal a 1,1 (antes 2,5).
- Si se publica una versión nueva mientras jugáis, la app se recarga sola y seguís donde estabais.
- Captura: `docs/noche/25-abrir.jpg`.
- Commit: `e7384eb`.

### 27. Cada caso con la foto de su lugar
- **Antes:** en la lista, cada caso era un icono sobre una carpeta.
- **Ahora** lleva sujeta con un clip una foto del lugar: la bodega, el coche cama, el faro con tormenta…
- La foto sale en grande en la ficha del caso, en la sala de espera, al unirse y de fondo en la tele.
- Son del mismo 3D del juego, antes del crimen: no salen ni la víctima ni las pruebas ni el número de la puerta.
- Los casos generados también la tienen, según su escenario.
- Captura: `docs/noche/26-portadas.jpg`.
- Commit: `7d41d55`.

### 28. El tablón del móvil, más fácil de leer
- **Antes:** una columna de párrafos del mismo tamaño, cada uno con un botón enorme de «Relacionar con un sospechoso».
- **Ahora** cada pista larga lleva un titular en grande, como en la tele, y el texto debajo. Las muy largas salen plegadas, con «Ver entera».
- El botón de relacionar es pequeño y va al pie. Al relacionar la pista, enseña la cara del sospechoso.
- **Filtro con las caras:** arriba se ve cuántas pistas tiene cada sospechoso. Al tocar una cara quedan solo las suyas, y «Sin relacionar» enseña las que nadie ha colocado.
- El filtro aparece cuando hay cuatro pistas o más y alguna ya está relacionada.
- Captura: `docs/noche/27-tablon.jpg` (la primera columna es la de antes).
- Commit: `39db77b`.

### 29. Repaso a todo el juego: lo que estaba mal
- Miré una a una las capturas de las tareas en un móvil pequeño en alemán y en un móvil apaisado en español.
- **Frases mal dichas en los casos generados** en alemán, inglés, francés e italiano: decían «en el interior de la azotea» o «dentro de la cubierta». Ahora llevan la preposición correcta.
- **Fichas del archivo** en móviles de 320 px: «Rechtshänderin» y «Schuh» salían pegados.
- **Huellas:** los nombres largos se salían de su tarjeta.
- **Llamadas:** la frase de ayuda llevaba los puntos suspensivos dos veces, en los seis idiomas.
- **Campañas:** cada una lleva arriba la foto del capítulo que toca.
- En español no cambia ninguna pista, así que las voces siguen igual.
- Captura: `docs/noche/28-repaso.jpg`.
- Commit: el que se llama «Repaso general».

### 30. Nuevo: botón «Algo va mal»
- **Commit:** el que se llama «Algo va mal»
- **Capturas:** `docs/noche/29-fallo.jpg`
- **Dónde está:** al pie de cada tarea, en el bloc de notas, en la hoja del equipo y en Ajustes.
- Se elige qué pasa (no responde, no se lee, texto mal escrito…), si es en el móvil o en la tele, y se puede añadir una frase.
- La app añade sola el caso, la tarea, el minuto y el tipo de aparato. Tacha los nombres del equipo y el código de la sala.
- Sin conexión, el aviso espera y sale solo al volver.
- **Si algo se rompe:** antes la pantalla se quedaba en negro. Ahora la partida sigue, el aviso sale solo y la tarea se puede volver a abrir. En la tele, la pantalla se recupera sola a los ocho segundos.

### 31. Nuevo: caso exprés de diez minutos
- **Commit:** el que se llama «Caso exprés»
- **Capturas:** `docs/noche/30-expres.jpg`
- **Dónde está:** en Casos, la carpeta roja debajo del generador. Un toque y sale uno nuevo, siempre distinto.
- Una escena, tres sospechosos y entre nueve y doce tareas cortas. De los seis roles, ninguno se queda sin nada que hacer.
- **El giro:** alguien llama y le da una coartada a quien lo hizo; más tarde, otra llamada la tira y la tele lo cuenta. Antes solo pasaba en los casos difíciles.
- Para ir rápido no lleva aparatos cerrados de dos, ni informe, ni recreación.
- Al terminar, el botón «Otro exprés» trae el siguiente.

### 32. Nuevo: suena el teléfono
- **Commit:** el que se llama «Suena el teléfono»
- **Capturas:** `docs/noche/31-llamada.jpg`
- **Cuándo pasa:** más o menos a mitad del caso, en los de nivel Detective o más. No sale en el tutorial ni en el exprés, ni donde no hay cabinas (el faro, el refugio y Barcelona 1929).
- Suena **un solo móvil**, el de quien tiene menos tareas, y la tele enseña el teléfono y dice de quién es.
- La voz no dice dónde está, pero detrás se oye el sitio: campanas, gaviotas, un tren, el tranvía… Son grabaciones reales. Un mando baja la voz y sube el fondo.
- Los demás ven en su móvil las cabinas de la zona, con un dibujo y su número. Hay que hablar para dar con la buena.
- **Para qué sirve:** quien llamó declara, y eso libra a un inocente al que apuntaban pistas falsas.
- Jugando solo, las cabinas salen en el mismo móvil. Las ayudas de la tarea dicen qué ruidos son.

### 33. Nuevo: registro en casa
- **Commit:** el que se llama «Registro en casa»
- **Capturas:** `docs/noche/32-registro.jpg`
- **Cuándo pasa:** más o menos a mitad del caso, en los de nivel Detective o más. No sale en el tutorial ni en el exprés, ni en el faro o el refugio, donde nadie puede ir a ninguna casa.
- En el tablón aparece «Orden de registro». Se elige a una persona y dos pistas contra ella. **El juez** las lee: si valen, firma; si no, dice cuál no le convence y cuenta como un error.
- **Solo hay una orden por caso**, así que hay que hablar antes de pedirla.
- Quien lleva criminalística entra en la casa a oscuras, con la linterna. Se abren el abrigo, los libros, los cajones, la maleta de debajo de la cama y el armario. La tele lo enseña por la cámara de pecho y los demás avisan desde su móvil.
- **Para qué sirve:** en casa de quien lo hizo hay algo que le delata. En casa de un inocente se descubre por qué mentía, y queda libre.
- La casa cambia con la época del caso, y sobre el aparador está la foto de quien vive allí.
- Si el móvil no puede con el 3D, se elige dónde mirar en una lista.

### 34. Nuevo: vuestra comisaría
- **Commit:** el que se llama «Vuestra comisaría»
- **Capturas:** `docs/noche/33-comisaria.jpg`
- **Dónde está:** lo primero de Logros. Se pasea por dentro, como en la escena del crimen.
- **La vitrina:** cada caso resuelto deja un objeto. La botella de «El último brindis», la máscara de «Carnaval», el faro, la locomotora, la bola de nieve del refugio… En los generados, una prueba de su propia escena. Se coge, se gira y se lee cuándo se resolvió, en cuánto tiempo y con quién.
- **El corcho:** la foto del equipo, con el avatar de cada quien y los casos resueltos juntos. En la pared, los diplomas de la Academia y una placa por campaña terminada.
- **Va creciendo:** cafetera (3 casos), planta (5), alfombra y lámpara (8), pecera con peces (12), sofá (16), diana (22) y un letrero de neón (30).
- Por la ventana se ve la hora que es de verdad.
- Los casos ya resueltos cuentan desde el primer día. De esos no se sabía el avatar de los demás, así que en la foto salen con uno inventado hasta que volváis a jugar.
- Al resolver un caso nuevo, el resultado dice qué objeto va a la vitrina.

### 35. Luz del despacho y de la linterna de cerca
- **Commit:** el que se llama «Luz del despacho y de la linterna»
- **Capturas:** `docs/noche/33-comisaria.jpg` (arriba) y `docs/noche/34-registro-luz.jpg`
- En los móviles con buena gráfica el despacho salía oscuro y morado, con una línea de puntos en la balda. Ahora las lámparas alumbran más y los muebles son de roble.
- La linterna se atenúa de cerca: los papeles y los cajones ya no salen en blanco. Vale para el registro y para las escenas del crimen.
