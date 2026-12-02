/* eslint-disable no-global-assign */
/* global seiVersionCompare, CompName, SavedOptions */

// eslint-disable-next-line no-unused-vars
async function ModuleInit (BaseName, PageReload = false) {
  try {
    const storageData = await getLocalStorage()
    const defaultOptions = await loadDefaultOptions(storageData)

    const ModName = CompName + '.' + BaseName
    const IsModExec = $("head meta[name='" + ModName + "'").attr('value')

    if (seiVersionCompare('<', '3')) {
      throw new Error('SEI/SUPER não encontrado.')
    }
    if (IsModExec !== 'true') {
      $('head').append("<meta name='" + ModName + "' value='true'>")
      console.log('[' + CompName + ' ' + Date.now() + ']' + BaseName)
      return defaultOptions
    } else if (IsModExec === 'true' && PageReload) {
      window.location.assign(window.location.href)
      console.log('[' + CompName + ' ' + Date.now() + ']' + BaseName + 'Reload page')
      throw new Error('Reload page')
    } else {
      throw new Error('Not init')
    }
  } catch (e) {
    const message = `[${CompName} ${Date.now()}] ${BaseName} ${e.message}`
    throw new Error(message)
  }
}

async function loadDefaultOptions (storageData) {
  SavedOptions = { ...SavedOptions, ...storageData }
  return SavedOptions
}

/**
 * Lê o storage usando a API de Promises (MV3), suportada no Chrome e no Firefox.
 * A forma com callback não é garantida no namespace `browser` do Firefox.
 */
async function getLocalStorage (params = null) {
  try {
    const storage = await currentBrowser.storage.local.get(params)
    return storage || {}
  } catch (e) {
    console.error(`[${CompName}] Erro ao ler configurações: ${e.message}`)
    return {}
  }
}
