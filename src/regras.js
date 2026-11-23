'use strict';
const { texto, inteiro, PROBLEMAS } = require('./seguranca');
const MAX_ITENS_LOTE = 25;
const MAX_FOTOS_LOTE = 6;
function validarItem(item) {
 if (!item || !inteiro(item.equipamentoId)) return 'Selecione um equipamento cadastrado.';
 if (!Array.isArray(item.problemas) || item.problemas.length===0 || item.problemas.length>7 || new Set(item.problemas).size!==item.problemas.length || item.problemas.some(p=>!PROBLEMAS.includes(p))) return 'Selecione ao menos um problema válido em cada notebook.';
 if (!['baixa','media','alta'].includes(item.gravidade)) return 'Informe a gravidade de todos os notebooks.';
 if (!texto(item.descricao,3000) || item.descricao.trim().length<10) return 'A descrição de cada notebook deve ter ao menos 10 caracteres.';
 if (item.problemas.includes('outros') && (!texto(item.outrosDescricao,1000) || item.outrosDescricao.trim().length<10)) return 'Descreva o problema adicional de cada notebook.';
 if (item.foto && typeof item.foto!=='string') return 'Imagem inválida.';
 return null;
}
function validarLote(b) {
 if (!b || !['mesmo','diferentes'].includes(b.modo) || !Array.isArray(b.itens) || b.itens.length<1 || b.itens.length>MAX_ITENS_LOTE) return `Escolha de 1 a ${MAX_ITENS_LOTE} notebooks e o tipo de diagnóstico.`;
 if (new Set(b.itens.map(x=>inteiro(x?.equipamentoId))).size!==b.itens.length) return 'O mesmo notebook foi selecionado mais de uma vez.';
 for (const item of b.itens) {const erro=validarItem(item);if(erro)return erro;}
 if (b.modo==='mesmo') {
  if (b.itens.some(x=>x.foto)) return 'Use a foto compartilhada para o mesmo defeito.';
  const base=JSON.stringify([b.itens[0].problemas.slice().sort(),b.itens[0].gravidade,b.itens[0].descricao,b.itens[0].outrosDescricao||'']);
  if (b.itens.some(x=>JSON.stringify([x.problemas.slice().sort(),x.gravidade,x.descricao,x.outrosDescricao||''])!==base))return 'No modo de mesmo problema, os dados devem ser iguais para todos os equipamentos.';
 } else if (b.foto) return 'A foto compartilhada só é válida para problemas iguais.';
 if (b.foto && typeof b.foto!=='string') return 'Imagem compartilhada inválida.';
 if (b.itens.filter(x=>x.foto).length>MAX_FOTOS_LOTE) return `Limite de ${MAX_FOTOS_LOTE} fotos por envio.`;
 return null;
}
function capacidadeValida(valor) {return valor===null || valor===undefined || valor==='' || Number.isInteger(Number(valor)) && Number(valor)>0 && Number(valor)<=200;}
function calcularRetirada(equipamentos) {
 if (!Array.isArray(equipamentos)||!equipamentos.length) return {erro:'Este carrinho ainda não possui notebooks.'};
 if (equipamentos.some(x=>x.status==='em_uso')) return {erro:'Um notebook do carrinho já está em uso. Regularize o uso anterior.'};
 const disponiveis=equipamentos.filter(x=>x.status==='disponivel');
 if (!disponiveis.length) return {erro:'Nenhum notebook deste carrinho está disponível para uso.'};
 return {disponiveis,indisponiveis:equipamentos.filter(x=>x.status!=='disponivel'),total:equipamentos.length};
}
module.exports={validarItem,validarLote,calcularRetirada,capacidadeValida,MAX_ITENS_LOTE};
