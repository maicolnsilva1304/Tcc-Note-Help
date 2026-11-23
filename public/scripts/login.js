<<<<<<< HEAD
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
=======
function login(){
    const usuarios = {
    "diretor@escola.com": {
    senha: "gestaoSenha123",
    tipo: "gestão"
    },
    "coordenador@escola.com": {
    senha: "coordPassword456",
    tipo: "gestão"
    },
    "carlos.silva@escola.com": {
    senha: "profMath789",
    tipo: "professor"
    },
    "ana.souza@escola.com": {
    senha: "profBioDocs321",
    tipo: "professor"
    },
    "asdasd@asdfasd":{
            senha: "asdasd",
            tipo: "gestão"
        }
    }


    let email = document.getElementById("identificacao").value
    let senha = document.getElementById("senha").value

    if (email in usuarios) {
        let usuarioEncontrado = usuarios[email];
        if (usuarioEncontrado.senha === senha) {
            if (usuarioEncontrado.tipo === "gestão") {
                window.location.href = "home_professor.html";
            } else if (usuarioEncontrado.tipo === "professor") {
                window.location.href = "home_professor.html";
            } else {
                alert("Tipo de usuário não reconhecido.");
            }

        } else {
            alert("Senha incorreta!");
        }
    } else {
        alert("Usuário não encontrado!");
    }

};
>>>>>>> 08de1857720885df90f6176afb3680454fa6c532
