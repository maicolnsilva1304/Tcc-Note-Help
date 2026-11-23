
const listaAjuda = document.getElementById("listaAjuda");
const secoes = document.querySelectorAll(".secao-detalhe");
const navegacaoDetalhe = document.getElementById("navegacaoDetalhe");
const btnVoltar = document.getElementById("btnVoltar");

const formulario = document.getElementById("formSuporte");
const campoAssunto = document.getElementById("assunto");
const statusFormulario = document.getElementById("statusFormulario");
const btnCopiar = document.getElementById("btnCopiar");
const resultadoSolicitacao = document.getElementById("resultadoSolicitacao");

let textoParaCopiar = "";

function abrirSecao(id) {
    const secao = document.getElementById(id);

    if (!secao || !secao.classList.contains("secao-detalhe")) {
        return;
    }

    listaAjuda.hidden = true;

    secoes.forEach((item) => {
        item.hidden = item !== secao;
    });

    navegacaoDetalhe.hidden = false;

    secao.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

function voltarOpcoes() {
    secoes.forEach((secao) => {
        secao.hidden = true;
    });

    listaAjuda.hidden = false;
    navegacaoDetalhe.hidden = true;

    listaAjuda.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}

document.querySelectorAll("[data-secao]").forEach((botao) => {
    botao.addEventListener("click", () => {
        abrirSecao(botao.dataset.secao);
    });
});

document.querySelectorAll("[data-ir-contato]").forEach((botao) => {
    botao.addEventListener("click", () => {
        campoAssunto.value = botao.dataset.irContato;
        abrirSecao("contato");
    });
});

btnVoltar.addEventListener("click", voltarOpcoes);

<<<<<<< HEAD
formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!formulario.reportValidity()) return;
    const botao=formulario.querySelector('[type="submit"]');botao.disabled=true;
    statusFormulario.textContent='Registrando sua solicitação...';
    try {
        const dados=Object.fromEntries(new FormData(formulario));
        const resposta=await api('/api/ajuda',{method:'POST',body:JSON.stringify(dados)});
        textoParaCopiar=[
            'SOLICITAÇÃO DE SUPORTE - NOTE-HELP',
            'Protocolo: '+resposta.protocolo,
            'Nome: '+dados.nome,
            'E-mail: '+dados.email,
            'Assunto: '+campoAssunto.options[campoAssunto.selectedIndex].textContent.trim(),
            '', 'Descrição do problema:',dados.mensagem
        ].join('\n');
        resultadoSolicitacao.value=textoParaCopiar;
        resultadoSolicitacao.hidden=false;
        btnCopiar.hidden=false;
        statusFormulario.textContent='Solicitação registrada no sistema. Protocolo: '+resposta.protocolo+'. A gestão poderá consultá-la.';
    } catch(e) {statusFormulario.textContent=e.message;}
    finally {botao.disabled=false;}
=======
formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();

    if (!formulario.reportValidity()) {
        return;
    }

    const dados = new FormData(formulario);

    const nome = String(dados.get("nome") || "").trim();
    const email = String(dados.get("email") || "").trim();
    const mensagem = String(dados.get("mensagem") || "").trim();

    const opcaoSelecionada =
        campoAssunto.options[campoAssunto.selectedIndex];

    const assunto = opcaoSelecionada.textContent.trim();

    if (!nome || !email || mensagem.length < 10) {
        statusFormulario.textContent =
            "Confira os campos e descreva o problema com pelo menos 10 caracteres.";
        return;
    }

    const protocolo =
        "NH-" + Date.now().toString(36).toUpperCase();

    textoParaCopiar = [
        "SOLICITAÇÃO DE SUPORTE - NOTE-HELP",
        "Protocolo local: " + protocolo,
        "Nome: " + nome,
        "E-mail: " + email,
        "Assunto: " + assunto,
        "",
        "Descrição do problema:",
        mensagem
    ].join("\n");

    resultadoSolicitacao.value = textoParaCopiar;
    resultadoSolicitacao.hidden = false;
    btnCopiar.hidden = false;

    statusFormulario.textContent =
        "Solicitação preparada com sucesso! Ela ainda não foi enviada ao suporte. " +
        "Protocolo local: " + protocolo;
>>>>>>> 08de1857720885df90f6176afb3680454fa6c532
});

btnCopiar.addEventListener("click", async () => {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(textoParaCopiar);

            statusFormulario.textContent =
                "Solicitação copiada! Você já pode encaminhá-la ao suporte.";
        } else {
            resultadoSolicitacao.focus();
            resultadoSolicitacao.select();

            statusFormulario.textContent =
                "Texto selecionado. Pressione Ctrl+C para copiar.";
        }
    } catch {
        resultadoSolicitacao.focus();
        resultadoSolicitacao.select();

        statusFormulario.textContent =
            "Selecione o texto e pressione Ctrl+C para copiar.";
    }
});