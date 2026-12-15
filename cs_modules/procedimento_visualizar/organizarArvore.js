/* global EsperaCarregar, carregarDadosStorage, salvarDadosStorage */

/**
 * OrganizarArvore
 *
 * Adiciona, no frame da árvore do processo (acao=procedimento_visualizar), uma barra para
 * filtrar e ordenar os documentos do processo.
 *
 * Regra de ouro: não altera o DOM da árvore do SEI. A lista é renderizada em um container
 * próprio (#seipp-oa-lista) e o #frmArvore apenas fica oculto enquanto há filtro/ordem ativo.
 */

// eslint-disable-next-line no-unused-vars
function OrganizarArvore (Modlog) {
  /* o index.js chama OrganizarArvore(BaseName) com uma string, não com um logger */
  if (!Modlog || typeof Modlog.log !== 'function') {
    Modlog = { log: function (m) { try { console.log('[OA] ' + m) } catch (e) {} } }
  }
  if (document.getElementById('seipp-oa-barra')) { Modlog.log('[OA] já iniciado'); return }
  const BASE = 'OrganizarArvore'
  const BAR_ID = 'seipp-oa-barra'
  const LISTA_ID = 'seipp-oa-lista'
  const PREF_KEY = 'OrganizarArvorePrefs'

  /** Tipos documentais reconhecidos pelo começo do título (sem acento, minúsculo).
   *  A ordem importa: expressões de duas palavras vêm antes das de uma. */
  const TIPOS_CONHECIDOS = [
    'nota fiscal', 'nota de empenho', 'nota de liquidacao', 'termo de referencia',
    'termo de homologacao', 'termo de apostilamento', 'pedido de esclarecimento',
    'pedido de impugnacao', 'pedido de cotacao', 'linha direta',
    'e-mail', 'email', 'despacho', 'oficio', 'ata', 'anexo', 'atesto', 'atestado',
    'certidao', 'esclarecimento', 'impugnacao', 'contrato', 'portaria', 'parecer',
    'informacao', 'memorando', 'relatorio', 'planilha', 'edital', 'publicacao',
    'aviso', 'convocacao', 'declaracao', 'requerimento', 'defesa', 'recurso',
    'manifestacao', 'documento', 'processo', 'comprovante', 'extrato',
    'analise', 'anotacao', 'boletim', 'checklist', 'estudo', 'justificativa',
    'minuta', 'rcc', 'conjur', 'pca', 'cotacao', 'proposta'
  ]

  /** Grafia de exibição dos tipos conhecidos. */
  const TIPOS_BONITOS = {
    'nota fiscal': 'Nota fiscal',
    'nota de empenho': 'Nota de empenho',
    'nota de liquidacao': 'Nota de liquidação',
    'termo de referencia': 'Termo de Referência',
    'termo de homologacao': 'Termo de homologação',
    'termo de apostilamento': 'Termo de apostilamento',
    'pedido de esclarecimento': 'Pedido de esclarecimento',
    'pedido de impugnacao': 'Pedido de impugnação',
    'pedido de cotacao': 'Pedido de cotação',
    'linha direta': 'Linha direta',
    'e-mail': 'E-mail',
    email: 'E-mail',
    despacho: 'Despacho',
    oficio: 'Ofício',
    ata: 'Ata',
    anexo: 'Anexo',
    atesto: 'Atesto',
    atestado: 'Atestado',
    certidao: 'Certidão',
    esclarecimento: 'Esclarecimento',
    impugnacao: 'Impugnação',
    contrato: 'Contrato',
    portaria: 'Portaria',
    parecer: 'Parecer',
    informacao: 'Informação',
    memorando: 'Memorando',
    relatorio: 'Relatório',
    planilha: 'Planilha',
    edital: 'Edital',
    publicacao: 'Publicação',
    aviso: 'Aviso',
    convocacao: 'Convocação',
    declaracao: 'Declaração',
    requerimento: 'Requerimento',
    defesa: 'Defesa',
    recurso: 'Recurso',
    manifestacao: 'Manifestação',
    documento: 'Documento',
    processo: 'Processo',
    comprovante: 'Comprovante',
    extrato: 'Extrato',
    analise: 'Análise',
    anotacao: 'Anotação',
    boletim: 'Boletim',
    checklist: 'Checklist',
    estudo: 'Estudo',
    justificativa: 'Justificativa',
    minuta: 'Minuta',
    rcc: 'RCC',
    conjur: 'CONJUR',
    pca: 'PCA',
    cotacao: 'Cotação',
    proposta: 'Proposta'
  }

  const state = {
    processo: null,
    numero: '',
    modo: 'padrao',
    q: '',
    tipo: 'todos',
    unidade: '',
    carregando: false,
    aviso: '',
    vistaLista: false,
    prefs: {}
  }

  const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  /* SEI 4.0.12+: a árvore chega num iframe (acao=arvore_visualizar) e o container
     pode não se chamar #divArvore; por isso o fallback para o body do frame. */
  const arvore = () => document.getElementById('divArvore') ||
    document.getElementById('divArvoreHtml') || document.body
  const formArvore = () => document.getElementById('frmArvore')

  /* ------------------------------------------------------------- utilidades */

  const semAcento = (texto) =>
    (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

  function dimensaoFiltro () {
    return state.modo === 'unidade' ? 'unidade' : 'tipo'
  }

  function tipoDocumento (titulo) {
    const base = semAcento(titulo.replace(/\s*[-–]\s*SEI\b[\s\S]*$/i, ''))
    for (let i = 0; i < TIPOS_CONHECIDOS.length; i++) {
      const tipo = TIPOS_CONHECIDOS[i]
      if (base === tipo || base.startsWith(tipo + ' ') || base.startsWith(tipo + '-') ||
          base.startsWith(tipo + '(') || base.startsWith(tipo + '_')) {
        return TIPOS_BONITOS[tipo] || tipo.charAt(0).toUpperCase() + tipo.slice(1)
      }
    }
    const primeira = (titulo || '').trim().split(/[\s\-–_()[\]]+/)[0]
    if (primeira) return primeira.charAt(0).toUpperCase() + primeira.slice(1)
    return 'Outros'
  }

  function tipoArquivo (id, elemento) {
    const img = document.getElementById('icon' + id)
    const src = ((img && img.getAttribute('src')) || '').toLowerCase()
    const titulo = semAcento(elemento.textContent)
    if (src.includes('email') || /^e-?mail\b/.test(titulo)) return 'email'
    if (src.includes('zip') || src.includes('planilha')) return 'zip'
    if (src.includes('pdf')) return 'pdf'
    if (src.includes('processo')) return 'outro'
    return 'interno'
  }

  function coletar () {
    const nos = document.querySelectorAll('a.infraArvoreNo[href*="id_documento="]')
    const docs = []
    for (let i = 0; i < nos.length; i++) {
      const elemento = nos[i]
      const href = elemento.getAttribute('href') || ''
      const achado = href.match(/id_documento=(\d+)/)
      const id = achado ? achado[1] : ''
      if (!id) continue
      const span = document.getElementById('span' + id)
      const unidade = document.getElementById('anchorUG' + id)
      const titulo = (span ? span.textContent : elemento.textContent || '').trim()
      docs.push({
        id,
        ordem: i,
        titulo,
        tipoDoc: tipoDocumento(titulo),
        tipoArq: tipoArquivo(id, elemento),
        unidade: unidade ? (unidade.textContent || '').trim() : '',
        assinado: !!document.getElementById('anchorA' + id),
        href,
        target: elemento.getAttribute('target') || 'ifrVisualizacao'
      })
    }
    return docs
  }

  /** A pasta está aguardando o SEI carregar os documentos dela. */
  function pastaPendente (div) {
    if (!div) return false
    const aviso = div.querySelector('span[id^="spanAGUARDE"]')
    return !!aviso && /aguarde/i.test(aviso.textContent || '')
  }

  function pastasPendentes () {
    const pastas = document.querySelectorAll('div[id^="divPASTA"]')
    const pendentes = []
    for (let i = 0; i < pastas.length; i++) {
      if (pastaPendente(pastas[i])) pendentes.push(pastas[i].id)
    }
    return pendentes
  }

  function idProcesso () {
    const raiz = document.querySelector('a.infraArvoreNo[href*="id_procedimento="]')
    const achado = raiz && (raiz.getAttribute('href') || '').match(/id_procedimento=(\d+)/)
    if (achado) return 'p' + achado[1]
    const naUrl = window.location.search.match(/id_procedimento=(\d+)/)
    return naUrl ? 'p' + naUrl[1] : 'default'
  }

  function numeroProcesso () {
    const span = document.querySelector('#topmenu span[id^="span"]')
    const texto = span ? (span.textContent || '').trim() : ''
    return /^\d{5}\.\d{6}\/\d{4}-\d{2}$/.test(texto) ? texto : ''
  }

  /* ---------------------------------------------------------------- storage */

  function lerPrefs (callback) {
    carregarDadosStorage([PREF_KEY], function (itens) {
      state.prefs = (itens && itens[PREF_KEY]) || {}
      const salvo = state.prefs[state.processo]
      if (salvo) {
        state.modo = !salvo.modo || salvo.modo === 'minha' ? 'padrao' : salvo.modo
        state.tipo = salvo.tipo || 'todos'
        state.unidade = salvo.unidade || ''
      }
      callback()
    }, function () {
      callback()
    })
  }

  function gravarPrefs () {
    state.prefs[state.processo] = {
      modo: state.modo,
      tipo: state.tipo,
      unidade: state.unidade
    }
    const dados = {}
    dados[PREF_KEY] = state.prefs
    salvarDadosStorage(dados, null, function () {
      Modlog.log('[' + BASE + '] falha ao salvar preferências')
    })
  }

  /* ------------------------------------------------------------------ barra */

  /** Cria um elemento com atributos e texto (sem innerHTML, para não esbarrar no lint do AMO). */
  function criarElemento (tag, atributos, texto) {
    const elemento = document.createElement(tag)
    Object.keys(atributos || {}).forEach(function (chave) {
      elemento.setAttribute(chave, atributos[chave])
    })
    if (texto !== undefined) elemento.textContent = texto
    return elemento
  }

  function criarBarra () {
    if (document.getElementById(BAR_ID)) return

    const barra = criarElemento('div', { id: BAR_ID })

    const linhaBusca = criarElemento('div', { class: 'seipp-oa-linha' })
    linhaBusca.appendChild(criarElemento('input', {
      type: 'text',
      id: 'seipp-oa-busca',
      placeholder: 'Filtrar t\u00edtulo, SEI ou unidade\u2026',
      autocomplete: 'off'
    }))
    linhaBusca.appendChild(criarElemento('button', {
      type: 'button',
      id: 'seipp-oa-reset',
      title: 'Voltar \u00e0 \u00e1rvore padr\u00e3o do SEI'
    }, '\u21ba'))

    const modos = [
      ['padrao', '\u00c1rvore padr\u00e3o SEI'],
      ['az', 'T\u00edtulo A \u2192 Z'],
      ['za', 'T\u00edtulo Z \u2192 A'],
      ['tipo', 'Agrupar por tipo'],
      ['unidade', 'Por unidade'],
      ['recente', 'Documento mais novo']
    ]
    const selecaoModo = criarElemento('select', {
      id: 'seipp-oa-modo',
      title: 'Ordena\u00e7\u00e3o dos documentos'
    })
    modos.forEach(function (modo) {
      selecaoModo.appendChild(criarElemento('option', { value: modo[0] }, modo[1]))
    })

    const selecaoFiltro = criarElemento('select', {
      id: 'seipp-oa-filtro',
      title: 'Filtro (acompanha a ordena\u00e7\u00e3o escolhida)'
    })
    selecaoFiltro.appendChild(criarElemento('option', { value: 'todos' }, 'Todos os tipos'))

    const rodape = criarElemento('div', { class: 'seipp-oa-rodape' })
    rodape.appendChild(criarElemento('span', { id: 'seipp-oa-conta' }, '\u2014'))
    rodape.appendChild(criarElemento('button', {
      type: 'button',
      id: 'seipp-oa-pastas',
      class: 'seipp-oa-link',
      title: 'Alguma pasta n\u00e3o abriu sozinha \u2014 tenta de novo'
    }, 'recarregar'))

    barra.appendChild(linhaBusca)
    barra.appendChild(selecaoModo)
    barra.appendChild(selecaoFiltro)
    barra.appendChild(rodape)
    document.body.insertBefore(barra, document.body.firstChild)

    document.getElementById('seipp-oa-busca').addEventListener('input', function () {
      state.q = this.value
      render()
    })

    document.getElementById('seipp-oa-modo').addEventListener('change', function () {
      state.modo = this.value
      // o filtro segue a dimensão da ordenação escolhida
      if (state.modo === 'unidade') state.tipo = 'todos'
      else state.unidade = ''
      gravarPrefs()
      render()
    })

    document.getElementById('seipp-oa-filtro').addEventListener('change', function () {
      if (dimensaoFiltro() === 'unidade') state.unidade = this.value === 'todas' ? '' : this.value
      else state.tipo = this.value
      gravarPrefs()
      render()
    })

    document.getElementById('seipp-oa-reset').addEventListener('click', function () {
      state.q = ''
      state.tipo = 'todos'
      state.unidade = ''
      state.modo = 'padrao'
      gravarPrefs()
      render()
    })

    document.getElementById('seipp-oa-pastas').addEventListener('click', carregarPastas)
  }

  function sincronizarFiltro (docs) {
    const select = document.getElementById('seipp-oa-filtro')
    const dim = dimensaoFiltro()
    const assinados = docs.filter((d) => d.assinado).length

    const contagem = {}
    docs.forEach(function (d) {
      const chave = dim === 'unidade' ? (d.unidade || '(sem unidade)') : d.tipoDoc
      contagem[chave] = (contagem[chave] || 0) + 1
    })
    const itens = Object.keys(contagem)
      .map((nome) => ({ nome, qtd: contagem[nome] }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

    if (dim === 'unidade') {
      if (state.unidade && !contagem[state.unidade]) state.unidade = ''
    } else if (state.tipo !== 'todos' && state.tipo !== 'assinado' && !contagem[state.tipo]) {
      state.tipo = 'todos'
    }

    const valor = dim === 'unidade' ? (state.unidade || 'todas') : state.tipo
    const chaveCache = dim + '#' + itens.map((t) => t.nome + t.qtd).join('|') + '#' + assinados
    if (select.dataset.chave === chaveCache) {
      select.value = valor
      return
    }
    select.dataset.chave = chaveCache
    select.title = dim === 'unidade' ? 'Filtrar por unidade' : 'Filtrar por tipo de documento'
    select.innerHTML = ''

    const adicionar = function (opcaoValor, texto, pai) {
      const opcao = document.createElement('option')
      opcao.value = opcaoValor
      opcao.textContent = texto
      ;(pai || select).appendChild(opcao)
    }

    if (dim === 'unidade') {
      adicionar('todas', 'Todas as unidades (' + docs.length + ')')
      const grupoU = document.createElement('optgroup')
      grupoU.label = 'Unidade'
      itens.forEach((item) => adicionar(item.nome, item.nome + ' (' + item.qtd + ')', grupoU))
      select.appendChild(grupoU)
    } else {
      adicionar('todos', 'Todos os tipos (' + docs.length + ')')
      const grupoT = document.createElement('optgroup')
      grupoT.label = 'Tipo de documento'
      itens.forEach((item) => adicionar(item.nome, item.nome + ' (' + item.qtd + ')', grupoT))
      select.appendChild(grupoT)
      adicionar('assinado', 'Somente assinados (' + assinados + ')')
    }
    select.value = valor
  }

  function sincronizarBarra (docs) {
    document.getElementById('seipp-oa-modo').value = state.modo
    const busca = document.getElementById('seipp-oa-busca')
    if (busca.value !== state.q) busca.value = state.q
    sincronizarFiltro(docs)
  }

  /* -------------------------------------------------------- carregar pastas */

  async function carregarPastas () {
    if (state.carregando) return
    state.carregando = true
    state.aviso = 'carregando pastas…'
    render()

    const ancoras = document.querySelectorAll('a[id^="anchorPASTA"]')
    for (let i = 0; i < ancoras.length; i++) {
      const ancora = ancoras[i]
      const div = document.getElementById('div' + ancora.id.replace('anchor', ''))
      if (!pastaPendente(div)) continue
      for (let tentativa = 0; tentativa < 2; tentativa++) {
        ancora.click()
        const limite = Date.now() + 6000
        while (Date.now() < limite) {
          await dormir(400)
          if (!pastaPendente(div)) break
        }
        if (!pastaPendente(div)) break
        await dormir(300)
      }
      await dormir(200)
    }

    state.carregando = false
    state.aviso = ''
    render()
  }

  /* ------------------------------------------------------------ renderizar */

  function passaFiltro (doc) {
    const termo = state.q.trim().toLowerCase()
    if (termo) {
      const alvo = [doc.titulo, doc.unidade, doc.id, state.numero].join(' ').toLowerCase()
      if (!alvo.includes(termo)) return false
    }
    if (dimensaoFiltro() === 'unidade') {
      if (!state.unidade) return true
      return (doc.unidade || '(sem unidade)') === state.unidade
    }
    if (state.tipo === 'todos') return true
    if (state.tipo === 'assinado') return doc.assinado
    return doc.tipoDoc === state.tipo
  }

  function ordenar (docs) {
    const porTitulo = (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR', { sensitivity: 'base' })
    return docs.slice().sort(function (a, b) {
      switch (state.modo) {
        case 'az': return porTitulo(a, b)
        case 'za': return porTitulo(b, a)
        case 'recente': return Number(b.id) - Number(a.id)
        case 'tipo': {
          const comparacao = a.tipoDoc.localeCompare(b.tipoDoc, 'pt-BR')
          return comparacao !== 0 ? comparacao : porTitulo(a, b)
        }
        case 'unidade': {
          const comparacao = a.unidade.localeCompare(b.unidade, 'pt-BR')
          return comparacao !== 0 ? comparacao : a.ordem - b.ordem
        }
        default: return a.ordem - b.ordem
      }
    })
  }

  function modoAtivo () {
    const filtroAtivo = dimensaoFiltro() === 'unidade' ? !!state.unidade : state.tipo !== 'todos'
    return state.modo !== 'padrao' || state.q.trim() !== '' || filtroAtivo
  }

  /** Nó original da árvore para este documento (fonte do ícone e do clique). */
  function noOriginal (id) {
    return document.getElementById('anchor' + id) ||
      document.querySelector('a.infraArvoreNo[href*="id_documento=' + id + '"]')
  }

  /** Clona o ícone que o próprio SEI usa na árvore. */
  function iconeOriginal (doc) {
    const no = noOriginal(doc.id)
    const candidatos = []
    if (no) {
      const dentro = no.querySelector('img')
      if (dentro) candidatos.push(dentro)
      if (no.tagName === 'IMG') candidatos.push(no)
    }
    const porId = document.getElementById('icon' + doc.id)
    if (porId) candidatos.push(porId)
    if (!candidatos.length) return null
    const clone = candidatos[0].cloneNode(true)
    clone.removeAttribute('id')
    clone.className = 'seipp-oa-icone'
    return clone
  }

  /** Abre o documento pelo mecanismo do SEI (mesmo handler da árvore nativa). */
  function abrirNoSei (doc) {
    const no = noOriginal(doc.id)
    if (no) {
      no.click()
      return true
    }
    return false
  }

  function montarLinha (doc) {
    const linha = document.createElement('div')
    linha.className = 'seipp-oa-item'

    const link = document.createElement('a')
    link.href = doc.href
    link.target = doc.target
    link.className = 'seipp-oa-titulo'
    link.textContent = doc.titulo
    link.addEventListener('click', function (ev) {
      if (abrirNoSei(doc)) ev.preventDefault()
    })

    const icone = iconeOriginal(doc)
    if (icone) linha.appendChild(icone)
    link.title = doc.titulo + '\n' + (doc.unidade || '—') + ' · doc ' + doc.id +
      (doc.assinado ? ' · assinado' : '')

    const corpo = document.createElement('div')
    corpo.className = 'seipp-oa-corpo'
    corpo.appendChild(link)
    if (dimensaoFiltro() === 'unidade' && doc.unidade) {
      const sub = document.createElement('div')
      sub.className = 'seipp-oa-sub'
      sub.textContent = doc.unidade
      corpo.appendChild(sub)
    }

    const meta = document.createElement('span')
    meta.className = 'seipp-oa-meta'
    meta.textContent = (doc.assinado ? '✓ ' : '') + doc.id
    meta.title = doc.tipoDoc + (doc.assinado ? ' · assinado' : '')

    linha.appendChild(corpo)
    linha.appendChild(meta)

    return linha
  }

  function render () {
    criarBarra()
    const docs = coletar()
    sincronizarBarra(docs)

    const pendentes = pastasPendentes()
    const conta = document.getElementById('seipp-oa-conta')
    const botaoPastas = document.getElementById('seipp-oa-pastas')
    botaoPastas.style.display = pendentes.length && !state.carregando ? '' : 'none'

    let lista = document.getElementById(LISTA_ID)

    if (!modoAtivo()) {
      if (lista) lista.remove()
      state.vistaLista = false
      const formulario = formArvore()
      if (formulario) formulario.style.display = ''
      conta.textContent = docs.length + ' documentos' +
        (pendentes.length ? ' · ' + pendentes.length + ' pasta(s) não carregada(s)' : '')
      return
    }

    const filtrados = ordenar(docs.filter(passaFiltro))
    const formulario = formArvore()
    if (formulario) formulario.style.display = 'none'

    if (!lista) {
      lista = document.createElement('div')
      lista.id = LISTA_ID
      // a linha do processo (#header > #topmenu) deve permanecer sempre acima da lista
      const cabecalho = document.getElementById('header')
      if (cabecalho && cabecalho.parentElement === document.body) {
        cabecalho.insertAdjacentElement('afterend', lista)
      } else {
        document.getElementById(BAR_ID).insertAdjacentElement('afterend', lista)
      }
    }
    if (!state.vistaLista) {
      state.vistaLista = true
      window.scrollTo(0, 0)
    }
    lista.innerHTML = ''

    conta.textContent = filtrados.length + ' de ' + docs.length + ' documentos' +
      (pendentes.length ? ' · ' + pendentes.length + ' pasta(s) não carregada(s)' : '') +
      (state.aviso ? ' · ' + state.aviso : '')

    if (!filtrados.length) {
      const vazio = document.createElement('div')
      vazio.className = 'seipp-oa-vazio'
      vazio.textContent = docs.length
        ? 'Nenhum documento com esse filtro.'
        : 'Nenhum documento visível — use "carregar pastas".'
      lista.appendChild(vazio)
      return
    }

    const agrupar = state.modo === 'tipo' || state.modo === 'unidade'
    let chaveAtual = null
    filtrados.forEach(function (doc) {
      const chave = state.modo === 'unidade' ? (doc.unidade || '(sem unidade)') : doc.tipoDoc
      if (agrupar && chave !== chaveAtual) {
        chaveAtual = chave
        const qtd = filtrados.filter(function (outro) {
          const chaveOutro = state.modo === 'unidade' ? (outro.unidade || '(sem unidade)') : outro.tipoDoc
          return chaveOutro === chave
        }).length
        const grupo = document.createElement('div')
        grupo.className = 'seipp-oa-grupo'
        grupo.textContent = chave + ' (' + qtd + ')'
        lista.appendChild(grupo)
      }
      lista.appendChild(montarLinha(doc))
    })
  }

  /* ------------------------------------------------------------------- boot */

  /** Controle "Expandir todos" da própria árvore do SEI, quando existir. */
  function controleExpandirTodas () {
    const alvos = document.querySelectorAll('a, img, input, button, span')
    for (let i = 0; i < alvos.length; i++) {
      const el = alvos[i]
      const assinatura = [
        el.id, el.getAttribute('title'), el.getAttribute('alt'),
        el.getAttribute('onclick'), (el.textContent || '').slice(0, 40)
      ].join(' ')
      if (/expandir\s*tod|expandirtodos/i.test(assinatura)) return el
    }
    return null
  }

  /** Espera a árvore parar de crescer (pastas vindo do servidor). */
  async function esperarArvoreEstavel (limiteMs) {
    const fim = Date.now() + (limiteMs || 20000)
    let anterior = -1
    let estavel = 0
    while (Date.now() < fim) {
      const total = document.querySelectorAll('a.infraArvoreNo').length
      const pendentes = pastasPendentes().length
      if (pendentes === 0 && total === anterior) {
        estavel += 1
        if (estavel >= 3) return true
      } else {
        estavel = 0
      }
      anterior = total
      const conta = document.getElementById('seipp-oa-conta')
      if (conta && state.carregando) conta.textContent = 'abrindo a árvore\u2026 ' + total + ' documentos'
      await dormir(250)
    }
    return false
  }

  /** Expande a árvore do SEI antes de montar a lista (sem botão manual). */
  async function carregarArvoreCompleta () {
    if (state.carregando) return
    const controle = controleExpandirTodas()
    if (!controle) {
      // sem "expandir todos" nesta versão do SEI: abre pasta por pasta
      await carregarPastas()
      return
    }
    state.carregando = true
    controle.click()
    await esperarArvoreEstavel(25000)
    state.carregando = false
    state.aviso = ''
    render()
  }

  function iniciar () {
    // Frame sem árvore (documento pai): nada a fazer, sem ruído no console.
    if (!coletar().length) return
    Modlog.log('[OA] iniciar: docs=' + coletar().length + ' frame=' + location.search.slice(0, 60))
    state.processo = idProcesso()
    state.numero = numeroProcesso()
    lerPrefs(function () {
      criarBarra()
      render()
      carregarArvoreCompleta()
      let agendado = null
      const observador = new MutationObserver(function () {
        clearTimeout(agendado)
        agendado = setTimeout(render, 250)
      })
      observador.observe(arvore(), { childList: true, subtree: true })
      Modlog.log('[' + BASE + '] barra carregada')
    })
  }

  EsperaCarregar(Modlog, 'body', 'a.infraArvoreNo', iniciar, 8000)
}

/* Instancia o módulo mesmo quando a opção ainda não foi salva nas configs
   (em instalação nova, options.CheckTypes vem do DefaultOptions e o checkbox
   pode não ter sido gravado ainda). A guarda em OrganizarArvore evita duplicar. */
(function () {
  const glob = typeof window !== 'undefined' ? window : globalThis
  const logOA = (glob.Modlog && typeof glob.Modlog.log === 'function')
    ? glob.Modlog
    : { log: function (m) { console.log('[OA] ' + m) } }
  try {
    OrganizarArvore(logOA)
  } catch (e) {
    console.log('[OA] autoboot falhou: ' + (e && e.message))
  }
})()
