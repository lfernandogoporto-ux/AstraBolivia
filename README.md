# ASTRA Inventario

Sistema de inventario de ASTRA Bolivia: qué hay, dónde está y quién lo tiene. Es una PWA (se instala en tablets y celulares) hecha con Next.js y Supabase.

## Para arrancar

1. Copia `.env.example` como `.env.local` y pon los datos del proyecto de ASTRA en Supabase.
2. `npm install`
3. `npm run dev` y abre http://localhost:3000

## Qué hay

- `src/app/entrar`: pantalla de entrada (correo y contraseña; solo para personas invitadas).
- `src/app/auth/callback`: vuelta de los links del correo (invitación y nueva contraseña).
- `src/proxy.ts` y `src/lib/supabase`: sesión con cookies, como lo indica Supabase para Next.js.
- `supabase/migrations`: la base de datos (tablas como en el Sheet, roles y permisos con RLS). Ya está aplicada en el proyecto `astra-inventario` de Supabase (São Paulo).
- `DISENO.md`: colores, letras y reglas de diseño.

## Roles

Administrador, Directivo, Staff (con cuartos a cargo), Mentor, Tablet del cuarto y Solo consulta. El rol vive en la tabla `personas`, nunca en datos que el usuario pueda editar.

## Pruebas

Todas siguen el formato AAA: **Arrange** (preparar), **Act** (hacer la acción) y **Assert** (comprobar).

- `npm test`: pruebas de la app (Vitest + Testing Library) en `pruebas/`. Cubren quién pasa a cada página, la vuelta de los links del correo, el formulario de entrada y el plano de cuartos.
- `npm run test:ver`: las mismas pruebas, pero se repiten solas cada vez que guardas un archivo.
- `supabase/pruebas/qa_roles.sql`: permisos de cada rol en la base. Pégalo en el SQL Editor de Supabase; no deja nada guardado. El resultado está en `docs/QA.md`.

## Seguridad

- Cada tabla tiene RLS. Quien no tiene ficha en `personas` no ve nada, aunque logre crear una cuenta.
- Los precios están en `productos_costos`: los mentores no los ven.
- Correo y teléfono están en `personas_contacto`: solo los ven el Admin, el Directivo y la propia persona.
- Los PIN de las tablets están en `privado.pines`, fuera de la API. Solo el servidor los revisa con `privado.verificar_pin`, y a los 5 intentos fallidos la persona queda bloqueada 15 minutos.
- La cuenta se une a su ficha solo cuando el correo está confirmado.
- La base valida cada movimiento: nadie autoriza por otro, nadie devuelve lo que no sacó, la hora la pone la base y los movimientos no se borran ni se editan.
- La app manda cabeceras de seguridad (CSP, HSTS, sin iframes ajenos) y solo redirige a rutas del propio sitio.
- `SUPABASE_SECRET_KEY` vive solo en el servidor. Nunca lleva `NEXT_PUBLIC_` ni se sube a git.

## Publicar en Vercel

1. En Vercel: Add New, Project, importar este repositorio. Vercel detecta Next.js solo.
2. En Environment Variables poner las tres de `.env.example` (`SUPABASE_SECRET_KEY` sin marcarla como pública).
3. Deploy. Después, en Supabase, Authentication, URL Configuration: poner la dirección de Vercel como Site URL y agregar `https://TU-DOMINIO/auth/callback` en Redirect URLs.
