-- Piloto opt-in. Nenhuma O.S. do legado é copiada ou regravada na migração.
create table if not exists public.pcp_fluxo (
 empresa text primary key,
 revisao bigint not null check(revisao>=1),
 estado jsonb not null check(jsonb_typeof(estado)='object' and estado->>'empresa'=empresa and (estado->>'versao')::bigint=revisao),
 atualizado_em timestamptz not null default now()
);
create table if not exists public.pcp_fluxo_postos (
 empresa text not null references public.pcp_fluxo(empresa),
 terminal uuid not null, prova text not null, sessao text,
 pessoa text check(pessoa is null or pessoa ~ '^[0-9]{6}$'),
 validade bigint, tentativas int not null default 0, inicio bigint not null,
 revisao bigint not null default 1,
 primary key(empresa,terminal)
);
alter table public.pcp_fluxo enable row level security;
alter table public.pcp_fluxo_postos enable row level security;
revoke all on public.pcp_fluxo,public.pcp_fluxo_postos from anon,authenticated,public;
grant select,insert,update on public.pcp_fluxo,public.pcp_fluxo_postos to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pcp-fluxo-privado','pcp-fluxo-privado',false,4194304,array['image/jpeg'])
on conflict(id) do nothing;
do $$ begin
 if not exists(select from storage.buckets where id='pcp-fluxo-privado' and public=false) then
   raise exception 'O bucket do PCP precisa ser privado';
 end if;
end $$;

-- Evita confirmar no posto uma ação de antes da troca de pessoa.
create or replace function public.pcp_fluxo_salvar_posto(
 p_empresa text, p_terminal uuid, p_pessoa text, p_sessao text,
 p_versao_posto bigint, p_versao bigint, p_estado jsonb
) returns boolean language plpgsql security invoker set search_path='' as $$
begin
 perform 1 from public.pcp_fluxo_postos
 where empresa=p_empresa and terminal=p_terminal and pessoa=p_pessoa
   and sessao=p_sessao and revisao=p_versao_posto
   and validade>extract(epoch from clock_timestamp())*1000 for update;
 if not found then return false; end if;
 update public.pcp_fluxo set estado=p_estado, revisao=revisao+1, atualizado_em=clock_timestamp()
 where empresa=p_empresa and revisao=p_versao;
 return found;
end $$;
revoke all on function public.pcp_fluxo_salvar_posto(text,uuid,text,text,bigint,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.pcp_fluxo_salvar_posto(text,uuid,text,text,bigint,bigint,jsonb) to service_role;

-- Carteira somente leitura. Um par inequívoco e recente por número, com
-- identidade persistente nos dois sistemas. Nenhum valor sai da consulta.
create or replace function public.pcp_fluxo_candidatas()
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 return (
with fonte as materialized (
 select valor, atualizado_em from public.painel_cache
 where chave='ordens' and atualizado_em between now()-interval '2 hours' and now()+interval '2 minutes'
), erp as materialized (
 select x, x->>'numero' numero, count(*) over(partition by x->>'numero') n,
        count(*) over(partition by x->>'id') ident
 from fonte f cross join lateral jsonb_array_elements(f.valor) x
), pcp as materialized (
 select id,registro r,registro->>'numero' numero,count(*) over(partition by registro->>'numero') n
 from public.pcp_registros
 where colecao='os' and not apagado and atualizado_em>now()-interval '31 days'
), candidatas as (
 select p.id, p.numero, x, r from pcp p join erp e on e.numero=p.numero
 where p.n=1 and e.n=1 and e.ident=1 and coalesce(x->>'id','')<>''
 and x->>'tipo'='Normal' and x->>'empresaNome'='Impresilk C. V. Ltda' and x->>'cancelada'='false'
 and r->>'statusERP'='PRODUCAO' and r->>'origemMubisys'='true'
 and coalesce(r->>'finalizadaEm','')='' and coalesce(r->>'arquivadaEm','')=''
 and coalesce(r#>>'{erpCarteira,aberta}','true')='true'
 and x->>'cliente'=r->>'cliente' and r->>'cliente'<>'' and r->>'vendedor'=x->>'vendedor'
 and r->>'dataEntrada'=left(x->>'data',10)
 and case when r->>'valorTotal' ~ '^[0-9]+([.][0-9]+)?$' and x->>'valor' ~ '^[0-9]+([.][0-9]+)?$'
          then round((r->>'valorTotal')::numeric,2)=round((x->>'valor')::numeric,2) else false end
 and jsonb_array_length(case when jsonb_typeof(x->'itens')='array' then x->'itens' end)=1
 and jsonb_array_length(case when jsonb_typeof(r->'itens')='array' then r->'itens' end)=1
 and x#>>'{itens,0,categoria}' in ('ADESIVOS','LONAS')
 and r#>>'{itens,0,pronto}'='false' and coalesce(r#>>'{itens,0,uid}','')<>''
 and coalesce(r#>>'{itens,0,descricao}','')<>''
 and case when r#>>'{itens,0,qtde}' ~ '^[1-9][0-9]*([.]0+)?$' and x#>>'{itens,0,quantidade}' ~ '^[1-9][0-9]*([.]0+)?$'
          then (r#>>'{itens,0,qtde}')::numeric=(x#>>'{itens,0,quantidade}')::numeric else false end
)
select jsonb_build_object('em',(select atualizado_em from fonte),'ordens',coalesce(jsonb_agg(jsonb_build_object(
 'id',id,'erpId',x->>'id','categoria',x#>>'{itens,0,categoria}','registro',jsonb_build_object(
 'numero',numero,'cliente',r->>'cliente','previsaoEntrega',r->>'previsaoEntrega','prazoCombinado',r->>'prazoCombinado',
 'itens',jsonb_build_array(jsonb_build_object('uid',r#>>'{itens,0,uid}','descricao',r#>>'{itens,0,descricao}','qtde',r#>>'{itens,0,qtde}'))))
 order by r->>'previsaoEntrega' desc,numero),'[]'::jsonb))
from candidatas
 );
end $$;
revoke all on function public.pcp_fluxo_candidatas() from public,anon,authenticated;
grant execute on function public.pcp_fluxo_candidatas() to service_role;

-- Nenhum ambiente adere ao piloto por instalar o código ou criar as tabelas.
create table if not exists public.pcp_fluxo_adesao (
 chave text primary key check (chave='impressao-acabamento'),
 empresa text not null,
 ativo boolean not null default false,
 setores text[] not null check(setores=array['impressao','acabamento']),
 inicio timestamptz not null, fim timestamptz not null,
 check(fim>inicio and fim<=inicio+interval '31 days')
);
alter table public.pcp_fluxo_adesao enable row level security;
revoke all on public.pcp_fluxo_adesao from public,anon,authenticated,service_role;
grant select on public.pcp_fluxo_adesao to service_role;
