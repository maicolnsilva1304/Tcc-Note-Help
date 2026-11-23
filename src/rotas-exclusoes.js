'use strict';
const {inteiro} = require('./seguranca');

/** Exclusão lógica: preserva os vínculos históricos e os protocolos dos chamados. */
function instalarRotasExclusoes(app,db){
 const autenticar=(req,res,next)=>req.usuario?next():res.status(401).json({erro:'Faça login para continuar.'});
 const somenteGestao=(req,res,next)=>req.usuario?.perfil==='gestao'?next():res.status(403).json({erro:'Apenas a Gestão pode excluir itens do inventário.'});
 const falha=(res,status,mensagem)=>res.status(status).json({erro:mensagem});
 const erro=(res,e)=>{console.error(e);return falha(res,500,'Não foi possível concluir a exclusão.');};

 // Operação única de gestão: vínculo e status no mesmo commit, sem atualização parcial.
 app.patch('/api/equipamentos/:id/gestao',autenticar,somenteGestao,async(req,res)=>{
  const id=inteiro(req.params.id),status=req.body?.status;
  const dadoCart=req.body?.carrinhoId;
  const novoCart=dadoCart===null?null:inteiro(dadoCart);
  if(!id||!['disponivel','manutencao','indisponivel'].includes(status)||(novoCart===null&&dadoCart!==null))
   return falha(res,400,'Preencha o novo carrinho e status corretamente.');
  let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const [[ref]]=await conn.query('SELECT carrinho_id FROM equipamentos WHERE id=? AND excluido_em IS NULL',[id]);
   if(!ref){await conn.rollback();return falha(res,404,'Notebook não encontrado.');}
   const carts=[...new Set([ref.carrinho_id,novoCart].filter(Boolean).map(Number))].sort((a,b)=>a-b);
   for(const cartId of carts)await conn.query('SELECT id FROM carrinhos WHERE id=? FOR UPDATE',[cartId]);
   const [[e]]=await conn.query('SELECT id,status,carrinho_id FROM equipamentos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[id]);
   if(!e||Number(e.carrinho_id||0)!==Number(ref.carrinho_id||0)){
    await conn.rollback();return falha(res,409,'Os dados deste equipamento mudaram. Atualize a página.');
   }
   if(e.status==='em_uso'){await conn.rollback();return falha(res,409,'Finalize o empréstimo antes de editar o notebook.');}
   const [[emUso]]=await conn.query('SELECT id FROM usos WHERE equipamento_id=? AND saida IS NULL LIMIT 1',[id]);
   if(emUso){await conn.rollback();return falha(res,409,'Encerre o uso anterior antes de editar o notebook.');}
   for(const cartId of carts){
    const [[emprestimo]]=await conn.query('SELECT id FROM emprestimos_carrinho WHERE carrinho_id=? AND saida IS NULL LIMIT 1',[cartId]);
    if(emprestimo){await conn.rollback();return falha(res,409,'Devolva o carrinho antes de atualizar um notebook vinculado a ele.');}
   }
   if(novoCart){
    const [[cart]]=await conn.query('SELECT id,ativo,capacidade FROM carrinhos WHERE id=? AND excluido_em IS NULL',[novoCart]);
    if(!cart||(!cart.ativo&&Number(e.carrinho_id||0)!==novoCart)){await conn.rollback();return falha(res,422,'O carrinho selecionado não está disponível.');}
    if(Number(e.carrinho_id||0)!==novoCart&&cart.capacidade!==null){
     const [[contagem]]=await conn.query('SELECT COUNT(*) quantidade FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL',[novoCart]);
     if(Number(contagem.quantidade)>=Number(cart.capacidade)){
      await conn.rollback();return falha(res,409,'O carrinho selecionado já atingiu sua capacidade.');
     }
    }
   }
   if(status==='disponivel'){
    const [[pendente]]=await conn.query("SELECT id FROM chamados WHERE equipamento_id=? AND status<>'resolvido' LIMIT 1",[id]);
    if(pendente){await conn.rollback();return falha(res,409,'Resolva os chamados pendentes antes de disponibilizar o notebook.');}
   }
   await conn.execute('UPDATE equipamentos SET carrinho_id=?,status=? WHERE id=? AND excluido_em IS NULL',[novoCart,status,id]);
   await conn.commit();return res.json({ok:true});
  }catch(e){await conn?.rollback().catch(()=>{});return erro(res,e);}finally{conn?.release();}
 });

 app.delete('/api/equipamentos/:id',autenticar,somenteGestao,async(req,res)=>{
  const id=inteiro(req.params.id);if(!id)return falha(res,400,'Identificador de notebook inválido.');
  let conn;
  try {
   conn=await db.getConnection();await conn.beginTransaction();
   // Mesma ordem de bloqueio do empréstimo: primeiro carrinho, depois notebook.
   const [[ref]]=await conn.query('SELECT carrinho_id FROM equipamentos WHERE id=?',[id]);
   if(!ref){await conn.rollback();return falha(res,404,'Notebook não encontrado.');}
   if(ref.carrinho_id)await conn.query('SELECT id FROM carrinhos WHERE id=? FOR UPDATE',[ref.carrinho_id]);
   const [[e]]=await conn.query('SELECT id,codigo,status,carrinho_id,excluido_em FROM equipamentos WHERE id=? FOR UPDATE',[id]);
   if(!e||e.excluido_em){await conn.rollback();return falha(res,404,'Notebook já excluído ou inexistente.');}
   if(Number(e.carrinho_id||0)!==Number(ref.carrinho_id||0)){await conn.rollback();return falha(res,409,'O vínculo do notebook foi alterado. Atualize a página.');}
   if(e.status==='em_uso'){await conn.rollback();return falha(res,409,'Devolva o notebook antes de excluí-lo.');}
   if(e.carrinho_id){
    const [[emprestimo]]=await conn.query('SELECT id FROM emprestimos_carrinho WHERE carrinho_id=? AND saida IS NULL LIMIT 1',[e.carrinho_id]);
    if(emprestimo){await conn.rollback();return falha(res,409,'Devolva o carrinho antes de excluir um notebook que pertence a ele.');}
   }
   const [[uso]]=await conn.query('SELECT id FROM usos WHERE equipamento_id=? AND saida IS NULL LIMIT 1',[id]);
   if(uso){await conn.rollback();return falha(res,409,'Finalize o uso pendente antes de excluir este notebook.');}
   const [[chamado]]=await conn.query("SELECT id FROM chamados WHERE equipamento_id=? AND status<>'resolvido' LIMIT 1",[id]);
   if(chamado){await conn.rollback();return falha(res,409,'Resolva os chamados pendentes antes de excluir este notebook.');}
   await conn.execute('UPDATE equipamentos SET excluido_em=UTC_TIMESTAMP() WHERE id=? AND excluido_em IS NULL',[id]);
   await conn.commit();return res.json({ok:true,mensagem:'Notebook retirado do inventário. O histórico foi preservado.'});
  }catch(e){await conn?.rollback().catch(()=>{});return erro(res,e);}finally{conn?.release();}
 });

 app.delete('/api/carrinhos/:id',autenticar,somenteGestao,async(req,res)=>{
  const id=inteiro(req.params.id);if(!id)return falha(res,400,'Identificador de carrinho inválido.');
  let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const [[c]]=await conn.query('SELECT id,codigo,excluido_em FROM carrinhos WHERE id=? FOR UPDATE',[id]);
   if(!c||c.excluido_em){await conn.rollback();return falha(res,404,'Carrinho já excluído ou inexistente.');}
   const [[emprestimo]]=await conn.query('SELECT id FROM emprestimos_carrinho WHERE carrinho_id=? AND saida IS NULL LIMIT 1',[id]);
   if(emprestimo){await conn.rollback();return falha(res,409,'Devolva o carrinho antes de excluí-lo.');}
   const [[total]]=await conn.query('SELECT COUNT(*) quantidade FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL',[id]);
   if(Number(total.quantidade)>0){await conn.rollback();return falha(res,409,`Este carrinho ainda contém ${total.quantidade} notebook(s). Transfira ou exclua os equipamentos antes de excluir o carrinho.`);}
   await conn.execute('UPDATE carrinhos SET excluido_em=UTC_TIMESTAMP(),ativo=0 WHERE id=? AND excluido_em IS NULL',[id]);
   await conn.commit();return res.json({ok:true,mensagem:'Carrinho retirado do inventário. O histórico foi preservado.'});
  }catch(e){await conn?.rollback().catch(()=>{});return erro(res,e);}finally{conn?.release();}
 });
}
module.exports={instalarRotasExclusoes};
