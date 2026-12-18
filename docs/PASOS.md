# Qué hay que hacer, paso a paso

## 1. Poner la clave secreta de Supabase (solo para crear tablets desde la app)
1. Entra a https://supabase.com/dashboard e inicia sesión.
2. Abre el proyecto **astra-inventario** (organización "ASTRA Bolivia").
3. Menú de la izquierda → ⚙ **Project Settings** → **API Keys**.
4. En "Secret keys" toca **Copy** en la clave que empieza con `sb_secret_...`. No la compartas con nadie.
5. Abre el archivo `L:\AstraBolivia\astra-inventario\.env.local` con el Bloc de notas.
6. Busca la línea `SUPABASE_SECRET_KEY=` y pega la clave justo después del `=` (sin comillas ni espacios).
7. Guarda. Si la app está corriendo, ciérrala y vuelve a abrirla (`npm run dev`).

## 2. Traer los productos reales desde el Google Sheet
1. Abre "ASTRA Bolivia - Sistema de Inventario Oficial" y ve a la pestaña **PRODUCTOS**.
2. Archivo → Descargar → **Valores separados por comas (.csv)**.
3. En la app entra con el admin → **Ajustes** → "Traer el Excel de ASTRA" → elige el archivo.
4. Revisa el resumen que sale antes de confirmar.

## 3. Tu cuenta real
Dime el correo con el que quieres entrar y creo tu admin real. Luego, en **Personas → Invitar persona**, invitas al resto con su correo.

## 4. Antes de entregar a ASTRA
1. **Ajustes → Borrar datos de ejemplo.**
2. Borrar las cuentas de prueba (`*@astra.test`) desde Supabase → Authentication → Users.
3. Pasar el proyecto de Supabase a la organización de ASTRA (o crear uno nuevo con ellos).
4. Publicar en Vercel con las mismas variables del `.env.local` y poner la dirección en Supabase → Authentication → URL Configuration.

## Cuentas de prueba
Están en `.demo-credenciales.txt` (no se sube a Git). Una por rol: admin, directivo, staff, mentor, consulta y tablet.

| Rol | Qué puede hacer |
|---|---|
| Administrador | Todo: personas, ajustes, borrar, importar |
| Directivo | Ve todo, autoriza bajas y préstamos externos, edita inventario |
| Staff | Edita lo de sus cuartos, repone, cuenta, da de baja con autorización |
| Mentor | Solo saca, presta y devuelve lo que es suyo |
| Consulta | Solo mira |
| Tablet | Cuenta fija de un cuarto: la persona pone su PIN y saca, presta o devuelve |
