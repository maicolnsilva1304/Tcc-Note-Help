# NotE-Help — TCC · Versão 3.0

Sistema de gestão de notebooks escolares, com frontend em **HTML, CSS e JavaScript**, API em **Node.js / Express** e persistência em **MySQL**. Mantém as cores e a identidade visual da modelagem original; dados e contas são fornecidos pela instituição, não simulados.

## Novidades da versão 3.0

- **Excluir notebooks e carrinhos**: ação disponível apenas à **Gestão**, com confirmação. A exclusão é **lógica**: o item some do inventário operacional e das estatísticas, mas os registros históricos, empréstimos e chamados continuam íntegros. Códigos e números de série antigos permanecem reservados para impedir duplicidade.
- É obrigatório resolver chamados pendentes e finalizar retiradas/usos antes de excluir um notebook. Um carrinho precisa estar devolvido e sem notebooks ativos vinculados antes de ser excluído.
- **Gestão mais limpa**: tabelas de carrinhos e notebooks com **Editar / Excluir** ao lado de cada item. Formulários de criação e edição só aparecem quando solicitados. O vínculo com carrinho e a disponibilidade são salvos juntos, em uma operação atômica.
- **Removido “Armário / Origem”** do cadastro e da identificação dos notebooks. Seu carrinho já representa o agrupamento físico. Registros antigos desse campo permanecem no banco por compatibilidade e não precisam ser preenchidos.
- Corrigido o traço indevido à esquerda dos selos de status e das ações nas tabelas do painel/histórico.
- Importação CSV atual aceita dados sem origem, mantendo compatibilidade com planilhas antigas.

## Requisitos

- Windows com Node.js LTS e npm
- MySQL Server 8 ou MariaDB recente (com usuário e permissão no banco)
- VS Code (opcional) e MySQL Workbench (recomendado)

## Instalação nova

1. Crie as tabelas executando `database/schema.sql` no MySQL Workbench. O arquivo cria o banco `note_help` vazio, sem usuários ou equipamentos fictícios.
2. Configure um usuário MySQL para a aplicação, por exemplo:

   ```sql
   CREATE USER 'note_help_app'@'localhost' IDENTIFIED BY 'ESCOLHA_UMA_SENHA_FORTE';
   GRANT SELECT, INSERT, UPDATE, DELETE ON note_help.* TO 'note_help_app'@'localhost';
   ```

3. Abra a pasta do projeto no VS Code e, no PowerShell, execute:

   ```powershell
   npm install
   Copy-Item .env.example .env
   ```

4. Edite `.env` com host, porta, nome do banco, usuário e senha do **seu** MySQL. Não publique esse arquivo.
5. Cadastre uma conta de Gestão e uma de Professor (substitua pelos dados reais):

   ```powershell
   npm run criar:usuario -- "Nome da Gestão" "gestao@escola.com" gestao
   npm run criar:usuario -- "Nome do Professor" "professor@escola.com" professor
   ```

   O programa pede uma senha com no mínimo 10 caracteres, sem gravá-la no código-fonte.
6. Execute `npm start` e entre em `http://localhost:3000`.

## Atualização da versão 2.0 para a 3.0 — preserve seus dados

1. **Faça um backup do banco `note_help` antes de começar.** Exemplo com `mysqldump` disponível no terminal:

   ```powershell
   mysqldump -u root -p note_help > backup-note-help.sql
   ```

2. Pare o servidor antigo. Copie o código novo, preservando as credenciais de `.env`.
3. No **MySQL Workbench**, execute apenas **`database/migracao-v3.sql`**. Esse script adiciona a marcação de exclusão lógica e torna o campo antigo de origem opcional. Não elimina os registros existentes e foi preparado para reexecução.
4. No terminal, execute `npm install` e `npm start`.
5. Faça login com uma conta da Gestão e teste a edição e a exclusão de um notebook sem histórico pendente, de preferência em um banco de homologação.

**Se seu banco ainda for da versão 1.0**, aplique na ordem `database/migracao-v2.sql` **e depois** `database/migracao-v3.sql`. **Se ainda não existe banco**, use somente `database/schema.sql`, não as migrações. Os scripts de migração não substituem backup.

## Funcionalidades e regras

### Autenticação

O formulário solicita somente identificação (e-mail) e senha. O servidor consulta o perfil (`professor` ou `gestao`) do usuário no MySQL e direciona automaticamente para a página correta. As operações de cadastro, edição e exclusão são bloqueadas para professores também no backend, mesmo quando a API é chamada diretamente.

### Carrinhos e notebooks

- Cada notebook é cadastrado com código de patrimônio, número de série, modelo, sala de referência e carrinho opcional. Não existe mais o campo manual `Armário / Origem`.
- Carrinhos possuem código, nome e capacidade máxima opcional. A quantidade real é calculada pelos equipamentos **ativos** vinculados.
- Um professor seleciona a sala de destino e **retira o carrinho completo**. Notebooks em manutenção ou indisponíveis são identificados, mas não são disponibilizados falsamente.
- Apenas o professor responsável ou a Gestão podem devolver o carrinho. O histórico guarda a retirada coletiva e os registros individuais antigos.
- Na Gestão, clique em **+ Novo carrinho** ou **+ Novo notebook** para cadastrar. Nas tabelas, **Editar** abre um formulário local; **Excluir** pede confirmação e valida as dependências.
- Para excluir um carrinho que contém notebooks, primeiro mova os equipamentos para outros carrinhos ou retire-os do inventário individualmente. Se estiver em uso, finalize a devolução antes.
- Uma exclusão lógica não remove chamados, fotos de ocorrências ou histórico e não libera os códigos de patrimônio/serial para novo cadastro.

### Abertura de chamados

- **Um notebook**: informe o código e confirme série/modelo; não é necessário escolher origem.
- **Vários notebooks**: filtre por carrinho ou por código/série e selecione até 25 itens por envio.
- Se for **o mesmo problema**, as falhas, a gravidade e a descrição são reutilizadas para todos. Se forem **problemas diferentes**, configure esses campos separadamente para cada notebook.
- Cada notebook recebe um chamado próprio; o lote mantém um código agrupador. Em caso de conflito, a operação completa é cancelada.
- A Gestão acompanha os chamados, marca atendimento e resolução. Equipamentos com chamados pendentes não são liberados automaticamente para uso.
- Fotos JPG, PNG ou WEBP até 3 MB por foto. Na abertura múltipla, seguem os limites gerais da versão 2.0.

### Informações reais da escola

As telas consultam os registros do MySQL. Não há equipamento, carrinho, usuário ou quantidades oficiais fabricados pelo projeto. Cadastre-os individualmente ou importe CSVs da escola.

**Importação de carrinhos** — arquivo `database/carrinhos_modelo.csv` (UTF-8, separado por ponto e vírgula):

```csv
codigo;nome;capacidade
```

A capacidade pode ficar vazia. Execute:

```powershell
npm run importar:carrinhos -- "C:\pasta\carrinhos-oficiais.csv"
```

**Importação de notebooks** — arquivo `database/equipamentos_modelo.csv`:

```csv
codigo;numero_serie;modelo;sala;carrinho
```

A coluna `carrinho` pode ficar vazia, e todo código informado nela precisa ter sido cadastrado antes. Também é aceito CSV sem a coluna `carrinho` (`codigo;numero_serie;modelo;sala`) e os formatos antigos com `origem` antes de `sala`. Execute:

```powershell
npm run importar:equipamentos -- "C:\pasta\equipamentos-oficiais.csv"
```

É recomendado testar importações primeiro em um banco de homologação e manter backup. As linhas importadas antes de um erro podem permanecer salvas.

## Testes

```powershell
npm test
```

A suíte inclui testes de autenticação, operações com carrinhos, chamados em lote, segurança, validação de CSV e regras de exclusão/edição. Todos os testes HTTP dependem de `npm install`; os testes de regras não exigem conexão com o MySQL. A validação real de conexão, constraints e migração deve ser executada com seu MySQL.

### API relevante

| Método / caminho | Acesso | Ação |
|---|---|---|
| `GET /api/carrinhos` | Autenticado | Consultar carrinhos ativos |
| `POST /api/carrinhos` | Gestão | Cadastrar carrinho |
| `PATCH /api/carrinhos/:id` | Gestão | Editar carrinho |
| `DELETE /api/carrinhos/:id` | Gestão | Arquivar carrinho vazio e sem empréstimo |
| `GET /api/equipamentos` | Autenticado | Consultar inventário ativo |
| `POST /api/equipamentos` | Gestão | Cadastrar notebook sem origem |
| `PATCH /api/equipamentos/:id/gestao` | Gestão | Atualizar status + carrinho na mesma transação |
| `DELETE /api/equipamentos/:id` | Gestão | Arquivar notebook sem pendências |
| `POST /api/emprestimos-carrinho` | Autenticado | Retirar carrinho |
| `POST /api/emprestimos-carrinho/:id/devolver` | Responsável ou Gestão | Devolver carrinho |
| `POST /api/chamados/lote` | Autenticado | Registrar 1–25 chamados independentes |
| `GET /api/historico` | Autenticado | Consultar empréstimos anteriores |

## Segurança e observações para o TCC

- O histórico é preservado por exclusão lógica; backups continuam indispensáveis. Não trate exclusão do inventário como eliminação de dados pessoais para fins de LGPD.
- As senhas são protegidas com scrypt e as sessões são geridas no servidor, com cookie HTTP-only. Não coloque a aplicação diretamente na internet sem HTTPS, limites de tráfego, logs, backup, revisão de segurança e autorização da instituição.
- A situação do notebook decorre do cadastro, das retiradas/devoluções e dos chamados. Este projeto **não detecta falhas físicas automaticamente**.
- Não substitua `database/schema.sql` por uma migração em uma instalação existente: ele não altera colunas de tabelas já criadas.
- **A integração e a migração ainda precisam ser homologadas no MySQL real de seu computador.** Os testes de código e rotas com simulação não equivalem a teste de produção.
