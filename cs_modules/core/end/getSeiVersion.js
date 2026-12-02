/* global seiVersion */

/** Versão assumida quando a página é do SEI, mas a versão não pôde ser detectada. */
const SEI_VERSAO_PADRAO = '4.1.0.0'

/**
 * Pega a versão atual do SEI.
 * Nunca lança exceção: se algo falhar aqui, `seiVersion` não é definida e
 * TODAS as funcionalidades da extensão param de funcionar.
 */
// eslint-disable-next-line no-unused-vars
function getSeiVersion (baseName) {
  try {
    /* 1) Versão no parâmetro do script sei.js (ex.: js/sei.js?4.0.12 ou /sei/js/sei.js?v=5.0.1) */
    for (const script of document.querySelectorAll('script[src*="sei.js?"]')) {
      const match = script.getAttribute('src').match(/sei\.js\?(?:[^=&]*=)?(\d+(?:\.\d+)+)/)
      if (match) return fixVersionNumber(match[1])
    }

    /* 2) Versão no texto do cabeçalho / rodapé (ex.: "SEI 4.1.2") */
    const elems = document.querySelectorAll(
      '#spnInfraIdentificacaoSistema, .infraTituloLogoSistema, #divInfraBarraSistema, #divInfraRodape'
    )
    for (const elem of elems) {
      const match = (elem.textContent || '').match(/\d+(?:\.\d+)+/)
      if (match) return fixVersionNumber(match[0])
    }

    /* 3) A página é do SEI (sistema infra), mas sem versão visível: assume versão moderna */
    if (/controlador(_externo)?\.php/.test(window.location.pathname) ||
      document.querySelector('#divInfraBarraSistema, #divInfraAreaGlobal, [id^="divInfra"]')) {
      return SEI_VERSAO_PADRAO
    }
  } catch (e) {
    console.error(`[SEI++] ${baseName}.getSeiVersion: ${e.message}`)
  }
  return '0.0.0.0'
}

function fixVersionNumber (version) {
  const arrVersao = String(version).split('.')
  if (arrVersao.length !== 4) {
    if (arrVersao.length > 4) {
      arrVersao.splice(4)
    } else {
      const n = 4 - arrVersao.length
      for (let i = 0; i < n; i++) {
        arrVersao.push(0)
      }
      arrVersao.fill(0, 4 - n, 4)
    }
  }
  return arrVersao.join('.')
}

/**
 * Compara uma versão com a versão atual do SEI/SUPER.
 * @param {string} operator operador de comparação. '===', '>', '>=', '<', '<='.
 * @param {string} version Versão a ser comparada. Ex.: '4.0.0.0'.
 * @returns Retorna true ou false.
 */
// eslint-disable-next-line no-unused-vars
function seiVersionCompare (operator, version) {
  const { compare } = new Intl.Collator('pt-BR', { numeric: true })
  const result = compare(fixVersionNumber(version), seiVersion)
  switch (operator) {
    case '===':
    case '==':
      return result === 0
    case '>':
      return result === -1
    case '>=':
      return [0, -1].includes(result)
    case '<':
      return result === 1
    case '<=':
      return [0, 1].includes(result)
    default:
      return false
  }
}
