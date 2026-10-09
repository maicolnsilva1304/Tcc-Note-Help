
document.addEventListener("DOMContentLoaded", function () {
    const botao = document.getElementById("btn-camera");
    const inputFoto = document.getElementById("foto-defeito");
    const container = document.getElementById("preview-foto-container");
    const imagem = document.getElementById("preview-foto");
    const nome = document.getElementById("nome-foto");
    const trocar = document.getElementById("trocar-foto");
    const remover = document.getElementById("remover-foto");

    if (!botao || !inputFoto) {
        console.error("Botão ou campo de foto não encontrado.");
        return;
    }

    let urlPreview = null;

    // Abrir o explorador de arquivos.
    botao.addEventListener("click", function () {
        inputFoto.click();
    });

    // Mostrar a foto escolhida.
    inputFoto.addEventListener("change", function () {
        const arquivo = inputFoto.files[0];

        if (!arquivo) return;

        if (!arquivo.type.startsWith("image/")) {
            alert("Selecione uma imagem válida.");
            inputFoto.value = "";
            return;
        }

        if (arquivo.size > 10 * 1024 * 1024) {
            alert("A imagem deve ter no máximo 10 MB.");
            inputFoto.value = "";
            return;
        }

        if (urlPreview) {
            URL.revokeObjectURL(urlPreview);
        }

        urlPreview = URL.createObjectURL(arquivo);

        imagem.onload = function () {
            container.hidden = false;
        };

        imagem.onerror = function () {
            alert("Não foi possível exibir a imagem.");
        };

        imagem.src = urlPreview;
        nome.textContent = arquivo.name;
        container.hidden = false;
    });

    // Trocar a foto.
    if (trocar) {
        trocar.addEventListener("click", function () {
            inputFoto.click();
        });
    }

    // Remover a foto.
    if (remover) {
        remover.addEventListener("click", function () {
            if (urlPreview) {
                URL.revokeObjectURL(urlPreview);
                urlPreview = null;
            }

            inputFoto.value = "";
            imagem.removeAttribute("src");
            nome.textContent = "";
            container.hidden = true;
        });
    }

    console.log("NotE-Help: sistema de fotos carregado.");
});