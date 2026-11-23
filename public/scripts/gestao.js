'use strict';
const NOMES_CHAMADO={aberto:'Aberto',em_atendimento:'Em atendimento',resolvido:'Resolvido'};
const ROTULOS_STATUS={disponivel:'Disponível',em_uso:'Em uso',manutencao:'Manutenção',indisponivel:'Indisponível'};
const el=id=>document.getElementById(id);
const paragrafo=texto=>{const e=document.createElement('p');e.textContent=texto??'';return e;};
const coluna=texto=>{const td=document.createElement('td');td.textContent=texto==null?'—':String(texto);return td;};
const aviso=(id,mensagem)=>{el(id).textContent=mensagem;};
let equipamentosCadastro=[],carrinhosCadastro=[];

function opcoes(select,itens,rotulo,selecionado){
 select.replaceChildren(new Option(rotulo,''));
 itens.forEach(item=>select.add(new Option(item.texto,String(item.id))));
 if([...select.options].some(opt=>opt.value===String(selecionado)))select.value=String(selecionado);
}
function botaoAcao(rotulo,classe,acao,descricao){
 const b=document.createElement('button');b.type='button';b.textContent=rotulo;b.className=classe;
 if(descricao)b.setAttribute('aria-label',descricao);
 b.addEventListener('click',async()=>{
  b.disabled=true;
  try{await acao();}catch(e){alert(e.message);}finally{b.disabled=false;}
 });return b;
}
function abrirEdicao(id){
 const painel=el(id);painel.hidden=false;painel.open=true;
 painel.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function fecharEdicao(id){const painel=el(id);painel.open=false;painel.hidden=true;}
function alternarCadastro(botaoId,painelId){
 const botao=el(botaoId),painel=el(painelId);
 botao.addEventListener('click',()=>{
  const mostrar=painel.hidden||!painel.open;
  painel.hidden=!mostrar;painel.open=mostrar;
  botao.setAttribute('aria-expanded',String(mostrar));
  if(mostrar)painel.scrollIntoView({behavior:'smooth',block:'nearest'});
 });
 painel.addEventListener('toggle',()=>{botao.setAttribute('aria-expanded',String(painel.open));if(!painel.open)painel.hidden=true;});
}
function abrirCarrinho(c){
 el('editar-carrinho-id').value=c.id;
 el('editar-carrinho-nome').value=c.nome;
 el('editar-carrinho-capacidade').value=c.capacidade||'';
 el('editar-carrinho-ativo').value=c.ativo?'true':'false';
 el('titulo-editar-carrinho').textContent=`Editar carrinho ${c.codigo}`;
 aviso('aviso-edicao-carrinho','');abrirEdicao('painel-editar-carrinho');
}
function abrirNotebook(e){
 el('editar-equipamento-id').value=e.id;
 el('editar-equipamento-carrinho').value=e.carrinho_id||'';
 const select=el('editar-equipamento-status');
 [...select.options].filter(x=>x.value==='em_uso').forEach(x=>x.remove());
 if(e.status==='em_uso')select.add(new Option('Em uso — devolva antes de editar','em_uso'));
 select.value=e.status;
 el('form-editar-equipamento').querySelector('button[type=submit]').disabled=e.status==='em_uso';
 el('titulo-editar-equipamento').textContent=`Gerenciar notebook ${e.codigo}`;
 aviso('aviso-edicao-equipamento',e.status==='em_uso'?'Devolva o carrinho antes de editar este notebook.':'');
 abrirEdicao('painel-editar-equipamento');
}
async function carregarCarrinhosGestao(){
 carrinhosCadastro=await api('/api/carrinhos');
 const corpo=el('tabela-carrinhos-gestao');corpo.replaceChildren();
 if(!carrinhosCadastro.length){const tr=document.createElement('tr'),td=coluna('Nenhum carrinho cadastrado.');td.colSpan=6;tr.append(td);corpo.append(tr);}
 carrinhosCadastro.forEach(c=>{
  const tr=document.createElement('tr');
  tr.append(coluna(`${c.codigo} · ${c.nome}`),coluna(c.capacidade?`${c.quantidade} / ${c.capacidade}`:c.quantidade),coluna(c.disponiveis),coluna(c.manutencao),coluna(c.emprestimo_id?'Em uso':c.ativo?'Disponível':'Inativo'));
  const acoes=coluna('');acoes.className='acoes-inventario';
  acoes.append(botaoAcao('Editar','btn-pequeno',()=>abrirCarrinho(c),`Editar carrinho ${c.codigo}`));
  acoes.append(botaoAcao('Excluir','btn-pequeno btn-excluir',async()=>{
   if(!confirm(`Excluir o carrinho ${c.codigo} do inventário?\n\nEle só poderá ser excluído quando estiver devolvido e sem notebooks ativos vinculados. O histórico será mantido.`))return;
   const resultado=await api(`/api/carrinhos/${c.id}`,{method:'DELETE'});
   if(el('editar-carrinho-id').value===String(c.id))fecharEdicao('painel-editar-carrinho');
   await recarregarCadastro();aviso('aviso-carrinhos',resultado.mensagem);
  },`Excluir carrinho ${c.codigo}`));
  tr.append(acoes);corpo.append(tr);
 });
 const nomeCarrinho=c=>({id:c.id,texto:`${c.codigo} · ${c.nome}${c.ativo?'':' (inativo)'}`});
 const disponiveis=carrinhosCadastro.filter(c=>c.ativo&&!c.emprestimo_id).map(nomeCarrinho);
 const todos=carrinhosCadastro.map(nomeCarrinho);
 const novo=el('novo-equip-carrinho');opcoes(novo,disponiveis,'Sem carrinho',novo.value);
 // Para editar, mostrar também o carrinho atual se estiver inativo; não desvincular por acidente.
 const editar=el('editar-equipamento-carrinho');opcoes(editar,todos,'Sem carrinho',editar.value);
}
function desenharEquipamentos(){
 const corpo=el('tabela-equipamentos-gestao');corpo.replaceChildren();
 const filtro=el('busca-inventario').value.trim().toLocaleLowerCase('pt-BR');
 const filtrados=equipamentosCadastro.filter(e=>[e.codigo,e.numero_serie,e.modelo,e.carrinho_codigo].some(v=>String(v||'').toLocaleLowerCase('pt-BR').includes(filtro)));
 if(!filtrados.length){const tr=document.createElement('tr'),td=coluna('Nenhum notebook encontrado.');td.colSpan=5;tr.append(td);corpo.append(tr);return;}
 filtrados.forEach(e=>{
  const tr=document.createElement('tr');
  const principal=coluna(e.codigo);const serie=document.createElement('small');serie.className='metadado-tabela';serie.textContent=`S/N: ${e.numero_serie}`;principal.append(serie);
  const status=document.createElement('td');const badge=document.createElement('span');badge.className='status-badge '+e.status.replace('_','-');badge.textContent=ROTULOS_STATUS[e.status]||e.status;status.append(badge);
  tr.append(principal,coluna(e.modelo),coluna(e.carrinho_codigo||'Sem carrinho'),status);
  const acoes=coluna('');acoes.className='acoes-inventario';
  acoes.append(botaoAcao('Editar','btn-pequeno',()=>abrirNotebook(e),`Gerenciar notebook ${e.codigo}`));
  acoes.append(botaoAcao('Excluir','btn-pequeno btn-excluir',async()=>{
   if(!confirm(`Excluir o notebook ${e.codigo} do inventário?\n\nA exclusão só é permitida sem uso ou chamados pendentes. Chamados resolvidos e histórico permanecerão registrados.`))return;
   const resultado=await api(`/api/equipamentos/${e.id}`,{method:'DELETE'});
   if(el('editar-equipamento-id').value===String(e.id))fecharEdicao('painel-editar-equipamento');
   await recarregarCadastro();aviso('aviso-equipamento',resultado.mensagem);
  },`Excluir notebook ${e.codigo}`));
  tr.append(acoes);corpo.append(tr);
 });
}
async function equipamentosGestao(){equipamentosCadastro=await api('/api/equipamentos');desenharEquipamentos();}
async function recarregarCadastro(){await carregarCarrinhosGestao();await equipamentosGestao();}

async function carregarChamados(){
 const status=el('filtro-chamados').value,lista=el('lista-chamados');lista.replaceChildren();
 try{
  const chamados=await api('/api/chamados'+(status?'?status='+encodeURIComponent(status):''));
  if(!chamados.length){lista.append(paragrafo('Nenhum chamado registrado.'));return;}
  chamados.forEach(c=>{
   const card=document.createElement('details');card.className='cartao-chamado cartao-resumo';
   const titulo=document.createElement('summary');titulo.textContent=`#${c.id} · ${c.codigo} · ${NOMES_CHAMADO[c.status]||c.status}`;card.append(titulo);
   card.append(paragrafo('Sala: '+c.sala+(c.carrinho_codigo?' · Carrinho '+c.carrinho_codigo:'')),paragrafo('Registrado por: '+c.autor),paragrafo('Data: '+formatarData(c.criado_em)),paragrafo('Urgência: '+c.gravidade),paragrafo('Problemas: '+c.problemas),paragrafo('Descrição: '+c.descricao));
   if(c.lote_id)card.append(paragrafo('Lote: '+c.lote_id.slice(0,8)));
   if(c.tem_foto){const a=document.createElement('a');a.href='/api/chamados/'+c.id+'/foto';a.target='_blank';a.rel='noopener';a.textContent='Visualizar foto do defeito';card.append(a);}
   if(c.status!=='resolvido'){
    const controle=document.createElement('div');controle.className='acoes-chamado';
    const select=document.createElement('select');select.setAttribute('aria-label','Novo status do chamado '+c.id);
    for(const [v,nome] of [['em_atendimento','Em atendimento'],['resolvido','Resolvido']])select.add(new Option(nome,v));
    const botao=botaoAcao('Atualizar','btn-pequeno',async()=>{
     await api('/api/chamados/'+c.id,{method:'PATCH',body:JSON.stringify({status:select.value})});
     await Promise.all([carregarChamados(),recarregarCadastro()]);
    },`Atualizar chamado ${c.id}`);
    controle.append(select,botao);card.append(controle);
   }lista.append(card);
  });
 }catch(e){aviso('aviso-chamados',e.message);}
}
async function carregarSuporte(){
 try{
  const pedidos=await api('/api/ajuda'),lista=el('lista-suporte');lista.replaceChildren();
  if(!pedidos.length){lista.append(paragrafo('Nenhuma solicitação de suporte.'));return;}
  pedidos.forEach(p=>{
   const card=document.createElement('details');card.className='cartao-chamado cartao-resumo';
   const titulo=document.createElement('summary');titulo.textContent=`NH-${String(p.id).padStart(6,'0')} · ${p.assunto} · ${p.status}`;card.append(titulo);
   card.append(paragrafo('Solicitante: '+p.nome),paragrafo('E-mail: '+p.email),paragrafo('Data: '+formatarData(p.criado_em)),paragrafo('Mensagem: '+p.mensagem));
   if(p.status!=='resolvida')card.append(botaoAcao('Marcar como resolvida','btn-pequeno',async()=>{
    await api('/api/ajuda/'+p.id,{method:'PATCH',body:JSON.stringify({status:'resolvida'})});await carregarSuporte();
   },`Resolver solicitação ${p.id}`));
   lista.append(card);
  });
 }catch(e){aviso('aviso-suporte',e.message);}
}
function registrarForm(id,avisoId,acao){
 const form=el(id);
 form.addEventListener('submit',async evento=>{
  evento.preventDefault();if(!form.reportValidity())return;
  const botao=form.querySelector('button[type=submit]');botao.disabled=true;aviso(avisoId,'');
  try{aviso(avisoId,await acao(form));}catch(e){aviso(avisoId,e.message);}finally{botao.disabled=false;}
 });
}
document.addEventListener('DOMContentLoaded',async()=>{
 try{
  const usuario=await api('/api/me');if(usuario.perfil!=='gestao'){location.replace('/home_professor.html');return;}
  el('usuario-logado').textContent=usuario.nome+' · Gestão';el('botao-sair').addEventListener('click',sair);
  alternarCadastro('abrir-novo-carrinho','novo-carrinho');alternarCadastro('abrir-novo-equipamento','novo-equipamento');
  registrarForm('form-carrinho','aviso-carrinhos',async form=>{
   await api('/api/carrinhos',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
   form.reset();el('novo-carrinho').open=false;el('novo-carrinho').hidden=true;await carregarCarrinhosGestao();return 'Carrinho cadastrado com sucesso.';
  });
  registrarForm('form-editar-carrinho','aviso-edicao-carrinho',async()=>{
   await api('/api/carrinhos/'+el('editar-carrinho-id').value,{method:'PATCH',body:JSON.stringify({
    nome:el('editar-carrinho-nome').value.trim(),capacidade:el('editar-carrinho-capacidade').value,ativo:el('editar-carrinho-ativo').value==='true'
   })});await carregarCarrinhosGestao();fecharEdicao('painel-editar-carrinho');aviso('aviso-carrinhos','Carrinho atualizado.');return '';
  });
  registrarForm('form-equipamento','aviso-equipamento',async form=>{
   await api('/api/equipamentos',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});
   form.reset();el('novo-equipamento').open=false;el('novo-equipamento').hidden=true;await recarregarCadastro();return 'Notebook cadastrado com sucesso.';
  });
  registrarForm('form-editar-equipamento','aviso-edicao-equipamento',async()=>{
   const id=el('editar-equipamento-id').value,carrinho=el('editar-equipamento-carrinho').value;
   await api(`/api/equipamentos/${id}/gestao`,{method:'PATCH',body:JSON.stringify({carrinhoId:carrinho?Number(carrinho):null,status:el('editar-equipamento-status').value})});
   await recarregarCadastro();fecharEdicao('painel-editar-equipamento');aviso('aviso-equipamento','Notebook atualizado.');return '';
  });
  el('busca-inventario').addEventListener('input',desenharEquipamentos);
  el('filtro-chamados').addEventListener('change',carregarChamados);
  await recarregarCadastro();await Promise.all([carregarChamados(),carregarSuporte()]);
 }catch(e){aviso('aviso-chamados',e.message);}
});
