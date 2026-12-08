-- Las políticas "para todo" se parten en insertar, editar y borrar: así "ver" queda como la única de lectura
-- y Postgres no evalúa dos políticas en cada consulta.

drop policy "editar activos" on public.activos;
create policy "editar activos: crear" on public.activos for insert to authenticated with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar activos: editar" on public.activos for update to authenticated using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar activos: borrar" on public.activos for delete to authenticated using ((select privado.es('admin', 'directivo', 'staff')));

drop policy "editar catálogos base" on public.ambientes;
create policy "editar catálogos base: crear" on public.ambientes for insert to authenticated with check ((select privado.es('admin')));
create policy "editar catálogos base: editar" on public.ambientes for update to authenticated using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "editar catálogos base: borrar" on public.ambientes for delete to authenticated using ((select privado.es('admin')));

drop policy "editar cajas" on public.cajas;
create policy "editar cajas: crear" on public.cajas for insert to authenticated with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar cajas: editar" on public.cajas for update to authenticated using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar cajas: borrar" on public.cajas for delete to authenticated using ((select privado.es('admin', 'directivo', 'staff')));

drop policy "admin cuartos" on public.cuartos_a_cargo;
create policy "admin cuartos: crear" on public.cuartos_a_cargo for insert to authenticated with check ((select privado.es('admin')));
create policy "admin cuartos: editar" on public.cuartos_a_cargo for update to authenticated using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "admin cuartos: borrar" on public.cuartos_a_cargo for delete to authenticated using ((select privado.es('admin')));

drop policy "diseñar planos" on public.muebles;
create policy "diseñar planos: crear" on public.muebles for insert to authenticated with check (((select privado.es('admin', 'directivo')) or ((select privado.es('staff')) and privado.cuida(ambiente))));
create policy "diseñar planos: editar" on public.muebles for update to authenticated using (((select privado.es('admin', 'directivo')) or ((select privado.es('staff')) and privado.cuida(ambiente)))) with check (((select privado.es('admin', 'directivo')) or ((select privado.es('staff')) and privado.cuida(ambiente))));
create policy "diseñar planos: borrar" on public.muebles for delete to authenticated using (((select privado.es('admin', 'directivo')) or ((select privado.es('staff')) and privado.cuida(ambiente))));

drop policy "admin personas" on public.personas;
create policy "admin personas: crear" on public.personas for insert to authenticated with check ((select privado.es('admin')));
create policy "admin personas: editar" on public.personas for update to authenticated using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "admin personas: borrar" on public.personas for delete to authenticated using ((select privado.es('admin')));

drop policy "editar catálogo" on public.productos;
create policy "editar catálogo: crear" on public.productos for insert to authenticated with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar catálogo: editar" on public.productos for update to authenticated using ((select privado.es('admin', 'directivo', 'staff'))) with check ((select privado.es('admin', 'directivo', 'staff')));
create policy "editar catálogo: borrar" on public.productos for delete to authenticated using ((select privado.es('admin', 'directivo', 'staff')));

drop policy "cambiar precios" on public.productos_costos;
create policy "cambiar precios: crear" on public.productos_costos for insert to authenticated with check ((select privado.es('admin', 'directivo')));
create policy "cambiar precios: editar" on public.productos_costos for update to authenticated using ((select privado.es('admin', 'directivo'))) with check ((select privado.es('admin', 'directivo')));
create policy "cambiar precios: borrar" on public.productos_costos for delete to authenticated using ((select privado.es('admin', 'directivo')));

drop policy "editar ramas" on public.ramas;
create policy "editar ramas: crear" on public.ramas for insert to authenticated with check ((select privado.es('admin')));
create policy "editar ramas: editar" on public.ramas for update to authenticated using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "editar ramas: borrar" on public.ramas for delete to authenticated using ((select privado.es('admin')));

drop policy "editar subcategorías" on public.subcategorias;
create policy "editar subcategorías: crear" on public.subcategorias for insert to authenticated with check ((select privado.es('admin')));
create policy "editar subcategorías: editar" on public.subcategorias for update to authenticated using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "editar subcategorías: borrar" on public.subcategorias for delete to authenticated using ((select privado.es('admin')));

drop policy "admin tablets" on public.tablets;
create policy "admin tablets: crear" on public.tablets for insert to authenticated with check ((select privado.es('admin')));
create policy "admin tablets: editar" on public.tablets for update to authenticated using ((select privado.es('admin'))) with check ((select privado.es('admin')));
create policy "admin tablets: borrar" on public.tablets for delete to authenticated using ((select privado.es('admin')));

-- Índices para las claves foráneas que no tenían uno.
create index on public.activos (mueble_id);
create index on public.avisos (creado_por);
create index on public.movimientos (activo);
create index on public.movimientos (autorizado_por);
create index on public.movimientos (rama);
create index on public.movimientos (tablet_id);
create index on public.personas (rama);
create index on public.productos (rama);
create index on public.stock (caja_id);
create index on public.stock (verificado_por);
create index on public.tablets (ambiente);
