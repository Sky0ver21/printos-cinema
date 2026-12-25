import {etapas, normalizar, conta, nomeDaConta, anunciar, trazer, ler, gravar, mover, resumo, ordenar, moeda, dadosVideo, linkWhats, agenda, copia, restaurar} from './pedidos-dados.js'

const $ = id => document.getElementById(id)
const nomes = ['Orçamento','Fila','Imprimindo','Pronto','Entregue']
const avancar = ['Colocar na fila','Iniciar impressão','Marcar pronto','Entregar']
let ativa = 'orcamento', original, rascunho, reverter
let banco
try { banco = window.localStorage } catch {}
function informar(msg) { $('recuperacao').textContent = msg }
// A conta desta aba fica fixa até a tela trocar: se saírem ou entrarem em outra aba, nada de um vai para a conta do outro.
let quem = conta(banco)
anunciar(banco)
const atuais = () => ler(banco,informar,quem)
function elemento(tag, texto, classe) {
  const el = document.createElement(tag)
  el.textContent = texto
  if (classe) el.className = classe
  return el
}
function botao(texto, acao, classe) {
  const el = elemento('button',texto,classe)
  el.onclick = acao
  return el
}
function avisar(msg, undo) {
  reverter = undo
  $('recado').hidden = false
  $('mensagem').textContent = msg
  $('desfazer').hidden = !undo
}
$('dispensar').onclick = () => $('recado').hidden = true
$('desfazer').onclick = () => reverter?.()
function falha(msg) {
  if ($('editor').open) $('erro').textContent = msg
  else avisar(msg)
}
function salvar(lista) {
  if (!gravar(banco,lista,informar,quem)) {
    falha(lista.length > 500 && lista.length > atuais().length ? 'Limite de 500 pedidos atingido.' : 'Não foi possível salvar. Confira o espaço e as permissões do navegador.')
    return false
  }
  return true
}
function alterar(antes, depois, undo=false) {
  const lista = atuais()
  const id = (antes || depois).id
  const atual = lista.find(p => p.id === id)
  if (JSON.stringify(atual) !== JSON.stringify(antes)) {
    falha('O pedido mudou em outra aba. Abra o pedido novamente.')
    desenhar()
    return
  }
  const mudou = antes && depois && antes.etapa !== depois.etapa
  if (!antes) lista.push(depois)
  else if (!depois) lista.splice(lista.indexOf(atual),1)
  else lista[lista.indexOf(atual)] = depois
  if (!salvar(lista)) return
  if ($('editor').open) $('editor').close()
  if (!antes && depois && !undo) ativa = depois.etapa
  desenhar()
  const msg = !depois ? 'Pedido excluído.' : mudou ? 'Pedido em '+nomes[etapas.indexOf(depois.etapa)]+'.' : 'Pedido salvo.'
  avisar(undo ? 'Ação desfeita.' : msg, !undo && (mudou || !depois) ? () => alterar(depois,antes,true) : undefined)
  if (!$('desfazer').hidden) $('desfazer').focus({preventScroll:true})
}
function cartao(p,i,hoje) {
  const el = elemento('article','')
  const editar = botao('',() => abrir(p),'editar')
  editar.setAttribute('aria-label','Editar pedido de '+p.peca)
  editar.append(elemento('strong',p.peca),elemento('span',p.cliente || 'Sem cliente'))
  const valores = elemento('div','','linha valores')
  valores.append(elemento('span',p.qtd+' un.'),elemento('b',moeda(p.total)))
  const dias = (Date.parse(p.entrega)-Date.parse(hoje))/86400000
  const atraso = dias < 0 && p.etapa !== 'entregue'
  let prazo = p.entrega ? p.entrega.slice(5).split('-').reverse().join('/') : 'Sem data'
  if (atraso) prazo = 'Atrasado '+(-dias)+(dias === -1 ? ' dia' : ' dias')
  else if (dias === 0) prazo = 'Hoje'
  else if (dias === 1) prazo = 'Amanhã'
  el.append(editar,valores,elemento('p','Entrega · '+prazo,atraso ? 'atraso' : 'prazo'))
  if (avancar[i]) el.append(botao(avancar[i],() => alterar(p,mover([p],p.id,etapas[i+1])[0]),'principal'))
  return el
}
function desenhar() {
  const agora = new Date()
  const hoje = new Date(+agora-agora.getTimezoneOffset()*60000).toISOString().slice(0,10)
  const lista = ordenar(atuais())
  const r = resumo(lista,hoje)
  const min = Math.round(r.minutosNaFila)
  $('resumo').replaceChildren(elemento('span',r.abertos+' em aberto'),
    elemento('span',r.atrasados+' em atraso',r.atrasados ? 'atraso' : ''),
    elemento('span',Math.floor(min/60)+'h '+min%60+'min na fila'),
    elemento('b',moeda(r.aReceber)+' a receber'))
  $('vazio').hidden = !!lista.length
  $('deQuem').textContent = quem ? 'Pedidos da conta de '+nomeDaConta(banco,quem)+'. Ficam só neste aparelho.' : 'Os pedidos ficam só neste aparelho. Para ver os de uma conta, entre nela no Fatiar.'
  const soltos = quem ? ler(banco,undefined,'').length : 0
  $('semConta').hidden = !soltos
  $('semConta').firstElementChild.textContent = soltos === 1 ? 'Há 1 pedido salvo sem conta.' : 'Há '+soltos+' pedidos salvos sem conta.'
  $('quadro').replaceChildren()
  etapas.forEach((etapa,i) => {
    const itens = lista.filter(p => p.etapa === etapa)
    const aba = $('abas').children[i]
    aba.textContent = nomes[i]+' ('+itens.length+')'
    aba.setAttribute('aria-pressed',String(ativa === etapa))
    const coluna = elemento('section','',ativa === etapa ? 'ativa' : '')
    const titulo = elemento('h2',nomes[i])
    titulo.append(elemento('small',itens.length))
    coluna.append(titulo)
    for (const p of itens) coluna.append(cartao(p,i,hoje))
    if (!itens.length) coluna.append(elemento('p','Nenhum pedido','sem'))
    $('quadro').append(coluna)
  })
  const abas = $('abas')
  const aba = abas.children[etapas.indexOf(ativa)]
  if (abas.clientWidth) {
    const inicio = aba.getBoundingClientRect().left - abas.getBoundingClientRect().left
    if (inicio < 0 || inicio + aba.offsetWidth > abas.clientWidth) {
      abas.scrollLeft += inicio - (abas.clientWidth - aba.offsetWidth)/2
    }
  }
}
etapas.forEach((etapa,i) => {
  $('etapa').add(new Option(nomes[i],etapa))
  $('abas').append(botao('',() => { ativa = etapa; desenhar() }))
})
function novoId() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2,'0')).join('')
}
function abrir(p) {
  original = p
  rascunho = p || normalizar({id:novoId(), criado:Date.now(), peca:'Nova'})
  for (const campo of $('form').elements) {
    if (campo.name) campo.value = rascunho[campo.name]
  }
  if (!p) $('form').elements.peca.value = ''
  $('titulo').textContent = p ? 'Editar pedido' : 'Novo pedido'
  $('pendente').hidden = !!p
  $('excluir').hidden = !p
  $('erro').textContent = ''
  $('editor').showModal()
}
$('novo').onclick = () => abrir()
$('fechar').onclick = () => $('editor').close()
$('excluir').onclick = () => alterar(original,undefined)
function usar(acao) {
  $('erro').textContent = ''
  if (!$('form').reportValidity()) return
  const dados = Object.fromEntries(new FormData($('form')))
  if (!dados.peca.trim()) return falha('Informe a peça.')
  if (dados.fone.trim() && (!/^[+(). 0-9-]+$/.test(dados.fone) || !/^\d{1,15}$/.test(dados.fone.replace(/\D/g,'')))) return falha('Informe o telefone com até 15 dígitos.')
  acao(normalizar({...rascunho,...dados}))
}
$('form').oninput = () => { $('pendente').textContent = original ? 'Mudanças ainda não salvas.' : 'Pedido ainda não salvo.'; $('pendente').hidden = false }
$('form').onsubmit = e => {
  e.preventDefault()
  usar(p => alterar(original,p))
}
$('whats').onclick = () => usar(p => window.open(linkWhats(p),'_blank','noopener,noreferrer'))
$('video').onclick = () => usar(p => window.open('/printos-cinema/?'+new URLSearchParams(dadosVideo(p)),'_blank','noopener'))
function baixar(nome,tipo,conteudo) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([conteudo],{type:tipo+';charset=utf-8'}))
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),30000)
}
$('agenda').onclick = () => usar(p => {
  try { baixar('entrega.ics','text/calendar',agenda(p)) }
  catch (e) { falha(e.message) }
})
const menu = $('menu')
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) menu.open = false
})
document.addEventListener('keydown', e => {
  if (menu.open && e.key === 'Escape') {
    menu.open = false
    menu.querySelector('summary').focus()
  }
})
$('copiar').onclick = () => {
  $('menu').open = false
  baixar('pedidos.json','application/json',copia(atuais()))
}
$('restaurar').onclick = () => {
  $('menu').open = false
  $('arquivo').click()
}
$('arquivo').onchange = async e => {
  const arquivo = e.target.files[0]
  if (!arquivo) return
  e.target.value = ''
  try {
    const antes = quem, texto = await arquivo.text()
    if (antes !== quem) return falha('A conta mudou. Escolha a cópia de novo.')
    const lista = restaurar(texto,atuais())
    if (salvar(lista)) {
      desenhar()
      avisar('Cópia restaurada. Pedidos existentes foram mantidos.')
    }
  } catch (erro) { falha(erro.message) }
}
$('trazer').onclick = () => {
  const total = new Set([...atuais(),...ler(banco,undefined,'')].map(p => p.id)).size
  const ok = trazer(banco,quem)
  desenhar()
  avisar(ok ? 'Pedidos trazidos para a sua conta.' : total > 500 ? 'Juntos passam de 500 pedidos. Exclua os antigos e tente de novo.' : 'Não foi possível trazer. Confira o espaço do navegador.')
}
function conferirConta() {
  if (document.hidden || conta(banco) === quem) return
  // Quem saiu não deixa nada na tela. Quem entrou agora continua de onde estava.
  if (quem) return location.reload()
  quem = conta(banco)
  desenhar()
}
document.addEventListener('visibilitychange',conferirConta)
window.addEventListener('storage',e => {
  if (!e.key || ['printos_session','printos_users'].includes(e.key)) conferirConta()
  if (!e.key || e.key.startsWith('printos_pedidos')) desenhar()
})
desenhar()
if (!banco) avisar('Armazenamento indisponível neste navegador.')
