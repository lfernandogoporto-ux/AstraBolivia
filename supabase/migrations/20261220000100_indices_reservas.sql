-- Las reservas se filtran por cuarto y por área: sus llaves foráneas llevan índice (lo pide el revisor de Supabase).
create index if not exists reservas_ambiente_idx on public.reservas (ambiente);
create index if not exists reservas_rama_idx on public.reservas (rama);
