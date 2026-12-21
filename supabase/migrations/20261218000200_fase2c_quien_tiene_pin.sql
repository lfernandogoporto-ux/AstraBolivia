drop view public.personas_con_pin;
create function public.personas_con_pin() returns setof uuid
language sql stable security definer set search_path = ''
as $$ select p.id from public.personas p join privado.pines x on x.persona_id = p.id where p.activo and (select privado.mi_rol()) is not null $$;
revoke execute on function public.personas_con_pin() from public, anon;
grant execute on function public.personas_con_pin() to authenticated;
