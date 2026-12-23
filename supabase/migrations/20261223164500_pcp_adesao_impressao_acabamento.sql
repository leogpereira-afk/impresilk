-- D-027. Adesão de infraestrutura explícita e temporária para duas filas.
-- Separada da instalação. Não cria contas, tarefas ou autorizações pessoais.
-- Uma segunda execução não estende a validade nem reativa uma adesão suspensa.
insert into public.pcp_fluxo_adesao(chave,empresa,ativo,setores,inicio,fim)
values('impressao-acabamento','impresilk',true,array['impressao','acabamento'],now(),now()+interval '30 days')
on conflict (chave) do nothing;
