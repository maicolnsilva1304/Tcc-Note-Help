const {test}=require('node:test'),assert=require('node:assert/strict');
// Evita depender de um banco conectado para testar a leitura do CSV.
const {analisarCSV}=require('../scripts/importar-equipamentos');
test('CSV com ;, acentuação e aspas',()=>{
 const linhas=analisarCSV('codigo;numero_serie;modelo;origem;sala\r\nNOTE-001;SN-001;"Samsung; Modelo";Armário 1;Sala 2\r\n');
 assert.equal(linhas.length,2);assert.equal(linhas[1][2],'Samsung; Modelo');
});
