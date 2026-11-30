const perfisEmpresa = [null, null, null];
const seletorPerfil = document.getElementById("perfilEmpresa");
const botaoSalvarPerfil = document.getElementById("salvarPerfil");
const estadoPerfil = document.getElementById("estadoPerfil");
const botaoAbrirRascunho = document.getElementById("abrirRascunho");
const botaoSalvarRascunho = document.getElementById("salvarRascunho");
const estadoRascunho = document.getElementById("estadoRascunho");
const camposEmpresa = ["empresa_nome", "empresa_doc", "empresa_tel"];
const listaRascunhos = document.getElementById("listaRascunhos");
const seletorRascunho = document.getElementById("rascunhoEscolhido");
const estadoLista = document.getElementById("estadoListaRascunhos");
const confirmarApagar = document.getElementById("confirmarApagarRascunho");
const botaoUsar = document.getElementById("usarRascunho");
const botaoApagar = document.getElementById("apagarRascunho");
const botaoSimApagar = document.getElementById("simApagarRascunho");
const botaoNaoApagar = document.getElementById("naoApagarRascunho");
const confirmarNovo = document.getElementById("confirmarNovoOrcamento");
const estadoNovo = document.getElementById("estadoNovoOrcamento");
const botaoMinimizarEmpresa = document.getElementById("alternarDadosEmpresa");
const chaveRascunhoAtivo = "of-rascunho-ativo";
let rascunhos = [];
let salvandoRascunho = false;
let referenciaOrcamentoVazio;

function dadosDaEmpresa(){
    return {
        campos: Object.fromEntries(camposEmpresa.map(id => [id, document.getElementById(id).value])),
        logoBase64,
        usarLogo: logomarcaEmUso(),
        posicaoLogo,
        nomeLogo: document.getElementById("nomeArquivoLogo").textContent
    };
}

function preencherPerfilEmpresa(perfil){
    for(const id of camposEmpresa) document.getElementById(id).value = perfil.campos?.[id] || "";
    restaurarLogo(perfil);
}

function mostrarPerfis(indice = Number(seletorPerfil.value)){
    seletorPerfil.replaceChildren(...perfisEmpresa.map((perfil, i) => {
        const nome = perfil?.campos?.empresa_nome?.trim();
        return new Option(`Perfil ${i + 1}${nome ? " — " + nome : perfil ? " — salvo" : " — vazio"}`, i);
    }));
    seletorPerfil.value = perfisEmpresa[indice] !== undefined ? indice : 0;
}

function aplicarPerfil(indice){
    const perfil = perfisEmpresa[indice];
    perfilAplicado = perfil ? { indice } : null;
    preencherPerfilEmpresa(perfil || {});
    localStorage.setItem("of-perfil-empresa", indice);
    estadoPerfil.textContent = "";
    atualizarPreview();
}

function exibirCamposEmpresa(minimizado){
    document.getElementById("camposPerfilEmpresa").hidden = minimizado;
    botaoMinimizarEmpresa.textContent = minimizado ? "▾" : "▴";
    botaoMinimizarEmpresa.setAttribute("aria-expanded", String(!minimizado));
    botaoMinimizarEmpresa.setAttribute("aria-label", minimizado ? "Expandir dados da empresa" : "Minimizar dados da empresa");
}

botaoMinimizarEmpresa.onclick = () => {
    const minimizar = botaoMinimizarEmpresa.getAttribute("aria-expanded") === "true";
    localStorage.setItem("of-empresa-minimizada", minimizar);
    exibirCamposEmpresa(minimizar);
};

function dadosDoRascunho(){
    const { camposFixos, logoBase64, usarLogo, posicaoLogo, nomeLogo, perfilAplicado, ...dados } = capturarOrcamento();
    for(const id of camposEmpresa) delete camposFixos[id];
    return { ...dados, camposFixos };
}

function rascunhoAtual(){
    const id = sessionStorage.getItem(chaveRascunhoAtivo);
    const registro = rascunhos.find(item => item.id === id);
    return registro ? { id, revisao:registro.revisao } : null;
}

function associarRascunhoAoPedido(id, referencia){
    if(!id || !referencia) return;
    try {
        sessionStorage.setItem("of-rascunho-pedido-" + id, JSON.stringify(referencia));
    } catch {
        // O armazenamento local é opcional para o download.
    }
}

function rotuloRascunho(registro){
    const nome = registro.dados.camposFixos?.cliente_nome?.trim();
    const data = new Date(registro.salvoEm);
    const dia = data.toLocaleDateString("pt-BR");
    const hora = data.toLocaleTimeString("pt-BR", { hour:"2-digit", minute:"2-digit" });
    return `Rascunho${nome ? " de " + nome : ""} salvo em ${dia} às ${hora}`;
}

function atualizarListaRascunhos(){
    const selecionado = seletorRascunho.value || rascunhoAtual()?.id;
    seletorRascunho.replaceChildren(new Option("Selecione…", ""), ...[...rascunhos]
        .sort((a,b) => b.salvoEm - a.salvoEm)
        .map(registro => new Option(rotuloRascunho(registro), registro.id)));
    seletorRascunho.value = rascunhos.some(registro => registro.id === selecionado) ? selecionado : "";
    botaoAbrirRascunho.disabled = !rascunhos.length;
    cancelarExclusao();
}

function cancelarExclusao(){
    confirmarApagar.hidden = true;
    seletorRascunho.disabled = false;
    botaoUsar.disabled = botaoApagar.disabled = !seletorRascunho.value;
}

async function prepararDadosLocais(temOrcamentoRestaurado){
    if(!temOrcamentoRestaurado) referenciaOrcamentoVazio = JSON.stringify(dadosDoRascunho());
    try {
        const [registros, ...perfis] = await Promise.all([
            operarRascunhos(),
            ...perfisEmpresa.map((_, i) => lerDadoLocal("empresa-" + i))
        ]);
        rascunhos = registros;
        perfis.forEach((perfil, i) => { perfisEmpresa[i] = perfil || null; });
        mostrarPerfis(perfilAplicado?.indice ?? Number(localStorage.getItem("of-perfil-empresa")));
        if(!temOrcamentoRestaurado && perfisEmpresa[Number(seletorPerfil.value)]) aplicarPerfil(Number(seletorPerfil.value));
        limparOrcamentoAposDownload();
        exibirCamposEmpresa(localStorage.getItem("of-empresa-minimizada") === "true");
        atualizarListaRascunhos();
        seletorPerfil.disabled = false;
        botaoSalvarPerfil.disabled = false;
        botaoSalvarRascunho.disabled = false;
    } catch {
        estadoRascunho.textContent = "Este navegador não disponibilizou o armazenamento de rascunhos.";
        estadoPerfil.textContent = "Este navegador não disponibilizou o armazenamento de perfis.";
    }
}

seletorPerfil.onchange = () => aplicarPerfil(Number(seletorPerfil.value));

botaoSalvarPerfil.onclick = async () => {
    const indice = Number(seletorPerfil.value);
    const perfil = dadosDaEmpresa();
    if(!perfil.logoBase64 && !Object.values(perfil.campos).some(valor => valor.trim())){
        estadoPerfil.textContent = "Preencha os dados da empresa ou escolha uma logomarca para salvar.";
        return;
    }
    botaoSalvarPerfil.disabled = seletorPerfil.disabled = true;
    try {
        if(await lerDadoLocal("empresa-" + indice) && !confirm(`Substituir os dados do Perfil ${indice + 1}?`)) return;
        await gravarDadoLocal("empresa-" + indice, perfil);
        perfisEmpresa[indice] = perfil;
        perfilAplicado = { indice };
        localStorage.setItem("of-perfil-empresa", indice);
        mostrarPerfis(indice);
        localStorage.setItem("of-empresa-minimizada", "true");
        exibirCamposEmpresa(true);
        salvarNoStorage();
        estadoPerfil.textContent = `Perfil ${indice + 1} salvo.`;
    } catch {
        estadoPerfil.textContent = "Não foi possível salvar o perfil neste navegador.";
    } finally {
        botaoSalvarPerfil.disabled = seletorPerfil.disabled = false;
    }
};

async function salvarRascunho(estado){
    if(salvandoRascunho) return false;
    salvandoRascunho = true;
    botaoSalvarRascunho.disabled = true;
    try {
        const dados = dadosDoRascunho();
        const ativo = sessionStorage.getItem(chaveRascunhoAtivo);
        let registro;
        rascunhos = await operarRascunhos(registros => {
            const indice = registros.findIndex(item => item.id === ativo);
            if(indice === -1 && registros.length >= 10) {
                throw new Error("Você já tem 10 rascunhos. Apague um deles para salvar outro.");
            }
            const revisao = crypto.randomUUID();
            registro = { id:indice === -1 ? revisao : ativo, revisao, salvoEm:Date.now(), dados };
            if(indice === -1) registros.push(registro);
            else registros[indice] = registro;
        });
        sessionStorage.setItem(chaveRascunhoAtivo, registro.id);
        atualizarListaRascunhos();
        estadoRascunho.textContent = rotuloRascunho(registro) + ".";
        return true;
    } catch(erro) {
        estado.textContent = erro.message?.startsWith("Você já tem 10") ? erro.message : "Não foi possível salvar o rascunho neste navegador.";
        return false;
    } finally {
        salvandoRascunho = false;
        botaoSalvarRascunho.disabled = false;
    }
}

botaoSalvarRascunho.onclick = () => salvarRascunho(estadoRascunho);
botaoAbrirRascunho.onclick = async () => {
    try {
        rascunhos = await operarRascunhos();
        seletorRascunho.value = "";
        atualizarListaRascunhos();
        if(!rascunhos.length){
            estadoRascunho.textContent = "Nenhum rascunho salvo neste navegador.";
            return;
        }
        estadoLista.textContent = "";
        if(!listaRascunhos.open) listaRascunhos.showModal();
    } catch {
        estadoRascunho.textContent = "Não foi possível abrir a lista de rascunhos.";
    }
};

seletorRascunho.onchange = cancelarExclusao;
botaoUsar.onclick = () => {
    const registro = rascunhos.find(item => item.id === seletorRascunho.value);
    if(!registro) return;
    const empresa = dadosDaEmpresa();
    campoCupom.value = "";
    limparCupom();
    restaurarOrcamento({
        ...registro.dados,
        ...empresa,
        perfilAplicado,
        camposFixos:{ ...registro.dados.camposFixos, ...empresa.campos }
    });
    sessionStorage.setItem(chaveRascunhoAtivo, registro.id);
    estadoRascunho.textContent = rotuloRascunho(registro) + ".";
    listaRascunhos.close();
};

botaoApagar.onclick = () => {
    confirmarApagar.hidden = false;
    seletorRascunho.disabled = botaoUsar.disabled = botaoApagar.disabled = true;
    botaoNaoApagar.focus();
};
botaoNaoApagar.onclick = cancelarExclusao;
botaoSimApagar.onclick = async () => {
    const id = seletorRascunho.value;
    botaoSimApagar.disabled = botaoNaoApagar.disabled = true;
    try {
        rascunhos = await operarRascunhos(registros => {
            const indice = registros.findIndex(item => item.id === id);
            if(indice !== -1) registros.splice(indice, 1);
        });
        if(id === sessionStorage.getItem(chaveRascunhoAtivo)) iniciarOrcamentoVazio();
        seletorRascunho.value = "";
        atualizarListaRascunhos();
        estadoLista.textContent = estadoRascunho.textContent = "Rascunho apagado.";
        if(!rascunhos.length) listaRascunhos.close();
    } catch {
        estadoLista.textContent = "Não foi possível apagar o rascunho.";
    } finally {
        botaoSimApagar.disabled = botaoNaoApagar.disabled = false;
    }
};

function iniciarOrcamentoVazio(){
    sessionStorage.removeItem(chaveRascunhoAtivo);
    reiniciarOrcamento();
    referenciaOrcamentoVazio = JSON.stringify(dadosDoRascunho());
    estadoRascunho.textContent = "";
}

function limparOrcamentoAposDownload(){
    const id = sessionStorage.getItem("of-rascunho-apagado");
    if(!id) return;
    sessionStorage.removeItem("of-rascunho-apagado");
    if(id === sessionStorage.getItem(chaveRascunhoAtivo)) iniciarOrcamentoVazio();
}

function novoOrcamento(){
    if(!rascunhoAtual() && JSON.stringify(dadosDoRascunho()) === referenciaOrcamentoVazio){
        iniciarOrcamentoVazio();
        return;
    }
    estadoNovo.textContent = "";
    confirmarNovo.showModal();
}

document.getElementById("manterOrcamentoAtual").onclick = () => confirmarNovo.close();
document.getElementById("iniciarNovoSemSalvar").onclick = () => {
    if(salvandoRascunho) return;
    iniciarOrcamentoVazio();
    confirmarNovo.close();
};
document.getElementById("salvarEIniciarNovo").onclick = async () => {
    if(await salvarRascunho(estadoNovo)){
        iniciarOrcamentoVazio();
        confirmarNovo.close();
    }
};

window.addEventListener("pageshow", async evento => {
    if(!evento.persisted || document.body.classList.contains("editor-area")) return;
    try {
        rascunhos = await operarRascunhos();
        limparOrcamentoAposDownload();
        atualizarListaRascunhos();
    } catch {
        // A página continua editável se o armazenamento ficar indisponível.
    }
});
