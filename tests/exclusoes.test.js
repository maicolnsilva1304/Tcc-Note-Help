'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {instalarRotasExclusoes}=require('../src/rotas-exclusoes');

function testarApp(banco,perfil='gestao'){
 const rotas={};const app={
  delete:(rota,...funcoes)=>rotas['DELETE '+rota]=funcoes,
  patch:(rota,...funcoes)=>rotas['PATCH '+rota]=funcoes
 };
 instalarRotasExclusoes(app,banco);
 return async function chamar(metodo,rota,id,body={}){
  const req={usuario:perfil?{id:9,perfil}:null,params:{id:String(id)},body};
  const res={statusCode:200,body:null,status(v){this.statusCode=v;return this;},json(v){this.body=v;return this;}};
  const handlers=rotas[metodo+' '+rota];assert.ok(handlers,'Rota não registrada');
  for(const fn of handlers){
   let avancou=false;await fn(req,res,()=>{avancou=true;});
   if(!avancou)break;
  }
  return res;
 };
}
function simularBanco({carrinho=12,estado='disponivel',pendente=false,emprestado=false,usando=false,quantidade=0}={}){
 const queries=[],execucoes=[];let commits=0,rollbacks=0;
 const conn={beginTransaction:async()=>{},commit:async()=>{commits++;},rollback:async()=>{rollbacks++;},release:()=>{},
  query:async(sql,parametros)=>{
   queries.push([sql,parametros]);
   if(sql==='SELECT carrinho_id FROM equipamentos WHERE id=?'||sql.includes('SELECT carrinho_id FROM equipamentos WHERE id=? AND excluido_em IS NULL'))return [[{carrinho_id:carrinho}]];
   if(sql.includes('SELECT id,codigo,status,carrinho_id,excluido_em FROM equipamentos'))return [[{id:5,codigo:'NOTE-5',status:estado,carrinho_id:carrinho,excluido_em:null}]];
   if(sql.includes('SELECT id,status,carrinho_id FROM equipamentos'))return [[{id:5,status:estado,carrinho_id:carrinho}]];
   if(sql.includes('SELECT id,codigo,excluido_em FROM carrinhos'))return [[{id:12,codigo:'CAR-12',excluido_em:null}]];
   if(sql.includes('SELECT id FROM carrinhos WHERE id=? FOR UPDATE'))return [[{id:12}]];
   if(sql.includes('SELECT id FROM emprestimos_carrinho WHERE'))return [emprestado?[{id:42}]:[]];
   if(sql.includes('SELECT id FROM usos WHERE'))return [usando?[{id:84}]:[]];
   if(sql.includes('SELECT id FROM chamados WHERE'))return [pendente?[{id:24}]:[]];
   if(sql.includes('SELECT COUNT(*) quantidade FROM equipamentos'))return [[{quantidade}]];
   if(sql.includes('SELECT id,ativo,capacidade FROM carrinhos'))return [[{id:12,ativo:true,capacidade:30}]];
   throw new Error('Consulta não simulada: '+sql);
  },execute:async(sql,parametros)=>{execucoes.push([sql,parametros]);return [{affectedRows:1}];}};
 return {db:{getConnection:async()=>conn},queries,execucoes,get commits(){return commits;},get rollbacks(){return rollbacks;}};
}

test('Professor não pode excluir notebook nem carrinho',async()=>{
 const mock=simularBanco(),requisitar=testarApp(mock.db,'professor');
 for(const rota of ['/api/equipamentos/:id','/api/carrinhos/:id']){
  const r=await requisitar('DELETE',rota,5);assert.equal(r.statusCode,403);
 }
 assert.equal(mock.queries.length,0);
});
test('Sem login, excluir retorna 401',async()=>{
 const mock=simularBanco(),chamar=testarApp(mock.db,null);
 assert.equal((await chamar('DELETE','/api/equipamentos/:id',5)).statusCode,401);
});
test('Exclusão de notebook arquiva sem apagar histórico ou chamados',async()=>{
 const mock=simularBanco(),r=await testarApp(mock.db)('DELETE','/api/equipamentos/:id',5);
 assert.equal(r.statusCode,200);assert.equal(mock.commits,1);
 assert.match(mock.execucoes[0][0],/^UPDATE equipamentos SET excluido_em=/);
 assert.ok(!mock.execucoes.some(([q])=>/^DELETE /.test(q)));
});
test('Notebook com chamado pendente não pode ser excluído',async()=>{
 const mock=simularBanco({pendente:true}),r=await testarApp(mock.db)('DELETE','/api/equipamentos/:id',5);
 assert.equal(r.statusCode,409);assert.equal(mock.rollbacks,1);assert.equal(mock.execucoes.length,0);
});
test('Notebook em carrinho emprestado não pode ser excluído',async()=>{
 const mock=simularBanco({emprestado:true}),r=await testarApp(mock.db)('DELETE','/api/equipamentos/:id',5);
 assert.equal(r.statusCode,409);assert.equal(mock.execucoes.length,0);
});
test('Carrinho com notebooks ativos não pode ser excluído',async()=>{
 const mock=simularBanco({quantidade:2}),r=await testarApp(mock.db)('DELETE','/api/carrinhos/:id',12);
 assert.equal(r.statusCode,409);assert.match(r.body.erro,/2 notebook/);assert.equal(mock.execucoes.length,0);
});
test('Carrinho vazio e devolvido pode ser arquivado',async()=>{
 const mock=simularBanco(),r=await testarApp(mock.db)('DELETE','/api/carrinhos/:id',12);
 assert.equal(r.statusCode,200);assert.equal(mock.commits,1);
 assert.match(mock.execucoes[0][0],/UPDATE carrinhos SET excluido_em=/);
});
test('Editar notebook: carrinho e status são atualizados em uma transação',async()=>{
 const mock=simularBanco(),r=await testarApp(mock.db)('PATCH','/api/equipamentos/:id/gestao',5,{carrinhoId:12,status:'manutencao'});
 assert.equal(r.statusCode,200);assert.equal(mock.commits,1);
 assert.match(mock.execucoes[0][0],/SET carrinho_id=\?,status=\?/);
});
test('Editar notebook: não permite liberar com chamado pendente',async()=>{
 const mock=simularBanco({pendente:true}),r=await testarApp(mock.db)('PATCH','/api/equipamentos/:id/gestao',5,{carrinhoId:12,status:'disponivel'});
 assert.equal(r.statusCode,409);assert.equal(mock.execucoes.length,0);
});
