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
