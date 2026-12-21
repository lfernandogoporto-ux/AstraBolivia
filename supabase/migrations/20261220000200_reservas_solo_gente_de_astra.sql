-- Las reservas se veían con cualquier cuenta, aunque no fuera de ASTRA. Ahora piden una ficha activa, como todo lo demás.
alter policy "ver reservas" on public.reservas using ((select privado.mi_rol()) is not null);
alter policy "ver material reservado" on public.reserva_items using ((select privado.mi_rol()) is not null);
