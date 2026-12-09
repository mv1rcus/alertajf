-- Retirada de pins pelo robô (service role). A tabela ajf_private.reports não é exposta pelo
-- PostgREST, então a retirada vai por esta RPC. Aplicado no banco em 09/dez/2026.
create or replace function public.ajf_retirar(pin uuid) returns boolean language plpgsql security definer
set search_path = pg_catalog, ajf_private as $$
begin
  if auth.role() <> 'service_role' then raise exception 'Acesso negado'; end if;
  update ajf_private.reports set withdrawn = true where id = pin and not withdrawn;
  return found;
end $$;
revoke all on function public.ajf_retirar(uuid) from public, anon, authenticated;
grant execute on function public.ajf_retirar(uuid) to service_role;
