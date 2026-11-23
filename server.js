'use strict';
const express = require('express');
const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const db = require('./src/db');
const { verificarSenha, gerarToken, hashToken, texto, inteiro, validarChamado } = require('./src/seguranca');
const { instalarRotasV2 } = require('./src/rotas-v2');
const { instalarRotasExclusoes } = require('./src/rotas-exclusoes');
const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLICO = path.join(__dirname, 'public');
const UPLOADS = path.join(__dirname, '.local', 'uploads');
const COOKIE = 'notehelp_sessao';
const oitoHoras = 8 * 60 * 60 * 1000;
const tentativas = new Map();
const limiteSuporte = new Map();
app.disable('x-powered-by');
app.use((req,res,next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control','no-store');
  const origin = req.get('origin');
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && origin) {
    try { if (new URL(origin).host !== req.get('host')) return res.status(403).json({erro:'Origem não permitida.'}); }
    catch { return res.status(403).json({erro:'Origem não permitida.'}); }
  }
  next();
});
app.use(express.json({limit:'18mb'}));
app.use('/estilos', express.static(path.join(PUBLICO,'estilos')));
app.use('/scripts', express.static(path.join(PUBLICO,'scripts')));
app.use('/imagem', express.static(path.join(PUBLICO,'imagem')));

function tokenDaRequisicao(req) {
  const achado = (req.get('cookie') || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(COOKIE+'='));
  const token = achado?.slice(COOKIE.length+1);
  return /^[a-f0-9]{64}$/.test(token || '') ? token : null;
}
async function carregarUsuario(req, _res, next) {
  try {
    req.usuario = null;
    const token = tokenDaRequisicao(req);
    if (token) {
      const [rows] = await db.execute(`SELECT u.id,u.nome,u.identificacao,u.perfil FROM sessoes s JOIN usuarios u ON u.id=s.usuario_id WHERE s.token_hash=? AND s.expira_em > UTC_TIMESTAMP() AND u.ativo=1`, [hashToken(token)]);
      req.usuario = rows[0] || null;
    }
    next();
  } catch (e) { next(e); }
}
function protegerApi(req,res,next) { if (!req.usuario) return res.status(401).json({erro:'Faça login para continuar.'}); next(); }
function apenasGestao(req,res,next) { if (req.usuario.perfil !== 'gestao') return res.status(403).json({erro:'Acesso restrito à gestão.'}); next(); }
function tratarErro(res,e,frase='Ocorreu um erro ao processar a solicitação.') { console.error(e); return res.status(500).json({erro:frase}); }
function cookieConfig() { return {httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict',path:'/',maxAge:oitoHoras}; }
function enviarPagina(nome) { return (req,res) => res.sendFile(path.join(PUBLICO,nome)); }
app.get('/', (_req,res) => res.redirect('/inicio.html'));
app.get('/inicio.html', carregarUsuario, (req,res) => req.usuario ? res.redirect(req.usuario.perfil==='gestao'?'/gestao.html':'/home_professor.html') : res.sendFile(path.join(PUBLICO,'inicio.html')));
app.get('/ajuda.html', enviarPagina('ajuda.html'));
const PAGINAS_PROTEGIDAS = ['home_professor','abertura_de_chamado','selecione_o_problema','selecione_o_grau','final','historico','gestao'];
PAGINAS_PROTEGIDAS.forEach(pagina => app.get('/'+pagina+'.html', carregarUsuario, (req,res)=> {
  if (!req.usuario) return res.redirect('/inicio.html');
  if (pagina === 'gestao' && req.usuario.perfil !== 'gestao') return res.redirect('/home_professor.html');
  res.setHeader('Cache-Control','no-store'); return res.sendFile(path.join(PUBLICO,pagina+'.html'));
}));

app.post('/api/login', async (req,res) => {
  const identificacao = texto(req.body?.identificacao,190)?.toLowerCase();
  const senha = typeof req.body?.senha === 'string' ? req.body.senha : '';
  if (!identificacao || !senha || senha.length > 128) return res.status(400).json({erro:'Informe identificação e senha.'});
  const chave = req.ip + '|' + identificacao;
  const atual = Date.now(), anterior = tentativas.get(chave);
  if (anterior && anterior.ate > atual && anterior.contagem >= 6) return res.status(429).json({erro:'Muitas tentativas. Aguarde 15 minutos.'});
  try {
    const [[usuario]] = await db.execute('SELECT id,nome,identificacao,senha_hash,perfil FROM usuarios WHERE identificacao=? AND ativo=1', [identificacao]);
    const correto = verificarSenha(senha, usuario?.senha_hash);
    if (!usuario || !correto) {
      const contagem = (anterior && anterior.ate > atual ? anterior.contagem : 0) + 1;
      tentativas.set(chave,{contagem,ate:atual+15*60*1000});
      return res.status(401).json({erro:'Identificação ou senha inválida.'});
    }
    tentativas.delete(chave);
    const token = gerarToken();
    await db.execute('INSERT INTO sessoes(token_hash,usuario_id,expira_em) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))', [hashToken(token),usuario.id]);
    res.cookie(COOKIE, token, cookieConfig());
    return res.json({id:usuario.id,nome:usuario.nome,perfil:usuario.perfil});
  } catch(e) { return tratarErro(res,e,'Banco de dados indisponível. Verifique a configuração do MySQL.'); }
});
// Este canal funciona sem login para usuários que perderam o acesso.
app.post('/api/ajuda', async (req,res)=>{
  const nome=texto(req.body?.nome,100),email=texto(req.body?.email,254),assunto=req.body?.assunto;
  const mensagem=texto(req.body?.mensagem,2000);
  if(!nome || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['login','identificador','outro'].includes(assunto) || !mensagem || mensagem.length<10) return res.status(400).json({erro:'Preencha corretamente os campos do suporte.'});
  const ip=req.ip,agora=Date.now(),estado=limiteSuporte.get(ip);
  if(estado && estado.ate>agora && estado.contagem>=3)return res.status(429).json({erro:'Limite de solicitações atingido. Tente novamente mais tarde.'});
  try {
    const [r]=await db.execute('INSERT INTO solicitacoes_suporte(nome,email,assunto,mensagem,criado_em) VALUES(?,?,?,?,UTC_TIMESTAMP())',[nome,email,assunto,mensagem]);
    limiteSuporte.set(ip,{ate:agora+60*60*1000,contagem:estado && estado.ate>agora?estado.contagem+1:1});
    res.status(201).json({id:r.insertId,protocolo:'NH-'+String(r.insertId).padStart(6,'0')});
  } catch(e){tratarErro(res,e);}
});
app.use('/api', carregarUsuario);
app.get('/api/ajuda',protegerApi,apenasGestao,async (_req,res)=>{
  try{const [r]=await db.query('SELECT id,nome,email,assunto,mensagem,status,DATE_FORMAT(criado_em,\'%Y-%m-%dT%H:%i:%sZ\') criado_em FROM solicitacoes_suporte ORDER BY criado_em DESC LIMIT 300');res.json(r);}
  catch(e){tratarErro(res,e);}
});
app.patch('/api/ajuda/:id',protegerApi,apenasGestao,async (req,res)=>{
  if(!inteiro(req.params.id)||!['aberta','resolvida'].includes(req.body?.status))return res.status(400).json({erro:'Solicitação inválida.'});
  try{const [r]=await db.execute('UPDATE solicitacoes_suporte SET status=? WHERE id=?',[req.body.status,req.params.id]);
  if(!r.affectedRows)return res.status(404).json({erro:'Solicitação não encontrada.'});res.json({ok:true});}catch(e){tratarErro(res,e);}
});
app.get('/api/me', protegerApi, (req,res) => res.json(req.usuario));
app.post('/api/logout', async (req,res) => {
  const token = tokenDaRequisicao(req);
  try { if (token) await db.execute('DELETE FROM sessoes WHERE token_hash=?',[hashToken(token)]); }
  catch(e) { console.error(e); }
  res.clearCookie(COOKIE,{path:'/',httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict'}); res.json({ok:true});
});

app.get('/api/catalogos', protegerApi, async (_req,res)=> {
  try {
    const [[modelos],[origens],[salas]] = await Promise.all([
      db.query('SELECT id,nome FROM modelos ORDER BY nome'),db.query('SELECT id,nome FROM origens ORDER BY nome'),db.query('SELECT id,nome FROM salas ORDER BY nome')]);
    res.json({modelos,origens,salas});
  } catch(e){tratarErro(res,e);}
});
app.get('/api/estatisticas', protegerApi, async (_req,res)=> {
  try {
    const [[totais]] = await db.query(`SELECT COUNT(*) total,
      COALESCE(SUM(status='disponivel'),0) disponiveis,
      COALESCE(SUM(status='manutencao'),0) manutencao,
      COALESCE(SUM(status='em_uso'),0) em_uso FROM equipamentos WHERE excluido_em IS NULL`);
    const [[falhas]] = await db.query("SELECT COUNT(*) quantidade FROM chamados WHERE status IN ('aberto','em_atendimento')");
    res.json({total:totais.total,disponiveis:totais.disponiveis,manutencao:totais.manutencao,emUso:totais.em_uso,falhas:falhas.quantidade});
  } catch(e){tratarErro(res,e);}
});
app.get('/api/equipamentos', protegerApi, async (req,res)=> {
  const status = String(req.query.status || ''), sala = inteiro(req.query.sala), busca = String(req.query.busca || '').slice(0,100);
  let where='WHERE e.excluido_em IS NULL'; const params=[];
  if (['disponivel','em_uso','manutencao','indisponivel'].includes(status)) {where+=' AND e.status=?';params.push(status);}
  if (sala) {where+=' AND e.sala_id=?';params.push(sala);}
  if (busca) {where+=' AND (e.codigo LIKE ? OR e.numero_serie LIKE ?)';params.push('%'+busca+'%','%'+busca+'%');}
  try {
    const [rows] = await db.query(`SELECT e.id,e.codigo,e.numero_serie,e.modelo_id,e.sala_id,
      m.nome modelo,s.nome sala,e.status,e.carrinho_id,c.codigo carrinho_codigo,u.usuario_id,
      u.emprestimo_carrinho_id,
      DATE_FORMAT(u.entrada,'%Y-%m-%dT%H:%i:%sZ') entrada,
      DATE_FORMAT(u.saida,'%Y-%m-%dT%H:%i:%sZ') saida,
      us.nome responsavel,u.id uso_id
      FROM equipamentos e JOIN modelos m ON m.id=e.modelo_id
      JOIN salas s ON s.id=e.sala_id LEFT JOIN carrinhos c ON c.id=e.carrinho_id
      LEFT JOIN usos u ON u.id=(SELECT MAX(id) FROM usos WHERE equipamento_id=e.id)
      LEFT JOIN usuarios us ON us.id=u.usuario_id ${where} ORDER BY e.codigo LIMIT 1000`,params);
    res.json(rows);
  } catch(e){tratarErro(res,e);}
});

// Gestão cadastra os notebooks oficiais; origem redundante é preservada apenas em históricos antigos.
async function idCatalogo(conn,tabela,nome) {
  await conn.execute(`INSERT INTO ${tabela}(nome) VALUES(?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)`,[nome]);
  const [[row]] = await conn.query('SELECT LAST_INSERT_ID() id');
  return row.id;
}
app.post('/api/equipamentos', protegerApi, apenasGestao, async (req,res)=> {
  const codigo = texto(req.body?.codigo,60), numeroSerie=texto(req.body?.numeroSerie,120);
  const modelo=texto(req.body?.modelo,160), sala=texto(req.body?.sala,100);
  const carrinhoId=req.body?.carrinhoId?inteiro(req.body.carrinhoId):null;
  if(req.body?.carrinhoId && !carrinhoId)return res.status(400).json({erro:'Carrinho inválido.'});
  if (!codigo || !numeroSerie || !modelo || !sala) return res.status(400).json({erro:'Preencha todos os dados do equipamento.'});
  const conn = await db.getConnection().catch(e=>{console.error(e);return null;});
  if (!conn) return res.status(500).json({erro:'Banco indisponível.'});
  try {
    await conn.beginTransaction();
    if(carrinhoId){
      const [[c]]=await conn.query('SELECT id,ativo,capacidade FROM carrinhos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[carrinhoId]);
      if(!c||!c.ativo){await conn.rollback();return res.status(422).json({erro:'Carrinho não encontrado ou inativo.'});}
      if(c.capacidade!==null){const [[t]]=await conn.query('SELECT COUNT(*) quantidade FROM equipamentos WHERE carrinho_id=? AND excluido_em IS NULL',[carrinhoId]);
        if(t.quantidade>=c.capacidade){await conn.rollback();return res.status(409).json({erro:'O carrinho atingiu sua capacidade.'});}}
    }
    const modeloId=await idCatalogo(conn,'modelos',modelo),salaId=await idCatalogo(conn,'salas',sala);
    const [result] = await conn.execute('INSERT INTO equipamentos(codigo,numero_serie,modelo_id,sala_id,carrinho_id) VALUES(?,?,?,?,?)',[codigo,numeroSerie,modeloId,salaId,carrinhoId]);
    await conn.commit();res.status(201).json({id:result.insertId,codigo});
  } catch(e) {await conn.rollback(); if(e.code==='ER_DUP_ENTRY') return res.status(409).json({erro:'Código ou número de série já cadastrado.'}); tratarErro(res,e);}
  finally{conn.release();}
});
app.patch('/api/equipamentos/:id', protegerApi, apenasGestao, async (req,res)=> {
  const id=inteiro(req.params.id), status=req.body?.status;
  if (!id || !['disponivel','manutencao','indisponivel'].includes(status)) return res.status(400).json({erro:'Status inválido.'});
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[equip]] = await conn.query('SELECT status FROM equipamentos WHERE id=? AND excluido_em IS NULL FOR UPDATE',[id]);
    if (!equip) {await conn.rollback();return res.status(404).json({erro:'Equipamento não encontrado.'});}
    if (equip.status==='em_uso') {await conn.rollback();return res.status(409).json({erro:'Finalize o uso antes de alterar o status.'});}
    if (status==='disponivel') {
      const [[pendente]] = await conn.query("SELECT COUNT(*) total FROM chamados WHERE equipamento_id=? AND status <> 'resolvido'",[id]);
      if (pendente.total) {await conn.rollback();return res.status(409).json({erro:'Resolva os chamados abertos antes de liberar o equipamento.'});}
    }
    await conn.execute('UPDATE equipamentos SET status=? WHERE id=?',[status,id]);await conn.commit();res.json({ok:true});
  } catch(e) {await conn.rollback();tratarErro(res,e);}finally{conn.release();}
});

app.post('/api/usos', protegerApi, (_req,res)=>res.status(410).json({erro:'Os novos empréstimos são registrados pelo carrinho completo.'}));
app.post('/api/usos/:id/finalizar', protegerApi, async (req,res)=> {
  const id=inteiro(req.params.id); if(!id) return res.status(400).json({erro:'Uso inválido.'});
  const conn=await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[base]] = await conn.query('SELECT equipamento_id FROM usos WHERE id=?',[id]);
    if (!base){await conn.rollback();return res.status(404).json({erro:'Uso não encontrado.'});}
    await conn.query('SELECT id FROM equipamentos WHERE id=? FOR UPDATE',[base.equipamento_id]);
    const [[uso]] = await conn.query('SELECT usuario_id,saida,emprestimo_carrinho_id FROM usos WHERE id=? FOR UPDATE',[id]);
    if(uso.emprestimo_carrinho_id){await conn.rollback();return res.status(409).json({erro:'Devolva o carrinho completo pelo painel.'});}
    if(uso.saida){await conn.rollback();return res.status(409).json({erro:'Uso já finalizado.'});}
    if(req.usuario.perfil!=='gestao' && String(uso.usuario_id)!==String(req.usuario.id)){await conn.rollback();return res.status(403).json({erro:'Apenas o responsável ou a gestão pode encerrar o uso.'});}
    await conn.execute('UPDATE usos SET saida=UTC_TIMESTAMP() WHERE id=?',[id]);
    const [[pendente]]=await conn.query("SELECT COUNT(*) total FROM chamados WHERE equipamento_id=? AND status <> 'resolvido'",[base.equipamento_id]);
    await conn.execute('UPDATE equipamentos SET status=? WHERE id=?',[pendente.total?'manutencao':'disponivel',base.equipamento_id]);
    await conn.commit();res.json({ok:true});
  } catch(e){await conn.rollback();tratarErro(res,e);}finally{conn.release();}
});

app.get('/api/historico', protegerApi, async (req,res)=> {
  const dias = ['7','30','90'].includes(String(req.query.dias)) ? Number(req.query.dias) : 0;
  const sala=inteiro(req.query.sala), busca=String(req.query.busca || '').slice(0,100);
  const filtrosCart=[],filtrosLeg=[],cartParams=[],legParams=[];
  if(dias){filtrosCart.push('ec.entrada >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)');cartParams.push(dias);
    filtrosLeg.push('u.entrada >= DATE_SUB(UTC_TIMESTAMP(), INTERVAL ? DAY)');legParams.push(dias);}
  if(sala){filtrosCart.push('ec.sala_id=?');cartParams.push(sala);
    filtrosLeg.push('e.sala_id=?');legParams.push(sala);}
  if(busca){filtrosCart.push('(c.codigo LIKE ? OR us.nome LIKE ?)');cartParams.push('%'+busca+'%','%'+busca+'%');
    filtrosLeg.push('(e.codigo LIKE ? OR us.nome LIKE ?)');legParams.push('%'+busca+'%','%'+busca+'%');}
  try{
    const [rows]=await db.query(`
      SELECT ec.id, CONCAT('CARRINHO ',c.codigo,' (',ec.quantidade_total,' notebooks)') codigo,
      s.nome sala,us.nome responsavel,DATE_FORMAT(ec.entrada,'%Y-%m-%dT%H:%i:%sZ') entrada,
      DATE_FORMAT(ec.saida,'%Y-%m-%dT%H:%i:%sZ') saida,IF(ec.saida IS NULL,'em_uso','finalizado') status,
      ec.quantidade_total quantidade,ec.quantidade_em_uso quantidade_utilizada, 'carrinho' tipo
      FROM emprestimos_carrinho ec JOIN carrinhos c ON c.id=ec.carrinho_id
      JOIN salas s ON s.id=ec.sala_id JOIN usuarios us ON us.id=ec.usuario_id
      ${filtrosCart.length?'WHERE '+filtrosCart.join(' AND '):''}
      UNION ALL
      SELECT u.id,e.codigo,s.nome,us.nome,DATE_FORMAT(u.entrada,'%Y-%m-%dT%H:%i:%sZ'),
      DATE_FORMAT(u.saida,'%Y-%m-%dT%H:%i:%sZ'),IF(u.saida IS NULL,'em_uso','finalizado'),1,1,'legado'
      FROM usos u JOIN equipamentos e ON e.id=u.equipamento_id
      JOIN salas s ON s.id=e.sala_id JOIN usuarios us ON us.id=u.usuario_id
      WHERE u.emprestimo_carrinho_id IS NULL ${filtrosLeg.length?'AND '+filtrosLeg.join(' AND '):''}
      ORDER BY entrada DESC LIMIT 1000`,[...cartParams,...legParams]);
    res.json(rows);
  }catch(e){tratarErro(res,e);}
});

app.post('/api/chamados', protegerApi, async (req,res)=> {
  const b=req.body || {};
  const problema = validarChamado(b);
  if (problema) return res.status(400).json({erro:problema});
  let buffer=null,mime=null,arquivo=null;
  if (b.foto) {
    if (typeof b.foto !== 'string' || b.foto.length>4_200_000) return res.status(400).json({erro:'A foto é muito grande (máximo de 3 MB).'});
    const m=/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/.exec(b.foto);
    if (!m) return res.status(400).json({erro:'Formato da foto inválido. Use JPG, PNG ou WEBP.'});
    mime=m[1]; buffer=Buffer.from(m[2],'base64');
    if (buffer.length<8 || buffer.length>3*1024*1024) return res.status(400).json({erro:'Foto inválida ou superior a 3 MB.'});
    const jpg=buffer[0]===0xff&&buffer[1]===0xd8&&buffer[2]===0xff;
    const png=buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
    const webp=buffer.toString('ascii',0,4)==='RIFF'&&buffer.toString('ascii',8,12)==='WEBP';
    if (!(mime==='image/jpeg'&&jpg || mime==='image/png'&&png || mime==='image/webp'&&webp)) return res.status(400).json({erro:'O conteúdo da foto não corresponde ao formato informado.'});
    arquivo=randomUUID()+({ 'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[mime]);
  }
  let conn;
  try {
    conn=await db.getConnection();await conn.beginTransaction();
    const [[equip]] = await conn.query('SELECT id,modelo_id,status FROM equipamentos WHERE codigo=? AND numero_serie=? AND excluido_em IS NULL FOR UPDATE',[b.codigo.trim(),b.serie.trim()]);
    if(!equip || String(equip.modelo_id)!==String(b.modeloId)) {await conn.rollback();return res.status(422).json({erro:'Equipamento não cadastrado ou dados não correspondem. Consulte a gestão.'});}
    const [[jaAberto]]=await conn.query("SELECT id FROM chamados WHERE equipamento_id=? AND status <> 'resolvido' LIMIT 1",[equip.id]);
    if(jaAberto){await conn.rollback();return res.status(409).json({erro:'Já existe um chamado em aberto para este equipamento: #'+jaAberto.id});}
    if (arquivo) {await fs.mkdir(UPLOADS,{recursive:true});await fs.writeFile(path.join(UPLOADS,arquivo),buffer,{flag:'wx'});}
    const [r] = await conn.execute('INSERT INTO chamados(equipamento_id,usuario_id,gravidade,descricao,outros_descricao,foto_caminho,foto_mime,criado_em) VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP())',
      [equip.id,req.usuario.id,b.gravidade,b.descricao.trim(),b.problemas.includes('outros')?b.outrosDescricao.trim():null,arquivo,mime]);
    for(const p of b.problemas) await conn.execute('INSERT INTO chamado_problemas(chamado_id,problema) VALUES(?,?)',[r.insertId,p]);
    if(equip.status==='disponivel') await conn.execute("UPDATE equipamentos SET status='manutencao' WHERE id=?",[equip.id]);
    await conn.commit();res.status(201).json({id:r.insertId,ok:true});
  } catch(e){if(conn) await conn.rollback().catch(()=>{});if(arquivo) await fs.unlink(path.join(UPLOADS,arquivo)).catch(()=>{});tratarErro(res,e);}
  finally{conn?.release();}
});
app.get('/api/chamados', protegerApi, async (req,res)=> {
  const status=String(req.query.status||'');const params=[];let where='WHERE 1=1';
  if(['aberto','em_atendimento','resolvido'].includes(status)){where+=' AND c.status=?';params.push(status);}
  if(req.usuario.perfil!=='gestao'){where+=' AND c.usuario_id=?';params.push(req.usuario.id);}
  try {
    const [rows]=await db.query(`SELECT c.id,c.gravidade,c.status,c.descricao,c.foto_caminho IS NOT NULL tem_foto,
      e.codigo,s.nome sala,u.nome autor,c.lote_id,car.codigo carrinho_codigo,DATE_FORMAT(c.criado_em,'%Y-%m-%dT%H:%i:%sZ') criado_em,
      (SELECT GROUP_CONCAT(cp.problema ORDER BY cp.problema SEPARATOR ', ') FROM chamado_problemas cp WHERE cp.chamado_id=c.id) problemas
      FROM chamados c JOIN equipamentos e ON e.id=c.equipamento_id LEFT JOIN carrinhos car ON car.id=e.carrinho_id JOIN salas s ON s.id=e.sala_id
      JOIN usuarios u ON u.id=c.usuario_id
      ${where} ORDER BY c.criado_em DESC LIMIT 500`,params);
    res.json(rows);
  } catch(e){tratarErro(res,e);}
});
app.get('/api/chamados/:id/foto', protegerApi, async (req,res)=> {
  const id=inteiro(req.params.id);if(!id)return res.sendStatus(400);
  try {
    const [[c]] = await db.execute('SELECT foto_caminho,foto_mime,usuario_id FROM chamados WHERE id=?',[id]);
    if(!c || !c.foto_caminho)return res.sendStatus(404);
    if(req.usuario.perfil!=='gestao' && String(req.usuario.id)!==String(c.usuario_id))return res.sendStatus(403);
    if(!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(c.foto_caminho))return res.sendStatus(404);
    res.setHeader('Content-Type',c.foto_mime);res.setHeader('Cache-Control','private, no-store');
    res.sendFile(path.join(UPLOADS,c.foto_caminho));
  } catch(e){tratarErro(res,e);}
});
app.patch('/api/chamados/:id', protegerApi, apenasGestao, async (req,res)=> {
  const id=inteiro(req.params.id),status=req.body?.status;
  if(!id||!['em_atendimento','resolvido'].includes(status))return res.status(400).json({erro:'Status inválido.'});
  try {
    const [r]=await db.execute(`UPDATE chamados SET status=?,resolvido_em=IF(?='resolvido',UTC_TIMESTAMP(),NULL),
      resolvido_por=IF(?='resolvido',?,NULL) WHERE id=? AND status <> 'resolvido'`,[status,status,status,req.usuario.id,id]);
    if(!r.affectedRows)return res.status(404).json({erro:'Chamado não encontrado ou já resolvido.'});
    res.json({ok:true});
  } catch(e){tratarErro(res,e);}
});
instalarRotasExclusoes(app,db);
instalarRotasV2(app,db,UPLOADS);
app.use('/api',(_req,res)=>res.status(404).json({erro:'Rota não encontrada.'}));
app.use((err,req,res,_next)=>{console.error(err);if(req.path.startsWith('/api'))return res.status(err.status||500).json({erro:err.type==='entity.too.large'?'Envio muito grande.':'Erro interno no servidor.'});res.status(500).send('Erro no servidor.');});
if (require.main === module) app.listen(PORT,()=>console.log(`NotE-Help iniciado em http://localhost:${PORT}`));
module.exports=app;
