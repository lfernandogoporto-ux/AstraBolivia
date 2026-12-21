-- Movimientos con mala señal: el aparato no sabe si el envío llegó y lo repite. Cada envío lleva un sello único:
-- si ya se registró, no se registra otra vez. El sello y el movimiento se guardan juntos o no se guarda ninguno.
create table privado.envios (
  clave uuid primary key,
  persona_id uuid not null references public.personas(id) on delete cascade,
  creado_en timestamptz not null default now()
);
alter table privado.envios enable row level security;
revoke all on privado.envios from public, anon, authenticated;
create index envios_persona_id_idx on privado.envios (persona_id);
create index envios_creado_en_idx on privado.envios (creado_en);

-- Devuelve si es la primera vez que llega ese sello.
create function privado.sellar_envio(p_clave uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_persona uuid := privado.mi_persona();
begin
  if v_persona is null then raise exception 'Tu cuenta no está activa'; end if;
  if p_clave is null then raise exception 'Falta el sello del envío'; end if;
  delete from privado.envios where creado_en < now() - interval '60 days';
  insert into privado.envios (clave, persona_id) values (p_clave, v_persona) on conflict (clave) do nothing;
  return found;
end $$;
revoke execute on function privado.sellar_envio(uuid) from public, anon, authenticated;
grant execute on function privado.sellar_envio(uuid) to authenticated;

-- Corre con los permisos de quien llama: cada función de adentro revisa su rol como siempre.
create function public.enviar_una_vez(p_clave uuid, p_rpc text, p_args jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare v_oid oid; v_args text; v_res text; v_sobra text;
begin
  if p_rpc is null or p_rpc not in ('mov_registrar', 'mov_devolver', 'compra_registrar', 'stock_colocar', 'stock_contar', 'caja_llevar', 'caja_volver', 'kit_sacar', 'carrito_sacar') then
    raise exception 'Esa acción no se puede guardar para después';
  end if;
  if not privado.sellar_envio(p_clave) then return jsonb_build_object('repetido', true); end if;
  select p.oid into strict v_oid from pg_catalog.pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = p_rpc;
  select string_agg(k, ', ') into v_sobra from jsonb_object_keys(p_args) k
    where k not in (select unnest(p.proargnames) from pg_catalog.pg_proc p where p.oid = v_oid);
  if v_sobra is not null then raise exception 'Datos que no van: %', v_sobra; end if;
  -- solo se arman nombres y tipos que salen del catálogo; los valores van siempre entre comillas seguras (%L)
  select string_agg(format('%I => %L::%s', a.nombre, p_args ->> a.nombre, format_type(a.tipo, null)), ', ') into v_args
    from pg_catalog.pg_proc p, unnest(p.proargnames, p.proargtypes::oid[]) as a(nombre, tipo)
    where p.oid = v_oid and p_args ? a.nombre;
  execute format('select public.%I(%s)', p_rpc, coalesce(v_args, '')) into v_res;
  return jsonb_build_object('repetido', false, 'resultado', v_res);
end $$;
revoke execute on function public.enviar_una_vez(uuid, text, jsonb) from public, anon;
grant execute on function public.enviar_una_vez(uuid, text, jsonb) to authenticated;
