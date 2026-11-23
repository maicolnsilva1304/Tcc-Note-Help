# Resumo da entrega 3.0 — NotE-Help

- Ações **Editar** e **Excluir** diretamente nas linhas de Gestão → Carrinhos / Notebooks.
- Exclusão é lógica (campos `excluido_em`), apenas Gestão; registro não desaparece do histórico.
- Sistema recusa exclusão quando existem empréstimos, usos ou chamados pendentes; carrinhos exigem desvinculação prévia de notebooks ativos.
- Gerenciamento de notebook consolida **status + carrinho** em uma só operação transacional.
- Formulários de cadastro/edição recolhidos para reduzir elementos simultâneos.
- Campo Armário / Origem retirado do frontend, API de cadastro e CSV atual. Banco preserva dados antigos e aceita `origem_id` vazio.
- Removido traço criado por placeholder de célula na renderização de status do histórico.
- Arquivos para atualização: `database/migracao-v3.sql` (se já usa v2) ou `database/schema.sql` (instalação nova).
- Para mais detalhes e passos de instalação, leia `README.md`.
