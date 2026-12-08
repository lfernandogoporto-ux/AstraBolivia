-- ASTRA Inventario · base inicial
-- Tablas como en el Sheet "ASTRA Bolivia - Sistema de Inventario Oficial", roles de la página "roles y accesos"
-- y RLS en todas las tablas. Las cantidades nunca se cambian a mano: cada cambio es un movimiento
-- y un trigger actualiza el stock, así siempre queda quién hizo qué.

create extension if not exists pgcrypto with schema extensions;

-- ---------- tipos ----------
create type public.rol as enum ('admin', 'directivo', 'staff', 'mentor', 'consulta');
create type public.tipo_bien as enum ('consumible', 'reutilizable', 'activo');
create type public.tipo_mueble as enum ('repisa_colgada', 'estante', 'repisa', 'mueble', 'cajonera', 'zona_piso', 'mesa', 'silla', 'tv', 'pizarra');
create type public.tipo_movimiento as enum ('entrada', 'salida', 'prestamo', 'devolucion', 'ajuste', 'baja', 'traslado');
create type public.cargo_cuarto as enum ('responsable', 'suplente');

-- ---------- catálogos del Sheet ----------
create table public.ambientes (
  letra char(1) primary key check (letra ~ '^[A-Z]$'),
  nombre text not null,
  tipo text not null,
  activo boolean not null default true,
  notas text
);

create table public.ramas (
  codigo text primary key check (codigo ~ '^[A-Z]{3}$'),
  nombre text not null,
  descripcion text,
  activa boolean not null default true
);

create table public.subcategorias (
  codigo text primary key check (codigo ~ '^[A-Z]{3}-[A-Z]{3}$'),
  nombre text not null,
  categoria text not null
);

-- ---------- personas y roles ----------
-- El rol vive aquí y no en user_metadata (que el usuario puede editar).
create table public.personas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  codigo text unique, -- PER-001 del Sheet
  nombre text not null,
  correo text unique check (correo is null or correo = lower(correo)),
  telefono text,
  rol public.rol not null default 'mentor',
  rama text references public.ramas (codigo),
  puede_autorizar boolean not null default false,
  pin_hash text, -- PIN de 4 dígitos para las tablets, con crypt()
  foto_url text,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

create table public.cuartos_a_cargo (
  persona_id uuid not null references public.personas (id) on delete cascade,
  ambiente char(1) not null references public.ambientes (letra),
  cargo public.cargo_cuarto not null,
  primary key (persona_id, ambiente)
);
create index on public.cuartos_a_cargo (ambiente);

create table public.tablets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  ambiente char(1) not null references public.ambientes (letra),
  nombre text not null,
  activa boolean not null default true
);

-- ---------- planos ----------
create table public.muebles (
  id uuid primary key default gen_random_uuid(),
  ambiente char(1) not null references public.ambientes (letra),
  codigo text, -- DNA, D1A… se calcula en la app al guardar el plano
  tipo public.tipo_mueble not null,
  nombre text,
  x numeric not null, y numeric not null, ancho numeric not null, fondo numeric not null,
  angulo numeric,
  niveles int[] not null default '{}', -- divisiones por nivel, de abajo hacia arriba
  dos_lados boolean not null default false,
  forma text,
  activo_codigo text, -- AST-… si es una mesa, silla o TV con etiqueta
  unique (ambiente, codigo)
);
create index on public.muebles (ambiente);

-- ---------- productos, cajas, activos ----------
create table public.productos (
  codigo text primary key check (codigo ~ '^[A-Z]{3}-[A-Z]{3}-[0-9]{3}$'),
  nombre text not null,
  especificacion text,
  subcategoria text not null references public.subcategorias (codigo),
  tipo_bien public.tipo_bien not null,
  unidad text not null default 'unidad',
  stock_minimo int not null default 0 check (stock_minimo >= 0),
  cantidad_reposicion int check (cantidad_reposicion >= 0),
  rama text references public.ramas (codigo),
  se_vende boolean not null default false,
  foto_url text,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create index on public.productos (subcategoria);

-- Precios aparte: los mentores no los ven.
create table public.productos_costos (
  producto text primary key references public.productos (codigo) on delete cascade,
  costo_referencia numeric(12, 2) check (costo_referencia >= 0),
  precio_venta numeric(12, 2) check (precio_venta >= 0)
);

create table public.cajas (
  id uuid primary key default gen_random_uuid(),
  codigo text unique not null check (codigo ~ '^CJ-[0-9]{4}$'),
  nombre text not null,
  tipo text not null default 'carton',
  tamano char(1) check (tamano in ('S', 'M', 'L')),
  medidas text,
  color text,
  foto_url text,
  mueble_id uuid not null references public.muebles (id),
  lado smallint not null default 1, nivel smallint not null default 1, posicion smallint not null default 1
);
create index on public.cajas (mueble_id);

-- Cuánto hay de cada producto en cada lugar. Solo lo escribe el trigger de movimientos.
create table public.stock (
  id uuid primary key default gen_random_uuid(),
  producto text not null references public.productos (codigo),
  mueble_id uuid not null references public.muebles (id),
  lado smallint not null default 1, nivel smallint not null default 1, posicion smallint not null default 1,
  caja_id uuid references public.cajas (id),
  cantidad int not null default 0 check (cantidad >= 0),
  verificado_en timestamptz,
  verificado_por uuid references public.personas (id),
  unique nulls not distinct (producto, mueble_id, lado, nivel, posicion, caja_id)
);
create index on public.stock (producto);
create index on public.stock (mueble_id);

create table public.activos (
  codigo text primary key check (codigo ~ '^AST-[0-9]{5}$'),
  producto text not null references public.productos (codigo),
  estado text not null default 'Bueno',
  mueble_id uuid references public.muebles (id),
  notas text
);
create index on public.activos (producto);

-- ---------- movimientos, préstamos y avisos ----------
create table public.movimientos (
  id bigint generated always as identity primary key,
  tipo public.tipo_movimiento not null,
  stock_id uuid references public.stock (id),
  activo text references public.activos (codigo),
  cantidad int not null check (cantidad > 0),
  hizo uuid not null references public.personas (id), -- quién lo registró
  para text, -- a quién se le prestó o entregó
  externo boolean not null default false,
  institucion text,
  motivo text,
  uso text,
  rama text references public.ramas (codigo),
  autorizado_por uuid references public.personas (id),
  vuelve_el date,
  tablet_id uuid references public.tablets (id),
  creado_en timestamptz not null default now()
);
create index on public.movimientos (stock_id);
create index on public.movimientos (hizo);
create index on public.movimientos (creado_en desc);

create table public.prestamos (
  id bigint generated always as identity primary key,
  salida bigint not null references public.movimientos (id),
  devolucion bigint references public.movimientos (id),
  quien text not null,
  persona_id uuid references public.personas (id),
  vuelve_el date not null,
  devuelto_en timestamptz
);
create index on public.prestamos (salida);
create index on public.prestamos (devolucion);
create index on public.prestamos (persona_id);

create table public.avisos (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('agotado', 'queda1', 'bajo', 'atrasado', 'falta', 'roto')),
  producto text references public.productos (codigo),
  ambiente char(1) references public.ambientes (letra),
  mensaje text not null,
  creado_por uuid references public.personas (id),
  creado_en timestamptz not null default now()
);
create index on public.avisos (ambiente);
create index on public.avisos (producto);

-- ---------- funciones de permisos (en un esquema que la API no expone) ----------
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

create function privado.mi_persona() returns uuid
language sql stable security definer set search_path = ''
as $$ select id from public.personas where user_id = (select auth.uid()) and activo $$;

create function privado.mi_rol() returns public.rol
language sql stable security definer set search_path = ''
as $$ select rol from public.personas where user_id = (select auth.uid()) and activo $$;

create function privado.es(variadic roles public.rol[]) returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select rol from public.personas where user_id = (select auth.uid()) and activo) = any (roles), false) $$;

create function privado.cuida(letra char) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (
  select 1 from public.cuartos_a_cargo c join public.personas p on p.id = c.persona_id
  where p.user_id = (select auth.uid()) and p.activo and c.ambiente = letra) $$;

revoke execute on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;

-- Al aceptar la invitación, la cuenta queda unida a su ficha de persona por el correo.
create function privado.unir_persona() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.personas set user_id = new.id
  where correo = lower(new.email) and user_id is null;
  return new;
end $$;
revoke execute on function privado.unir_persona() from public, anon, authenticated;
create trigger unir_persona after insert on auth.users
  for each row execute function privado.unir_persona();

-- Cada movimiento mueve el stock. Nadie escribe el stock directo.
create function privado.aplicar_movimiento() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare d int;
begin
  if new.stock_id is null then return new; end if;
  d := case new.tipo
    when 'entrada' then new.cantidad
    when 'devolucion' then new.cantidad
    when 'salida' then -new.cantidad
    when 'prestamo' then -new.cantidad
    when 'baja' then -new.cantidad
    else 0 end;
  -- 'ajuste' y 'traslado' los maneja la app con dos movimientos (sale de un lugar, entra en otro)
  update public.stock set cantidad = cantidad + d where id = new.stock_id;
  return new;
end $$;
revoke execute on function privado.aplicar_movimiento() from public, anon, authenticated;
create trigger aplicar_movimiento after insert on public.movimientos
  for each row execute function privado.aplicar_movimiento();

-- ---------- RLS ----------
alter table public.ambientes enable row level security;
alter table public.ramas enable row level security;
alter table public.subcategorias enable row level security;
alter table public.personas enable row level security;
alter table public.cuartos_a_cargo enable row level security;
alter table public.tablets enable row level security;
alter table public.muebles enable row level security;
alter table public.productos enable row level security;
alter table public.productos_costos enable row level security;
alter table public.cajas enable row level security;
alter table public.stock enable row level security;
alter table public.activos enable row level security;
alter table public.movimientos enable row level security;
alter table public.prestamos enable row level security;
alter table public.avisos enable row level security;

-- Ver: cualquier persona activa (todos los roles buscan y ven los planos)
create policy "ver" on public.ambientes for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.ramas for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.subcategorias for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.muebles for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.productos for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.cajas for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.stock for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.activos for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.cuartos_a_cargo for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "ver" on public.personas for select to authenticated using ((select privado.mi_rol()) is not null);

-- Precios: admin, directivo y staff (consulta, si se activa más adelante)
create policy "ver precios" on public.productos_costos for select to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')));
create policy "cambiar precios" on public.productos_costos for all to authenticated
  using ((select privado.es('admin', 'directivo'))) with check ((select privado.es('admin', 'directivo')));

-- Catálogo y planos: staff en sus cuartos, admin y directivo en todos
create policy "editar catálogo" on public.productos for all to authenticated
  using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar cajas" on public.cajas for all to authenticated
  using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar activos" on public.activos for all to authenticated
  using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "crear lugares de stock" on public.stock for insert to authenticated
  with check ((select privado.es('admin', 'directivo', 'staff')) and cantidad = 0);
create policy "diseñar planos" on public.muebles for all to authenticated
  using ((select privado.es('admin', 'directivo')) or ((select privado.es('staff')) and privado.cuida(ambiente)))
  with check ((select privado.es('admin', 'directivo')) or ((select privado.es('staff')) and privado.cuida(ambiente)));

-- Personas y cuartos: solo el admin (el directivo invita desde una función del servidor)
create policy "admin personas" on public.personas for all to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "admin cuartos" on public.cuartos_a_cargo for all to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "admin tablets" on public.tablets for all to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "ver tablets" on public.tablets for select to authenticated using ((select privado.mi_rol()) is not null);
create policy "editar catálogos base" on public.ambientes for all to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "editar ramas" on public.ramas for all to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "editar subcategorías" on public.subcategorias for all to authenticated
  using ((select privado.es('admin'))) with check ((select privado.es('admin')));

-- Movimientos: se registran a nombre propio y nunca se borran ni se editan
create policy "ver movimientos" on public.movimientos for select to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')) or hizo = (select privado.mi_persona()));
create policy "registrar movimiento" on public.movimientos for insert to authenticated
  with check (
    hizo = (select privado.mi_persona())
    and (
      (select privado.es('admin', 'directivo'))
      or ((select privado.es('staff')) and (tipo <> 'baja' or autorizado_por is not null) and (not externo or autorizado_por is not null))
      or ((select privado.es('mentor')) and tipo in ('salida', 'prestamo', 'devolucion') and (not externo or autorizado_por is not null))
    )
  );

create policy "ver préstamos" on public.prestamos for select to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')) or persona_id = (select privado.mi_persona()));
create policy "registrar préstamo" on public.prestamos for insert to authenticated
  with check ((select privado.mi_rol()) in ('admin', 'directivo', 'staff', 'mentor'));
create policy "cerrar préstamo" on public.prestamos for update to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')) or persona_id = (select privado.mi_persona()))
  with check ((select privado.es('admin', 'directivo', 'staff')) or persona_id = (select privado.mi_persona()));

create policy "ver avisos" on public.avisos for select to authenticated
  using ((select privado.es('admin', 'directivo')) or privado.cuida(ambiente) or creado_por = (select privado.mi_persona()));
create policy "crear aviso" on public.avisos for insert to authenticated
  with check (creado_por = (select privado.mi_persona()) and (select privado.mi_rol()) <> 'consulta');

-- Acceso por la API: solo con sesión iniciada; las políticas de arriba deciden qué filas.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- datos del Sheet ----------
insert into public.ambientes (letra, nombre, tipo) values
  ('G', 'Dirección General', 'Oficina'), ('A', 'Aula Grande', 'Aula'), ('P', 'Aula Pequeña', 'Aula'),
  ('M', 'Maker Space', 'Taller'), ('D', 'Depósito', 'Depósito'), ('O', 'Oficina Administrativos', 'Oficina'),
  ('K', 'Cocina', 'Servicio'), ('T', 'Taller Pruebas', 'Taller'), ('Q', 'Taller Química', 'Laboratorio'),
  ('C', 'Taller Carpintería y Cerrajería', 'Taller');

insert into public.ramas (codigo, nombre, descripcion) values
  ('ACA', 'Academy', 'Programas educativos y talleres'),
  ('ARL', 'Astra Rocket Lab', 'Cohetería experimental y proyectos aeroespaciales'),
  ('SOC', 'Society', 'Comunidad y actividades de divulgación'),
  ('ADM', 'Administrative', 'Administración y gestión'),
  ('OAS', 'Observatorio Astronómico San Agustín', 'Observatorio y actividades astronómicas'),
  ('GEN', 'General (compartido)', 'Material de uso común entre ramas');
