-- Las tablets entran con su propia cuenta; el PIN se revisa dentro de la base (con bloqueo a los 5 intentos).
drop function public.tablet_pin_ok(uuid, text);
drop function public.tablet_mov_registrar(uuid, uuid, public.tipo_movimiento, uuid, text, int, text, uuid, boolean, text, text, text, text, uuid, date);
drop function public.tablet_mov_devolver(uuid, bigint, text, text);

create function privado.tablet_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.tablets where user_id = (select auth.uid()) and activa $$;
revoke execute on function privado.tablet_id() from public, anon, authenticated;

create function public.tablet_pin_ok(p_persona uuid, p_pin text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if privado.tablet_id() is null then raise exception 'Solo las tablets pueden hacer esto'; end if;
  return privado.verificar_pin(p_persona, p_pin);
end $$;

create function public.tablet_mov_registrar(
  p_hizo uuid, p_pin text, p_tipo public.tipo_movimiento, p_stock uuid default null, p_activo text default null, p_cantidad int default 1,
  p_para text default null, p_persona uuid default null, p_externo boolean default false, p_institucion text default null,
  p_motivo text default null, p_uso text default null, p_rama text default null, p_autorizado uuid default null, p_vuelve date default null
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_tab uuid := privado.tablet_id();
begin
  if v_tab is null then raise exception 'Solo las tablets pueden hacer esto'; end if;
  if not privado.verificar_pin(p_hizo, p_pin) then raise exception 'PIN incorrecto'; end if;
  return privado.registrar_mov(p_hizo, p_tipo, p_stock, p_activo, p_cantidad, p_para, p_persona, p_externo, p_institucion, p_motivo, p_uso, p_rama, p_autorizado, p_vuelve, v_tab);
end $$;

create function public.tablet_mov_devolver(p_hizo uuid, p_pin text, p_prestamo bigint, p_estado text default 'bueno', p_nota text default null) returns bigint
language plpgsql security definer set search_path = ''
as $$
begin
  if privado.tablet_id() is null then raise exception 'Solo las tablets pueden hacer esto'; end if;
  if not privado.verificar_pin(p_hizo, p_pin) then raise exception 'PIN incorrecto'; end if;
  return privado.devolver_prest(p_hizo, p_prestamo, p_estado, p_nota);
end $$;

-- El administrador pone o cambia el PIN de una persona desde la app.
create function public.admin_poner_pin(p_persona uuid, p_pin text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not (select privado.es('admin')) then raise exception 'Solo el administrador puede cambiar PIN'; end if;
  perform privado.poner_pin(p_persona, p_pin);
end $$;

revoke execute on function public.tablet_pin_ok, public.tablet_mov_registrar, public.tablet_mov_devolver, public.admin_poner_pin from public, anon, authenticated;
grant execute on function public.tablet_pin_ok, public.tablet_mov_registrar, public.tablet_mov_devolver, public.admin_poner_pin to authenticated;
grant execute on function privado.poner_pin(uuid, text) to postgres;

-- Una tablet solo ve a quién tiene PIN puesto (no su PIN): lista de gente para elegir en la pantalla.
create view public.personas_con_pin with (security_invoker = true) as
  select p.id from public.personas p join privado.pines x on x.persona_id = p.id where p.activo;
revoke all on public.personas_con_pin from anon;
grant select on public.personas_con_pin to authenticated;
