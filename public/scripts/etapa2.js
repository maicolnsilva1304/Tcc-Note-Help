'use strict';
const rascunho2=JSON.parse(sessionStorage.getItem('notehelp_rascunho')||'null');
if(!rascunho2?.equipamentos?.length)location.replace('/abertura_de_chamado.html');
const formulario2=document.getElementById('form-problemas');
const mesmos=document.getElementById('diagnostico-comum');
const individuais=document.getElementById('diagnosticos-individuais');
const problemasNomes=[['tela','Tela Quebrada / Piscando'],['bateria','Bateria não carrega / viciada'],['teclado','Teclado / Trackpad Ruim'],['fonte','Fonte Danificada'],['dobradica','Dobradiça Quebrada / Torta'],['lentidao','Lentidão / Memória cheia'],['outros','Outros']];
const outros2=document.getElementById('chk-outros');
const textoOutros2=document.getElementById('txt-outros');
function atualizarOutros(){document.getElementById('container-outros').classList.toggle('mostrar',outros2.checked);textoOutros2.required=outros2.checked&&formulario2.elements.modo.value==='mesmo';}
outros2.addEventListener('change',atualizarOutros);
function novoDiagnostico(e){
 const field=document.createElement('fieldset');field.className='cartao-formulario';field.dataset.id=e.id;
 const titulo=document.createElement('legend');titulo.textContent=`Notebook ${e.codigo}${e.carrinho?' · Carrinho '+e.carrinho:''}`;field.append(titulo);
 const grade=document.createElement('div');grade.className='problemas-grid';
 problemasNomes.forEach(([valor,rotulo])=>{
  const label=document.createElement('label');label.className='opcao-box';
  const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.value=valor;
  checkbox.addEventListener('change',()=>{if(valor==='outros')descricaoOutros.hidden=!checkbox.checked;});
  const quadrado=document.createElement('span');quadrado.className='custom-checkbox';
  const nome=document.createElement('span');nome.className='opcao-texto';nome.textContent=rotulo;
  label.append(checkbox,quadrado,nome);grade.append(label);
 });
 field.append(grade);
 const descricaoOutros=document.createElement('textarea');descricaoOutros.className='campo-individual';descricaoOutros.placeholder='Detalhe o problema adicional (mínimo de 10 caracteres)';descricaoOutros.maxLength=1000;descricaoOutros.hidden=true;descricaoOutros.setAttribute('aria-label','Outro problema do notebook '+e.codigo);
 field.append(descricaoOutros);return field;
}
function atualizarModo(){
 const variado=formulario2.elements.modo.value==='diferentes';
 mesmos.hidden=variado;individuais.hidden=!variado;
 textoOutros2.required=!variado&&outros2.checked;
}
if(rascunho2?.equipamentos?.length){
 document.getElementById('resumo-diagnostico').textContent=`${rascunho2.equipamentos.length} notebook(s) selecionado(s): ${rascunho2.equipamentos.map(e=>e.codigo).join(', ')}`;
 rascunho2.equipamentos.forEach(e=>individuais.append(novoDiagnostico(e)));
 if(rascunho2.equipamentos.length===1){document.getElementById('modo-diagnostico').hidden=true;}
 formulario2.querySelectorAll('[name="modo"]').forEach(radio=>radio.addEventListener('change',atualizarModo));
 atualizarModo();
}
function lerDiagnostico(container,comum){
 const problemas=[...container.querySelectorAll('input[type="checkbox"]:checked')].map(c=>c.value);
 if(!problemas.length)throw new Error(`Selecione ao menos um problema${comum?'':' por notebook'}.`);
 const outros=container.querySelector('textarea');const descricao=problemas.includes('outros')?outros.value.trim():'';
 if(problemas.includes('outros')&&descricao.length<10)throw new Error('Descreva os problemas adicionais com pelo menos 10 caracteres.');
 return {problemas,outrosDescricao:descricao};
}
formulario2.addEventListener('submit',e=>{
 e.preventDefault();const aviso=document.getElementById('aviso-problemas');aviso.textContent='';
 try{
  const modo=formulario2.elements.modo.value;let diagnosticos={};
  if(modo==='mesmo'){
   const base=lerDiagnostico(mesmos,true);
   rascunho2.equipamentos.forEach(e=>{diagnosticos[e.id]={...base};});
  } else {
   for(const e of rascunho2.equipamentos){
    const f=[...individuais.children].find(x=>Number(x.dataset.id)===Number(e.id));
    try{diagnosticos[e.id]=lerDiagnostico(f,false);}catch(err){throw new Error(`Notebook ${e.codigo}: ${err.message}`);}
   }
  }
  sessionStorage.setItem('notehelp_rascunho',JSON.stringify({...rascunho2,modo,diagnosticos}));
  location.assign('/selecione_o_grau.html');
 }catch(err){aviso.textContent=err.message;}
});
