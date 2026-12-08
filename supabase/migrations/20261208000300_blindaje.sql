-- Blindaje después de la auditoría del 8 de diciembre de 2026.
-- 1. Los PIN salen de "personas": un hash de 4 dígitos se adivina en segundos si alguien lo puede leer.
-- 2. Correo y teléfono pasan a su propia tabla: solo los ven el Admin, el Directivo y la propia persona.
-- 3. La cuenta se une a su ficha solo cuando el correo está confirmado.
-- 4. Movimientos y préstamos se validan en la base: nadie autoriza por otro ni devuelve lo que no sacó.

-- ---------- 1. PIN en un esquema que la API no expone ----------
create table privado.pines (
  persona_id uuid primary key references public.personas (id) on delete cascade,
  pin_hash text not null,
  intentos smallint not null default 0,
  bloqueado_hasta timestamptz,
  cambiado_en timestamptz not null default now()
);
alter table privado.pines enable row level security; -- sin políticas: solo las funciones de abajo lo tocan
revoke all on privado.pines from public, anon, authenticated;

alter table public.personas drop column pin_hash;

-- Pone o cambia el PIN (lo llama el servidor con la clave secreta).
create function privado.poner_pin(p_persona uuid, p_pin text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_pin !~ '^[0-9]{4}$' then raise exception 'El PIN debe tener 4 dígitos'; end if;
  insert into privado.pines (persona_id, pin_hash)
  values (p_persona, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
  on conflict (persona_id) do update
    set pin_hash = excluded.pin_hash, intentos = 0, bloqueado_hasta = null, cambiado_en = now();
end $$;

-- Revisa un PIN. A los 5 intentos fallidos la persona queda bloqueada 15 minutos.
create function privado.verificar_pin(p_persona uuid, p_pin text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare r privado.pines;
begin
  select * into r from privado.pines where persona_id = p_persona for update;
  if not found then return false; end if;
  if r.bloqueado_hasta is not null and r.bloqueado_hasta > now() then return false; end if;
  if r.pin_hash = extensions.crypt(p_pin, r.pin_hash) then
    update privado.pines set intentos = 0, bloqueado_hasta = null where persona_id = p_persona;
    return true;
  end if;
  update privado.pines
    set intentos = case when r.intentos + 1 >= 5 then 0 else r.intentos + 1 end,
        bloqueado_hasta = case when r.intentos + 1 >= 5 then now() + interval '15 minutes' else null end
    where persona_id = p_persona;
  return false;
end $$;

revoke execute on function privado.poner_pin(uuid, text) from public, anon, authenticated;
revoke execute on function privado.verificar_pin(uuid, text) from public, anon, authenticated;
grant usage on schema privado to service_role;
grant execute on function privado.poner_pin(uuid, text) to service_role;
grant execute on function privado.verificar_pin(uuid, text) to service_role;

-- ---------- 2. Datos de contacto aparte ----------
create table public.personas_contacto (
  persona_id uuid primary key references public.personas (id) on delete cascade,
  correo text unique check (correo is null or correo = lower(correo)),
  telefono text
);
alter table public.personas_contacto enable row level security;
alter table public.personas drop column correo;
alter table public.personas drop column telefono;

create policy "ver contacto" on public.personas_contacto for select to authenticated
  using ((select privado.es('admin', 'directivo')) or persona_id = (select privado.mi_persona()));
create policy "admin contacto: crear" on public.personas_contacto for insert to authenticated
  with check ((select privado.es('admin')));
create policy "admin contacto: editar" on public.personas_contacto for update to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "admin contacto: borrar" on public.personas_contacto for delete to authenticated
  using ((select privado.es('admin')));
grant select, insert, update, delete on public.personas_contacto to authenticated;
revoke all on public.personas_contacto from anon;

-- ---------- 3. Unir cuenta y ficha solo con correo confirmado ----------
create or replace function privado.unir_persona() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.email_confirmed_at is null then return new; end if;
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then return new; end if;
  update public.personas p set user_id = new.id
  from public.personas_contacto c
  where c.persona_id = p.id and c.correo = lower(new.email) and p.user_id is null;
  return new;
end $$;
revoke execute on function privado.unir_persona() from public, anon, authenticated;
drop trigger unir_persona on auth.users;
create trigger unir_persona after insert or update of email_confirmed_at on auth.users
  for each row execute function privado.unir_persona();

-- ---------- 4. Validar movimientos antes de guardarlos ----------
create function privado.validar_movimiento() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare rol_quien public.rol;
begin
  new.creado_en := now(); -- la hora la pone la base, no el celular

  if new.autorizado_por is not null and not exists (
    select 1 from public.personas
    where id = new.autorizado_por and activo and puede_autorizar and id <> new.hizo
  ) then
    raise exception 'La autorización tiene que venir de otra persona que pueda autorizar';
  end if;

  select rol into rol_quien from public.personas where id = new.hizo;
  if rol_quien = 'mentor' and new.tipo = 'devolucion' and not exists (
    select 1 from public.prestamos p join public.movimientos s on s.id = p.salida
    where p.persona_id = new.hizo and p.devolucion is null
      and s.stock_id is not distinct from new.stock_id
      and s.activo is not distinct from new.activo
      and new.cantidad <= s.cantidad
  ) then
    raise exception 'Solo puedes devolver algo que tienes prestado';
  end if;

  return new;
end $$;
revoke execute on function privado.validar_movimiento() from public, anon, authenticated;
create trigger validar_movimiento before insert on public.movimientos
  for each row execute function privado.validar_movimiento();

-- ---------- 5. Préstamos: cada quien los suyos ----------
drop policy "registrar préstamo" on public.prestamos;
create policy "registrar préstamo" on public.prestamos for insert to authenticated
  with check (
    exists (select 1 from public.movimientos m where m.id = salida and m.tipo in ('prestamo', 'salida'))
    and (
      (select privado.es('admin', 'directivo', 'staff'))
      or (
        (select privado.es('mentor'))
        and persona_id = (select privado.mi_persona())
        and exists (select 1 from public.movimientos m where m.id = salida and m.hizo = (select privado.mi_persona()))
      )
    )
  );

drop policy "cerrar préstamo" on public.prestamos;
create policy "cerrar préstamo" on public.prestamos for update to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')) or persona_id = (select privado.mi_persona()))
  with check (
    devolucion is not null
    and exists (select 1 from public.movimientos m where m.id = devolucion and m.tipo = 'devolucion')
    and (
      (select privado.es('admin', 'directivo', 'staff'))
      or (
        persona_id = (select privado.mi_persona())
        and exists (select 1 from public.movimientos m where m.id = devolucion and m.hizo = (select privado.mi_persona()))
      )
    )
  );
-- Al cerrar un préstamo solo se tocan estas dos columnas; quién, qué y cuándo vuelve quedan fijos.
revoke update on public.prestamos from authenticated;
grant update (devolucion, devuelto_en) on public.prestamos to authenticated;

-- ---------- 6. Higiene de permisos ----------
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;
