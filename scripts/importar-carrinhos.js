'use strict';
const fs=require('node:fs');
const {analisarCSV}=require('./importar-equipamentos');
const {texto}=require('../src/seguranca');
async function importar(arquivo){
 const db=require('../src/db');
 const linhas=analisarCSV(fs.readFileSync(arquivo,'utf8').replace(/^\uFEFF/,''));
 if(!linhas.length||linhas[0].map(x=>x.trim().toLowerCase()).join(';')!=='codigo;nome;capacidade')throw new Error('Cabeçalho esperado: codigo;nome;capacidade');
 let novos=0,ignorados=0;
 try{
  for(const [i,l] of linhas.slice(1).entries()){
   if(l.length!==3||!texto(l[0],60)||!texto(l[1],160)||l[2]&&(!/^[0-9]+$/.test(l[2].trim())||Number(l[2])<1||Number(l[2])>200))throw new Error('Linha '+(i+2)+' inválida.');
   try{await db.execute('INSERT INTO carrinhos(codigo,nome,capacidade) VALUES(?,?,?)',[l[0].trim(),l[1].trim(),l[2].trim()?Number(l[2]):null]);novos++;}
   catch(e){if(e.code==='ER_DUP_ENTRY'){ignorados++;console.warn('Carrinho duplicado: '+l[0]);}else throw e;}
  }
 }finally{await db.end();}
 console.log(`${novos} carrinhos importados; ${ignorados} ignorados por duplicidade.`);
}
if(require.main===module){const arq=process.argv[2];
 if(!arq){console.error('Uso: npm run importar:carrinhos -- arquivo.csv');process.exitCode=1;}
 else importar(arq).catch(e=>{console.error('Falha:',e.message);process.exitCode=1;});
}
module.exports={importar};
