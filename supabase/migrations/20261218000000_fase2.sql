-- ASTRA Inventario · fase 2
-- Mesas con cajas, funciones seguras para sacar / devolver / mover, avisos solos, kits, fotos y tablets con PIN.
-- Todas las reglas de quién puede qué viven en privado.registrar_mov y compañía: la app y las tablets pasan por ahí.

-- ---------- 1. columnas nuevas ----------
alter table public.muebles add column esquina text, add column ejemplo boolean not null default false;
alter table public.productos add column ejemplo boolean not null default false;
alter table public.stock add column ejemplo boolean not null default false;
alter table public.personas add column ejemplo boolean not null default false;
alter table public.cajas
  add column pos_x numeric check (pos_x between 0 and 100),     -- dónde está sobre la mesa (% del ancho)
  add column pos_y numeric check (pos_y between 0 and 100),     -- (% del fondo)
  add column fuera_con text,                                     -- si alguien se la llevó
  add column fuera_desde timestamptz,
  add column fuera_vuelve_el date,
  add column ejemplo boolean not null default false;
alter table public.activos
  add column pos_x numeric check (pos_x between 0 and 100),
  add column pos_y numeric check (pos_y between 0 and 100),
  add column foto_url text,
  add column ultimo_mantenimiento date,
  add column mantenimiento_cada_dias int check (mantenimiento_cada_dias > 0),
  add column ejemplo boolean not null default false;

-- ---------- 2. historial de cajas, kits ----------
create table public.movimientos_caja (
  id bigint generated always as identity primary key,
  caja_id uuid not null references public.cajas (id) on delete cascade,
  tipo text not null check (tipo in ('sale', 'vuelve', 'mueve')),
  hizo uuid not null references public.personas (id),
  para text,
  vuelve_el date,
  desde_mueble uuid references public.muebles (id) on delete set null,
  hacia_mueble uuid references public.muebles (id) on delete set null,
  creado_en timestamptz not null default now()
);
create index on public.movimientos_caja (caja_id, creado_en desc);
create index on public.movimientos_caja (hizo);
alter table public.movimientos_caja enable row level security;
create policy "ver historial de cajas" on public.movimientos_caja for select to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')));

create table public.kits (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  rama text references public.ramas (codigo),
  activo boolean not null default true,
  ejemplo boolean not null default false
);
create index on public.kits (rama);
create table public.kit_items (
  kit_id uuid not null references public.kits (id) on delete cascade,
  producto text not null references public.productos (codigo) on delete cascade,
  cantidad int not null check (cantidad > 0),
  primary key (kit_id, producto)
);
create index on public.kit_items (producto);
alter table public.kits enable row level security;
alter table public.kit_items enable row level security;
create policy "ver kits" on public.kits for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver items de kits" on public.kit_items for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "kits: crear" on public.kits for insert to authenticated with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "kits: editar" on public.kits for update to authenticated using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "kits: borrar" on public.kits for delete to authenticated using ((select privado.es('admin', 'directivo', 'staff')));
create policy "items de kits: crear" on public.kit_items for insert to authenticated with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "items de kits: editar" on public.kit_items for update to authenticated using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "items de kits: borrar" on public.kit_items for delete to authenticated using ((select privado.es('admin', 'directivo', 'staff')));

revoke all on public.movimientos_caja, public.kits, public.kit_items from anon;
grant select on public.movimientos_caja to authenticated;
grant select, insert, update, delete on public.kits, public.kit_items to authenticated;

-- ---------- 3. registrar un movimiento (una sola puerta, con todas las reglas) ----------
create function privado.registrar_mov(
  p_hizo uuid, p_tipo public.tipo_movimiento, p_stock uuid, p_activo text, p_cantidad int,
  p_para text default null, p_persona uuid default null, p_externo boolean default false,
  p_institucion text default null, p_motivo text default null, p_uso text default null,
  p_rama text default null, p_autorizado uuid default null, p_vuelve date default null, p_tablet uuid default null
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean; v_id bigint; v_disp int;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act then raise exception 'Esa persona no está activa'; end if;
  if v_rol = 'consulta' then raise exception 'Tu rol solo permite consultar'; end if;
  if v_rol = 'mentor' and p_tipo not in ('salida', 'prestamo', 'devolucion') then raise exception 'Tu rol no puede hacer esto'; end if;
  if v_rol = 'staff' and p_tipo = 'baja' and p_autorizado is null then raise exception 'Una baja necesita que otra persona la autorice'; end if;
  if v_rol in ('mentor', 'staff') and p_externo and p_autorizado is null then raise exception 'Un préstamo a otra institución necesita autorización'; end if;
  if (p_stock is null) = (p_activo is null) then raise exception 'Falta indicar qué se mueve'; end if;
  if p_cantidad is null or p_cantidad < 1 then raise exception 'La cantidad tiene que ser 1 o más'; end if;
  if p_tipo = 'prestamo' and p_vuelve is null then raise exception 'Falta la fecha en que vuelve'; end if;

  if p_tipo in ('salida', 'prestamo', 'baja') and p_stock is not null then
    select cantidad into v_disp from public.stock where id = p_stock for update;
    if v_disp is null then raise exception 'No se encontró ese lugar'; end if;
    if p_cantidad > v_disp then raise exception 'Solo quedan % en ese lugar', v_disp; end if;
  end if;
  if p_activo is not null and p_cantidad <> 1 then raise exception 'Un activo se mueve de uno en uno'; end if;
  if p_activo is not null and p_tipo in ('salida', 'prestamo') and exists (
    select 1 from public.prestamos pr join public.movimientos s on s.id = pr.salida
    where s.activo = p_activo and pr.devolucion is null
  ) then raise exception 'Ese activo ya está prestado'; end if;

  insert into public.movimientos (tipo, stock_id, activo, cantidad, hizo, para, externo, institucion, motivo, uso, rama, autorizado_por, vuelve_el, tablet_id)
  values (p_tipo, p_stock, p_activo, p_cantidad, p_hizo, p_para, coalesce(p_externo, false), p_institucion, p_motivo, p_uso, p_rama, p_autorizado, p_vuelve, p_tablet)
  returning id into v_id;

  if p_tipo = 'prestamo' then
    insert into public.prestamos (salida, quien, persona_id, vuelve_el)
    values (v_id, coalesce(nullif(p_para, ''), 'Sin nombre'), case when v_rol = 'mentor' then p_hizo else p_persona end, p_vuelve);
  end if;
  return v_id;
end $$;

create function privado.devolver_prest(p_hizo uuid, p_prestamo bigint, p_estado text default 'bueno', p_nota text default null)
returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean; pr public.prestamos; s public.movimientos; v_id bigint; v_nombre text; v_amb char(1);
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol = 'consulta' then raise exception 'No puedes registrar devoluciones'; end if;
  select * into pr from public.prestamos where id = p_prestamo for update;
  if not found or pr.devolucion is not null then raise exception 'Ese préstamo ya se cerró o no existe'; end if;
  if v_rol = 'mentor' and pr.persona_id is distinct from p_hizo then raise exception 'Solo puedes devolver lo que tienes prestado'; end if;
  select * into s from public.movimientos where id = pr.salida;

  insert into public.movimientos (tipo, stock_id, activo, cantidad, hizo, para, motivo)
  values ('devolucion', s.stock_id, s.activo, s.cantidad, p_hizo, pr.quien,
          concat_ws(' · ', case when p_estado <> 'bueno' then 'Volvió ' || p_estado end, nullif(p_nota, '')))
  returning id into v_id;
  update public.prestamos set devolucion = v_id, devuelto_en = now() where id = p_prestamo;

  if p_estado <> 'bueno' then
    if s.activo is not null then
      update public.activos set estado = case when p_estado = 'dañado' then 'Dañado' else 'Para revisar' end where codigo = s.activo;
      select a.producto, m.ambiente into v_nombre, v_amb from public.activos a left join public.muebles m on m.id = a.mueble_id where a.codigo = s.activo;
      insert into public.avisos (tipo, producto, ambiente, mensaje, creado_por)
      values ('roto', v_nombre, v_amb, concat('Volvió ', p_estado, ': ', s.activo, coalesce(' · ' || nullif(p_nota, ''), '')), p_hizo);
    else
      select st.producto, m.ambiente into v_nombre, v_amb from public.stock st join public.muebles m on m.id = st.mueble_id where st.id = s.stock_id;
      insert into public.avisos (tipo, producto, ambiente, mensaje, creado_por)
      values ('roto', v_nombre, v_amb, concat('Volvió ', p_estado, ': ', v_nombre, coalesce(' · ' || nullif(p_nota, ''), '')), p_hizo);
    end if;
  end if;
  return v_id;
end $$;

-- Poner un producto en un lugar (crea el lugar si no existe y suma con una entrada). Solo admin, directivo y staff.
create function privado.colocar(
  p_hizo uuid, p_producto text, p_mueble uuid, p_lado smallint, p_nivel smallint, p_pos smallint,
  p_caja uuid, p_cantidad int, p_motivo text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean; v_id uuid;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol not in ('admin', 'directivo', 'staff') then raise exception 'Solo el staff puede poner material en un lugar'; end if;
  select id into v_id from public.stock
   where producto = p_producto and mueble_id = p_mueble and lado = p_lado and nivel = p_nivel and posicion = p_pos
     and caja_id is not distinct from p_caja;
  if v_id is null then
    insert into public.stock (producto, mueble_id, lado, nivel, posicion, caja_id, cantidad)
    values (p_producto, p_mueble, p_lado, p_nivel, p_pos, p_caja, 0) returning id into v_id;
  end if;
  if p_cantidad > 0 then
    perform privado.registrar_mov(p_hizo, 'entrada', v_id, null, p_cantidad, p_motivo => coalesce(p_motivo, 'Puesto en el lugar'));
  end if;
  return v_id;
end $$;

create function privado.mover(
  p_hizo uuid, p_stock uuid, p_mueble uuid, p_lado smallint, p_nivel smallint, p_pos smallint, p_caja uuid, p_cantidad int
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare s public.stock; v_dest uuid;
begin
  select * into s from public.stock where id = p_stock;
  if not found then raise exception 'No se encontró ese lugar'; end if;
  if s.mueble_id = p_mueble and s.lado = p_lado and s.nivel = p_nivel and s.posicion = p_pos and s.caja_id is not distinct from p_caja then
    raise exception 'Ya está en ese lugar';
  end if;
  perform privado.registrar_mov(p_hizo, 'salida', p_stock, null, p_cantidad, p_motivo => 'Traslado');
  v_dest := privado.colocar(p_hizo, s.producto, p_mueble, p_lado, p_nivel, p_pos, p_caja, p_cantidad, 'Traslado');
  return v_dest;
end $$;

-- Conteo físico: deja el stock de un lugar en lo que se contó. La diferencia queda como movimiento.
create function privado.contar(p_hizo uuid, p_stock uuid, p_contado int, p_motivo text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean; v_actual int;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol not in ('admin', 'directivo', 'staff') then raise exception 'Solo el staff puede contar'; end if;
  if p_contado < 0 then raise exception 'La cantidad no puede ser negativa'; end if;
  select cantidad into v_actual from public.stock where id = p_stock for update;
  if v_actual is null then raise exception 'No se encontró ese lugar'; end if;
  if p_contado > v_actual then
    perform privado.registrar_mov(p_hizo, 'entrada', p_stock, null, p_contado - v_actual, p_motivo => coalesce(p_motivo, 'Conteo físico'));
  elsif p_contado < v_actual then
    perform privado.registrar_mov(p_hizo, 'salida', p_stock, null, v_actual - p_contado, p_motivo => coalesce(p_motivo, 'Conteo físico'), p_uso => 'Ajuste de conteo');
  end if;
  update public.stock set verificado_en = now(), verificado_por = p_hizo where id = p_stock;
end $$;

create function privado.verificar(p_hizo uuid, p_stocks uuid[]) returns int
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean; n int;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol not in ('admin', 'directivo', 'staff') then raise exception 'Solo el staff puede verificar'; end if;
  update public.stock set verificado_en = now(), verificado_por = p_hizo where id = any (p_stocks);
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- 4. cajas que se van y vuelven, o se mueven ----------
create function privado.caja_llevar(p_hizo uuid, p_caja uuid, p_para text, p_vuelve date) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol = 'consulta' then raise exception 'No puedes llevarte cajas'; end if;
  if exists (select 1 from public.cajas where id = p_caja and fuera_desde is not null) then raise exception 'Esa caja ya está afuera'; end if;
  update public.cajas set fuera_con = coalesce(nullif(p_para, ''), 'Sin nombre'), fuera_desde = now(), fuera_vuelve_el = p_vuelve where id = p_caja;
  if not found then raise exception 'No se encontró la caja'; end if;
  insert into public.movimientos_caja (caja_id, tipo, hizo, para, vuelve_el, desde_mueble) select id, 'sale', p_hizo, p_para, p_vuelve, mueble_id from public.cajas where id = p_caja;
end $$;

create function privado.caja_volver(p_hizo uuid, p_caja uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol = 'consulta' then raise exception 'No puedes devolver cajas'; end if;
  update public.cajas set fuera_con = null, fuera_desde = null, fuera_vuelve_el = null where id = p_caja and fuera_desde is not null;
  if not found then raise exception 'Esa caja no estaba afuera'; end if;
  insert into public.movimientos_caja (caja_id, tipo, hizo, hacia_mueble) select id, 'vuelve', p_hizo, mueble_id from public.cajas where id = p_caja;
end $$;

-- Mover una caja a otro lugar; lo que tiene adentro se va con ella.
create function privado.caja_mover(p_hizo uuid, p_caja uuid, p_mueble uuid, p_lado smallint, p_nivel smallint, p_pos smallint, p_x numeric, p_y numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_rol public.rol; v_act boolean; v_antes uuid;
begin
  select rol, activo into v_rol, v_act from public.personas where id = p_hizo;
  if v_rol is null or not v_act or v_rol not in ('admin', 'directivo', 'staff') then raise exception 'Solo el staff mueve cajas'; end if;
  select mueble_id into v_antes from public.cajas where id = p_caja for update;
  if not found then raise exception 'No se encontró la caja'; end if;
  update public.cajas set mueble_id = p_mueble, lado = p_lado, nivel = p_nivel, posicion = p_pos, pos_x = p_x, pos_y = p_y where id = p_caja;
  update public.stock set mueble_id = p_mueble, lado = p_lado, nivel = p_nivel, posicion = p_pos where caja_id = p_caja;
  insert into public.movimientos_caja (caja_id, tipo, hizo, desde_mueble, hacia_mueble) values (p_caja, 'mueve', p_hizo, v_antes, p_mueble);
end $$;

-- Sacar un kit completo: toma cada producto del lugar que más tiene.
create function privado.kit_sacar(p_hizo uuid, p_kit uuid, p_para text, p_uso text, p_vuelve date, p_rama text)
returns int
language plpgsql security definer set search_path = ''
as $$
declare it record; st record; falta int; toma int; n int := 0;
begin
  for it in select ki.producto, ki.cantidad from public.kit_items ki where ki.kit_id = p_kit loop
    falta := it.cantidad;
    for st in select id, cantidad from public.stock where producto = it.producto and cantidad > 0 order by cantidad desc loop
      exit when falta = 0;
      toma := least(falta, st.cantidad);
      perform privado.registrar_mov(p_hizo, (case when p_vuelve is null then 'salida' else 'prestamo' end)::public.tipo_movimiento, st.id, null, toma,
                                    p_para => p_para, p_uso => p_uso, p_rama => p_rama, p_vuelve => p_vuelve, p_motivo => 'Kit');
      falta := falta - toma; n := n + 1;
    end loop;
    if falta > 0 then raise exception 'Falta material para el kit: % (faltan %)', it.producto, falta; end if;
  end loop;
  return n;
end $$;

-- ---------- 5. avisos solos cuando algo baja del mínimo ----------
create function privado.avisar_stock() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_total int; v_min int; v_nombre text; v_tipo text; v_amb char(1);
begin
  if new.cantidad >= old.cantidad then return new; end if;
  select stock_minimo, nombre into v_min, v_nombre from public.productos where codigo = new.producto;
  if coalesce(v_min, 0) = 0 then return new; end if;
  select coalesce(sum(cantidad), 0) into v_total from public.stock where producto = new.producto;
  v_tipo := case when v_total = 0 then 'agotado' when v_total = 1 and v_min > 1 then 'queda1' when v_total < v_min then 'bajo' end;
  if v_tipo is null then return new; end if;
  if exists (select 1 from public.avisos where producto = new.producto and tipo = v_tipo and creado_en > now() - interval '1 day') then return new; end if;
  select ambiente into v_amb from public.muebles where id = new.mueble_id;
  insert into public.avisos (tipo, producto, ambiente, mensaje)
  values (v_tipo, new.producto, v_amb, case v_tipo
    when 'agotado' then v_nombre || ' se agotó'
    when 'queda1' then 'Queda 1 de ' || v_nombre
    else v_nombre || ' está bajo el mínimo (' || v_total || ' de ' || v_min || ')' end);
  return new;
end $$;
revoke execute on function privado.avisar_stock() from public, anon, authenticated;
create trigger avisar_stock after update of cantidad on public.stock
  for each row execute function privado.avisar_stock();

-- ---------- 6. puertas públicas (la API solo ve estas) ----------
create function public.mov_registrar(
  p_tipo public.tipo_movimiento, p_stock uuid default null, p_activo text default null, p_cantidad int default 1,
  p_para text default null, p_persona uuid default null, p_externo boolean default false, p_institucion text default null,
  p_motivo text default null, p_uso text default null, p_rama text default null, p_autorizado uuid default null, p_vuelve date default null
) returns bigint
language sql security definer set search_path = ''
as $$ select privado.registrar_mov(privado.mi_persona(), p_tipo, p_stock, p_activo, p_cantidad, p_para, p_persona, p_externo, p_institucion, p_motivo, p_uso, p_rama, p_autorizado, p_vuelve, null) $$;

create function public.mov_devolver(p_prestamo bigint, p_estado text default 'bueno', p_nota text default null) returns bigint
language sql security definer set search_path = ''
as $$ select privado.devolver_prest(privado.mi_persona(), p_prestamo, p_estado, p_nota) $$;

create function public.stock_colocar(p_producto text, p_mueble uuid, p_lado smallint, p_nivel smallint, p_posicion smallint, p_caja uuid, p_cantidad int, p_motivo text default null) returns uuid
language sql security definer set search_path = ''
as $$ select privado.colocar(privado.mi_persona(), p_producto, p_mueble, p_lado, p_nivel, p_posicion, p_caja, p_cantidad, p_motivo) $$;

create function public.stock_mover(p_stock uuid, p_mueble uuid, p_lado smallint, p_nivel smallint, p_posicion smallint, p_caja uuid, p_cantidad int) returns uuid
language sql security definer set search_path = ''
as $$ select privado.mover(privado.mi_persona(), p_stock, p_mueble, p_lado, p_nivel, p_posicion, p_caja, p_cantidad) $$;

create function public.stock_contar(p_stock uuid, p_contado int, p_motivo text default null) returns void
language sql security definer set search_path = ''
as $$ select privado.contar(privado.mi_persona(), p_stock, p_contado, p_motivo) $$;

create function public.stock_verificar(p_stocks uuid[]) returns int
language sql security definer set search_path = ''
as $$ select privado.verificar(privado.mi_persona(), p_stocks) $$;

create function public.caja_llevar(p_caja uuid, p_para text, p_vuelve date default null) returns void
language sql security definer set search_path = ''
as $$ select privado.caja_llevar(privado.mi_persona(), p_caja, p_para, p_vuelve) $$;

create function public.caja_volver(p_caja uuid) returns void
language sql security definer set search_path = ''
as $$ select privado.caja_volver(privado.mi_persona(), p_caja) $$;

create function public.caja_mover(p_caja uuid, p_mueble uuid, p_lado smallint, p_nivel smallint, p_posicion smallint, p_x numeric default null, p_y numeric default null) returns void
language sql security definer set search_path = ''
as $$ select privado.caja_mover(privado.mi_persona(), p_caja, p_mueble, p_lado, p_nivel, p_posicion, p_x, p_y) $$;

create function public.kit_sacar(p_kit uuid, p_para text, p_uso text default null, p_vuelve date default null, p_rama text default null) returns int
language sql security definer set search_path = ''
as $$ select privado.kit_sacar(privado.mi_persona(), p_kit, p_para, p_uso, p_vuelve, p_rama) $$;

-- Tablets: el servidor revisa el PIN y llama con la persona ya confirmada. Solo la clave secreta puede llamarlas.
create function public.tablet_pin_ok(p_persona uuid, p_pin text) returns boolean
language sql security definer set search_path = ''
as $$ select privado.verificar_pin(p_persona, p_pin) $$;

create function public.tablet_mov_registrar(
  p_hizo uuid, p_tablet uuid, p_tipo public.tipo_movimiento, p_stock uuid default null, p_activo text default null, p_cantidad int default 1,
  p_para text default null, p_persona uuid default null, p_externo boolean default false, p_institucion text default null,
  p_motivo text default null, p_uso text default null, p_rama text default null, p_autorizado uuid default null, p_vuelve date default null
) returns bigint
language sql security definer set search_path = ''
as $$ select privado.registrar_mov(p_hizo, p_tipo, p_stock, p_activo, p_cantidad, p_para, p_persona, p_externo, p_institucion, p_motivo, p_uso, p_rama, p_autorizado, p_vuelve, p_tablet) $$;

create function public.tablet_mov_devolver(p_hizo uuid, p_prestamo bigint, p_estado text default 'bueno', p_nota text default null) returns bigint
language sql security definer set search_path = ''
as $$ select privado.devolver_prest(p_hizo, p_prestamo, p_estado, p_nota) $$;

-- Quién puede llamar qué
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.mi_persona(), privado.mi_rol(), privado.es(public.rol[]), privado.cuida(char) to authenticated;
grant execute on function privado.registrar_mov, privado.devolver_prest, privado.colocar, privado.mover, privado.contar, privado.verificar,
  privado.caja_llevar, privado.caja_volver, privado.caja_mover, privado.kit_sacar, privado.verificar_pin to service_role;

revoke execute on function
  public.mov_registrar, public.mov_devolver, public.stock_colocar, public.stock_mover, public.stock_contar, public.stock_verificar,
  public.caja_llevar, public.caja_volver, public.caja_mover, public.kit_sacar,
  public.tablet_pin_ok, public.tablet_mov_registrar, public.tablet_mov_devolver
  from public, anon, authenticated;
grant execute on function
  public.mov_registrar, public.mov_devolver, public.stock_colocar, public.stock_mover, public.stock_contar, public.stock_verificar,
  public.caja_llevar, public.caja_volver, public.caja_mover, public.kit_sacar to authenticated;
grant execute on function public.tablet_pin_ok, public.tablet_mov_registrar, public.tablet_mov_devolver to service_role;

-- Las funciones de privado que llaman otras funciones de privado corren como su dueño: no necesitan permiso extra.
-- Las puertas públicas son de su dueño y llaman a privado con él.

-- ---------- 7. borrar los datos de ejemplo cuando ASTRA cargue los suyos ----------
create function public.borrar_datos_de_ejemplo() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not (select privado.es('admin')) then raise exception 'Solo el administrador puede hacer esto'; end if;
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

-- ---------- 8. fotos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "fotos: subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and (select privado.es('admin', 'directivo', 'staff')));
create policy "fotos: cambiar" on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and (select privado.es('admin', 'directivo', 'staff')));
create policy "fotos: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (select privado.es('admin', 'directivo', 'staff')));

-- ---------- 9. datos en vivo ----------
alter publication supabase_realtime add table public.stock, public.movimientos, public.prestamos, public.cajas, public.avisos, public.muebles, public.activos;

-- ---------- 10. lo que faltaba en el catálogo ----------
insert into public.ambientes (letra, nombre, tipo) values ('R', 'Sala de reuniones', 'Oficina') on conflict do nothing;
create index on public.kits (activo);
