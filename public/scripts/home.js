<<<<<<< HEAD
'use strict';
const tabela=document.getElementById('tabela-corpo');
let usuarioAtual=null;
const STATUS={disponivel:'Disponível',em_uso:'Em uso',manutencao:'Manutenção',indisponivel:'Indisponível'};
const td=(valor)=>{const e=document.createElement('td');e.textContent=valor==null?'—':String(valor);return e;};
function vazio(container,total,mensagem){container.replaceChildren();const row=document.createElement('tr'),cell=td(mensagem);cell.colSpan=total;row.append(cell);container.append(row);}
function botaoRotulo(rotulo,funcao){const b=document.createElement('button');b.type='button';b.className='btn-pequeno';b.textContent=rotulo;
 b.addEventListener('click',async()=>{b.disabled=true;try{await funcao();}catch(e){alert(e.message);}finally{b.disabled=false;}});return b;}
async function carregarCarrinhos(){
 const tbody=document.getElementById('tabela-carrinhos-home'),saida=document.getElementById('aviso-carrinhos-home');
 try{
  const carrinhos=await api('/api/carrinhos');tbody.replaceChildren();
  if(!carrinhos.length){vazio(tbody,6,'Ainda não há carrinhos cadastrados. Solicite o cadastro à Gestão.');return;}
  carrinhos.forEach(c=>{
   const row=document.createElement('tr');const cart=document.createElement('td');
   const forte=document.createElement('strong');forte.textContent=c.codigo;cart.append(forte,document.createTextNode(' · '+c.nome));
   row.append(cart,td(c.quantidade+(c.capacidade?' / '+c.capacidade:'')),td(c.disponiveis),td(c.manutencao),td(c.responsavel||'—'));
   const acao=document.createElement('td');let b;
   if(c.emprestimo_id){
    if(usuarioAtual.perfil==='gestao'||Number(c.responsavel_id)===Number(usuarioAtual.id)){
     b=botaoRotulo('Devolver carrinho',async()=>{
      if(!confirm(`Confirmar devolução do carrinho ${c.codigo}?`))return;
      await api(`/api/emprestimos-carrinho/${c.emprestimo_id}/devolver`,{method:'POST'});
      saida.textContent=`Carrinho ${c.codigo} devolvido. Disponibilidades atualizadas por notebook.`;
      await atualizarPainel();
     });
    }else{b=botaoRotulo('Em uso por outro professor',()=>{});b.disabled=true;}
   }else if(!c.ativo){b=botaoRotulo('Inativo',()=>{});b.disabled=true;}
   else if(Number(c.disponiveis)>0){
    b=botaoRotulo('Retirar carrinho',async()=>{
     const salaId=document.getElementById('sala-destino').value;
     if(!salaId)throw new Error('Selecione a sala de destino antes de retirar o carrinho.');
     const aviso=Number(c.quantidade)===Number(c.disponiveis)?'' : ` Atenção: ${Number(c.quantidade)-Number(c.disponiveis)} notebook(s) não poderão ser utilizados.`;
     if(!confirm(`Registrar retirada do carrinho ${c.codigo} com ${c.disponiveis} notebook(s) utilizável(is)?${aviso}`))return;
     const r=await api('/api/emprestimos-carrinho',{method:'POST',body:JSON.stringify({carrinhoId:c.id,salaId:Number(salaId)})});
     saida.textContent=`Carrinho ${c.codigo} retirado: ${r.emUso} de ${r.total} notebooks em uso.` + (r.naoUtilizaveis.length?' Não utilizáveis: '+r.naoUtilizaveis.map(x=>x.codigo).join(', ')+'.':'');
     await atualizarPainel();
    });
   }else{b=botaoRotulo('Sem notebooks disponíveis',()=>{});b.disabled=true;}
   acao.append(b);row.append(acao);tbody.append(row);
  });
 }catch(e){saida.textContent=e.message;vazio(tbody,6,'Não foi possível carregar os carrinhos.');}
}
async function carregarEquipamentos(){
 try{
  const qs=new URLSearchParams();
  const busca=document.getElementById('busca-equipamentos').value.trim(),status=document.getElementById('filtro-status').value,sala=document.getElementById('filtro-sala').value;
  if(busca)qs.set('busca',busca);if(status)qs.set('status',status);if(sala)qs.set('sala',sala);
  const lista=await api('/api/equipamentos?'+qs);
  tabela.replaceChildren();if(!lista.length){vazio(tabela,8,'Nenhum notebook encontrado.');return;}
  lista.forEach(e=>{
   const row=document.createElement('tr');row.append(td(e.codigo),td(e.carrinho_codigo||'Não vinculado'),td(e.sala));
   const status=document.createElement('td'),badge=document.createElement('span');badge.className='status-badge '+e.status.replace('_','-');badge.textContent=STATUS[e.status]||e.status;status.append(badge);row.append(status);
   row.append(td(formatarData(e.status==='em_uso'?e.entrada:null)),td(e.status==='em_uso'?e.responsavel:null),td(e.status==='em_uso'?null:formatarData(e.saida)));
   const acao=document.createElement('td');
   if(e.status==='em_uso'&&e.uso_id&&!e.emprestimo_carrinho_id&&(usuarioAtual.perfil==='gestao'||Number(e.usuario_id)===Number(usuarioAtual.id))){
    acao.append(botaoRotulo('Encerrar uso antigo',async()=>{await api('/api/usos/'+e.uso_id+'/finalizar',{method:'POST'});await atualizarPainel();}));
   }else{
    const link=document.createElement('a');link.href='/abertura_de_chamado.html?equipamentoId='+encodeURIComponent(e.id);
    link.textContent='Abrir chamado';link.className='btn-pequeno';link.style.display='inline-block';link.style.textDecoration='none';acao.append(link);
   }
   row.append(acao);tabela.append(row);
  });
 }catch(e){vazio(tabela,8,'Não foi possível carregar os notebooks: '+e.message);}
}
async function atualizarPainel(){
 try{
  const dados=await api('/api/estatisticas');
  for(const [id,valor] of Object.entries({total:dados.total,disponiveis:dados.disponiveis,manutencao:dados.manutencao,falhas:dados.falhas}))document.getElementById('indicador-'+id).textContent=valor;
 }catch(e){document.getElementById('aviso-home').textContent=e.message;}
 await Promise.all([carregarCarrinhos(),carregarEquipamentos()]);
}
document.addEventListener('DOMContentLoaded',async()=>{
 try{
  usuarioAtual=await api('/api/me');document.getElementById('usuario-logado').textContent=usuarioAtual.nome+' · '+(usuarioAtual.perfil==='gestao'?'Gestão':'Professor');
  document.getElementById('link-gestao').hidden=usuarioAtual.perfil!=='gestao';
  const cat=await api('/api/catalogos');
  cat.salas.forEach(s=>{document.getElementById('filtro-sala').add(new Option(s.nome,s.id));document.getElementById('sala-destino').add(new Option(s.nome,s.id));});
  document.getElementById('busca-equipamentos').addEventListener('input',carregarEquipamentos);
  document.getElementById('filtro-status').addEventListener('change',carregarEquipamentos);
  document.getElementById('filtro-sala').addEventListener('change',carregarEquipamentos);
  document.getElementById('botao-sair').addEventListener('click',sair);
  await atualizarPainel();
 }catch(e){document.getElementById('aviso-home').textContent=e.message;}
});
=======
const tabela = document.getElementById("tabela-corpo");

function obterClasseStatus(status) {
    if (!status) return "pendente";
    
    const statusLimpo = status.toLowerCase().trim();

    if (statusLimpo.includes("disponivel") || statusLimpo.includes("disponível")) return "disponivel";
    if (statusLimpo.includes("uso")) return "em-uso";
    if (statusLimpo.includes("manutencao") || statusLimpo.includes("manutenção")) return "manutencao";
    if (statusLimpo.includes("indisponivel") || statusLimpo.includes("indisponível")) return "indisponivel";
    
    return "pendente"; 
}

async function carregarEquipamentos() {
    try {
        const resposta = await fetch("/api/equipamentos");
        
        if (!resposta.ok) {
            throw new Error(`Erro no servidor: ${resposta.status}`);
        }

        const equipamentos = await resposta.json();
        
        tabela.innerHTML = ""; 


        if (equipamentos.length === 0) {
            tabela.innerHTML = `<tr><td colspan="6" style="text-align:center;">Nenhum equipamento encontrado.</td></tr>`;
            return;
        }
        
        equipamentos.forEach(equipamento => {
            const linha = document.createElement("tr");
            

            const classeStatus = obterClasseStatus(equipamento.status);
            const textoStatus = equipamento.status || 'Pendente';
            
            linha.innerHTML = `
                <td>${equipamento.id_equipamento || equipamento.id || '-'}</td>
                <td>${equipamento.sala || 'Não informada'}</td>
                <td><span class="status-badge ${classeStatus}">${textoStatus}</span></td>
                <td>${equipamento.entrada || '-'}</td>
                <td>${equipamento.responsavel || '-'}</td>
                <td>${equipamento.saida || '-'}</td>
            `;
                               
            tabela.appendChild(linha);
        });
    } catch (erro) {
        console.error("Erro ao carregar dados no Front-end:", erro);
        tabela.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red;">Falha ao carregar dados do servidor.</td></tr>`;
    }
}

document.addEventListener("DOMContentLoaded", carregarEquipamentos);
>>>>>>> 08de1857720885df90f6176afb3680454fa6c532
