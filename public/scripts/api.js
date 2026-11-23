// Biblioteca simples para as páginas do sistema.
window.formatarData = function(iso) {
  if (!iso) return '—';
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? '—' : data.toLocaleString('pt-BR', {dateStyle:'short',timeStyle:'short'});
};
window.api = async function api(caminho, opcoes = {}) {
  let resposta;
  try {
    resposta = await fetch(caminho, { credentials: 'same-origin', ...opcoes,
      headers: { ...(opcoes.body instanceof FormData ? {} : (opcoes.body ? {'Content-Type':'application/json'} : {})), ...opcoes.headers }
    });
  } catch { throw new Error('Não foi possível se conectar ao servidor.'); }
  const dados = await resposta.json().catch(() => ({}));
  if (resposta.status === 401 && !['/api/login','/api/me'].includes(caminho)) { window.location.replace('/inicio.html'); throw new Error('Sua sessão expirou.'); }
  if (!resposta.ok) throw new Error(dados.erro || `O servidor retornou ${resposta.status}.`);
  return dados;
};
window.sair = async function sair() { try { await window.api('/api/logout', { method: 'POST' }); } finally { window.location.replace('/inicio.html'); } };
