const test=require('node:test');
const assert=require('node:assert/strict');
const {analisarCSV,formatoCabecalho}=require('../scripts/importar-equipamentos');
test('Novo formato de inventário elimina origem e mantém carrinho opcional',()=>{
 assert.deepEqual(formatoCabecalho(analisarCSV('codigo;numero_serie;modelo;sala;carrinho\n')[0]),{legado:false,carrinho:true});
 assert.deepEqual(formatoCabecalho(analisarCSV('codigo;numero_serie;modelo;sala\n')[0]),{legado:false,carrinho:false});
});
test('CSV antigo com origem continua reconhecido',()=>{
 assert.deepEqual(formatoCabecalho(analisarCSV('codigo;numero_serie;modelo;origem;sala;carrinho\n')[0]),{legado:true,carrinho:true});
 assert.deepEqual(formatoCabecalho(analisarCSV('codigo;numero_serie;modelo;origem;sala\n')[0]),{legado:true,carrinho:false});
});
