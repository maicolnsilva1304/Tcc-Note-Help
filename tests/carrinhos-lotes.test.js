'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validarLote,calcularRetirada,capacidadeValida}=require('../src/regras');
const base={equipamentoId:1,problemas:['tela'],gravidade:'media',descricao:'Tela piscando ao ligar o equipamento.'};
const item=(id,resto={})=>({...base,equipamentoId:id,...resto});
test('lote de um notebook com dados válidos',()=>assert.equal(validarLote({modo:'mesmo',itens:[item(1)]}),null));
test('lote múltiplo: defeito igual reutiliza os dados sem duplicar notebooks',()=>assert.equal(validarLote({modo:'mesmo',itens:[item(1),item(2),item(3)]}),null));
test('lote múltiplo: diferentes descrições aceitas quando modo diferentes',()=>{
 assert.equal(validarLote({modo:'diferentes',itens:[item(1),item(2,{problemas:['bateria'],descricao:'A bateria não sustenta o uso em aula.'})]}),null);
});
test('lote de mesmo problema rejeita divergências de dados',()=>{
 assert.match(validarLote({modo:'mesmo',itens:[item(1),item(2,{descricao:'Falha diferente no segundo equipamento.'})]}),/iguais/);
});
test('lote rejeita repetição e limite acima do permitido',()=>{
 assert.match(validarLote({modo:'diferentes',itens:[item(1),item(1)]}),/mais de uma vez/);
 assert.match(validarLote({modo:'diferentes',itens:[item(1),item('1')]}),/mais de uma vez/);
 assert.match(validarLote({modo:'mesmo',itens:Array.from({length:26},(_,i)=>item(i+1))}),/25/);
});
test('foto individual não é permitida no modo problema igual',()=>{
 assert.match(validarLote({modo:'mesmo',itens:[item(1,{foto:'data:image/png;base64,...'})]}),/compartilhada/);
});
test('rejeita problemas inválidos, urgência ausente e descrição muito curta',()=>{
 assert.match(validarLote({modo:'diferentes',itens:[item(1,{problemas:['inexistente']})]}),/problema válido/);
 assert.match(validarLote({modo:'diferentes',itens:[item(1,{gravidade:'invalida'})]}),/gravidade/);
 assert.match(validarLote({modo:'diferentes',itens:[item(1,{descricao:'curto'})]}),/descrição/);
});
test('empréstimo de carrinho contabiliza quantidade variável, separados por status',()=>{
 const res=calcularRetirada([{id:1,status:'disponivel'},{id:2,status:'manutencao'},{id:3,status:'disponivel'},{id:4,status:'indisponivel'}]);
 assert.equal(res.total,4);assert.deepEqual(res.disponiveis.map(x=>x.id),[1,3]);assert.deepEqual(res.indisponiveis.map(x=>x.id),[2,4]);
});
test('um carrinho vazio, sem ativos ou com uso iniciado anteriormente não pode ser emprestado',()=>{
 assert.match(calcularRetirada([]).erro,/não possui/);
 assert.match(calcularRetirada([{id:1,status:'manutencao'}]).erro,/Nenhum notebook/);
 assert.match(calcularRetirada([{id:1,status:'em_uso'},{id:2,status:'disponivel'}]).erro,/já está em uso/);
});
test('capacidade opcional aceita carrinhos diferentes, mas não valores absurdos',()=>{
 for(const valor of [null,undefined,'',1,12,60,200])assert.equal(capacidadeValida(valor),true);
 for(const valor of [-1,0,3.4,201,'banana'])assert.equal(capacidadeValida(valor),false);
});
