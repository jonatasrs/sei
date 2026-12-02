/* global ModuleInit, corrigirTabelas, incluirCalculoPrazos, marcarCorProcesso,
FiltraPorAtribuicao, carregaInformacaoBlocos, PesquisarInformacoes, ListaPorEspecificacao,
mostrarEspecificacao, selecionarMultiplosProcessos, pontoControleCores,
confirmarAntesConcluir */
const BaseName = 'procedimento_controlar'

ModuleInit(BaseName).then((options) => {
  /* Cada funcionalidade roda isolada: um erro em uma não desativa as demais. */
  const executar = (nome, fn) => {
    try {
      fn()
    } catch (e) {
      console.error(`[SEI++] ${BaseName}.${nome}: ${e.message}`)
    }
  }

  executar('corrigirTabelas', () => corrigirTabelas(BaseName))
  options.CheckTypes.forEach(function (element) {
    executar(element, () => executarFuncionalidade(element))
  })

  executar('selecionarMultiplosProcessos', () => selecionarMultiplosProcessos(BaseName))
  executar('confirmarAntesConcluir', () => confirmarAntesConcluir(BaseName))
}).catch(e => console.log(e.message))

function executarFuncionalidade (element) {
  switch (element) {
    case 'prazo':
    case 'qtddias':
      incluirCalculoPrazos(BaseName, element)
      break
    case 'marcarcorprocesso':
      marcarCorProcesso(BaseName)
      break
    case 'filtraporatribuicao':
      FiltraPorAtribuicao(BaseName)
      break
    case 'carregainformacaoblocos':
      carregaInformacaoBlocos(BaseName)
      break
    case 'pesquisarinformacoes':
      PesquisarInformacoes(BaseName)
      break
    case 'especificacaoresumida':
      ListaPorEspecificacao(BaseName)
      break
    case 'especificacao':
      mostrarEspecificacao(BaseName)
      break
    case 'ponto_controle_cores':
      pontoControleCores(BaseName)
      break
    default:
      break
  }
}
