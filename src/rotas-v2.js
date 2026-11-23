'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {inteiro,texto}=require('./seguranca');
const {validarLote,calcularRetirada,capacidadeValida}=require('./regras');

function instalarRotasV2(app,db,uploads) {
 const autenticado=(req,res,next)=>req.usuario?next():res.status(401).json({erro:'Faça login para continuar.'});
 const gestao=(req,res,next)=>req.usuario?.perfil==='gestao'?next():res.status(403).json({erro:'Acesso restrito à gestão.'});
 const erro=(res,e)=>{console.error(e);return res.status(500).json({erro:'Erro interno ao processar a solicitação.'});};
 const falha=(res,codigo,mensagem)=>res.status(codigo).json({erro:mensagem});
 const temEmprestimo=async(conn,id)=>{
  const [[row]]=await conn.execute('SELECT id FROM emprestimos_carrinho WHERE carrinho_id=? AND saida IS NULL LIMIT 1',[id]);
  return !!row;
 };

 // Carrinhos são unidades de empréstimo; quantidade é calculada por notebooks vinculados.
 app.get('/api/carrinhos',autenticado,async(req,res)=>{
  try {
   const [rows]=await db.query(`SELECT c.id,c.codigo,c.nome,c.capacidade,c.ativo,
    (SELECT COUNT(*) FROM equipamentos e WHERE e.carrinho_id=c.id AND e.excluido_em IS NULL) quantidade,
    (SELECT COUNT(*) FROM equipamentos e WHERE e.carrinho_id=c.id AND e.excluido_em IS NULL AND e.status='disponivel') disponiveis,
    (SELECT COUNT(*) FROM equipamentos e WHERE e.carrinho_id=c.id AND e.excluido_em IS NULL AND e.status='manutencao') manutencao,
    (SELECT COUNT(*) FROM equipamentos e WHERE e.carrinho_id=c.id AND e.excluido_em IS NULL AND e.status='indisponivel') indisponiveis,
    ec.id emprestimo_id,ec.usuario_id responsavel_id, u.nome responsavel,
    s.nome sala_destino, DATE_FORMAT(ec.entrada,'%Y-%m-%dT%H:%i:%sZ') entrada,
    ec.quantidade_em_uso quantidade_emprestada
    FROM carrinhos c LEFT JOIN emprestimos_carrinho ec ON ec.carrinho_id=c.id AND ec.saida IS NULL
    LEFT JOIN usuarios u ON u.id=ec.usuario_id LEFT JOIN salas s ON s.id=ec.sala_id
    WHERE c.excluido_em IS NULL ORDER BY c.codigo`);
   res.json(rows);
  } catch(e){erro(res,e);}
 });
 app.post('/api/carrinhos',autenticado,gestao,async(req,res)=>{
  const codigo=texto(req.body?.codigo,60),nome=texto(req.body?.nome,160);
  const capacidade=req.body?.capacidade===''||req.body?.capacidade==null?null:Number(req.body.capacidade);
  if(!codigo||!nome||!capacidadeValida(capacidade))return falha(res,400,'Informe código, nome e capacidade válida (opcional: de 1 a 200).');
  try{const [r]=await db.execute('INSERT INTO carrinhos(codigo,nome,capacidade) VALUES(?,?,?)',[codigo,nome,capacidade]);res.status(201).json({id:r.insertId,codigo});}
  catch(e){if(e.code==='ER_DUP_ENTRY')return falha(res,409,'Já existe um carrinho com esse código.');erro(res,e);}
 });
 app.patch('/api/carrinhos/:id',autenticado,gestao,async(req,res)=>{
  const id=inteiro(req.params.id),nome=texto(req.body?.nome,160),capacidade=req.body?.capacidade===''||req.body?.capacidade==null?null:Number(req.body.capacidade);
  if(!id||!nome||!capacidadeValida(capacidade)||typeof req.body?.ativo!=='boolean')return falha(res,400,'Informe nome, capacidade e situação válidos.');
  let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const [[c]]=await conn.query('SELECT id FROM carrinhos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[id]);
   if(!c){await conn.rollback();return falha(res,404,'Carrinho não encontrado.');}
   if(await temEmprestimo(conn,id)){await conn.rollback();return falha(res,409,'Devolva o carrinho antes de editá-lo.');}
   const [[total]]=await conn.query('SELECT COUNT(*) quantidade FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL',[id]);
   if(capacidade!==null&&capacidade<total.quantidade){await conn.rollback();return falha(res,409,'A capacidade é inferior à quantidade cadastrada no carrinho.');}
   await conn.execute('UPDATE carrinhos SET nome=?, capacidade=?, ativo=? WHERE id=?',[nome,capacidade,req.body.ativo,id]);
   await conn.commit();res.json({ok:true});
  } catch(e){await conn?.rollback().catch(()=>{});erro(res,e);}finally{conn?.release();}
 });

 // Gestão pode atribuir / mover / desvincular sem apagar histórico individual.
 app.put('/api/equipamentos/:id/carrinho',autenticado,gestao,async(req,res)=>{
  const id=inteiro(req.params.id),novo=req.body?.carrinhoId===null?null:inteiro(req.body?.carrinhoId);
  if(!id||(novo===null&&req.body?.carrinhoId!==null))return falha(res,400,'Selecione um notebook e um carrinho válidos.');
  let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const [[antes]]=await conn.query('SELECT carrinho_id FROM equipamentos WHERE id=? AND excluido_em IS NULL',[id]);
   if(!antes){await conn.rollback();return falha(res,404,'Equipamento não encontrado.');}
   const cartIds=[...new Set([antes.carrinho_id,novo].filter(Boolean).map(Number))].sort((a,b)=>a-b);
   for(const cartId of cartIds)await conn.query('SELECT id FROM carrinhos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[cartId]);
   const [[e]]=await conn.query('SELECT id,status,carrinho_id FROM equipamentos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[id]);
   if(Number(e.carrinho_id||0)!==Number(antes.carrinho_id||0)){await conn.rollback();return falha(res,409,'O vínculo deste equipamento mudou. Atualize a página.');}
   if(e.status==='em_uso'){await conn.rollback();return falha(res,409,'Devolva o carrinho antes de mover este notebook.');}
   for(const cartId of cartIds)if(await temEmprestimo(conn,cartId)){await conn.rollback();return falha(res,409,'O carrinho está emprestado. Finalize a devolução para alterar os equipamentos.');}
   if(novo){
    const [[c]]=await conn.query('SELECT id,ativo,capacidade FROM carrinhos WHERE id=? AND excluido_em IS NULL',[novo]);
    if(!c||!c.ativo){await conn.rollback();return falha(res,422,'Carrinho inexistente ou inativo.');}
    if(Number(e.carrinho_id||0)!==novo&&c.capacidade!==null){
     const [[q]]=await conn.query('SELECT COUNT(*) quantidade FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL',[novo]);
     if(q.quantidade>=c.capacidade){await conn.rollback();return falha(res,409,'Carrinho na capacidade máxima.');}
    }
   }
   await conn.execute('UPDATE equipamentos SET carrinho_id=? WHERE id=?',[novo,id]);
   await conn.commit();res.json({ok:true});
  } catch(e){await conn?.rollback().catch(()=>{});erro(res,e);}finally{conn?.release();}
 });

 // Empresta um carrinho inteiro numa transação: notebooks com defeito não são falsamente marcados 'em uso'.
 app.post('/api/emprestimos-carrinho',autenticado,async(req,res)=>{
  const carrinhoId=inteiro(req.body?.carrinhoId),salaId=inteiro(req.body?.salaId);
  if(!carrinhoId||!salaId)return falha(res,400,'Selecione o carrinho e a sala de destino.');
  let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const [[c]]=await conn.query('SELECT id,codigo,ativo FROM carrinhos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[carrinhoId]);
   if(!c||!c.ativo){await conn.rollback();return falha(res,404,'Carrinho não encontrado ou inativo.');}
   const [[sala]]=await conn.query('SELECT id FROM salas WHERE id=?',[salaId]);
   if(!sala){await conn.rollback();return falha(res,422,'A sala de destino não existe no cadastro.');}
   if(await temEmprestimo(conn,carrinhoId)){await conn.rollback();return falha(res,409,'O carrinho já está emprestado.');}
   const [equipamentos]=await conn.query('SELECT id,codigo,status FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL ORDER BY id FOR UPDATE',[carrinhoId]);
   const escolha=calcularRetirada(equipamentos);
   if(escolha.erro){await conn.rollback();return falha(res,409,escolha.erro);}
   const [r]=await conn.execute(`INSERT INTO emprestimos_carrinho(carrinho_id,usuario_id,sala_id,quantidade_total,quantidade_em_uso,entrada)
    VALUES(?,?,?,?,?,UTC_TIMESTAMP())`,[carrinhoId,req.usuario.id,salaId,escolha.total,escolha.disponiveis.length]);
   for(const e of equipamentos){
    await conn.execute('INSERT INTO emprestimos_carrinho_itens(emprestimo_id,equipamento_id,status_na_retirada) VALUES(?,?,?)',[r.insertId,e.id,e.status]);
    if(e.status==='disponivel'){
     await conn.execute('INSERT INTO usos(equipamento_id,usuario_id,emprestimo_carrinho_id,entrada) VALUES(?,?,?,UTC_TIMESTAMP())',[e.id,req.usuario.id,r.insertId]);
     await conn.execute("UPDATE equipamentos SET status='em_uso' WHERE id=?",[e.id]);
    }
   }
   await conn.commit();res.status(201).json({id:r.insertId,carrinho:c.codigo,total:escolha.total,emUso:escolha.disponiveis.length,naoUtilizaveis:escolha.indisponiveis.map(x=>({codigo:x.codigo,status:x.status}))});
  }catch(e){await conn?.rollback().catch(()=>{});erro(res,e);}finally{conn?.release();}
 });
 app.post('/api/emprestimos-carrinho/:id/devolver',autenticado,async(req,res)=>{
  const id=inteiro(req.params.id);if(!id)return falha(res,400,'Empréstimo inválido.');
  let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const [[ref]]=await conn.query('SELECT carrinho_id FROM emprestimos_carrinho WHERE id=?',[id]);
   if(!ref){await conn.rollback();return falha(res,404,'Empréstimo não encontrado.');}
   await conn.query('SELECT id FROM carrinhos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[ref.carrinho_id]);
   const [[loan]]=await conn.query('SELECT usuario_id,saida FROM emprestimos_carrinho WHERE id=? FOR UPDATE',[id]);
   if(loan.saida){await conn.rollback();return falha(res,409,'Este carrinho já foi devolvido.');}
   if(req.usuario.perfil!=='gestao'&&Number(loan.usuario_id)!==Number(req.usuario.id)){await conn.rollback();return falha(res,403,'Somente o professor responsável ou a Gestão pode devolver o carrinho.');}
   const [equipamentos]=await conn.query('SELECT id,status FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL ORDER BY id FOR UPDATE',[ref.carrinho_id]);
   const [usos]=await conn.query('SELECT equipamento_id FROM usos WHERE emprestimo_carrinho_id=? AND saida IS NULL ORDER BY equipamento_id FOR UPDATE',[id]);
   await conn.execute('UPDATE usos SET saida=UTC_TIMESTAMP() WHERE emprestimo_carrinho_id=? AND saida IS NULL',[id]);
   for(const u of usos){
    const [[pendentes]]=await conn.query("SELECT COUNT(*) quantidade FROM chamados WHERE equipamento_id=? AND status<>'resolvido'",[u.equipamento_id]);
    await conn.execute("UPDATE equipamentos SET status=? WHERE id=? AND status='em_uso'",[pendentes.quantidade?'manutencao':'disponivel',u.equipamento_id]);
   }
   await conn.execute('UPDATE emprestimos_carrinho SET saida=UTC_TIMESTAMP() WHERE id=?',[id]);
   await conn.commit();res.json({ok:true,devolvidos:usos.length});
  } catch(e){await conn?.rollback().catch(()=>{});erro(res,e);}finally{conn?.release();}
 });

 // Uma única solicitação pode registrar vários chamados INDEPENDENTES, ligados por lote_id.
 // Qualquer erro gera rollback completo: nenhum notebook fica sem seu chamado correspondente.
 function fotoDoPayload(data) {
  if(!data)return null;
  if(typeof data!=='string'||data.length>4_200_000)throw Object.assign(new Error('Foto maior que 3 MB.'),{status:400});
  const match=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if(!match)throw Object.assign(new Error('Foto inválida: use JPG, PNG ou WEBP.'),{status:400});
  const bytes=Buffer.from(match[2],'base64');
  if(bytes.length<12||bytes.length>3*1024*1024)throw Object.assign(new Error('Foto inválida ou maior que 3 MB.'),{status:400});
  const mime=match[1];
  const confere=(mime==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)||
    (mime==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||
    (mime==='image/webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP');
  if(!confere)throw Object.assign(new Error('Conteúdo e formato da foto não correspondem.'),{status:400});
  return {bytes,mime,nome:randomUUID()+({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[mime])};
 }
 app.post('/api/chamados/lote',autenticado,async(req,res)=>{
  const b=req.body||{},validacao=validarLote(b);
  if(validacao)return falha(res,400,validacao);
  let compartilhada,individuais;
  try{
   compartilhada=fotoDoPayload(b.foto);
   individuais=b.itens.map(item=>fotoDoPayload(item.foto));
  }catch(e){return falha(res,e.status||400,e.message);}
  const arquivoCriados=[];let conn;
  try{
   conn=await db.getConnection();await conn.beginTransaction();
   const ids=b.itens.map(x=>inteiro(x.equipamentoId)).sort((a,b)=>a-b);
   // A ordem dos locks evita impasses entre professores abrindo falhas simultaneamente.
   const [equipamentos]=await conn.query(`SELECT id,codigo,status FROM equipamentos WHERE excluido_em IS NULL AND id IN (${ids.map(()=>'?').join(',')}) ORDER BY id FOR UPDATE`,ids);
   if(equipamentos.length!==ids.length){await conn.rollback();return falha(res,422,'Um dos notebooks não existe no inventário. Atualize a seleção.');}
   const [ativos]=await conn.query(`SELECT e.codigo,c.id FROM chamados c JOIN equipamentos e ON e.id=c.equipamento_id
    WHERE c.equipamento_id IN (${ids.map(()=>'?').join(',')}) AND c.status<>'resolvido'`,ids);
   if(ativos.length){await conn.rollback();return falha(res,409,'Já existe chamado aberto para: '+ativos.map(x=>x.codigo+' (#'+x.id+')').join(', '));}
   const grupo=randomUUID(),chamados=[];
   await fs.mkdir(uploads,{recursive:true});
   // Foto compartilhada gravada uma única vez; cada chamado mantém referência protegida.
   const fotos=[...new Map([compartilhada,...individuais].filter(Boolean).map(x=>[x.nome,x])).values()];
   for(const foto of fotos){await fs.writeFile(path.join(uploads,foto.nome),foto.bytes,{flag:'wx'});arquivoCriados.push(foto.nome);}
   for(const item of b.itens){
    const foto=b.modo==='mesmo'?compartilhada:individuais[b.itens.indexOf(item)];
    const [r]=await conn.execute(`INSERT INTO chamados(equipamento_id,usuario_id,lote_id,gravidade,descricao,outros_descricao,foto_caminho,foto_mime,criado_em)
      VALUES(?,?,?,?,?,?,?,?,UTC_TIMESTAMP())`,[item.equipamentoId,req.usuario.id,grupo,item.gravidade,item.descricao.trim(),item.problemas.includes('outros')?item.outrosDescricao.trim():null,foto?.nome||null,foto?.mime||null]);
    for(const problema of item.problemas)await conn.execute('INSERT INTO chamado_problemas(chamado_id,problema) VALUES(?,?)',[r.insertId,problema]);
    const equipamento=equipamentos.find(e=>Number(e.id)===Number(item.equipamentoId));
    if(equipamento.status==='disponivel')await conn.execute("UPDATE equipamentos SET status='manutencao' WHERE id=?",[item.equipamentoId]);
    chamados.push({id:r.insertId,codigo:equipamento.codigo});
   }
   await conn.commit();res.status(201).json({ok:true,loteId:grupo,quantidade:chamados.length,chamados});
  } catch(e){await conn?.rollback().catch(()=>{});for(const nome of arquivoCriados)await fs.unlink(path.join(uploads,nome)).catch(()=>{});
   if(e.code==='ER_DUP_ENTRY')return falha(res,409,'Conflito no registro. Atualize e tente novamente.');erro(res,e);
  } finally{conn?.release();}
 });
}
module.exports={instalarRotasV2};
