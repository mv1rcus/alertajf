-- AlertaJF: contador de visualizações da mídia do pino (foto/vídeo).
-- Aplicar uma vez no projeto dedicado alertajf (SQL Editor do Supabase). Pode rodar de novo sem efeito colateral.
-- "Visualização" = 1 por sessão por relato: conta quando a pessoa dá play no vídeo ou abre o pino com foto.
begin;

-- 1) Reações passam a aceitar 'view'. A PK (report_id, author, action) já garante
--    no máximo 1 visualização contada por sessão em cada relato.
alter table ajf_private.reactions drop constraint reactions_action_check;
alter table ajf_private.reactions add constraint reactions_action_check check (action in ('seen','flag','view'));

-- 2) Registro da visualização: exige sessão anônima (a mesma dos relatos/apoios),
--    é idempotente e devolve o total de visualizações do relato.
create or replace function public.ajf_view(report_id uuid) returns integer language plpgsql security definer
set search_path = pg_catalog, ajf_private as $$
declare u uuid:=auth.uid(); total integer;
begin
 if u is null then raise exception 'Sessão necessária'; end if;
 if not exists(select 1 from ajf_private.reports r where r.id=ajf_view.report_id and not r.withdrawn and r.expires_at>now())
 then raise exception 'Relato indisponível ou vencido'; end if;
 insert into ajf_private.reactions(report_id,author,action) values(ajf_view.report_id,u,'view')
 on conflict on constraint reactions_pkey do nothing;
 select count(*) into total from ajf_private.reactions v where v.report_id=ajf_view.report_id and v.action='view';
 return total;
end;
$$;
revoke all on function public.ajf_view(uuid) from public;
grant execute on function public.ajf_view(uuid) to authenticated;

-- 3) Lista pública passa a trazer view_count (só a contagem, nunca quem viu).
create or replace function public.ajf_reports() returns jsonb language sql stable security definer
set search_path = pg_catalog, ajf_private as $$
 select coalesce(jsonb_agg(to_jsonb(x) order by x.observed_at desc),'[]'::jsonb) from (
 select r.id,r.street,r.neighborhood,r.kind,r.description,r.lat,r.lng,r.observed_at,r.expires_at,r.media,
 'community'::text as status,'citizen'::text as source,
 (select count(*) from ajf_private.reactions v where v.report_id=r.id and v.action='seen') as seen_count,
 (select count(*) from ajf_private.reactions v where v.report_id=r.id and v.action='view') as view_count
 from ajf_private.reports r where not r.withdrawn and r.expires_at>now()
 -- so conta denuncia de sessao que ja tinha mais de 1h de vida quando denunciou
 and (select count(*) from ajf_private.reactions v join auth.users u on u.id=v.author
      where v.report_id=r.id and v.action='flag' and v.created_at - u.created_at >= interval '1 hour')<3
 order by r.observed_at desc limit 100
 ) x;
$$;

-- 4) Os limites por hora de apoios/denúncias ignoram visualizações: assistir muitos
--    vídeos não pode bloquear o "Também vi" nem a denúncia.
create or replace function public.ajf_react(report_id uuid, reaction text) returns void language plpgsql security definer
set search_path = pg_catalog, ajf_private as $$
declare u uuid:=auth.uid(); r ajf_private.reports;
begin
 if u is null or reaction is null or reaction not in ('seen','flag') then raise exception 'Ação inválida'; end if;
 perform pg_advisory_xact_lock(214728,1);
 select * into r from ajf_private.reports where id=report_id;
 if not found or r.withdrawn or r.expires_at<=now() then raise exception 'Relato indisponível ou vencido'; end if;
 if r.author=u then raise exception 'Não é possível reforçar ou denunciar seu próprio relato'; end if;
 if exists(select 1 from ajf_private.reactions v where v.report_id=ajf_react.report_id and v.author=u and v.action=reaction) then raise exception 'Você já sinalizou este relato'; end if;
 if (select count(*) from ajf_private.reactions where author=u and action<>'view' and created_at>now()-interval '1 hour')>=30 then raise exception 'Limite de ações: tente mais tarde'; end if;
 if (select count(*) from ajf_private.reactions where action<>'view' and created_at>now()-interval '1 hour')>=500 then raise exception 'Limite temporário do serviço'; end if;
 insert into ajf_private.reactions(report_id,author,action) values(ajf_react.report_id,u,reaction);
end;
$$;

commit;
