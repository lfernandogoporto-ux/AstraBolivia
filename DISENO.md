# Diseño de ASTRA Inventario

Plan corto, hecho con la skill `frontend-design` antes de programar. Si algo cambia, se actualiza aquí.

## Para quién y para qué
- Mentores, staff y directivos de ASTRA Bolivia (Academy, Astra Rocket Lab, Observatorio…), en Cochabamba.
- Se usa sobre todo en **tablets fijas en cada cuarto** y en el celular. Tiene que leerse de lejos y tocarse con el dedo.
- Trabajo principal: encontrar algo, sacarlo y devolverlo en segundos, dejando quién fue.

## Idea
El **plano del edificio** es la identidad: el mismo croquis que dibujó el equipo, trazado como un plano de ingeniería. ASTRA hace cohetes y observa el cielo, así que la app se siente como un tablero de misión: precisa, tranquila y con números grandes y claros. Nada de decoración espacial (planetas, estrellas de relleno).

## Colores
| Nombre | Hex | Uso |
|---|---|---|
| Noche | `#0b1f4b` | fondos de marca, barra, plano |
| Tinta | `#0d1530` | texto |
| Tiza | `#f3f5fa` | paneles claros |
| Órbita | `#2f6bff` | acción principal y selección |
| Señal | `#e0115f` | solo lo que necesita a una persona: agotado, atrasado, externo |
| Madera | `#c8a06a` | cartones y muebles |

## Letra
- **Saira** (semicondensada): títulos, códigos de ubicación (DNA-101) y números grandes, con cifras tabulares. Recuerda la rotulación técnica aeroespacial.
- **Red Hat Text**: todo lo demás.
- Nada en mayúsculas sostenidas para etiquetas; frases en minúscula normal.

## Movimiento
- Un solo momento orquestado: el plano del edificio se traza al abrir la pantalla de entrada.
- El resto del movimiento responde a lo que hace la persona (abrir, confirmar, mover), corto y suave.
- Con "reducir movimiento" activado, todo aparece sin animación.

## Reglas
- La magenta se gana: si está en pantalla es porque alguien tiene que hacer algo.
- Los códigos son protagonistas: grandes y legibles.
- Botones de al menos 44 px; en la tablet, de 56 px.
- Textos cortos, en español de Bolivia, con verbos claros ("Sacar", "Devolver", "Reponer").
