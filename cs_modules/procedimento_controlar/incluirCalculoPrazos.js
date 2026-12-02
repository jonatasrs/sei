/* global __mconsole, SavedOptions */
// eslint-disable-next-line no-unused-vars
function incluirCalculoPrazos (BaseName, TipoDeCalculo) {
  /** inicialização do módulo */
  const mconsole = new __mconsole(BaseName + '.incluirCalculoPrazos')

  IncluirColunaTabela('#tblProcessosDetalhado', TipoDeCalculo)
  IncluirColunaTabela('#tblProcessosGerados', TipoDeCalculo)
  IncluirColunaTabela('#tblProcessosRecebidos', TipoDeCalculo)

  function IncluirColunaTabela (IdTabela, TipoDeCalculo) {
    const table = document.querySelector(IdTabela)

    mconsole.log(`IncluirColunaTabela: ${IdTabela} - ${TipoDeCalculo}`)
    if (table) {
      /* Inclui o cabeçalho na tabela */
      const theadRow = table.querySelector('thead > tr')
      if (theadRow) {
        const th = document.createElement('th')
        th.className = 'infraTh'
        theadRow.appendChild(th)
        criarCabecalhoOrdenavel(table, th, (TipoDeCalculo === 'qtddias') ? 'Dias' : 'Prazo', TipoDeCalculo)
        mconsole.log(`Cabeçalho adicionado: ${th.textContent}`)
      }

      /* Inclui os itens na tabela */
      const rows = table.querySelectorAll('tbody > tr')
      rows.forEach(function (row) {
        const td = document.createElement('td')
        td.setAttribute('valign', 'top')
        td.setAttribute('align', 'center')
        td.textContent = Calcular(row, TipoDeCalculo)
        td.dataset.seippValor = td.textContent
        td.dataset.seippTipo = TipoDeCalculo
        row.appendChild(td)
        FormatarTabela(row, td.textContent, TipoDeCalculo)
      })
    }
  }

  /** * Calcula o numero de dias com base no texto do marcador */
  function Calcular (item, TipoDeCalculo) {
    const msecPerDay = 1000 * 60 * 60 * 24
    const marcadores = item.querySelectorAll("a[href*='acao=andamento_marcador_gerenciar']")
    for (const marcador of marcadores) {
      const texto = textoDoMarcador(marcador)
      if (!texto) continue

      const hoje = new Date() // Pega a data atual
      const hojeMsec = hoje.getTime()

      /* Aceita "Até 10/12/2026", "ATE: 10/12/26", "até 1/2/2026 - texto" etc. */
      const regex = TipoDeCalculo === 'prazo'
        ? /^\s*at[eé]\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/i
        : /^\s*(\d{1,2}\/\d{1,2}\/\d{2,4})/
      const match = texto.match(regex)
      if (!match) continue
      const str = normalizarData(match[1])

      if (isValidDate(str)) {
        const arrDate = str.split('/')
        const datei = new Date(arrDate[2], arrDate[1] - 1, arrDate[0]) // yyyy,m,y (m-> 0-11)
        mconsole.log(`Data calculada: ${datei.toLocaleDateString()}`)
        let days
        if (TipoDeCalculo === 'qtddias') {
          const interval = hojeMsec - datei.getTime()
          days = Math.floor(interval / msecPerDay)
        } else if (TipoDeCalculo === 'prazo') {
          const interval = datei.getTime() - hojeMsec
          days = Math.floor(interval / msecPerDay) + 1
        }
        return days
      }
    }
    return ''
  }

  /* Formata a tabela pelos valores */
  function FormatarTabela (Linha, Valor, TipoDeCalculo) {
    if (Valor === '') return
    if (TipoDeCalculo === 'qtddias') {
      if (Valor > SavedOptions.ConfDias.Alerta && Valor <= SavedOptions.ConfDias.Critico) {
        Linha.classList.add('infraTrseippalerta')
      } else if (Valor > SavedOptions.ConfDias.Critico) {
        Linha.classList.add('infraTrseippcritico')
      }
    } else if (TipoDeCalculo === 'prazo') {
      if (Valor >= SavedOptions.ConfPrazo.Critico && Valor < SavedOptions.ConfPrazo.Alerta) {
        Linha.classList.add('infraTrseippalerta')
      } else if (Valor < SavedOptions.ConfPrazo.Critico) {
        Linha.classList.add('infraTrseippcritico')
      }
    }
  }
}

/**
 * Extrai o texto do marcador. Dependendo da versão do SEI, o texto fica no
 * onmouseover do link, no onmouseover/title da imagem dentro dele, ou em atributos.
 */
function textoDoMarcador (marcador) {
  const candidatos = [marcador, ...marcador.querySelectorAll('*')]
  for (const el of candidatos) {
    const onmouseover = el.getAttribute('onmouseover')
    if (onmouseover) {
      /* Ex.: return infraTooltipMostrar('Até 10/12/2026','Marcador X'); */
      const match = onmouseover.match(/\(\s*(['"])([\s\S]*?)\1/)
      if (match && match[2].trim()) return decodificarHtml(match[2])
    }
    for (const attr of ['title', 'aria-label', 'data-original-title', 'data-tooltip']) {
      const valor = el.getAttribute(attr)
      if (valor && valor.trim()) return decodificarHtml(valor)
    }
  }
  return ''
}

/** Converte entidades HTML (ex.: &eacute;) e remove tags. */
function decodificarHtml (texto) {
  const doc = new DOMParser().parseFromString(texto, 'text/html')
  return (doc.body.textContent || '').trim()
}

/** Converte d/m/aa ou dd/mm/aaaa em dd/mm/aaaa. */
function normalizarData (data) {
  let [d, m, a] = data.split('/')
  if (a.length === 2) a = '20' + a
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${a}`
}

/**
 * Transforma o título da coluna (Prazo/Dias) em um botão com setinha que ordena a tabela.
 * Prazo: 1º clique mostra os prazos mais apertados primeiro (menor nº de dias).
 * Dias: 1º clique mostra os processos parados há mais tempo primeiro.
 * Linhas sem data ficam sempre no final.
 */
function criarCabecalhoOrdenavel (table, th, titulo, tipo) {
  th.classList.add('seipp-ordenavel')
  th.dataset.seippTipo = tipo
  th.title = tipo === 'prazo'
    ? 'Clique para ordenar pelo prazo mais apertado'
    : 'Clique para ordenar pelos processos parados há mais tempo'
  th.innerHTML = '<span></span> <span class="seipp-seta">⇅</span>'
  th.firstChild.textContent = titulo

  th.addEventListener('click', function () {
    const crescentePadrao = tipo === 'prazo'
    const crescente = th.dataset.seippOrdem
      ? th.dataset.seippOrdem !== 'asc'
      : crescentePadrao
    ordenarTabelaPorColuna(table, tipo, crescente)

    /* Atualiza as setas de todas as colunas ordenáveis da tabela */
    table.querySelectorAll('th.seipp-ordenavel').forEach(function (outro) {
      delete outro.dataset.seippOrdem
      outro.querySelector('.seipp-seta').textContent = '⇅'
    })
    th.dataset.seippOrdem = crescente ? 'asc' : 'desc'
    th.querySelector('.seipp-seta').textContent = crescente ? '▲' : '▼'
  })
}

function ordenarTabelaPorColuna (table, tipo, crescente) {
  const tbody = table.querySelector('tbody')
  if (!tbody) return
  const linhas = Array.from(tbody.querySelectorAll(':scope > tr'))
  const valor = function (tr) {
    const td = tr.querySelector(`td[data-seipp-tipo="${tipo}"]`)
    const texto = td ? td.dataset.seippValor : ''
    return texto === '' || texto === undefined ? null : Number(texto)
  }
  linhas
    .map(function (tr, i) { return { tr, v: valor(tr), i } })
    .sort(function (a, b) {
      if (a.v === null && b.v === null) return a.i - b.i
      if (a.v === null) return 1 // sem data: sempre no final
      if (b.v === null) return -1
      return (crescente ? a.v - b.v : b.v - a.v) || a.i - b.i
    })
    .forEach(function (item) { tbody.appendChild(item.tr) })
}

function isValidDate (dateString) {
  // Verifica o padrão dd/mm/yyyy
  const regex = /^(\d{2})\/(\d{2})\/(\d{4})$/
  const match = dateString.match(regex)
  if (!match) return false

  const day = parseInt(match[1], 10)
  const month = parseInt(match[2], 10) - 1 // meses começam do zero
  const year = parseInt(match[3], 10)

  const date = new Date(year, month, day)

  // Verifica se a data criada corresponde aos valores originais
  return (
    date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day
  )
}
