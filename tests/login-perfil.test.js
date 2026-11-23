'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const db=require('../src/db');
const {hashSenha}=require('../src/seguranca');
const app=require('../server');
test('login escolhe o perfil cadastrado no banco sem solicitar opção de professor/gestão',async()=>{
 const original=db.execute;let sessao=false;const senhaHash=hashSenha('SenhaForte@TCC26');
 const gestor={id:8,nome:'Gestor da Escola',identificacao:'gestor@exemplo.edu.br',perfil:'gestao',senha_hash:senhaHash};
 db.execute=async(sql,params)=>{
  if(sql.includes('FROM usuarios WHERE identificacao='))return [[gestor]];
  if(sql.includes('INSERT INTO sessoes(')){sessao=true;return [{affectedRows:1}];}
  if(sql.includes('FROM sessoes s JOIN usuarios u'))return [[{id:gestor.id,nome:gestor.nome,identificacao:gestor.identificacao,perfil:gestor.perfil}]];
  throw Error('SQL inesperado: '+sql);
 };
 const s=app.listen(0,'127.0.0.1');await new Promise(resolve=>s.once('listening',resolve));
 try{
  const host='http://127.0.0.1:'+s.address().port;
  const login=await fetch(host+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identificacao:gestor.identificacao,senha:'SenhaForte@TCC26'})});
  assert.equal(login.status,200);assert.equal((await login.json()).perfil,'gestao');assert.equal(sessao,true);
  const cookie=login.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Strict/);
  const inicio=await fetch(host+'/inicio.html',{headers:{Cookie:cookie.split(';')[0]},redirect:'manual'});
  assert.equal(inicio.status,302);assert.equal(inicio.headers.get('location'),'/gestao.html');
  const pagina=await fetch(host+'/gestao.html',{headers:{Cookie:cookie.split(';')[0]}});
  assert.equal(pagina.status,200);
 } finally {db.execute=original;await new Promise(resolve=>s.close(resolve));}
});
