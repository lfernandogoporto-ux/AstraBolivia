-- Fase 6: cuánto cuesta cada cosa, cuánto se gastó al reponer y cómo cambia el precio.

create table public.compras (
  id bigint generated always as identity primary key,
  producto text not null references public.productos(codigo) on update cascade on delete cascade,
  cantidad int not null check (cantidad between 1 and 100000),
  costo_unitario numeric(12, 2) not null check (costo_unitario >= 0),
  total numeric(14, 2) generated always as (cantidad * costo_unitario) stored,
  nota text check (nota is null or length(nota) <= 300),
  hizo uuid references public.personas(id) default privado.mi_persona(),
  creado_en timestamptz not null default now()
);
comment on table public.compras is 'Cada reposición con su precio: de aquí salen el gasto y la historia de precios.';
create index compras_producto_idx on public.compras (producto, creado_en desc);
create index compras_fecha_idx on public.compras (creado_en desc);
create index compras_hizo_idx on public.compras (hizo);

alter table public.compras enable row level security;
revoke all on public.compras from anon;
-- Los precios los ve quien ya ve los costos (staff para arriba). Solo se escribe con la función de abajo.
create policy "ver compras" on public.compras for select to authenticated
  using ((select privado.es('admin', 'directivo', 'staff')));
create policy "corregir compras" on public.compras for delete to authenticated
  using ((select privado.es('admin', 'directivo')));

-- Anota una compra y deja ese precio como el costo actual del producto.
create function public.compra_registrar(p_producto text, p_cantidad int, p_costo numeric, p_nota text default null)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare v_antes numeric;
begin
  if not privado.es('admin', 'directivo', 'staff') then raise exception 'Tu rol no puede anotar compras'; end if;
  if p_costo is null or p_costo < 0 then raise exception 'El precio no puede ser negativo'; end if;
  if not exists (select 1 from public.productos where codigo = p_producto) then raise exception 'No existe ese producto'; end if;
  select costo_referencia into v_antes from public.productos_costos where producto = p_producto;
  insert into public.compras (producto, cantidad, costo_unitario, nota, hizo) values (p_producto, p_cantidad, round(p_costo, 2), nullif(btrim(p_nota), ''), privado.mi_persona());
  insert into public.productos_costos (producto, costo_referencia) values (p_producto, round(p_costo, 2))
    on conflict (producto) do update set costo_referencia = excluded.costo_referencia;
  return v_antes;
end $$;
revoke execute on function public.compra_registrar(text, int, numeric, text) from public, anon;
grant execute on function public.compra_registrar(text, int, numeric, text) to authenticated;

alter publication supabase_realtime add table public.compras;
