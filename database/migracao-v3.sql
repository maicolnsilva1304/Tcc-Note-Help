-- NotE-Help 3.0: execute DEPOIS da migracao-v2.sql se vier de uma versão antiga.
-- Faça backup do banco antes de aplicar. Compatível com reexecução.
USE note_help;

-- Arquivamento lógico mantém os IDs usados pelos chamados, empréstimos e histórico.
SET @tem_coluna=(SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='equipamentos' AND column_name='excluido_em');
SET @sql=IF(@tem_coluna=0,'ALTER TABLE equipamentos ADD COLUMN excluido_em DATETIME NULL, ADD INDEX idx_equip_excluido (excluido_em)','SELECT ''equipamentos já possui excluido_em''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @tem_coluna=(SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='carrinhos' AND column_name='excluido_em');
SET @sql=IF(@tem_coluna=0,'ALTER TABLE carrinhos ADD COLUMN excluido_em DATETIME NULL, ADD INDEX idx_carrinho_excluido (excluido_em)','SELECT ''carrinhos já possui excluido_em''');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- O vínculo ao carrinho substitui o preenchimento manual de Armário / Origem.
-- Dados antigos em origens e equipamentos.origem_id são preservados.
ALTER TABLE equipamentos MODIFY COLUMN origem_id BIGINT UNSIGNED NULL;
