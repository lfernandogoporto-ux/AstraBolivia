-- activos_afuera() quedó sin uso: la reemplazó material_afuera() (con fecha de vuelta).
-- Una función que nadie llama solo deja una puerta más abierta, así que se quita.
drop function if exists public.activos_afuera();
