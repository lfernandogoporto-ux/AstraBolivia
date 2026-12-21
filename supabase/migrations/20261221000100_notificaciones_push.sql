-- Notificaciones que llegan con la app cerrada (Android, iPhone y computadora).
-- La base decide qué avisar y a quién; la función "avisos" (supabase/functions/avisos) lo cifra y lo manda a cada aparato.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- Un renglón por aparato donde alguien dijo que sí quiere avisos.
create table privado.push_aparatos (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references public.personas(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  aparato text,
  creado_en timestamptz not null default now(),
  visto_en timestamptz not null default now(),
  probado_en timestamptz
);
create index push_aparatos_persona_id_idx on privado.push_aparatos (persona_id);
alter table privado.push_aparatos enable row level security;

-- Dirección de la función y llave pública. La privada y el santo y seña van cifrados en la bóveda (vault).
create table privado.push_config (
  unica boolean primary key default true check (unica),
  url text not null,
  llave_publica text
);
alter table privado.push_config enable row level security;
revoke all on privado.push_aparatos, privado.push_config from public, anon, authenticated;
insert into privado.push_config (url) values ('https://dsugtuugyrxjmmbzimam.supabase.co/functions/v1/avisos');
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'push_gancho', 'Santo y seña entre la base y la función avisos');

-- Pide a la función que mande. [{personas: [uuid], titulo, texto, url, etiqueta}]. No espera: nada se traba por un aviso.
create function privado.push_mandar(p_envios jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_envios is null or jsonb_array_length(p_envios) = 0 then return; end if;
  perform net.http_post(
    url := (select url from privado.push_config),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-astra', (select decrypted_secret from vault.decrypted_secrets where name = 'push_gancho')),
    body := jsonb_build_object('envios', p_envios),
    timeout_milliseconds := 20000);
end $$;

-- ---------- lo que puede hacer cada persona con sus aparatos ----------
create function public.push_llave() returns text
language sql stable security definer set search_path = ''
as $$ select llave_publica from privado.push_config where (select privado.mi_rol()) is not null $$;

create function public.push_activar(p_endpoint text, p_p256dh text, p_auth text, p_aparato text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.mi_persona();
begin
  if v_yo is null then raise exception 'Tu cuenta no está activa'; end if;
  -- solo los servicios de avisos de los navegadores: así nadie usa esto para que el servidor llame a otra parte
  if p_endpoint is null or length(p_endpoint) > 1000 or p_endpoint !~ '^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|jmt[0-9]+\.google\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/' then
    raise exception 'Este navegador no usa un servicio de avisos conocido';
  end if;
  if p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Los datos del aparato no son válidos'; end if;
  insert into privado.push_aparatos (persona_id, endpoint, p256dh, auth, aparato) values (v_yo, p_endpoint, p_p256dh, p_auth, left(p_aparato, 60))
  on conflict (endpoint) do update set persona_id = excluded.persona_id, p256dh = excluded.p256dh, auth = excluded.auth, aparato = excluded.aparato, visto_en = now();
  -- como mucho 10 aparatos por persona: se van los que hace más que no se usan
  delete from privado.push_aparatos where persona_id = v_yo and id not in (select id from privado.push_aparatos where persona_id = v_yo order by visto_en desc limit 10);
end $$;

create function public.push_quitar(p_endpoint text) returns void
language sql security definer set search_path = ''
as $$ delete from privado.push_aparatos where endpoint = p_endpoint and persona_id = privado.mi_persona() $$;

create function public.push_probar() returns void
language plpgsql security definer set search_path = ''
as $$
declare v_yo uuid := privado.mi_persona();
begin
  if not exists (select 1 from privado.push_aparatos where persona_id = v_yo) then raise exception 'Primero activa los avisos en este aparato'; end if;
  if exists (select 1 from privado.push_aparatos where persona_id = v_yo and probado_en > now() - interval '10 seconds') then raise exception 'Ya mandé una prueba. Espera unos segundos'; end if;
  update privado.push_aparatos set probado_en = now() where persona_id = v_yo;
  perform privado.push_mandar(jsonb_build_array(jsonb_build_object('personas', jsonb_build_array(v_yo), 'titulo', 'Los avisos funcionan', 'texto', 'Así te va a avisar ASTRA, aunque la app esté cerrada.', 'url', '/inicio', 'etiqueta', 'prueba')));
end $$;

-- ---------- al momento: algo se acabó, volvió dañado o falta ----------
create function privado.push_al_avisar() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_para jsonb;
begin
  select jsonb_agg(distinct a.persona_id) into v_para from privado.push_aparatos a join public.personas p on p.id = a.persona_id
    where p.activo and p.rol in ('admin', 'directivo', 'staff') and p.id is distinct from new.creado_por;
  if v_para is null then return new; end if;
  perform privado.push_mandar(jsonb_build_array(jsonb_build_object('personas', v_para,
    'titulo', case new.tipo when 'agotado' then 'Se agotó algo' when 'queda1' then 'Queda solo uno' when 'bajo' then 'Se está acabando' when 'roto' then 'Volvió algo dañado' when 'falta' then 'Falta algo' else 'Algo está atrasado' end,
    'texto', new.mensaje,
    'url', case when new.tipo in ('agotado', 'queda1', 'bajo') then '/reponer' when new.producto is not null then '/inventario?p=' || new.producto else '/inicio' end,
    'etiqueta', 'aviso-' || new.id)));
  return new;
exception when others then
  raise warning 'No se pudo mandar el aviso: %', sqlerrm; -- un aviso nunca frena un movimiento
  return new;
end $$;
create trigger push_al_avisar after insert on public.avisos for each row execute function privado.push_al_avisar();

-- ---------- cada mañana: lo que le toca a cada uno ----------
create function privado.push_resumen(p_hoy date default (now() at time zone 'America/La_Paz')::date) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with gente as (
    select distinct p.id, p.rol in ('admin', 'directivo', 'staff') as cuida from public.personas p join privado.push_aparatos a on a.persona_id = p.id where p.activo
  ), afuera as (
    select pr.persona_id, pr.vuelve_el, coalesce(p1.nombre, p2.nombre, 'algo') as que
    from public.prestamos pr join public.movimientos m on m.id = pr.salida
      left join public.stock s on s.id = m.stock_id left join public.productos p1 on p1.codigo = s.producto
      left join public.activos ac on ac.codigo = m.activo left join public.productos p2 on p2.codigo = ac.producto
    where pr.devolucion is null and pr.vuelve_el is not null
  ), cuenta as (
    select (select count(*) from afuera where vuelve_el < p_hoy) as atrasados, (select count(*) from afuera where vuelve_el = p_hoy) as vuelven,
      (select count(*) from public.cajas where fuera_vuelve_el < p_hoy) as cajas, (select count(*) from public.reservas where estado = 'apartada' and fecha = p_hoy) as reservas
  ), envios as (
    -- quien cuida el material: un solo aviso con todo
    select g.id, 1 as orden, 'Hoy en ASTRA' as titulo,
      concat_ws(' · ', case when c.atrasados = 1 then '1 préstamo atrasado' when c.atrasados > 1 then c.atrasados || ' préstamos atrasados' end,
        case when c.vuelven = 1 then 'vuelve 1 cosa' when c.vuelven > 1 then 'vuelven ' || c.vuelven || ' cosas' end,
        case when c.cajas = 1 then '1 caja no volvió' when c.cajas > 1 then c.cajas || ' cajas no volvieron' end,
        case when c.reservas = 1 then '1 curso o taller' when c.reservas > 1 then c.reservas || ' cursos o talleres' end) as texto,
      '/inicio' as url, 'resumen' as etiqueta
    from gente g, cuenta c where g.cuida and c.atrasados + c.vuelven + c.cajas + c.reservas > 0
    union all
    -- lo que cada uno tiene que devolver
    select g.id, 2, case when min(f.vuelve_el) < p_hoy then 'Se te pasó la fecha' when min(f.vuelve_el) = p_hoy then 'Hoy te toca devolver' else 'Mañana te toca devolver' end,
      case when count(*) <= 2 then string_agg(f.que, ' y ' order by f.vuelve_el, f.que) else (array_agg(f.que order by f.vuelve_el, f.que))[1] || ' y ' || (count(*) - 1) || ' cosas más' end, '/prestamos', 'devolver'
    from gente g join afuera f on f.persona_id = g.id and f.vuelve_el <= p_hoy + 1 group by g.id
    union all
    -- quien está a cargo de un curso mañana
    select g.id, 3, 'Mañana: ' || r.titulo,
      concat_ws(' · ', to_char(r.hora_inicio, 'HH24:MI'), 'alista ' || (select count(*) from public.reserva_items i where i.reserva_id = r.id) || ' materiales'), '/reservas', 'reserva-' || r.id
    from gente g join public.reservas r on r.persona_id = g.id and r.estado = 'apartada' and r.fecha = p_hoy + 1
  )
  select jsonb_agg(jsonb_build_object('personas', jsonb_build_array(id), 'titulo', titulo, 'texto', texto, 'url', url, 'etiqueta', etiqueta) order by id, orden) from envios
$$;

revoke execute on function privado.push_mandar(jsonb), privado.push_al_avisar(), privado.push_resumen(date), public.push_llave(), public.push_activar(text, text, text, text), public.push_quitar(text), public.push_probar() from public, anon, authenticated;
grant execute on function public.push_llave(), public.push_activar(text, text, text, text), public.push_quitar(text), public.push_probar() to authenticated;

-- De lunes a sábado a las 8:00 de Bolivia (12:00 UTC).
select cron.schedule('astra-resumen', '0 12 * * 1-6', $cron$ select privado.push_mandar(privado.push_resumen()) $cron$);
-- El registro de envíos y de tareas no crece sin fin.
select cron.schedule('astra-limpieza', '30 7 * * 0', $cron$ delete from cron.job_run_details where end_time < now() - interval '30 days' $cron$);
