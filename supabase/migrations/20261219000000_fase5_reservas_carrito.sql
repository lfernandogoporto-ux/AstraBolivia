-- Fase 5: reservas de material para cursos y talleres, y sacar varias cosas de una vez (carrito).

-- ---------- 1. tablas ----------
create table public.reservas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (length(btrim(titulo)) between 2 and 120),
  fecha date not null,
  hora_inicio time,
  hora_fin time,
  rama text references public.ramas(codigo),
  ambiente char(1) references public.ambientes(letra),
  persona_id uuid references public.personas(id),
  presta boolean not null default true,
  notas text check (notas is null or length(notas) <= 500),
  estado text not null default 'apartada' check (estado in ('apartada', 'entregada', 'cancelada')),
  creado_por uuid references public.personas(id) default privado.mi_persona(),
  creado_en timestamptz not null default now(),
  entregada_en timestamptz,
  ejemplo boolean not null default false,
  check (hora_fin is null or hora_inicio is null or hora_fin > hora_inicio)
);
comment on table public.reservas is 'Material apartado para un curso o taller en una fecha.';

create table public.reserva_items (
  reserva_id uuid not null references public.reservas(id) on delete cascade,
  producto text not null references public.productos(codigo) on update cascade,
  cantidad int not null check (cantidad between 1 and 999),
  primary key (reserva_id, producto)
);

create index reservas_fecha_idx on public.reservas (fecha) where estado = 'apartada';
create index reservas_persona_idx on public.reservas (persona_id);
create index reservas_creado_por_idx on public.reservas (creado_por);
create index reserva_items_producto_idx on public.reserva_items (producto);

-- ---------- 2. quién puede qué ----------
-- Todos los que entran ven el calendario. Staff, directivos y admin manejan todas;
-- un mentor solo crea y cambia las suyas (donde es responsable o la creó).
create function privado.puede_reserva(p_persona uuid, p_creado uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select privado.es('admin', 'directivo', 'staff')
          or (privado.es('mentor') and (p_persona = privado.mi_persona() or p_creado = privado.mi_persona())) $$;
revoke execute on function privado.puede_reserva(uuid, uuid) from public, anon;
grant execute on function privado.puede_reserva(uuid, uuid) to authenticated;

alter table public.reservas enable row level security;
alter table public.reserva_items enable row level security;
revoke all on public.reservas, public.reserva_items from anon;

create policy "ver reservas" on public.reservas for select to authenticated using (true);
create policy "crear reservas" on public.reservas for insert to authenticated
  with check ((select privado.es('admin', 'directivo', 'staff')) or ((select privado.es('mentor')) and persona_id = (select privado.mi_persona())));
create policy "cambiar reservas" on public.reservas for update to authenticated
  using ((select privado.puede_reserva(persona_id, creado_por)))
  with check ((select privado.es('admin', 'directivo', 'staff')) or ((select privado.es('mentor')) and persona_id = (select privado.mi_persona())));
create policy "borrar reservas" on public.reservas for delete to authenticated
  using ((select privado.puede_reserva(persona_id, creado_por)));

create policy "ver material reservado" on public.reserva_items for select to authenticated using (true);
create policy "poner material reservado" on public.reserva_items for insert to authenticated
  with check (exists (select 1 from public.reservas r where r.id = reserva_id and r.estado = 'apartada' and (select privado.puede_reserva(r.persona_id, r.creado_por))));
create policy "cambiar material reservado" on public.reserva_items for update to authenticated
  using (exists (select 1 from public.reservas r where r.id = reserva_id and r.estado = 'apartada' and (select privado.puede_reserva(r.persona_id, r.creado_por))));
create policy "quitar material reservado" on public.reserva_items for delete to authenticated
  using (exists (select 1 from public.reservas r where r.id = reserva_id and (select privado.puede_reserva(r.persona_id, r.creado_por))));

-- ---------- 3. sacar una lista de cosas de una vez ----------
-- p_items: [{"producto": "ART-PIN-001", "cantidad": 3}, ...]. Toma de los lugares con más cantidad;
-- lo que se gasta sale como salida; lo reutilizable vuelve (préstamo) si hay fecha de vuelta;
-- los equipos con código salen de a uno (unidades libres). Si algo no alcanza, no sale nada.
create function privado.sacar_lista(p_hizo uuid, p_items jsonb, p_para text, p_persona uuid, p_uso text, p_rama text, p_vuelve date, p_motivo text)
returns int
language plpgsql security definer set search_path = ''
as $$
declare it record; st record; ac record; v_tipo text; falta int; toma int; n int := 0;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'La lista está vacía'; end if;
  if jsonb_array_length(p_items) > 60 then raise exception 'Son demasiadas cosas de una vez (máximo 60)'; end if;
  for it in select x.producto, sum(x.cantidad)::int as cantidad
            from jsonb_to_recordset(p_items) as x(producto text, cantidad int) group by x.producto loop
    if it.cantidad is null or it.cantidad < 1 then raise exception 'Cantidad inválida para %', it.producto; end if;
    select tipo_bien::text into v_tipo from public.productos where codigo = it.producto and activo;
    if v_tipo is null then raise exception 'No existe el producto %', it.producto; end if;
    falta := it.cantidad;
    if v_tipo = 'activo' then
      for ac in select a.codigo from public.activos a
                where a.producto = it.producto and a.estado !~* '^(baja|da[nñ]ado|roto|perdido|en reparaci)'
                  and not exists (select 1 from public.prestamos pr join public.movimientos s on s.id = pr.salida where s.activo = a.codigo and pr.devolucion is null)
                order by a.codigo loop
        exit when falta = 0;
        perform privado.registrar_mov(p_hizo, 'prestamo'::public.tipo_movimiento, null, ac.codigo, 1,
          p_para => p_para, p_persona => p_persona, p_uso => p_uso, p_rama => p_rama, p_vuelve => coalesce(p_vuelve, (now() at time zone 'America/La_Paz')::date + 1), p_motivo => p_motivo);
        falta := falta - 1; n := n + 1;
      end loop;
    else
      for st in select id, cantidad from public.stock where producto = it.producto and cantidad > 0 order by cantidad desc loop
        exit when falta = 0;
        toma := least(falta, st.cantidad);
        perform privado.registrar_mov(p_hizo, (case when p_vuelve is null or v_tipo = 'consumible' then 'salida' else 'prestamo' end)::public.tipo_movimiento, st.id, null, toma,
          p_para => p_para, p_persona => p_persona, p_uso => p_uso, p_rama => p_rama, p_vuelve => case when v_tipo = 'consumible' then null else p_vuelve end, p_motivo => p_motivo);
        falta := falta - toma; n := n + 1;
      end loop;
    end if;
    if falta > 0 then raise exception 'No alcanza: % (faltan %)', (select nombre from public.productos where codigo = it.producto), falta; end if;
  end loop;
  return n;
end $$;

create function public.carrito_sacar(p_items jsonb, p_para text, p_persona uuid default null, p_uso text default null, p_rama text default null, p_vuelve date default null)
returns int
language sql security definer set search_path = ''
as $$ select privado.sacar_lista(privado.mi_persona(), p_items, p_para, p_persona, p_uso, p_rama, p_vuelve, 'Carrito') $$;

-- Entrega todo lo reservado y marca la reserva como entregada.
create function public.reserva_entregar(p_reserva uuid, p_para text default null, p_vuelve date default null)
returns int
language plpgsql security definer set search_path = ''
as $$
declare r public.reservas; v_items jsonb; v_quien text; n int;
begin
  select * into r from public.reservas where id = p_reserva for update;
  if r.id is null then raise exception 'No se encontró la reserva'; end if;
  if r.estado <> 'apartada' then raise exception 'Esa reserva ya fue entregada o cancelada'; end if;
  if not privado.puede_reserva(r.persona_id, r.creado_por) then raise exception 'Tu rol no puede entregar esta reserva'; end if;
  select jsonb_agg(jsonb_build_object('producto', producto, 'cantidad', cantidad)) into v_items from public.reserva_items where reserva_id = p_reserva;
  if v_items is null then raise exception 'La reserva no tiene material'; end if;
  v_quien := coalesce(nullif(btrim(p_para), ''), (select nombre from public.personas where id = r.persona_id), r.titulo);
  n := privado.sacar_lista(privado.mi_persona(), v_items, v_quien, r.persona_id, r.titulo, r.rama,
         case when r.presta then coalesce(p_vuelve, r.fecha) else null end, 'Reserva');
  update public.reservas set estado = 'entregada', entregada_en = now() where id = p_reserva;
  return n;
end $$;

revoke execute on function privado.sacar_lista from public, anon, authenticated;
revoke execute on function public.carrito_sacar, public.reserva_entregar from public, anon;
grant execute on function public.carrito_sacar, public.reserva_entregar to authenticated;

-- ---------- 4. en vivo ----------
alter publication supabase_realtime add table public.reservas, public.reserva_items;

-- ---------- 5. borrar ejemplos: también las reservas ----------
create or replace function public.borrar_datos_de_ejemplo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not (select privado.es('admin')) then raise exception 'Solo el administrador puede hacer esto'; end if;
  delete from public.reservas where ejemplo or persona_id in (select id from public.personas where ejemplo) or creado_por in (select id from public.personas where ejemplo);
  delete from public.reserva_items where producto in (select codigo from public.productos where ejemplo);
  delete from public.prestamos where salida in (select id from public.movimientos where stock_id in (select id from public.stock where ejemplo) or activo in (select codigo from public.activos where ejemplo));
  delete from public.movimientos where stock_id in (select id from public.stock where ejemplo) or activo in (select codigo from public.activos where ejemplo);
  delete from public.movimientos where hizo in (select id from public.personas where ejemplo) or autorizado_por in (select id from public.personas where ejemplo);
  delete from public.avisos where producto in (select codigo from public.productos where ejemplo) or creado_por in (select id from public.personas where ejemplo);
  delete from public.stock where ejemplo or producto in (select codigo from public.productos where ejemplo);
  delete from public.activos where ejemplo;
  delete from public.cajas where ejemplo;
  delete from public.kits where ejemplo;
  delete from public.muebles where ejemplo;
  delete from public.productos where ejemplo;
  delete from public.personas where ejemplo;
end $$;
revoke execute on function public.borrar_datos_de_ejemplo() from public, anon;
grant execute on function public.borrar_datos_de_ejemplo() to authenticated;
