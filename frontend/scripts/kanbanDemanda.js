/*
 * Autor: Diego Prandi Silva
 * Arquivo: kanbanDemanda.js
 * Descrição: Lógica da tela do quadro de demandas (Kanban). Carrega as demandas
 * da API, monta uma coluna por status com os cards, aplica a busca e os filtros
 * (projeto, prioridade, tipo e "Minhas demandas") e altera o status de uma
 * demanda direto pelo card.
 *
 * Alterações de Guilherme Henrique Lopes Zambuzi: uso das rotas /demandas/kanban
 * (listagem e alteração de status) e exibição dos dias úteis em aberto no card.
 */

const API_URL = 'http://localhost:3000';

// status utilizados no banco de dados
const STATUS_DEMANDAS = ['Aberta', 'Em andamento', 'Em revisão', 'Concluída', 'Cancelada'];

// armazena as demandas carregadas
let todasDemandas = [];

// identifica as colunas e seus contadores
const colunasKanban = {
    Aberta: {
        lista: 'listaAberta',
        contador: 'contadorAberta',
    },
    'Em andamento': {
        lista: 'listaAndamento',
        contador: 'contadorAndamento',
    },
    'Em revisão': {
        lista: 'listaRevisao',
        contador: 'contadorRevisao',
    },
    Concluída: {
        lista: 'listaConcluida',
        contador: 'contadorConcluida',
    },
    Cancelada: {
        lista: 'listaCancelada',
        contador: 'contadorCancelada',
    },
};

// deixa os textos em minusculo para facilitar a comparacao
function normalizarTexto(texto) {
    return String(texto || '')
        .trim()
        .toLowerCase();
}

// formata a data para o padrao brasileiro
function formatarData(data) {
    if (!data) {
        return 'Sem prazo';
    }

    const partes = String(data).split('-');

    if (partes.length !== 3) {
        return data;
    }

    return partes[2] + '/' + partes[1] + '/' + partes[0];
}

// carrega as demandas da API
async function carregarDemandas() {
    const mensagemErro = document.querySelector('#mensagem-erro');

    try {
        if (mensagemErro) {
            mensagemErro.hidden = true;
        }

        const limite = 100;
        let pagina = 1;
        let total = 0;

        todasDemandas = [];

        const filtroAtribuicao = document.querySelector('#filtroAtribuicao').value;

        // busca todas as paginas de demandas
        do {
            const parametros = new URLSearchParams({
                pagina: pagina,
                limite: limite,
                minhas: filtroAtribuicao,
            });

            const resposta = await fetch(`${API_URL}/demandas/kanban?${parametros.toString()}`, {
                method: 'GET',
                credentials: 'include',
            });

            if (!resposta.ok) {
                throw new Error('Nao foi possivel carregar as demandas');
            }

            const dados = await resposta.json();

            todasDemandas = todasDemandas.concat(dados.demandas);
            if (dados.demandas.length === 0) {
                break;
            }
            total = Number(dados.total);

            pagina++;
        } while (todasDemandas.length < total);

        preencherFiltroProjetos();
        aplicarFiltros();
    } catch (erro) {
        console.error('Erro ao carregar demandas:', erro);

        if (mensagemErro) {
            mensagemErro.textContent = 'Nao foi possivel carregar as demandas. Tente novamente.';
            mensagemErro.hidden = false;
        }
    }
}

// preenche o filtro com os projetos existentes
function preencherFiltroProjetos() {
    const filtroProjeto = document.querySelector('#filtroProjeto');

    if (!filtroProjeto) {
        return;
    }

    filtroProjeto.innerHTML = '<option value="todos">Todos os projetos</option>';

    const projetos = [];

    // identifica os projetos sem repetir nomes
    todasDemandas.forEach(function (demanda) {
        if (demanda.projeto && !projetos.includes(demanda.projeto)) {
            projetos.push(demanda.projeto);
        }
    });

    projetos.sort();

    projetos.forEach(function (projeto) {
        const opcao = document.createElement('option');

        opcao.value = projeto;
        opcao.textContent = projeto;

        filtroProjeto.appendChild(opcao);
    });
}

// aplica os filtros selecionados
function aplicarFiltros() {
    const busca = normalizarTexto(document.querySelector('#buscaDemanda').value);
    const projeto = normalizarTexto(document.querySelector('#filtroProjeto').value);
    const prioridade = normalizarTexto(document.querySelector('#filtroPrioridade').value);
    const tipo = normalizarTexto(document.querySelector('#filtroTipo').value);

    const demandasFiltradas = todasDemandas.filter(function (demanda) {
        const textoBusca = (
            demanda.id +
            ' ' +
            demanda.titulo +
            ' ' +
            demanda.descricao +
            ' ' +
            demanda.projeto +
            ' ' +
            demanda.responsavel
        ).toLowerCase();

        const correspondeBusca = textoBusca.includes(busca) || busca === '';

        const correspondeProjeto =
            projeto === 'todos' || normalizarTexto(demanda.projeto) === projeto;

        const correspondePrioridade =
            prioridade === 'todas' || normalizarTexto(demanda.prioridade) === prioridade;

        const correspondeTipo = tipo === 'todos' || normalizarTexto(demanda.tipo) === tipo;

        return correspondeBusca && correspondeProjeto && correspondePrioridade && correspondeTipo;
    });

    renderizarDemandas(demandasFiltradas);
}

// cria um elemento HTML
function criarElemento(tag, classe, texto) {
    const elemento = document.createElement(tag);

    if (classe) {
        elemento.className = classe;
    }

    if (texto !== undefined && texto !== null) {
        elemento.textContent = texto;
    }

    return elemento;
}

// cria o card de cada demanda
function criarCard(demanda) {
    const card = criarElemento('div', 'card-demanda');

    // permite clicar no card para abrir os detalhes da demanda
    card.style.cursor = 'pointer';

    card.addEventListener('click', function () {
        window.location.href = `detalhesDemanda.html?id=${demanda.id}`;
    });

    // parte superior do card
    const topo = criarElemento('div', 'card-topo');

        topo.appendChild(criarElemento('span', 'card-id', '#' + demanda.id));

    // etiqueta de prioridade com a cor correspondente
    const classesPrioridade = {
        'crítica': 'prioridade-critica',
        'critica': 'prioridade-critica',
        'alta': 'prioridade-alta',
        'média': 'prioridade-media',
        'media': 'prioridade-media',
        'baixa': 'prioridade-baixa',
    };

    const tagPrioridade = criarElemento('span', 'tag tag-prioridade', demanda.prioridade || 'Sem prioridade');
    const classePrioridade = classesPrioridade[normalizarTexto(demanda.prioridade)];

    if (classePrioridade) {
        tagPrioridade.classList.add(classePrioridade);
    }

    topo.appendChild(tagPrioridade);

    card.appendChild(topo);

    // titulo
    card.appendChild(criarElemento('h3', 'card-titulo', demanda.titulo));

    // descricao
    if (demanda.descricao) {
        card.appendChild(criarElemento('p', 'card-descricao', demanda.descricao));
    }

    // projeto
    card.appendChild(criarElemento('div', 'card-projeto', demanda.projeto || 'Sem projeto'));

    // tags de tipo
    const tags = criarElemento('div', 'card-tags');
    const tagTipo = criarElemento('span', 'tag', demanda.tipo || 'Sem tipo');

    // define uma cor para cada tipo de demanda
    const classesTipo = {
        Tarefa: 'tag-tarefa',
        Defeito: 'tag-defeito',
        Melhoria: 'tag-melhoria',
        Documentação: 'tag-documentacao',
    };

    if (classesTipo[demanda.tipo]) {
        tagTipo.classList.add(classesTipo[demanda.tipo]);
    }

    tags.appendChild(tagTipo);
    card.appendChild(tags);

    // responsavel e prazo
    const rodape = criarElemento('div', 'card-rodape');
    const responsavel = criarElemento('div', 'card-responsavel');

    responsavel.appendChild(criarElemento('span', '', demanda.responsavel || 'Nao atribuido'));

    rodape.appendChild(responsavel);

    rodape.appendChild(criarElemento('span', 'card-prazo', formatarData(demanda.prazoFinalizacao)));

        // Dias úteis que faltam até o prazo: não aparece em demandas encerradas nem sem prazo
    const encerrada = ['concluída', 'cancelada'].includes(normalizarTexto(demanda.status));
    const temContador = demanda.diasUteisRestantes !== null && demanda.diasUteisRestantes !== undefined;

    if (!encerrada && temContador) {
        const dias = Number(demanda.diasUteisRestantes);
        let classeDias = 'card-dias';
        let textoDias;

        if (dias < 0) {
            const atraso = Math.abs(dias);
            classeDias += ' card-dias-alerta';
            textoDias = atraso === 1 ? '1 dia útil em atraso' : atraso + ' dias úteis em atraso';
        } else if (dias === 0) {
            classeDias += ' card-dias-atencao';
            textoDias = 'Vence hoje';
        } else {
            if (dias <= 2) {
                classeDias += ' card-dias-atencao';
            }
            textoDias = dias === 1 ? 'Falta 1 dia útil' : 'Faltam ' + dias + ' dias úteis';
        }

        const spanDias = criarElemento('span', classeDias, textoDias);
        spanDias.title = 'Dias úteis até o prazo de finalização (sem fins de semana e feriados)';
        rodape.appendChild(spanDias);
    }

    card.appendChild(rodape);

    // seletor para alterar o status
    const areaStatus = criarElemento('div', 'card-status');
    const seletorStatus = document.createElement('select');

    seletorStatus.className = 'seletor-status';
    seletorStatus.setAttribute('aria-label', 'Alterar status da demanda');

    STATUS_DEMANDAS.forEach(function (status) {
        const opcao = document.createElement('option');

        opcao.value = status;
        opcao.textContent = status;

        if (status === demanda.status) {
            opcao.selected = true;
        }

        seletorStatus.appendChild(opcao);
    });

    seletorStatus.addEventListener('click', function (evento) {
        evento.stopPropagation();
    });

    seletorStatus.addEventListener('change', function (evento) {
        evento.stopPropagation();
        alterarStatus(demanda.id, seletorStatus.value);
    });

    areaStatus.appendChild(seletorStatus);
    card.appendChild(areaStatus);

    return card;
}

// distribui os cards nas colunas do kanban
function renderizarDemandas(demandas) {
    let total = 0;

    // limpa as colunas e zera os contadores
    Object.values(colunasKanban).forEach(function (coluna) {
        const lista = document.getElementById(coluna.lista);
        const contador = document.getElementById(coluna.contador);

        if (lista) {
            lista.innerHTML = '';
        }

        if (contador) {
            contador.textContent = '0';
        }
    });

    // coloca cada demanda na coluna do seu status
    demandas.forEach(function (demanda) {
        const coluna = colunasKanban[demanda.status];

        if (!coluna) {
            console.warn('Status nao reconhecido:', demanda.status);
            return;
        }

        const lista = document.getElementById(coluna.lista);
        const contador = document.getElementById(coluna.contador);

        if (lista) {
            lista.appendChild(criarCard(demanda));
        }

        if (contador) {
            contador.textContent = Number(contador.textContent) + 1;
        }

        total++;
    });

    // atualiza o total de demandas
    const totalElemento = document.querySelector('#totalDemandas');

    if (totalElemento) {
        totalElemento.textContent = total;
    }

    // mostra uma mensagem quando nao existem resultados
    const semResultados = document.querySelector('#sem-resultados');

    if (semResultados) {
        semResultados.hidden = total > 0;
    }
}

// altera o status da demanda no banco de dados
async function alterarStatus(id, novoStatus) {
    try {
        const resposta = await fetch(`${API_URL}/demandas/kanban/${id}/status`, {
            method: 'PATCH',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                status: novoStatus,
            }),
        });

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.mensagem || 'Nao foi possivel alterar o status');
        }

        // atualiza o status na lista local
        const demanda = todasDemandas.find(function (item) {
            return Number(item.id) === Number(id);
        });

        if (demanda) {
            demanda.status = dados.demanda.status;
            demanda.diasUteisAberto = dados.demanda.diasUteisAberto;
        }

        // atualiza as colunas
        aplicarFiltros();
    } catch (erro) {
        console.error('Erro ao alterar status:', erro);

        alert(erro.message);

        // atualiza a tela para restaurar o status anterior
        aplicarFiltros();
    }
}

// configura os filtros
function configurarFiltros() {
    document.querySelector('#buscaDemanda').addEventListener('input', aplicarFiltros);
    document.querySelector('#filtroProjeto').addEventListener('change', aplicarFiltros);
    document.querySelector('#filtroPrioridade').addEventListener('change', aplicarFiltros);
    document.querySelector('#filtroTipo').addEventListener('change', aplicarFiltros);
    document.querySelector('#filtroAtribuicao').addEventListener('change', carregarDemandas);
}

// inicia o kanban
function iniciarKanban() {
    configurarFiltros();
    carregarDemandas();
}

// aguarda o HTML carregar antes de iniciar o kanban
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarKanban);
} else {
    iniciarKanban();
}
