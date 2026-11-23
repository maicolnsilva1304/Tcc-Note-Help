'use strict';
const formularioIdentificacao=document.getElementById('form-identificacao');
const avisoIdentificacao=document.getElementById('aviso-identificacao');
const MAX_LOTE=25;
let equipamentosIdentificacao=[];
const selecionados=new Set();
const campo=(id)=>document.getElementById(id);
function opcoesCadastro(select,lista){select.length=1;lista.forEach(e=>select.add(new Option(e.nome,e.id)));}
function atualizarSelecao(){
 campo('contador-selecionados').textContent=`${selecionados.size} notebook(s) selecionado(s) (máximo ${MAX_LOTE})`;
}
function listaFiltrada(){
 const cart=campo('filtro-carrinho').value,busca=campo('busca-lote').value.trim().toLowerCase();
 return equipamentosIdentificacao.filter(e=>(!cart||String(e.carrinho_id)===cart) && (!busca||e.codigo.toLowerCase().includes(busca)||e.numero_serie.toLowerCase().includes(busca)));
}
function renderizarEquipamentos(){
 const lista=campo('lista-equipamentos');lista.replaceChildren();
 const filtrados=listaFiltrada();
 if(!filtrados.length){const p=document.createElement('p');p.textContent='Nenhum notebook corresponde aos filtros.';lista.append(p);return;}
 filtrados.forEach(e=>{
  const label=document.createElement('label');label.className='selecao-equipamento';
  const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.value=String(e.id);checkbox.checked=selecionados.has(Number(e.id));
  checkbox.addEventListener('change',()=>{
   if(checkbox.checked){if(selecionados.size>=MAX_LOTE){checkbox.checked=false;avisoIdentificacao.textContent=`Escolha no máximo ${MAX_LOTE} notebooks por lote.`;return;}selecionados.add(Number(e.id));}
   else selecionados.delete(Number(e.id));avisoIdentificacao.textContent='';atualizarSelecao();
  });
  const texto=document.createElement('span');texto.textContent=`${e.codigo} · ${e.carrinho_codigo?'Carrinho '+e.carrinho_codigo:'Sem carrinho'} · ${e.modelo} · ${e.status.replace('_',' ')}`;
  label.append(checkbox,texto);lista.append(label);
 });
}
function sugerirEquipamento(){
 const e=equipamentosIdentificacao.find(x=>x.codigo.toLowerCase()===campo('codigo').value.trim().toLowerCase());
 if(!e)return;
 campo('serie').value=e.numero_serie;campo('modelo').value=String(e.modelo_id);
 campo('ajuda-equipamento').textContent=`${e.codigo} · ${e.carrinho_codigo?'Carrinho '+e.carrinho_codigo:'Sem carrinho'} · ${e.status.replace('_',' ')}`;
}
function alterarModo(){
 const varios=formularioIdentificacao.elements.quantidade.value==='varios';
 campo('identificacao-individual').hidden=varios;campo('selecao-multipla').hidden=!varios;
 ['codigo','serie','modelo'].forEach(id=>campo(id).required=!varios);
 campo('ajuda-equipamento').hidden=varios;
 avisoIdentificacao.textContent='';
}
document.addEventListener('DOMContentLoaded',async()=>{
 try{
  const [catalogos,equipamentos,carrinhos]=await Promise.all([api('/api/catalogos'),api('/api/equipamentos'),api('/api/carrinhos')]);
  equipamentosIdentificacao=equipamentos;
  opcoesCadastro(campo('modelo'),catalogos.modelos);
  equipamentos.forEach(e=>{const opt=document.createElement('option');opt.value=e.codigo;opt.label=(e.carrinho_codigo?'Carrinho '+e.carrinho_codigo+' · ':'')+e.modelo;campo('lista-codigos').append(opt);});
  carrinhos.forEach(c=>campo('filtro-carrinho').add(new Option(c.codigo+' · '+c.nome,c.id)));
  campo('codigo').addEventListener('input',sugerirEquipamento);
  formularioIdentificacao.querySelectorAll('[name="quantidade"]').forEach(x=>x.addEventListener('change',alterarModo));
  campo('filtro-carrinho').addEventListener('change',renderizarEquipamentos);
  campo('busca-lote').addEventListener('input',renderizarEquipamentos);
  campo('selecionar-visiveis').addEventListener('click',()=>{
   for(const e of listaFiltrada())if(selecionados.size<MAX_LOTE)selecionados.add(Number(e.id));
   renderizarEquipamentos();atualizarSelecao();
  });
  campo('limpar-selecao').addEventListener('click',()=>{selecionados.clear();renderizarEquipamentos();atualizarSelecao();});
  const pre=new URLSearchParams(location.search).get('equipamentoId');
  const recuperado=JSON.parse(sessionStorage.getItem('notehelp_rascunho')||'null');
  if(pre){const e=equipamentos.find(x=>String(x.id)===pre);if(e){campo('codigo').value=e.codigo;sugerirEquipamento();}}
  else if(recuperado?.equipamentos?.length){
   if(recuperado.equipamentos.length===1){campo('codigo').value=recuperado.equipamentos[0].codigo;sugerirEquipamento();}
   else{for(const e of recuperado.equipamentos)selecionados.add(Number(e.id));formularioIdentificacao.querySelector('[value="varios"]').checked=true;}
  }
  alterarModo();renderizarEquipamentos();atualizarSelecao();
 }catch(e){avisoIdentificacao.textContent=e.message;}
});
formularioIdentificacao.addEventListener('submit',evento=>{
 evento.preventDefault();if(!formularioIdentificacao.reportValidity())return;
 let equipamentos;
 if(formularioIdentificacao.elements.quantidade.value==='varios'){
  equipamentos=[...selecionados].map(id=>equipamentosIdentificacao.find(x=>Number(x.id)===id)).filter(Boolean);
  if(equipamentos.length===0){avisoIdentificacao.textContent='Selecione um ou mais notebooks.';return;}
 } else {
  const codigo=campo('codigo').value.trim().toLowerCase(),serie=campo('serie').value.trim();
  const modelo=Number(campo('modelo').value);
  const e=equipamentosIdentificacao.find(x=>x.codigo.toLowerCase()===codigo&&x.numero_serie===serie&&Number(x.modelo_id)===modelo);
  if(!e){avisoIdentificacao.textContent='Os dados não correspondem ao cadastro. Consulte a Gestão.';return;}
  equipamentos=[e];
 }
 sessionStorage.setItem('notehelp_rascunho',JSON.stringify({equipamentos:equipamentos.map(e=>({id:e.id,codigo:e.codigo,carrinho:e.carrinho_codigo||''}))}));
 location.assign('/selecione_o_problema.html');
});
