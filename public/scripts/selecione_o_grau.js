<<<<<<< HEAD
'use strict';
document.addEventListener('DOMContentLoaded',()=>{
 const rascunho=JSON.parse(sessionStorage.getItem('notehelp_rascunho')||'null');
 if(!rascunho?.equipamentos?.length||!rascunho?.diagnosticos){location.replace('/abertura_de_chamado.html');return;}
 const form=document.getElementById('formulario-ocorrencia');
 const foto=document.getElementById('foto-defeito'),areaFoto=document.getElementById('preview-foto-container');
 const preview=document.getElementById('preview-foto'),nome=document.getElementById('nome-foto');
 const comuns=document.getElementById('gravidade-comum'),individuais=document.getElementById('gravidades-individuais');
 const compartilhado=rascunho.modo==='mesmo';
 comuns.hidden=!compartilhado;individuais.hidden=compartilhado;
 document.getElementById('resumo-gravidade').textContent=`${rascunho.equipamentos.length} notebook(s) · ${compartilhado?'mesmo problema e descrição':'descrições individuais por equipamento'}`;
 for(const radio of comuns.querySelectorAll('input[name="gravidade"]'))radio.required=compartilhado;
 document.getElementById('txt-ocorrido').required=compartilhado;
 let previewUrl=null;
 document.getElementById('btn-camera').addEventListener('click',()=>foto.click());
 foto.addEventListener('change',()=>{
  const arquivo=foto.files[0];if(!arquivo)return;
  if(!validarFoto(arquivo)){foto.value='';return;}
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=URL.createObjectURL(arquivo);preview.src=previewUrl;nome.textContent=arquivo.name;areaFoto.hidden=false;
 });
 document.getElementById('trocar-foto').addEventListener('click',()=>foto.click());
 document.getElementById('remover-foto').addEventListener('click',()=>{
  if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;foto.value='';preview.removeAttribute('src');areaFoto.hidden=true;
 });
 function validarFoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3*1024*1024){alert('Selecione JPG, PNG ou WEBP com até 3 MB.');return false;}
  return true;
 }
 function lerArquivo(arq){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('Não foi possível ler a foto.'));r.readAsDataURL(arq);});}
 function camposIndividuais(e){
  const field=document.createElement('fieldset');field.className='cartao-formulario';field.dataset.id=e.id;
  const legend=document.createElement('legend');legend.textContent=`Notebook ${e.codigo}`;field.append(legend);
  const grade=document.createElement('div');grade.className='gravidade-grid';
  for(const [value,nome,explicacao,cor] of [['baixa','Baixa','Não afeta muito','verde'],['media','Média','Afeta um pouco','amarelo'],['alta','Alta','Afeta muito','vermelho']]){
   const label=document.createElement('label');label.className='grau-box';
   const radio=document.createElement('input');radio.type='radio';radio.name='gravidade-'+e.id;radio.value=value;radio.required=true;
   const circle=document.createElement('span');circle.className='status-circulo '+cor;
   const texto=document.createElement('div');texto.className='grau-textos';
   const titulo=document.createElement('span');titulo.className='grau-titulo';titulo.textContent=nome;
   const subtitulo=document.createElement('span');subtitulo.className='grau-subtitulo';subtitulo.textContent=explicacao;
   texto.append(titulo,subtitulo);label.append(radio,circle,texto);grade.append(label);
  }
  field.append(grade);
  const label=document.createElement('label');label.textContent='Descreva o ocorrido:';label.htmlFor='descricao-'+e.id;
  const textarea=document.createElement('textarea');textarea.id='descricao-'+e.id;textarea.className='campo-individual';textarea.required=true;textarea.minLength=10;textarea.maxLength=3000;textarea.placeholder='Descreva o defeito específico deste notebook...';
  const labelFoto=document.createElement('label');labelFoto.textContent='Foto opcional (até 3 MB):';labelFoto.htmlFor='foto-'+e.id;
  const inputFoto=document.createElement('input');inputFoto.id='foto-'+e.id;inputFoto.type='file';inputFoto.accept='image/png,image/jpeg,image/webp';
  field.append(label,textarea,labelFoto,inputFoto);return field;
 }
 if(!compartilhado)rascunho.equipamentos.forEach(e=>individuais.append(camposIndividuais(e)));
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!form.reportValidity())return;
  const aviso=document.getElementById('aviso-chamado'),botao=form.querySelector('button[type="submit"]');aviso.textContent='';botao.disabled=true;
  try{
   const itens=[];let totalFotos=0,numeroFotos=0;
   for(const e of rascunho.equipamentos){
    const item={equipamentoId:e.id,...rascunho.diagnosticos[e.id]};
    if(compartilhado){item.gravidade=form.elements.gravidade.value;item.descricao=document.getElementById('txt-ocorrido').value.trim();}
    else{
     const field=[...individuais.children].find(c=>Number(c.dataset.id)===Number(e.id));
     item.gravidade=field.querySelector('input[type="radio"]:checked')?.value;
     item.descricao=field.querySelector('textarea').value.trim();
     const arq=field.querySelector('input[type="file"]').files[0];
     if(arq){if(!validarFoto(arq))throw new Error('Foto inválida para o notebook '+e.codigo);numeroFotos++;totalFotos+=arq.size;item.foto=await lerArquivo(arq);}
    }
    if(item.descricao.length<10)throw new Error(`Descreva o problema do notebook ${e.codigo} (mínimo de 10 caracteres).`);
    itens.push(item);
   }
   if(numeroFotos>6||totalFotos>10*1024*1024)throw new Error('Em um lote, anexe no máximo 6 fotos e 10 MB no total. Divida o envio em dois lotes se necessário.');
   const corpo={modo:rascunho.modo,itens};
   if(compartilhado&&foto.files[0])corpo.foto=await lerArquivo(foto.files[0]);
   const resposta=await api('/api/chamados/lote',{method:'POST',body:JSON.stringify(corpo)});
   sessionStorage.removeItem('notehelp_rascunho');
   sessionStorage.setItem('notehelp_ultimo_chamado',JSON.stringify({loteId:resposta.loteId,chamados:resposta.chamados}));
   location.replace('/final.html');
  }catch(e){aviso.textContent=e.message;botao.disabled=false;}
 });
});
=======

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
>>>>>>> 08de1857720885df90f6176afb3680454fa6c532
