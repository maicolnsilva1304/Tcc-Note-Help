const tabela = document.getElementById("tabela-corpo");

function obterClasseStatus(status) {
    if (!status) return "pendente";
    
    const statusLimpo = status.toLowerCase().trim();

    if (statusLimpo.includes("disponivel") || statusLimpo.includes("disponível")) return "disponivel";
    if (statusLimpo.includes("uso")) return "em-uso";
    if (statusLimpo.includes("manutencao") || statusLimpo.includes("manutenção")) return "manutencao";
    if (statusLimpo.includes("indisponivel") || statusLimpo.includes("indisponível")) return "indisponivel";
    
    return "pendente"; 
}

async function carregarEquipamentos() {
    try {
        const resposta = await fetch("/api/equipamentos");
        
        if (!resposta.ok) {
            throw new Error(`Erro no servidor: ${resposta.status}`);
        }

        const equipamentos = await resposta.json();
        
        tabela.innerHTML = ""; 


        if (equipamentos.length === 0) {
            tabela.innerHTML = `<tr><td colspan="6" style="text-align:center;">Nenhum equipamento encontrado.</td></tr>`;
            return;
        }
        
        equipamentos.forEach(equipamento => {
            const linha = document.createElement("tr");
            

            const classeStatus = obterClasseStatus(equipamento.status);
            const textoStatus = equipamento.status || 'Pendente';
            
            linha.innerHTML = `
                <td>${equipamento.id_equipamento || equipamento.id || '-'}</td>
                <td>${equipamento.sala || 'Não informada'}</td>
                <td><span class="status-badge ${classeStatus}">${textoStatus}</span></td>
                <td>${equipamento.entrada || '-'}</td>
                <td>${equipamento.responsavel || '-'}</td>
                <td>${equipamento.saida || '-'}</td>
            `;
                               
            tabela.appendChild(linha);
        });
    } catch (erro) {
        console.error("Erro ao carregar dados no Front-end:", erro);
        tabela.innerHTML = `<tr><td colspan="6" style="text-align:center; color:red;">Falha ao carregar dados do servidor.</td></tr>`;
    }
}

document.addEventListener("DOMContentLoaded", carregarEquipamentos);
