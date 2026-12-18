-- La cuenta de la tablet solo lee lo suyo (es "consulta"), así que no ve los préstamos de las personas.
-- Estas dos funciones le dan solo lo necesario: lo que debe la persona que puso su PIN, y qué equipos están afuera.
create or replace function public.tablet_prestamos(p_persona uuid, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if privado.tablet_id() is null then raise exception 'Solo las tablets pueden hacer esto'; end if;
  if not privado.verificar_pin(p_persona, p_pin) then raise exception 'PIN incorrecto'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', pr.id, 'vuelve_el', pr.vuelve_el, 'cantidad', m.cantidad, 'activo', m.activo,
      'producto', coalesce(a.producto, s.producto)) order by pr.vuelve_el)
    from public.prestamos pr
    join public.movimientos m on m.id = pr.salida
    left join public.activos a on a.codigo = m.activo
    left join public.stock s on s.id = m.stock_id
    where pr.persona_id = p_persona and pr.devolucion is null), '[]'::jsonb);
end $$;

create or replace function public.tablet_activos_afuera()
returns text[] language plpgsql security definer set search_path = '' as $$
begin
  if privado.tablet_id() is null then raise exception 'Solo las tablets pueden hacer esto'; end if;
  return coalesce((select array_agg(m.activo) from public.prestamos pr join public.movimientos m on m.id = pr.salida
    where pr.devolucion is null and m.activo is not null), '{}');
end $$;

revoke all on function public.tablet_prestamos(uuid, text), public.tablet_activos_afuera() from public, anon;
grant execute on function public.tablet_prestamos(uuid, text), public.tablet_activos_afuera() to authenticated;
