-- NotE-Help (TCC) - Instalacao completa do zero - MySQL 8.0
-- Compatível com o codigo da versao 3.0 (carrinhos, chamados em lote e exclusao logica).
-- Sem usuarios, notebooks, carrinhos ou dados ficticios.
-- O campo legado origem_id e a tabela origens permanecem para compatibilidade
-- com o backend/CSV antigo, mas nao aparecem no cadastro da interface.
-- Criar contas de acesso com o script Node.js: npm run criar:usuario.

-- Instalacao NAO destrutiva para um banco novo/vazio.
-- Se note_help ja possuir tabelas, IF NOT EXISTS NAO faz migracoes.
-- Nesse caso, use os scripts de migracao correspondentes.

CREATE DATABASE IF NOT EXISTS `note_help` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `note_help`;

CREATE TABLE IF NOT EXISTS usuarios (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 nome VARCHAR(160) NOT NULL,
 identificacao VARCHAR(190) NOT NULL UNIQUE,
 senha_hash VARCHAR(255) NOT NULL,
 perfil ENUM('professor','gestao') NOT NULL,
 ativo BOOLEAN NOT NULL DEFAULT TRUE,
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS salas (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS modelos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(160) NOT NULL UNIQUE
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS origens (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, nome VARCHAR(160) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- Cada carrinho contém uma quantidade variável de notebooks cadastrados individualmente.
-- A quantidade REAL é COUNT(equipamentos.carrinho_id), não um número fixo digitado.
CREATE TABLE IF NOT EXISTS carrinhos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 codigo VARCHAR(60) NOT NULL UNIQUE,
 nome VARCHAR(160) NOT NULL,
 capacidade SMALLINT UNSIGNED NULL,
 ativo BOOLEAN NOT NULL DEFAULT TRUE,
 excluido_em DATETIME NULL,
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_carrinho_excluido (excluido_em)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS equipamentos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 codigo VARCHAR(60) NOT NULL UNIQUE,
 numero_serie VARCHAR(120) NOT NULL UNIQUE,
 modelo_id BIGINT UNSIGNED NOT NULL,
 origem_id BIGINT UNSIGNED NULL,
 sala_id BIGINT UNSIGNED NOT NULL,
 carrinho_id BIGINT UNSIGNED NULL,
 status ENUM('disponivel','em_uso','manutencao','indisponivel') NOT NULL DEFAULT 'disponivel',
 excluido_em DATETIME NULL,
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (modelo_id) REFERENCES modelos(id),
 FOREIGN KEY (origem_id) REFERENCES origens(id),
 FOREIGN KEY (sala_id) REFERENCES salas(id),
 FOREIGN KEY (carrinho_id) REFERENCES carrinhos(id),
 INDEX idx_equip_status (status), INDEX idx_equip_carrinho (carrinho_id), INDEX idx_equip_excluido (excluido_em)
) ENGINE=InnoDB;

-- Cada retirada registra um carrinho, o professor e a sala de destino.
CREATE TABLE IF NOT EXISTS emprestimos_carrinho (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 carrinho_id BIGINT UNSIGNED NOT NULL,
 usuario_id BIGINT UNSIGNED NOT NULL,
 sala_id BIGINT UNSIGNED NOT NULL,
 quantidade_total SMALLINT UNSIGNED NOT NULL,
 quantidade_em_uso SMALLINT UNSIGNED NOT NULL,
 entrada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 saida DATETIME NULL,
 FOREIGN KEY (carrinho_id) REFERENCES carrinhos(id),
 FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
 FOREIGN KEY (sala_id) REFERENCES salas(id),
 INDEX idx_emprestimo_carrinho_ativo (carrinho_id, saida),
 INDEX idx_emprestimo_data (entrada)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS emprestimos_carrinho_itens (
 emprestimo_id BIGINT UNSIGNED NOT NULL,
 equipamento_id BIGINT UNSIGNED NOT NULL,
 status_na_retirada ENUM('disponivel','manutencao','indisponivel') NOT NULL,
 PRIMARY KEY (emprestimo_id,equipamento_id),
 FOREIGN KEY (emprestimo_id) REFERENCES emprestimos_carrinho(id),
 FOREIGN KEY (equipamento_id) REFERENCES equipamentos(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chamados (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 equipamento_id BIGINT UNSIGNED NOT NULL,
 usuario_id BIGINT UNSIGNED NOT NULL,
 lote_id CHAR(36) NULL,
 gravidade ENUM('baixa','media','alta') NOT NULL,
 descricao TEXT NOT NULL,
 outros_descricao TEXT NULL,
 status ENUM('aberto','em_atendimento','resolvido') NOT NULL DEFAULT 'aberto',
 foto_caminho VARCHAR(200) NULL,
 foto_mime VARCHAR(30) NULL,
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 resolvido_em DATETIME NULL,
 resolvido_por BIGINT UNSIGNED NULL,
 FOREIGN KEY (equipamento_id) REFERENCES equipamentos(id),
 FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
 FOREIGN KEY (resolvido_por) REFERENCES usuarios(id),
 INDEX idx_chamado_status (status,criado_em),
 INDEX idx_chamado_equip (equipamento_id), INDEX idx_chamado_lote (lote_id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS chamado_problemas (
 chamado_id BIGINT UNSIGNED NOT NULL,
 problema ENUM('tela','bateria','teclado','fonte','dobradica','lentidao','outros') NOT NULL,
 PRIMARY KEY(chamado_id, problema),
 FOREIGN KEY (chamado_id) REFERENCES chamados(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Um registro de uso por notebook utilizável, associado à retirada integral do carrinho.
CREATE TABLE IF NOT EXISTS usos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 equipamento_id BIGINT UNSIGNED NOT NULL,
 usuario_id BIGINT UNSIGNED NOT NULL,
 emprestimo_carrinho_id BIGINT UNSIGNED NULL,
 entrada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 saida DATETIME NULL,
 FOREIGN KEY (equipamento_id) REFERENCES equipamentos(id),
 FOREIGN KEY (usuario_id) REFERENCES usuarios(id),
 FOREIGN KEY (emprestimo_carrinho_id) REFERENCES emprestimos_carrinho(id),
 INDEX idx_uso_equip (equipamento_id,saida),
 INDEX idx_uso_emprestimo (emprestimo_carrinho_id),
 INDEX idx_uso_entrada (entrada)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessoes (
 token_hash CHAR(64) PRIMARY KEY,
 usuario_id BIGINT UNSIGNED NOT NULL,
 expira_em DATETIME NOT NULL,
 FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
 INDEX idx_sessao_expira (expira_em)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS solicitacoes_suporte (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 nome VARCHAR(100) NOT NULL,
 email VARCHAR(254) NOT NULL,
 assunto ENUM('login','identificador','outro') NOT NULL,
 mensagem TEXT NOT NULL,
 status ENUM('aberta','resolvida') NOT NULL DEFAULT 'aberta',
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_suporte_status(status,criado_em)
) ENGINE=InnoDB;

-- Conferencia: o esquema padrao possui 13 tabelas.
SELECT DATABASE() AS banco_selecionado, COUNT(*) AS total_tabelas
FROM information_schema.tables
WHERE table_schema = 'note_help' AND table_type = 'BASE TABLE';
