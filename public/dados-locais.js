let bancoDadosLocais;

function abrirBancoDadosLocais(){
    if(!bancoDadosLocais){
        bancoDadosLocais = new Promise((resolve, reject) => {
            const pedido = indexedDB.open("orcamento-facil", 1);
            pedido.onupgradeneeded = () => pedido.result.createObjectStore("dados");
            pedido.onsuccess = () => resolve(pedido.result);
            pedido.onerror = () => reject(pedido.error);
            pedido.onblocked = () => reject(new Error("Armazenamento ocupado por outra aba."));
        }).catch(erro => {
            bancoDadosLocais = undefined;
            throw erro;
        });
    }
    return bancoDadosLocais;
}

async function operarDadosLocais(modo, iniciar){
    const banco = await abrirBancoDadosLocais();
    return new Promise((resolve, reject) => {
        const transacao = banco.transaction("dados", modo);
        const pedido = iniciar(transacao.objectStore("dados"));
        transacao.oncomplete = () => resolve(pedido.result);
        transacao.onabort = () => reject(transacao.error);
    });
}

function lerDadoLocal(chave){
    return operarDadosLocais("readonly", dados => dados.get(chave));
}

function gravarDadoLocal(chave, valor){
    return operarDadosLocais("readwrite", dados => dados.put(valor, chave));
}

async function operarRascunhos(alterar = () => {}){
    const banco = await abrirBancoDadosLocais();
    return new Promise((resolve, reject) => {
        const transacao = banco.transaction("dados", "readwrite");
        const dados = transacao.objectStore("dados");
        const lista = dados.get("rascunhos");
        const legado = dados.get("rascunho");
        let resultado;
        let falha;
        legado.onsuccess = () => {
            try {
                const registros = lista.result || [];
                if(!lista.result && legado.result){
                    const { logoBase64, usarLogo, posicaoLogo, nomeLogo, perfilAplicado, ...dadosLegados } = legado.result.dados;
                    for(const campo of ["empresa_nome", "empresa_doc", "empresa_tel"]) delete dadosLegados.camposFixos?.[campo];
                    registros.push({ id:"legado", revisao:"legado", salvoEm:legado.result.salvoEm, dados:dadosLegados });
                }
                resultado = alterar(registros) ?? registros;
                dados.put(registros, "rascunhos");
                if(legado.result) dados.delete("rascunho");
            } catch(erro) {
                falha = erro;
                transacao.abort();
            }
        };
        transacao.oncomplete = () => resolve(resultado);
        transacao.onabort = () => reject(falha || transacao.error);
    });
}
