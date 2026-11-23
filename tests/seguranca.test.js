const {test}=require('node:test');
const assert=require('node:assert/strict');
const {hashSenha,verificarSenha,validarChamado,hashToken,gerarToken}=require('../src/seguranca');
test('senha é protegida por hash e verificada',()=>{
 const hash=hashSenha('UmaSenhaBemForte#42');assert.ok(!hash.includes('UmaSenhaBemForte'));
 assert.ok(verificarSenha('UmaSenhaBemForte#42',hash));assert.ok(!verificarSenha('Errada#123456',hash));
});
test('token seguro não é armazenado em texto simples',()=>{
 const token=gerarToken();assert.match(token,/^[0-9a-f]{64}$/);assert.notEqual(token,hashToken(token));
});
test('dados incompletos ou problema inválido são recusados',()=>{
 const b={codigo:'NOTE-01',serie:'SN001',modeloId:1,origemId:1,gravidade:'media',descricao:'Tela apresentou falhas',problemas:['tela']};
 assert.equal(validarChamado(b),null);
 assert.ok(validarChamado({...b,problemas:['inexistente']}));
 assert.ok(validarChamado({...b,descricao:'curta'}));
 assert.ok(validarChamado({...b,problemas:['outros']}));
 assert.equal(validarChamado({...b,problemas:['outros'],outrosDescricao:'Reinicia sem motivo'}),null);
});
