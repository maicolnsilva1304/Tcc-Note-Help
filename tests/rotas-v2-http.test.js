'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const express=require('express');
const {instalarRotasV2}=require('../src/rotas-v2');
const os=require('node:os');const path=require('node:path');
async function servidor(falsoBanco){
 const app=express();app.use(express.json({limit:'18mb'}));
 app.use((req,_res,next)=>{req.usuario={id:7,nome:'Professor de teste',perfil:'professor'};next();});
 instalarRotasV2(app,falsoBanco,path.join(os.tmpdir(),'notehelp-test-uploads'));
 const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 return {base:`http://127.0.0.1:${server.address().port}`,fechar:()=>new Promise(r=>server.close(r))};
}
function mockBanco({existentes=[],equipamentos=[{id:1,codigo:'N-1',status:'disponivel'},{id:2,codigo:'N-2',status:'manutencao'}]}={}){
 const chamadas=[];let commit=0,rollback=0,seq=100;
 const conn={beginTransaction:async()=>{},commit:async()=>{commit++;},rollback:async()=>{rollback++;},release:()=>{},
  query:async(q,p)=>{
   chamadas.push(['query',q,p]);
   if(q.includes('SELECT id,codigo,ativo FROM carrinhos'))return [[{id:10,codigo:'C-10',ativo:1}]];
   if(q.includes('SELECT id FROM salas'))return [[{id:9}]];
   if(q.includes('SELECT id FROM emprestimos_carrinho WHERE'))return [[]];
   if(q.includes('SELECT id,codigo,status FROM equipamentos'))return [equipamentos];
   if(q.includes('SELECT e.codigo,c.id FROM chamados'))return [existentes];
   throw new Error('SQL não simulado: '+q);
  },
  execute:async(q,p)=>{
   chamadas.push(['execute',q,p]);
   if(q.includes('SELECT id FROM emprestimos_carrinho WHERE'))return [[]];
   if(q.includes('INSERT INTO emprestimos_carrinho('))return [{insertId:501}];
   if(q.includes('INSERT INTO chamados('))return [{insertId:++seq}];
   return [{affectedRows:1}];
  }
 };
 return {getConnection:async()=>conn,chamadas,get commit(){return commit;},get rollback(){return rollback;}};
}
const payload=(items)=>({modo:'mesmo',itens:items.map(id=>({equipamentoId:id,problemas:['bateria'],gravidade:'media',descricao:'A bateria não carrega corretamente durante o uso.'}))});
test('retirada do carrinho cria histórico de todo inventário e usa apenas disponíveis',async()=>{
 const bd=mockBanco();const s=await servidor(bd);
 try{
  const response=await fetch(s.base+'/api/emprestimos-carrinho',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({carrinhoId:10,salaId:9})});
  assert.equal(response.status,201);const info=await response.json();
  assert.equal(info.total,2);assert.equal(info.emUso,1);assert.deepEqual(info.naoUtilizaveis,[{codigo:'N-2',status:'manutencao'}]);
  assert.equal(bd.chamadas.filter(x=>x[1].includes('INSERT INTO emprestimos_carrinho_itens')).length,2);
  assert.equal(bd.chamadas.filter(x=>x[1].includes('INSERT INTO usos(')).length,1);
  assert.equal(bd.commit,1);assert.equal(bd.rollback,0);
 }finally{await s.fechar();}
});
test('registro em lote cria protocolos distintos para os equipamentos e confirma transação',async()=>{
 const bd=mockBanco();const s=await servidor(bd);
 try{
  const response=await fetch(s.base+'/api/chamados/lote',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload([1,2]))});
  assert.equal(response.status,201);const info=await response.json();assert.equal(info.quantidade,2);
  assert.equal(info.chamados[0].id+1,info.chamados[1].id);
  assert.equal(bd.chamadas.filter(x=>x[1].includes('INSERT INTO chamados(')).length,2);
  assert.equal(bd.commit,1);
 }finally{await s.fechar();}
});
test('lote que contenha notebook com chamado pendente não insere nenhum outro',async()=>{
 const bd=mockBanco({existentes:[{codigo:'N-2',id:45}]});const s=await servidor(bd);
 try{
  const response=await fetch(s.base+'/api/chamados/lote',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload([1,2]))});
  assert.equal(response.status,409);assert.match((await response.json()).erro,/N-2/);
  assert.equal(bd.chamadas.filter(x=>x[1].includes('INSERT INTO chamados(')).length,0);
  assert.equal(bd.commit,0);assert.equal(bd.rollback,1);
 }finally{await s.fechar();}
});
