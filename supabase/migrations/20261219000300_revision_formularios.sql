-- Revisión de formularios.

-- 1) Qué equipos no están en casa (solo los códigos, sin decir quién los tiene).
--    Los mentores y las visitas no ven préstamos ajenos, y por eso el sistema les mostraba
--    como libre un equipo que ya estaba prestado.
create or replace function public.activos_afuera()
returns text[]
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not exists (select 1 from public.personas where id = (select privado.mi_persona()) and activo) then
    raise exception 'Tu cuenta no está activa';
  end if;
  return coalesce((select array_agg(distinct m.activo) from public.prestamos pr join public.movimientos m on m.id = pr.salida
    where pr.devolucion is null and m.activo is not null), '{}');
end $$;
revoke all on function public.activos_afuera() from public, anon;
grant execute on function public.activos_afuera() to authenticated;

-- 2) "Volvió revisar" se lee mal: ahora dice "Volvió para revisar".
do $$
declare v text;
begin
  select pg_get_functiondef(p.oid) into v from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'privado' and p.proname = 'devolver_prest';
  v := replace(v, $q$'Volvió ' || p_estado end$q$, $q$'Volvió ' || case when p_estado = 'revisar' then 'para revisar' else p_estado end end$q$);
  v := replace(v, $q$concat('Volvió ', p_estado, ': '$q$, $q$concat('Volvió ', case when p_estado = 'revisar' then 'para revisar' else p_estado end, ': '$q$);
  if position('para revisar' in v) = 0 then raise exception 'No se encontró el texto a cambiar'; end if;
  execute v;
end $$;
update public.movimientos set motivo = replace(motivo, 'Volvió revisar', 'Volvió para revisar') where motivo like 'Volvió revisar%';
update public.avisos set mensaje = replace(mensaje, 'Volvió revisar', 'Volvió para revisar') where mensaje like 'Volvió revisar%';

-- 3) Un mueble sin ancho o sin largo queda invisible en el plano: la base ya no lo acepta.
--    (not valid: se aplica a lo nuevo sin frenar por lo que ya hay)
alter table public.muebles add constraint muebles_tamano_check check (ancho >= 1 and ancho <= 100 and fondo >= 1 and fondo <= 100) not valid;
