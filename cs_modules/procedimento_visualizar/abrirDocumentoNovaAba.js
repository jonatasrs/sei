/* global __mconsole, ExecutarNaArvore */
function AbrirDocumentoNovaAba (BaseName) {
  const mconsole = new __mconsole(BaseName + '.AbrirDocumentoNovaAba')
  const script = "var id = $(this).attr('id').substr(4); if (event.ctrlKey) { $(this).parent().attr('href', objArvore.getNo(id).src); } else { $(this).parent().attr('href', objArvore.getNo(id).href); }"

  function Executar () {
    /* Feito direto da extensão (o atributo onclick roda no contexto da página).
       Injetar <script> inline é bloqueado no Manifest V3. */
    document.querySelectorAll("#divArvore > div a[target$='Visualizacao'] > span").forEach(function (span) {
      if (!span.hasAttribute('onclick')) span.setAttribute('onclick', script)
    })
  }

  ExecutarNaArvore(mconsole, Executar)
}
