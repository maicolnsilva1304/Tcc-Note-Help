'use strict';
// Inventário oficial em CSV UTF-8 separado por ';'. V3 não exige origem.
// Também aceita arquivos v1/v2 com origem para não exigir a alteração das planilhas antigas.
const fs=require('node:fs');
const {texto}=require('../src/seguranca');
function analisarCSV(s){
 const linhas=[];let linha=[],campo='',aspas=false;
 for(let i=0;i<s.length;i++){
  const c=s[i];
  if(c==='"'){if(aspas&&s[i+1]==='"'){campo+='"';i++;}else aspas=!aspas;}
  else if(c===';'&&!aspas){linha.push(campo);campo='';}
  else if((c==='\n'||c==='\r')&&!aspas){if(c==='\r'&&s[i+1]==='\n')i++;linha.push(campo);if(linha.some(x=>x.trim()))linhas.push(linha);linha=[];campo='';}
  else campo+=c;
 }
 if(aspas)throw new Error('Aspas não fechadas no CSV.');
 if(campo||linha.length){linha.push(campo);if(linha.some(x=>x.trim()))linhas.push(linha);}
 return linhas;
}
function formatoCabecalho(cabecalho){
 const base=['codigo','numero_serie','modelo'];
 const antigo=[...base,'origem','sala'];
 const novo=[...base,'sala'];
 const entrada=cabecalho.map(s=>s.trim().toLowerCase()).join(';');
 if(entrada===[...novo,'carrinho'].join(';'))return {legado:false,carrinho:true};
 if(entrada===novo.join(';'))return {legado:false,carrinho:false};
 if(entrada===[...antigo,'carrinho'].join(';'))return {legado:true,carrinho:true};
 if(entrada===antigo.join(';'))return {legado:true,carrinho:false};
 throw new Error('Cabeçalho inválido. Use: codigo;numero_serie;modelo;sala;carrinho');
}
async function catalogo(conn,tabela,nome){
 await conn.execute(`INSERT INTO ${tabela}(nome) VALUES(?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,[nome]);
 const [[r]]=await conn.query('SELECT LAST_INSERT_ID() id');return r.id;
}
async function importar(caminho){
 const db=require('../src/db');
 const linhas=analisarCSV(fs.readFileSync(caminho,'utf8').replace(/^\uFEFF/,''));
 if(!linhas.length)throw new Error('Arquivo vazio.');
 const formato=formatoCabecalho(linhas[0]);
 let novos=0,repetidos=0;const conn=await db.getConnection();
 try{
  for(const [indice,values] of linhas.slice(1).entries()){
   const comprimentos=formato.legado?[60,120,160,160,100]:[60,120,160,100];
   if(formato.carrinho)comprimentos.push(60);
   if(values.length!==comprimentos.length||values.slice(0,formato.carrinho?-1:undefined).some(v=>!texto(v,1_000))||values.some((v,i)=>v.trim().length>comprimentos[i]))
    throw new Error('Linha '+(indice+2)+' contém valores inválidos.');
   const [codigo,serie,modelo,...resto]=values.map(v=>v.trim());
   const origem=formato.legado?resto.shift():null;
   const sala=resto.shift(),cartCodigo=formato.carrinho?resto.shift():null;
   await conn.beginTransaction();
   try{
    let cartId=null;
    if(cartCodigo){
     const [[cart]]=await conn.query('SELECT id,capacidade,ativo FROM carrinhos WHERE codigo=? AND excluido_em IS NULL FOR UPDATE',[cartCodigo]);
     if(!cart||!cart.ativo)throw new Error(`Linha ${indice+2}: carrinho ${cartCodigo} não cadastrado ou inativo. Importe os carrinhos primeiro.`);
     cartId=cart.id;
     if(cart.capacidade!==null){
      const [[r]]=await conn.query('SELECT COUNT(*) quantidade FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL',[cartId]);
      if(r.quantidade>=cart.capacidade)throw new Error(`Linha ${indice+2}: carrinho ${cartCodigo} atingiu a capacidade.`);
     }
    }
    const modeloId=await catalogo(conn,'modelos',modelo),salaId=await catalogo(conn,'salas',sala);
    const origemId=origem?await catalogo(conn,'origens',origem):null;
    await conn.execute('INSERT INTO equipamentos(codigo,numero_serie,modelo_id,origem_id,sala_id,carrinho_id) VALUES(?,?,?,?,?,?)',[codigo,serie,modeloId,origemId,salaId,cartId]);
    await conn.commit();novos++;
   }catch(e){await conn.rollback();if(e.code==='ER_DUP_ENTRY'){repetidos++;console.warn('Linha '+(indice+2)+': equipamento duplicado ignorado.');}else throw e;}
  }
 }finally{conn.release();}
 console.log(`Importados ${novos} notebooks; duplicados ignorados: ${repetidos}. Nenhum dado fictício foi criado.`);
}
if(require.main===module){const arq=process.argv[2];
 if(!arq){console.error('Uso: npm run importar:equipamentos -- arquivo.csv');process.exitCode=1;}
 else importar(arq).catch(e=>{console.error('Importação falhou:',e.message);process.exitCode=1;}).finally(()=>require('../src/db').end());
}
module.exports={analisarCSV,formatoCabecalho};
