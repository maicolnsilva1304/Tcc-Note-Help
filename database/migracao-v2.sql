-- ATUALIZAÇÃO de v1 para v2: PRESERVA usuários, equipamentos, chamados e histórico.
-- Faça um backup antes de executar. Execute uma única vez (é segura para reexecução).
USE note_help;
CREATE TABLE IF NOT EXISTS carrinhos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 codigo VARCHAR(60) NOT NULL UNIQUE,
 nome VARCHAR(160) NOT NULL,
 capacidade SMALLINT UNSIGNED NULL,
 ativo BOOLEAN NOT NULL DEFAULT TRUE,
 criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS emprestimos_carrinho (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 carrinho_id BIGINT UNSIGNED NOT NULL,
 usuario_id BIGINT UNSIGNED NOT NULL,
 sala_id BIGINT UNSIGNED NOT NULL,
 quantidade_total SMALLINT UNSIGNED NOT NULL,
 quantidade_em_uso SMALLINT UNSIGNED NOT NULL,
 entrada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 saida DATETIME NULL,
 FOREIGN KEY(carrinho_id) REFERENCES carrinhos(id),
 FOREIGN KEY(usuario_id) REFERENCES usuarios(id),
 FOREIGN KEY(sala_id) REFERENCES salas(id),
 INDEX idx_emprestimo_carrinho_ativo (carrinho_id,saida),
 INDEX idx_emprestimo_data (entrada)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS emprestimos_carrinho_itens (
 emprestimo_id BIGINT UNSIGNED NOT NULL,
 equipamento_id BIGINT UNSIGNED NOT NULL,
 status_na_retirada ENUM('disponivel','manutencao','indisponivel') NOT NULL,
 PRIMARY KEY(emprestimo_id,equipamento_id),
 FOREIGN KEY(emprestimo_id) REFERENCES emprestimos_carrinho(id),
 FOREIGN KEY(equipamento_id) REFERENCES equipamentos(id)
) ENGINE=InnoDB;

-- MySQL 8 / MariaDB: ALTER executado só quando coluna não existe.
SET @has=(SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='equipamentos' AND column_name='carrinho_id');
SET @cmd=IF(@has=0,'ALTER TABLE equipamentos ADD COLUMN carrinho_id BIGINT UNSIGNED NULL, ADD INDEX idx_equip_carrinho(carrinho_id), ADD CONSTRAINT fk_equip_carrinho FOREIGN KEY(carrinho_id) REFERENCES carrinhos(id)','SELECT ''carrinho_id existe''');
PREPARE stmt FROM @cmd; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @has=(SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='usos' AND column_name='emprestimo_carrinho_id');
SET @cmd=IF(@has=0,'ALTER TABLE usos ADD COLUMN emprestimo_carrinho_id BIGINT UNSIGNED NULL, ADD INDEX idx_uso_emprestimo(emprestimo_carrinho_id), ADD CONSTRAINT fk_uso_emprestimo FOREIGN KEY(emprestimo_carrinho_id) REFERENCES emprestimos_carrinho(id)','SELECT ''emprestimo_carrinho_id existe''');
PREPARE stmt FROM @cmd; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @has=(SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='chamados' AND column_name='lote_id');
SET @cmd=IF(@has=0,'ALTER TABLE chamados ADD COLUMN lote_id CHAR(36) NULL, ADD INDEX idx_chamado_lote(lote_id)','SELECT ''lote_id existe''');
PREPARE stmt FROM @cmd; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- IMPORTANTE: equipamentos existentes ficam SEM carrinho; atribua-os na página Gestão.
-- Empréstimos individuais anteriores permanecem no histórico, mas novos usos são por carrinho.
