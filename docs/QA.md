# QA de permisos por rol — 8 de diciembre de 2026

**Resultado: 31 de 31 pruebas pasan con los 7 perfiles (217 comprobaciones).**

Se probó directamente contra la base de Supabase, como si cada persona entrara con su sesión. El script
`supabase/pruebas/qa_roles.sql` crea personas y datos de prueba, intenta cada acción con cada rol y deshace todo
al terminar. Después de correrlo, la base quedó igual que antes (0 personas, 0 productos, 0 movimientos).

Para repetirlo: abre el SQL Editor de Supabase, pega el archivo y ejecútalo. La última tabla debe decir `pasa = true` en todas las filas.

## Perfiles

| # | Perfil | Quién es |
|---|---|---|
| 1 | Admin | Maneja todo: personas, cuartos, precios |
| 2 | Directivo | Ve y autoriza todo, edita inventario y precios |
| 3 | Staff | Responsable del cuarto M; arma el plano solo de su cuarto |
| 4 | Mentor | Saca y devuelve lo suyo |
| 5 | Solo consulta | Mira el inventario, no toca nada |
| 6 | Sin ficha | Tiene cuenta, pero nadie lo invitó |
| 7 | Anónimo | Sin sesión |

## Matriz (S = puede, N = no puede; todo coincide con lo esperado)

| Prueba | Adm | Dir | Stf | Men | Con | SinF | Anon |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| 01 Ver el inventario | S | S | S | S | S | N | N |
| 02 Ver al equipo | S | S | S | S | S | N | N |
| 03 Ver precios | S | S | S | N | N | N | N |
| 04 Cambiar un precio | S | S | N | N | N | N | N |
| 05 Ver correos de otros | S | S | N | N | N | N | N |
| 06 Ver su propio correo | S | S | S | S | S | N | N |
| 07 Crear un producto | S | S | S | N | N | N | N |
| 08 Armar el plano de su cuarto | S | S | S | N | N | N | N |
| 09 Armar el plano de otro cuarto | S | S | N | N | N | N | N |
| 10 Subirse a sí mismo a Admin | S | N | N | N | N | N | N |
| 11 Crear una persona | S | N | N | N | N | N | N |
| 12 Asignar un cuarto | S | N | N | N | N | N | N |
| 13 Cambiar los ambientes | S | N | N | N | N | N | N |
| 14 Sacar material | S | S | S | S | N | N | N |
| 15 Sacar a nombre de otro | N | N | N | N | N | N | N |
| 16 Prestar afuera sin autorización | S | S | N | N | N | N | N |
| 17 Prestar afuera con autorización | S | S | S | S | N | N | N |
| 18 Autorizarse a sí mismo | N | N | N | N | N | N | N |
| 19 Dar de baja | S | S | N | N | N | N | N |
| 20 Sacar más de lo que hay | N | N | N | N | N | N | N |
| 21 Devolver sin haber sacado | S | S | S | N | N | N | N |
| 22 Préstamo a su nombre | S | S | S | S | N | N | N |
| 23 Préstamo a nombre de otro | S | S | S | N | N | N | N |
| 24 Alargar el plazo de un préstamo | N | N | N | N | N | N | N |
| 25 Ver movimientos de otros | S | S | S | N | N | N | N |
| 26 Borrar movimientos | N | N | N | N | N | N | N |
| 27 Editar movimientos | N | N | N | N | N | N | N |
| 28 Cambiar el stock a mano | N | N | N | N | N | N | N |
| 29 Crear un aviso | S | S | S | S | N | N | N |
| 30 Leer los PIN | N | N | N | N | N | N | N |
| 31 Probar PINs por su cuenta | N | N | N | N | N | N | N |

Notas:
- En la 10, el Admin "puede" porque ya es Admin: el cambio no le da nada nuevo. Nadie más se puede subir de rol.
- En la 21, Admin, Directivo y Staff pueden registrar una devolución sin préstamo abierto porque a veces aparece material que nadie anotó. El Mentor no.
- Movimientos y stock no se editan ni se borran: un error se corrige con un movimiento de ajuste, así queda el historial.
- Los PIN de las tablets solo se revisan desde el servidor (con la clave secreta), y a los 5 intentos fallidos la persona queda bloqueada 15 minutos.

## Pruebas de la app web

| Prueba | Resultado |
|---|---|
| Entrar a `/inicio` sin sesión manda a `/entrar` | Pasa |
| Cabeceras de seguridad (CSP, X-Frame-Options DENY, HSTS) en todas las páginas | Pasa |
| El link del correo no deja saltar a otro sitio (`siguiente=//otro.com`) | Pasa |
| Portada sin scroll de costado en 320, 375, 800 y 1440 px | Pasa |
| Plano de cuartos: se elige con el dedo, con el mouse y con teclado (botones) | Pasa |
| `npm audit`, lint, typecheck y build | Pasa, 0 vulnerabilidades |

## Pruebas automáticas AAA (`npm test`)

37 pruebas, todas en formato Arrange / Act / Assert. Corren solas en GitHub con cada cambio.

| Archivo | Qué prueba | Pruebas |
|---|---|:-:|
| `pruebas/rutas.test.ts` | Qué páginas se ven sin sesión y que el regreso no salte a otro sitio | 17 |
| `pruebas/proxy.test.ts` | Sin sesión a `/inicio` manda a `/entrar`; las públicas pasan; con sesión pasa | 6 |
| `pruebas/callback.test.ts` | Vuelta de los links del correo, código vencido, sin código | 4 |
| `pruebas/FormEntrar.test.tsx` | Abre en correo y contraseña (sin Google), entrar, contraseña mala, olvidé mi contraseña, link vencido | 5 |
| `pruebas/PlanoInteractivo.test.tsx` | Cuarto inicial, 9 botones, cambiar con mouse y con teclado, cuarto vacío | 5 |

Para saber si las pruebas detectan errores de verdad, se rompió a propósito la regla de páginas públicas: fallaron 2 pruebas, como tenía que ser. Después se devolvió la regla a como estaba.

## Lo que falta probar cuando existan las pantallas

- Inicio de sesión real con correo y contraseña (falta crear la primera persona). Google quedó fuera por ahora.
- Tablets con PIN (la pantalla todavía no existe).
- Recuperar contraseña (la página `/cuenta/clave` todavía no existe).

## Actualización 18 de diciembre de 2026

Se agregaron 3 casos a `supabase/pruebas/qa_roles.sql` (32 al 34): mover un mueble del cuarto que cuida, mover uno de otro
cuarto y crear un tablero de herramientas. Los 34 casos pasan con los 7 tipos de cuenta y no queda nada guardado.
La prueba usa sus propios códigos (`QAQ-QAQ-…`) para no chocar con el inventario cargado.
