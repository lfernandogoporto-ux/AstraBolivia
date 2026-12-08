-- La función del disparador que activa RLS sola no debe poder llamarse desde la API.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
