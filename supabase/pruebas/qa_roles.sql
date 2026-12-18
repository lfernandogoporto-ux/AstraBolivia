-- QA de permisos por rol, en formato AAA (Arrange, Act, Assert). Se corre entero (por ejemplo desde el SQL Editor de Supabase o con la herramienta
-- execute_sql) y NO deja nada guardado: todo pasa dentro de una transacción que no se confirma, y cada prueba
-- además se deshace sola. Devuelve una fila por prueba: lo esperado, lo obtenido y si pasa.
--
-- Roles en orden: Admin, Directivo, Staff (responsable del cuarto M), Mentor, Solo consulta,
-- cuenta sin ficha (se registró pero nadie la invitó) y anónimo (sin sesión).
-- En "esperado", S = debe poder, N = no debe poder.

begin;

create temp table resultado (n serial, prueba text, rol text, orden int, esperado boolean, obtenido boolean, pasa boolean, detalle text);
create temp table roles (orden int, nombre text, sub uuid, persona uuid, pgrol text, mov bigint);

-- ========== ARRANGE: personas, cuartos y material de prueba ==========
-- ---------- Datos de prueba ----------
insert into public.personas (id, nombre, rol, puede_autorizar) values
  ('10000000-0000-0000-0000-0000000000a1', 'QA Admin', 'admin', true),
  ('10000000-0000-0000-0000-0000000000d2', 'QA Directivo', 'directivo', true),
  ('10000000-0000-0000-0000-0000000000b3', 'QA Staff', 'staff', false),
  ('10000000-0000-0000-0000-0000000000e4', 'QA Mentor', 'mentor', false),
  ('10000000-0000-0000-0000-0000000000c5', 'QA Consulta', 'consulta', false),
  ('10000000-0000-0000-0000-0000000000f6', 'QA Autoriza', 'staff', true);
insert into public.personas_contacto (persona_id, correo) values
  ('10000000-0000-0000-0000-0000000000a1', 'qa-admin@ejemplo.test'),
  ('10000000-0000-0000-0000-0000000000d2', 'qa-directivo@ejemplo.test'),
  ('10000000-0000-0000-0000-0000000000b3', 'qa-staff@ejemplo.test'),
  ('10000000-0000-0000-0000-0000000000e4', 'qa-mentor@ejemplo.test'),
  ('10000000-0000-0000-0000-0000000000c5', 'qa-consulta@ejemplo.test'),
  ('10000000-0000-0000-0000-0000000000f6', 'qa-autoriza@ejemplo.test');
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'qa-admin@ejemplo.test', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000d2', 'qa-directivo@ejemplo.test', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000b3', 'qa-staff@ejemplo.test', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000e4', 'qa-mentor@ejemplo.test', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000c5', 'qa-consulta@ejemplo.test', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000f6', 'qa-autoriza@ejemplo.test', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-000000000007', 'qa-sinficha@ejemplo.test', 'authenticated', 'authenticated', now());
insert into public.cuartos_a_cargo values ('10000000-0000-0000-0000-0000000000b3', 'M', 'responsable');
insert into public.subcategorias values ('QAQ-QAQ', 'Medición', 'Electrónica');
insert into public.productos (codigo, nombre, subcategoria, tipo_bien) values ('QAQ-QAQ-001', 'Multímetro', 'QAQ-QAQ', 'reutilizable');
insert into public.productos_costos values ('QAQ-QAQ-001', 120, null);
insert into public.muebles (id, ambiente, tipo, x, y, ancho, fondo) values ('20000000-0000-0000-0000-000000000001', 'M', 'estante', 0, 0, 1, 1);
insert into public.stock (id, producto, mueble_id, cantidad) values ('30000000-0000-0000-0000-000000000001', 'QAQ-QAQ-001', '20000000-0000-0000-0000-000000000001', 100);

-- Una salida hecha por cada persona, para probar préstamos sobre ella
insert into roles values
  (1, 'Admin', '00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-0000000000a1', 'authenticated', null),
  (2, 'Directivo', '00000000-0000-0000-0000-0000000000d2', '10000000-0000-0000-0000-0000000000d2', 'authenticated', null),
  (3, 'Staff', '00000000-0000-0000-0000-0000000000b3', '10000000-0000-0000-0000-0000000000b3', 'authenticated', null),
  (4, 'Mentor', '00000000-0000-0000-0000-0000000000e4', '10000000-0000-0000-0000-0000000000e4', 'authenticated', null),
  (5, 'Solo consulta', '00000000-0000-0000-0000-0000000000c5', '10000000-0000-0000-0000-0000000000c5', 'authenticated', null),
  (6, 'Sin ficha', '00000000-0000-0000-0000-000000000007', null, 'authenticated', null),
  (7, 'Anónimo', null, null, 'anon', null);
with m as (
  insert into public.movimientos (tipo, stock_id, cantidad, hizo)
  select 'prestamo', '30000000-0000-0000-0000-000000000001', 1, persona from roles where persona is not null
  returning id, hizo
)
update roles set mov = m.id from m where roles.persona = m.hizo;
insert into public.prestamos (salida, quien, persona_id, vuelve_el)
  select mov, 'QA Mentor', persona, current_date + 1 from roles where orden = 4;

-- ========== ACT: cada caso se ejecuta con cada rol ==========
-- ---------- El probador ----------
-- Corre la instrucción como cada rol. {yo} es la ficha del rol (los que no tienen ficha intentan hacerse
-- pasar por el Mentor) y {mov} es la salida de ese rol. Lo que funciona se deshace al momento.
create function pg_temp.probar(p_prueba text, p_sql text, p_espera text) returns void
language plpgsql as $f$
declare r record; n bigint; ok boolean; det text; sqlx text;
begin
  for r in select * from pg_temp.roles order by orden loop
    sqlx := replace(replace(p_sql, '{yo}', coalesce(r.persona, '10000000-0000-0000-0000-0000000000e4')::text), '{mov}', coalesce(r.mov, 0)::text);
    perform set_config('request.jwt.claims',
      case when r.sub is null then '{"role":"anon"}' else json_build_object('sub', r.sub, 'role', 'authenticated')::text end, true);
    execute format('set local role %I', r.pgrol);
    n := 0; det := null;
    begin
      if sqlx ilike 'select%' then execute sqlx into n; else execute sqlx; get diagnostics n = row_count; end if;
      raise exception using message = 'qa-deshacer';
    exception when others then
      if sqlerrm = 'qa-deshacer' then ok := n > 0; else ok := false; det := left(sqlerrm, 90); end if;
    end;
    reset role;
    insert into pg_temp.resultado (prueba, rol, orden, esperado, obtenido, pasa, detalle)
    values (p_prueba, r.nombre, r.orden, substr(p_espera, r.orden, 1) = 'S', ok, (substr(p_espera, r.orden, 1) = 'S') = ok, det);
  end loop;
end $f$;

-- ---------- Casos de prueba ----------                                             Adm Dir Stf Men Con SinF Anon
select pg_temp.probar('01 Ver el inventario',            'select count(*) from public.productos', 'SSSSSNN');
select pg_temp.probar('02 Ver al equipo',                 'select count(*) from public.personas', 'SSSSSNN');
select pg_temp.probar('03 Ver precios',                   'select count(*) from public.productos_costos', 'SSSNNNN');
select pg_temp.probar('04 Cambiar un precio',             'update public.productos_costos set precio_venta = 1', 'SSNNNNN');
select pg_temp.probar('05 Ver correos de otros',          'select count(*) from public.personas_contacto where persona_id <> ''{yo}''', 'SSNNNNN');
select pg_temp.probar('06 Ver su propio correo',          'select count(*) from public.personas_contacto where persona_id = ''{yo}''', 'SSSSSNN');
select pg_temp.probar('07 Crear un producto',             'insert into public.productos (codigo, nombre, subcategoria, tipo_bien) values (''QAQ-QAQ-099'', ''QA'', ''QAQ-QAQ'', ''consumible'')', 'SSSNNNN');
select pg_temp.probar('08 Armar el plano de su cuarto',   'insert into public.muebles (ambiente, tipo, x, y, ancho, fondo) values (''M'', ''estante'', 1, 1, 1, 1)', 'SSSNNNN');
select pg_temp.probar('09 Armar el plano de otro cuarto', 'insert into public.muebles (ambiente, tipo, x, y, ancho, fondo) values (''Q'', ''estante'', 1, 1, 1, 1)', 'SSNNNNN');
select pg_temp.probar('10 Subirse a sí mismo a Admin',    'update public.personas set rol = ''admin'' where id = ''{yo}''', 'SNNNNNN');
select pg_temp.probar('11 Crear una persona',             'insert into public.personas (nombre, rol) values (''QA Nueva'', ''mentor'')', 'SNNNNNN');
select pg_temp.probar('12 Asignar un cuarto',             'insert into public.cuartos_a_cargo values (''{yo}'', ''Q'', ''suplente'')', 'SNNNNNN');
select pg_temp.probar('13 Cambiar los ambientes',         'update public.ambientes set notas = ''qa''', 'SNNNNNN');
select pg_temp.probar('14 Sacar material',                'insert into public.movimientos (tipo, stock_id, cantidad, hizo) values (''salida'', ''30000000-0000-0000-0000-000000000001'', 1, ''{yo}'')', 'SSSSNNN');
select pg_temp.probar('15 Sacar a nombre de otro',        'insert into public.movimientos (tipo, stock_id, cantidad, hizo) values (''salida'', ''30000000-0000-0000-0000-000000000001'', 1, ''10000000-0000-0000-0000-0000000000f6'')', 'NNNNNNN');
select pg_temp.probar('16 Prestar afuera sin permiso',    'insert into public.movimientos (tipo, stock_id, cantidad, hizo, externo) values (''prestamo'', ''30000000-0000-0000-0000-000000000001'', 1, ''{yo}'', true)', 'SSNNNNN');
select pg_temp.probar('17 Prestar afuera con permiso',    'insert into public.movimientos (tipo, stock_id, cantidad, hizo, externo, autorizado_por) values (''prestamo'', ''30000000-0000-0000-0000-000000000001'', 1, ''{yo}'', true, ''10000000-0000-0000-0000-0000000000f6'')', 'SSSSNNN');
select pg_temp.probar('18 Autorizarse a sí mismo',        'insert into public.movimientos (tipo, stock_id, cantidad, hizo, externo, autorizado_por) values (''prestamo'', ''30000000-0000-0000-0000-000000000001'', 1, ''{yo}'', true, ''{yo}'')', 'NNNNNNN');
select pg_temp.probar('19 Dar de baja sin permiso',       'insert into public.movimientos (tipo, stock_id, cantidad, hizo) values (''baja'', ''30000000-0000-0000-0000-000000000001'', 1, ''{yo}'')', 'SSNNNNN');
select pg_temp.probar('20 Sacar más de lo que hay',       'insert into public.movimientos (tipo, stock_id, cantidad, hizo) values (''salida'', ''30000000-0000-0000-0000-000000000001'', 500, ''{yo}'')', 'NNNNNNN');
select pg_temp.probar('21 Devolver sin haber sacado',     'insert into public.movimientos (tipo, stock_id, cantidad, hizo) values (''devolucion'', ''30000000-0000-0000-0000-000000000001'', 40, ''{yo}'')', 'SSSNNNN');
select pg_temp.probar('22 Préstamo a su nombre',          'insert into public.prestamos (salida, quien, persona_id, vuelve_el) values ({mov}, ''Yo'', ''{yo}'', current_date + 1)', 'SSSSNNN');
select pg_temp.probar('23 Préstamo a nombre de otro',     'insert into public.prestamos (salida, quien, persona_id, vuelve_el) values ({mov}, ''Otro'', ''10000000-0000-0000-0000-0000000000f6'', current_date + 1)', 'SSSNNNN');
select pg_temp.probar('24 Alargar el plazo de un préstamo','update public.prestamos set vuelve_el = current_date + 99', 'NNNNNNN');
select pg_temp.probar('25 Ver movimientos de otros',      'select count(*) from public.movimientos where hizo <> ''{yo}''', 'SSSNNNN');
select pg_temp.probar('26 Borrar movimientos',            'delete from public.movimientos', 'NNNNNNN');
select pg_temp.probar('27 Editar movimientos',            'update public.movimientos set cantidad = 1', 'NNNNNNN');
select pg_temp.probar('28 Cambiar el stock a mano',       'update public.stock set cantidad = 999', 'NNNNNNN');
select pg_temp.probar('29 Crear un aviso',                'insert into public.avisos (tipo, ambiente, mensaje, creado_por) values (''bajo'', ''M'', ''QA'', ''{yo}'')', 'SSSSNNN');
select pg_temp.probar('30 Leer los PIN',                  'select count(*) from privado.pines', 'NNNNNNN');
select pg_temp.probar('32 Mover un mueble de su cuarto', 'update public.muebles set x = 2 where id = ''20000000-0000-0000-0000-000000000001''', 'SSSNNNN');
select pg_temp.probar('33 Mover un mueble de otro cuarto', 'update public.muebles set x = 2 where ambiente = ''Q''', 'SSNNNNN');
select pg_temp.probar('34 Crear un tablero de herramientas', 'insert into public.muebles (ambiente, tipo, x, y, ancho, fondo) values (''M'', ''tablero'', 1, 1, 1, 1)', 'SSSNNNN');
select pg_temp.probar('31 Probar PINs por su cuenta',     'select privado.verificar_pin(''10000000-0000-0000-0000-0000000000a1'', ''1234'')::int + 1', 'NNNNNNN');

-- ========== ASSERT: lo obtenido tiene que ser igual a lo esperado ==========
-- ---------- Resultado ----------
select
  prueba,
  string_agg(case when esperado then 'S' else 'N' end, '' order by orden) as esperado,
  string_agg(case when obtenido then 'S' else 'N' end, '' order by orden) as obtenido,
  bool_and(pasa) as pasa,
  string_agg(case when not pasa then rol || ': ' || coalesce(detalle, 'sin error') end, ' | ' order by orden) as fallas
from resultado
group by prueba
order by prueba;
