'use strict';
const readline = require('node:readline');
const db = require('../src/db');
const { hashSenha } = require('../src/seguranca');
async function lerSenha() {
  if (!process.stdin.isTTY) throw new Error('Execute em um terminal interativo para informar a senha.');
  return new Promise((resolve)=>{
    const rl=readline.createInterface({input:process.stdin,output:process.stdout,terminal:true});
    const original=rl._writeToOutput;
    rl._writeToOutput=function(t){ if(t.includes('Senha:')) process.stdout.write(t); else if(t==='\n'||t==='\r\n') process.stdout.write('\n'); else process.stdout.write('*'); };
    rl.question('Senha: ',answer=>{rl._writeToOutput=original;rl.close();resolve(answer);});
  });
}
(async()=>{
  const [nome,email,perfil]=process.argv.slice(2);
  if(!nome || !email || !['professor','gestao'].includes(perfil) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Uso: npm run criar:usuario -- "Nome" "email@escola.com" professor|gestao');
  const senha=await lerSenha();
  const hash=hashSenha(senha);
  await db.execute('INSERT INTO usuarios(nome,identificacao,senha_hash,perfil) VALUES(?,?,?,?)',[nome,email.toLowerCase(),hash,perfil]);
  console.log('\nUsuário criado com sucesso: '+email+' ('+perfil+').');
})().catch(e=>{console.error('Falha:',e.message);process.exitCode=1;}).finally(()=>db.end());
