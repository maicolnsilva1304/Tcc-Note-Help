'use strict';
const registro=sessionStorage.getItem('notehelp_ultimo_chamado');
if(!registro)location.replace('/home_professor.html');
else{
 let dados;try{dados=JSON.parse(registro);}catch{dados={chamados:[{id:registro}]};}
 const chamados=dados?.chamados||[];
 document.getElementById('protocolo').textContent=chamados.length===1
  ?`Chamado nº ${chamados[0].id} registrado no MySQL para o notebook ${chamados[0].codigo||''}.`
  :`${chamados.length} chamados individuais registrados no MySQL: ${chamados.map(c=>'#'+c.id+' ('+c.codigo+')').join(' · ')}.`;
 const titulo=document.querySelector('.horizon-outline');
 if(chamados.length>1)titulo.textContent='Chamados registrados com sucesso! ✅';
 sessionStorage.removeItem('notehelp_ultimo_chamado');
}
document.getElementById('botao-sair').addEventListener('click',e=>{e.preventDefault();sair();});
