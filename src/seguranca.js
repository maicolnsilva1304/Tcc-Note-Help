'use strict';
const { randomBytes, scryptSync, timingSafeEqual, createHash } = require('node:crypto');
function hashSenha(senha) {
  if (typeof senha !== 'string' || senha.length < 10 || senha.length > 128) throw new Error('A senha deve conter entre 10 e 128 caracteres.');
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(senha, salt, 64).toString('hex')}`;
}
const DUMMY = hashSenha('senha_somente_para_temporizacao');
function verificarSenha(senha, armazenada) {
  const partes = (typeof armazenada === 'string' ? armazenada : DUMMY).split('$');
  if (partes.length !== 3 || partes[0] !== 'scrypt') return false;
  try {
    const original = Buffer.from(partes[2], 'hex');
    const calculado = scryptSync(String(senha || ''), partes[1], original.length);
    return original.length === 64 && timingSafeEqual(original, calculado);
  } catch { return false; }
}
function gerarToken() { return randomBytes(32).toString('hex'); }
function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
function texto(valor, max = 160) { return typeof valor === 'string' && valor.trim().length > 0 && valor.trim().length <= max ? valor.trim() : null; }
function inteiro(valor) { const n = Number(valor); return Number.isSafeInteger(n) && n > 0 ? n : null; }
const PROBLEMAS = ['tela','bateria','teclado','fonte','dobradica','lentidao','outros'];
function validarChamado(body) {
  const codigo = texto(body.codigo,60), serie = texto(body.serie,120), descricao = texto(body.descricao,3000);
  const modeloId = inteiro(body.modeloId);
  const problemas = body.problemas;
  if (!codigo || !serie || !modeloId || !descricao || descricao.length < 10 || !['baixa','media','alta'].includes(body.gravidade) || !Array.isArray(problemas) || problemas.length < 1 || problemas.length > 7 || new Set(problemas).size !== problemas.length || problemas.some(p => !PROBLEMAS.includes(p))) return 'Confira os campos do chamado.';
  if (problemas.includes('outros') && (!texto(body.outrosDescricao,1000) || texto(body.outrosDescricao,1000).length < 10)) return 'Descreva o problema adicional.';
  return null;
}
module.exports = { hashSenha, verificarSenha, gerarToken, hashToken, texto, inteiro, PROBLEMAS, validarChamado };
