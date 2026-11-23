'use strict';
function coluna(valor){const td=document.createElement('td');td.textContent=valor||'—';return td;}
async function mostrar(){
 try {
  const params=new URLSearchParams(),filtros=['busca','sala'];
  for(const x of filtros){const v=document.getElementById(x).value;if(v)params.set(x,v);}
  if(document.getElementById('periodo').value)params.set('dias',document.getElementById('periodo').value);
  const rows=await api('/api/historico?'+params), tbody=document.getElementById('historico-corpo');tbody.replaceChildren();
  const selecionado=document.getElementById('status').value;
  const filtrados=rows.filter(r=>!selecionado||r.status===selecionado);
  if(!filtrados.length){const tr=document.createElement('tr'),td=coluna('Nenhum registro encontrado.');td.colSpan=6;tr.append(td);tbody.append(tr);return;}
  filtrados.forEach(e=>{const tr=document.createElement('tr');tr.append(coluna(e.codigo),coluna(e.sala));
   const cell=document.createElement('td'),badge=document.createElement('span');badge.className='status-badge '+e.status.replace('_','-');badge.textContent=e.status==='finalizado'?'Finalizado':'Em uso';cell.append(badge);tr.append(cell);
   tr.append(coluna(formatarData(e.entrada)),coluna(e.responsavel),coluna(formatarData(e.saida)));tbody.append(tr);
  });
 }catch(e){document.getElementById('aviso').textContent=e.message;}
}
document.addEventListener('DOMContentLoaded',async()=>{
 try{const u=await api('/api/me');document.getElementById('usuario-logado').textContent=u.nome+' · '+u.perfil;document.getElementById('link-gestao').hidden=u.perfil!=='gestao';
  const c=await api('/api/catalogos');c.salas.forEach(e=>document.getElementById('sala').add(new Option(e.nome,e.id)));
  ['busca','sala','periodo','status'].forEach(id=>document.getElementById(id).addEventListener(id==='busca'?'input':'change',mostrar));
  document.getElementById('botao-sair').addEventListener('click',sair);await mostrar();
 }catch(e){document.getElementById('aviso').textContent=e.message;}
});
