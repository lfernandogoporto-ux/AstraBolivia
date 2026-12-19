-- Qué material está prestado y qué día vuelve, sin decir quién lo tiene.
-- Los mentores y las visitas no ven préstamos ajenos: sin esto, sus totales y el aviso
-- "falta material" de las reservas no coincidían con lo que ve el staff.
create or replace function public.material_afuera()
returns table (activo text, producto text, cantidad integer, vuelve_el date)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if not exists (select 1 from public.personas p where p.id = (select privado.mi_persona()) and p.activo) then
    raise exception 'Tu cuenta no está activa';
  end if;
  return query
    select m.activo, coalesce(a.producto, s.producto), m.cantidad, pr.vuelve_el
    from public.prestamos pr
    join public.movimientos m on m.id = pr.salida
    left join public.activos a on a.codigo = m.activo
    left join public.stock s on s.id = m.stock_id
    where pr.devolucion is null;
end $$;
revoke all on function public.material_afuera() from public, anon;
grant execute on function public.material_afuera() to authenticated;
