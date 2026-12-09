'use strict';
const formLogin = document.getElementById('form-login');
const avisoLogin = document.getElementById('aviso-login');
formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (!formLogin.reportValidity()) return;
  avisoLogin.textContent = '';
  const botao=formLogin.querySelector('button[type="submit"]');botao.disabled=true;
  try {
    const identificacao=document.getElementById('identificacao').value.trim();
    const senha=document.getElementById('senha').value;
    const usuario=await api('/api/login',{method:'POST',body:JSON.stringify({identificacao,senha})});
    sessionStorage.removeItem('notehelp_rascunho');
    window.location.replace(usuario.perfil==='gestao'?'/gestao.html':'/home_professor.html');
  } catch(e){avisoLogin.textContent=e.message;}
  finally{botao.disabled=false;}
});
