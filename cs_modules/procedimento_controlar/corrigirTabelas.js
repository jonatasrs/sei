/* global __mconsole */
// eslint-disable-next-line no-unused-vars
function corrigirTabelas (BaseName) {
  /** inicialização do módulo */
  const mconsole = new __mconsole(BaseName + '.corrigirTabelas')

  /* Garante que a linha de títulos fique em um <thead> (necessário para incluir colunas e ordenar). */
  document.querySelectorAll('#tblProcessosDetalhado, #tblProcessosGerados, #tblProcessosRecebidos').forEach(function (tabela) {
    if (tabela.querySelector(':scope > thead > tr')) return // já possui cabeçalho

    const tbody = tabela.querySelector(':scope > tbody')
    const primeiraLinha = tbody && tbody.querySelector(':scope > tr')
    if (!primeiraLinha || !primeiraLinha.querySelector('th')) return // primeira linha não é de títulos

    const thead = document.createElement('thead')
    thead.appendChild(primeiraLinha)
    tabela.insertBefore(thead, tbody)
  })
  mconsole.log('concluído')
}
