-- Las áreas de ASTRA se muestran en español. El código (ACA, ARL…) no cambia.
update public.ramas set nombre = 'Academia' where codigo = 'ACA' and nombre = 'Academy';
update public.ramas set nombre = 'Laboratorio de Cohetes' where codigo = 'ARL' and nombre = 'Astra Rocket Lab';
update public.ramas set nombre = 'Comunidad' where codigo = 'SOC' and nombre = 'Society';
update public.ramas set nombre = 'Administración' where codigo = 'ADM' and nombre = 'Administrative';
