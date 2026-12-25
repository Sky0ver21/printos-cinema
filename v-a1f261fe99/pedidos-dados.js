// Pedidos separados por conta: 'printos_pedidos@email' (sem conta, 'printos_pedidos@').
// MESMAS chaves e regras de src/dados.js do Fatiar: mude os dois juntos.
// A lista antiga, sem '@', nunca é alterada aqui: 'donos' diz de quem é cada pedido dela (0 = já está na chave da conta).
// Um Fatiar de versão antiga continua pondo pedidos nela, e eles aparecem para quem está na conta.
const chave = 'printos_pedidos', chaveDonos = chave+'_donos', chaveDono = 'printos_dono'
export const etapas = ['orcamento', 'fila', 'imprimindo', 'pronto', 'entregue']
const texto = (v, n) => typeof v === 'string' ? [...v.trim()].slice(0,n).join('').trimEnd() : ''
function centavos(valor) {
  const n = numero(valor)
  if (n >= 1e14) return n
  const [base, expoente = 0] = String(n).split('e')
  return Math.round(Number(base+'e'+(Number(expoente)+2))) / 100
}
function numero(v) {
  const n = typeof v === 'string' ? Number(v) : v
  return Number.isFinite(n) && n >= 0 ? n : 0
}
function data(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || v < '0001-01-01') return ''
  const d = new Date(v)
  return Number.isFinite(+d) && d.toISOString().startsWith(v) ? v : ''
}

export function normalizar(x) {
  try {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null
    const id = Number.isSafeInteger(x.id) ? String(x.id) : texto(x.id,128)
    const peca = texto(x.peca,80) || 'Peça sem nome'
    if (!id) return null
    return {
      id, criado: Math.trunc(numero(x.criado)), cliente: texto(x.cliente,60),
      fone: typeof x.fone === 'string' ? x.fone.replace(/\D/g,'').slice(0,15) : '',
      peca, qtd: Math.min(9999, Math.trunc(numero(x.qtd)) || 1),
      total: centavos(x.total), minutos: numero(x.minutos), gramas: numero(x.gramas),
      entrega: data(x.entrega), nota: texto(x.nota,300),
      etapa: etapas.includes(x.etapa) ? x.etapa : 'orcamento'
    }
  } catch { return null }
}

function unicos(lista) {
  const mapa = new Map()
  for (const item of lista) {
    const p = normalizar(item)
    if (p && !mapa.has(p.id)) mapa.set(p.id,p)
  }
  return [...mapa.values()]
}
function analisar(bruto) {
  if (bruto == null) return {lista:[], danificado:false}
  let itens
  try { itens = JSON.parse(bruto) } catch {}
  if (!Array.isArray(itens)) return {lista:[], danificado:true}
  const lista = unicos(itens)
  return {lista, danificado:lista.length !== itens.length || itens.some(p => !texto(p.peca,80))}
}
function objeto(armazem,k) {
  try {
    const o = JSON.parse(armazem.getItem(k))
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null
  } catch { return null }
}
// E-mail da conta aberta no Fatiar; '' sem conta.
export function conta(armazem) {
  try {
    const quem = armazem.getItem('printos_session')
    return quem && objeto(armazem,'printos_users')?.[quem] ? quem : ''
  } catch { return '' }
}
export function nomeDaConta(armazem,quem=conta(armazem)) {
  return texto(objeto(armazem,'printos_users')?.[quem]?.name,40) || quem
}
// Avisa o Fatiar que esta tela já separa por conta. Antes disso ele guarda na lista antiga.
export function anunciar(armazem) {
  try { armazem.setItem(chave+'_v','2') } catch {}
}
function antigos(armazem) {
  const {lista, danificado} = analisar(armazem.getItem(chave))
  const salvo = objeto(armazem,chaveDonos), donos = salvo || {}
  let mudou = !salvo
  for (const {id} of lista) {
    if (Object.hasOwn(donos,id)) continue
    // Primeira vez: tudo vai para o dono dos dados antigos. Depois: para quem está na conta.
    let dono = salvo ? null : armazem.getItem(chaveDono)
    if (dono == null) {
      dono = conta(armazem)
      if (!salvo) try { armazem.setItem(chaveDono,dono) } catch {}
    }
    donos[id] = dono
    mudou = true
  }
  if (mudou) try { armazem.setItem(chaveDonos,JSON.stringify(donos)) } catch {}
  return {lista, danificado, donos}
}
export function ler(armazem, informar, quem=conta(armazem)) {
  try {
    const bruto = armazem.getItem(chave+'@'+quem)
    const {lista, danificado} = analisar(bruto)
    const velhos = antigos(armazem)
    if (danificado) informar?.('Há dados inválidos. Ao salvar, uma cópia do original ficará neste aparelho.')
    else if (velhos.danificado && bruto == null) informar?.('Há dados antigos inválidos. O original continua guardado neste aparelho.')
    const tem = new Set(lista.map(p => p.id))
    return [...lista, ...velhos.lista.filter(p => velhos.donos[p.id] === quem && !tem.has(p.id))]
  } catch { return [] }
}
export function gravar(armazem, lista, informar, quem=conta(armazem)) {
  try {
    // Juntar origens pode passar de 500: aí ainda dá para mudar e excluir, só não para acrescentar.
    if (!Array.isArray(lista) || lista.length > 500 && lista.length > ler(armazem,undefined,quem).length) return false
    const itens = unicos(lista)
    if (itens.length !== lista.length) return false
    const minha = chave+'@'+quem
    const bruto = armazem.getItem(minha)
    if (analisar(bruto).danificado) {
      const nome = i => chave+'_recuperacao_'+i+'@'+quem
      let i = 1
      while (armazem.getItem(nome(i)) != null) i++
      armazem.setItem(nome(i), bruto)
      informar?.('Dados originais preservados neste aparelho em '+nome(i)+'.')
    }
    armazem.setItem(minha, JSON.stringify(itens))
    // O que era meu na lista antiga agora está na minha chave: não volta se eu excluir.
    const donos = objeto(armazem,chaveDonos)
    if (donos && Object.values(donos).includes(quem)) {
      for (const id in donos) if (donos[id] === quem) donos[id] = 0
      try { armazem.setItem(chaveDonos,JSON.stringify(donos)) } catch {}
    }
    return true
  } catch { return false }
}
// Passa para a conta os pedidos feitos sem conta. Grava no destino antes de esvaziar a origem e não repete.
export function trazer(armazem, quem=conta(armazem)) {
  if (!quem) return false
  const meus = ler(armazem,undefined,quem), tem = new Set(meus.map(p => p.id))
  const junto = [...ler(armazem,undefined,'').filter(p => !tem.has(p.id)), ...meus]
  return gravar(armazem,junto,undefined,quem) && gravar(armazem,[],undefined,'')
}
export function mover(lista,id,etapa) {
  return lista.map(p => p.id === id && etapas.includes(etapa) ? {...p,etapa} : p)
}
export function resumo(lista,hoje) {
  const r = {abertos:0, atrasados:0, minutosNaFila:0, aReceber:0}
  for (const p of lista) {
    if (p.etapa === 'entregue') continue
    r.abertos++
    if (p.entrega && p.entrega < hoje) r.atrasados++
    if (['fila','imprimindo'].includes(p.etapa)) r.minutosNaFila += p.minutos
    if (p.etapa !== 'orcamento') r.aReceber += p.total
  }
  r.aReceber = Number(r.aReceber.toFixed(2))
  return r
}
export function ordenar(lista) {
  return [...lista].sort((a,b) => (a.entrega || '9999-99-99').localeCompare(b.entrega || '9999-99-99') || a.criado-b.criado)
}
export const moeda = valor => valor.toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
export function dadosVideo(p) {
  const dados = {nome:[...p.peca].slice(0,24).join('').trimEnd()}
  const preco = centavos(p.total / p.qtd)
  if (preco) dados.preco = moeda(preco)
  return dados
}
export function textoWhats(p) {
  const assunto = {
    orcamento:'Segue o orçamento', fila:'Seu pedido entrou na fila',
    imprimindo:'A impressão começou', pronto:'Seu pedido está pronto',
    entregue:'Pedido entregue. Agradeço pela compra'
  }[p.etapa]
  const prazo = p.entrega && p.etapa !== 'entregue' ? '\nEntrega em '+p.entrega.split('-').reverse().join('/')+'.' : ''
  return 'Olá'+(p.cliente ? ', '+p.cliente : '')+'!\n'+assunto+'!\n'+p.qtd+' × '+p.peca+'\nTotal de '+moeda(p.total)+'.'+prazo
}
export function linkWhats(p) {
  const f = (p.fone || '').replace(/\D/g,'')
  return 'https://wa.me/'+([10,11].includes(f.length) ? '55' : '')+f+'?text='+encodeURIComponent((t=>t.toWellFormed?.()??t)(textoWhats(p)))
}

const escapar = v => v.replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&')
function dobrar(linha) {
  const enc = new TextEncoder()
  let bytes = 0, saida = ''
  for (const c of linha) {
    const tamanho = enc.encode(c).length
    if (bytes+tamanho > 75) {
      saida += '\r\n '
      bytes = 1
    }
    saida += c
    bytes += tamanho
  }
  return saida
}
export function agenda(p) {
  if (!data(p.entrega)) throw new Error('Informe a data de entrega.')
  const fim = new Date(Date.parse(p.entrega)+86400000)
  if (fim.getUTCFullYear()>9999) throw new Error('Data fora do limite da agenda.')
  const compacto = s => s.replace(/[-:]/g,'')
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PrintOS//Pedidos//PT-BR','BEGIN:VEVENT',
    'UID:'+escapar(p.id)+'@printos', 'DTSTAMP:'+compacto(new Date().toISOString().split('.')[0])+'Z',
    'DTSTART;VALUE=DATE:'+compacto(p.entrega),'DTEND;VALUE=DATE:'+compacto(fim.toISOString().slice(0,10)),
    'SUMMARY:'+escapar('Entregar '+p.qtd+' × '+p.peca+(p.cliente ? ' para '+p.cliente : '')),
    'DESCRIPTION:'+escapar(p.nota || ''),'END:VEVENT','END:VCALENDAR',''
  ].map(dobrar).join('\r\n')
}
export function copia(lista) {
  return JSON.stringify({versao:1,pedidos:unicos(lista)},null,2)
}
export function restaurar(texto, atuais=[]) {
  let doc
  const erro = new Error('Arquivo inválido. Escolha uma cópia de Pedidos do PrintOS.')
  try { doc = JSON.parse(texto) } catch { throw erro }
  if (doc?.versao !== 1 || !Array.isArray(doc.pedidos)) throw erro
  for (const item of doc.pedidos) {
    const p = normalizar(item)
    if (!p || typeof item.total !== 'number' || item.total < 0 || !Number.isFinite(item.total)) throw erro
    if (Object.keys(p).some(k => k !== 'total' && item[k] !== p[k])) throw erro
  }
  const lista = unicos([...atuais,...doc.pedidos])
  if (lista.length > 500) throw new Error('A cópia ultrapassa o limite de 500 pedidos.')
  return lista
}
