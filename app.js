'use strict';
const $ = s => document.querySelector(s);
const tela = $('#tela');
let db, atual = null, pilha = [], filaGravacao = Promise.resolve();

function el(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else e[k] = v;
  }
  e.append(...filhos.filter(f => f !== null && f !== undefined && f !== false));
  return e;
}
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(aviso.t); aviso.t = setTimeout(() => a.hidden = true, 4000); }

// ---------- armazenamento ----------
function abrir() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open('vistorias', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('v', {keyPath: 'id'}); r.result.createObjectStore('f', {keyPath: 'id'}); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}
function op(loja, modo, fn) {
  return new Promise((ok, erro) => {
    const t = db.transaction(loja, modo), r = fn(t.objectStore(loja));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => erro(t.error);
  });
}
const ler = (l, id) => op(l, 'readonly', s => s.get(id));
const todos = l => op(l, 'readonly', s => s.getAll());
const por = (l, o) => op(l, 'readwrite', s => s.put(o));
const tirar = (l, id) => op(l, 'readwrite', s => s.delete(id));
function salvar() {
  const v = atual;
  v.alterado = Date.now();
  filaGravacao = filaGravacao.then(() => por('v', v)).catch(() => aviso('Não consegui salvar. Verifique o espaço do celular.'));
  return filaGravacao;
}
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- navegação ----------
function ir(fn) { pilha.push(fn); history.pushState(null, ''); desenhar(); }
function trocar(fn) { pilha[pilha.length - 1] = fn; desenhar(); }
async function desenhar() {
  tela.replaceChildren();
  $('#voltar').hidden = pilha.length < 2;
  await pilha[pilha.length - 1]();
  window.scrollTo(0, 0);
}
$('#voltar').onclick = () => history.back();
function tema(escuro) {
  document.documentElement.classList.toggle('escuro', escuro);
  $('#tema').textContent = escuro ? '☀️' : '🌙';
  $('#tema').ariaLabel = escuro ? 'Usar tema claro' : 'Usar tema escuro';
  document.querySelector('meta[name=theme-color]').content = escuro ? '#111a26' : '#1f3a5f';
}
tema(localStorage.getItem('tema') === 'escuro');
$('#tema').onclick = () => {
  const escuro = !document.documentElement.classList.contains('escuro');
  localStorage.setItem('tema', escuro ? 'escuro' : 'claro');
  tema(escuro);
};
window.onpopstate = () => { if (pilha.length > 1) { pilha.pop(); desenhar(); } };

// ---------- progresso ----------
const gruposDe = c => c.tipo === 'geral' ? GERAL[1] : TIPOS.find(t => t[0] === c.tipo)[4];
const chave = (grupo, item) => grupo + '|' + (item.id || item.texto);
function contar(v, c) {
  let total = 0, feitos = 0, nc = 0;
  for (const [g, itens] of gruposDe(c)) for (const it of itens) {
    total++;
    const r = v.respostas[c.id]?.[chave(g, it)];
    if (r?.s) feitos++;
    if (r?.s === 'NC') nc++;
  }
  return {total, feitos, nc};
}
function barra(p) {
  const x = el('i'); x.style.width = (p.total ? 100 * p.feitos / p.total : 0) + '%';
  return el('div', {}, el('div', {class: 'suave'}, `${p.feitos} de ${p.total} itens`, p.nc ? el('span', {class: 'nc'}, ` · ${p.nc} NC`) : null), el('div', {class: 'barra'}, x));
}

// ---------- meus dados (fixos, valem para todas as vistorias novas) ----------
function perfil() {
  let p = {}; try { p = JSON.parse(localStorage.getItem('rt') || '{}'); } catch {}
  return {responsavel: p.responsavel || '', registro: p.registro || ''};
}
function meusDados() {
  $('#titulo').textContent = 'Meus dados';
  const p = perfil();
  const nome = el('input', {value: p.responsavel}), registro = el('input', {value: p.registro});
  tela.append(el('p', {class: 'suave'}, 'Preencha uma vez. Estes dados entram em todas as vistorias novas e só mudam quando você alterar aqui.'),
    el('div', {class: 'card'}, el('label', {}, 'Responsável técnico', nome), el('label', {}, 'CREA ou CAU', registro)),
    el('button', {class: 'pri', onclick: () => {
      localStorage.setItem('rt', JSON.stringify({responsavel: nome.value.trim(), registro: registro.value.trim()}));
      aviso('Dados salvos.');
      history.back();
    }}, 'Salvar'));
}
function cartaoPerfil() {
  const p = perfil();
  return el('div', {class: 'card linha', id: 'perfil'},
    el('div', {}, el('b', {}, p.responsavel || 'Responsável não informado'), el('div', {class: 'suave'}, p.registro ? `CREA / CAU: ${p.registro}` : 'CREA / CAU não informado')),
    el('button', {onclick: () => ir(meusDados)}, 'Alterar'));
}

// ---------- tela inicial ----------
async function inicio() {
  $('#titulo').textContent = 'Vistorias';
  atual = null;
  tela.append(cartaoPerfil(), el('button', {class: 'pri', onclick: () => ir(cadastro)}, '+ Nova vistoria'));
  const lista = (await todos('v')).sort((a, b) => b.alterado - a.alterado);
  if (!lista.length) tela.append(el('p', {class: 'suave'}, 'Nenhuma vistoria ainda.'));
  for (const v of lista) {
    const soma = v.comodos.map(c => contar(v, c)).reduce((a, b) => ({total: a.total + b.total, feitos: a.feitos + b.feitos, nc: a.nc + b.nc}));
    tela.append(el('div', {class: 'card', onclick: () => { atual = v; ir(ambientes); }},
      el('b', {}, v.info.cliente || 'Sem nome'), el('div', {class: 'suave'}, [v.info.endereco, v.info.unidade, v.info.data.split('-').reverse().join('/')].filter(Boolean).join(' · ')), barra(soma)));
  }
  const arq = el('input', {type: 'file', accept: '.json,application/json', hidden: true, onchange: () => importar(arq.files[0])});
  tela.append(el('h2', {}, 'Cópia de segurança'), el('button', {class: 'cheio', onclick: () => arq.click()}, 'Importar vistoria salva'), arq);
}

// ---------- cadastro ----------
const CAMPOS = [['cliente','Cliente / proprietário'],['endereco','Endereço'],['unidade','Bloco e unidade'],['construtora','Construtora / incorporadora'],['data','Data da vistoria','date'],['protocolo','Data do protocolo do projeto','date'],['responsavel','Responsável técnico'],['registro','CREA ou CAU'],['art','ART / RRT nº'],['ligacoes','Água, energia e gás ligados? Leituras']];
function cadastro() {
  $('#titulo').textContent = 'Nova vistoria';
  const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const campos = {}, qt = {};
  const f = el('div', {class: 'card'});
  for (const [k, nome, tipo] of CAMPOS) {
    if (k === 'responsavel' || k === 'registro') continue;
    campos[k] = el('input', {type: tipo || 'text', value: k === 'data' ? hoje : ''});
    f.append(el('label', {}, nome, campos[k]));
  }
  const q = el('div', {class: 'card'});
  for (const [t, rotulo, , inicial] of TIPOS) {
    qt[t] = inicial;
    const n = el('b', {}, String(inicial));
    const muda = d => { qt[t] = Math.max(0, Math.min(20, qt[t] + d)); n.textContent = qt[t]; };
    q.append(el('div', {class: 'linha', id: 'q-' + t}, el('span', {}, rotulo), el('div', {class: 'passo'},
      el('button', {type: 'button', ariaLabel: 'menos', onclick: () => muda(-1)}, '−'), n, el('button', {type: 'button', ariaLabel: 'mais', onclick: () => muda(1)}, '+'))));
  }
  tela.append(cartaoPerfil(), f, el('h2', {}, 'Composição do imóvel'), q, el('button', {class: 'pri', onclick: async () => {
    const info = Object.fromEntries(Object.entries(campos).map(([k, c]) => [k, c.value.trim()]));
    Object.assign(info, perfil());
    const comodos = [{id: 'geral', tipo: 'geral', nome: GERAL[0]}];
    for (const [t, , nome] of TIPOS) for (let k = 1; k <= qt[t]; k++) comodos.push({id: novoId(), tipo: t, nome: qt[t] > 1 ? `${nome} ${k}` : nome});
    atual = {id: novoId(), info, comodos, respostas: {}, proximaFoto: 1};
    await salvar();
    navigator.storage?.persist?.();
    trocar(ambientes);
  }}, 'Criar checklist'));
}

// ---------- ambientes ----------
function ambientes() {
  const v = atual;
  $('#titulo').textContent = v.info.cliente || 'Vistoria';
  for (const c of v.comodos) {
    tela.append(el('div', {class: 'card', onclick: () => ir(() => comodo(c))}, el('b', {}, c.nome), barra(contar(v, c))));
  }
  const confirma = el('div', {class: 'card', hidden: true}, el('p', {}, 'Excluir esta vistoria e todas as fotos? Não dá para desfazer.'),
    el('button', {class: 'cheio perigo', onclick: async () => {
      await filaGravacao;
      for (const id of fotosDe(v)) await tirar('f', id);
      await tirar('v', v.id);
      history.back();
    }}, 'Sim, excluir'), el('button', {class: 'cheio', onclick: () => confirma.hidden = true}, 'Cancelar'));
  tela.append(el('h2', {}, 'Vistoria'),
    el('button', {class: 'pri', onclick: () => ir(dadosLaudo)}, 'Gerar laudo (PDF)'),
    el('button', {class: 'cheio', onclick: () => exportar(v)}, 'Exportar cópia de segurança'),
    el('button', {class: 'cheio perigo', onclick: () => confirma.hidden = false}, 'Excluir vistoria'), confirma);
}
const fotosDe = v => Object.values(v.respostas).flatMap(r => Object.values(r).flatMap(x => (x.fotos || []).map(f => f.id)));

// ---------- itens de um ambiente ----------
function comodo(c) {
  const v = atual;
  $('#titulo').textContent = c.nome;
  const resumo = el('div', {class: 'card'}, barra(contar(v, c)));
  tela.append(resumo);
  const atualizaResumo = () => resumo.replaceChildren(barra(contar(v, c)));
  for (const [g, itens] of gruposDe(c)) {
    tela.append(el('h2', {}, g));
    for (const it of itens) tela.append(cartao(c, chave(g, it), it, atualizaResumo));
  }
  tela.append(el('button', {class: 'pri', onclick: () => history.back()}, 'Voltar aos ambientes'));
}
function cartao(c, k, it, atualizaResumo) {
  const v = atual;
  const resp = () => ((v.respostas[c.id] ||= {})[k] ||= {s: '', desc: '', fotos: []});
  const card = el('div', {class: 'card'}), crit = el('div'), detalhe = el('div'), botoes = el('div', {class: 'opc'});
  const refs = it.refs.map(r => el('button', {class: 'ref', onclick: () => {
    if (crit.dataset.r === r) { crit.replaceChildren(); delete crit.dataset.r; return; }
    crit.dataset.r = r;
    crit.replaceChildren(el('div', {class: 'crit'}, el('b', {}, `NBR ${CRITERIOS[r][0]} (ed. 2013)`), el('div', {}, CRITERIOS[r][1])));
  }}, r + ' ?'));
  let ajuda = null, botaoAjuda = null;
  if (it.ajuda) {
    ajuda = el('div', {class: 'crit', hidden: true}, el('div', {}, it.ajuda.texto),
      ...it.ajuda.exemplos.map(([quando, fazer]) => el('div', {class: 'ex'}, el('b', {}, quando), el('div', {}, '→ ' + fazer))));
    botaoAjuda = el('button', {class: 'ref', ariaExpanded: 'false', onclick: () => {
      ajuda.hidden = !ajuda.hidden;
      botaoAjuda.ariaExpanded = String(!ajuda.hidden);
      botaoAjuda.textContent = ajuda.hidden ? 'ⓘ Exemplos' : 'ⓘ Fechar';
    }}, 'ⓘ Exemplos');
  }
  const pintar = () => {
    const r = v.respostas[c.id]?.[k];
    for (const b of botoes.children) b.classList.toggle('sel', b.textContent === r?.s);
    detalhe.replaceChildren();
    if (r?.s === 'NC' || r?.s === 'NA' || r?.fotos?.length || r?.desc) detalhar(r);
    else if (r?.s === 'OK') detalhe.append(el('button', {class: 'ref mais', onclick: () => { detalhe.replaceChildren(); detalhar(r); }}, '+ Foto'));
  };
  const detalhar = r => {
    const texto = el('textarea', {rows: 3, value: r.desc, placeholder: r.s === 'NA' ? 'Motivo (opcional). Ex.: solicitado e não apresentado' : r.s === 'NC' ? 'Descreva o problema e o local exato' : 'Observação (opcional)', oninput: () => { r.desc = texto.value; salvar(); }});
    const fotos = el('div', {class: 'fotos'});
    for (const f of r.fotos) {
      const img = el('img', {alt: `Foto ${f.n}`});
      ler('f', f.id).then(x => { if (x) img.src = x.dados; });
      let armado = false;
      const apagar = el('button', {class: 'perigo', onclick: async () => {
        if (!armado) { armado = true; apagar.textContent = 'Confirmar'; return; }
        r.fotos = r.fotos.filter(x => x.id !== f.id);
        await salvar(); await tirar('f', f.id); pintar();
      }}, 'Apagar');
      fotos.append(el('div', {class: 'foto'}, img, el('div', {}, `Foto ${f.n}`), apagar));
    }
    const entrada = (extra, rotulo) => {
      const inp = el('input', {type: 'file', accept: 'image/*', hidden: true, ...extra, onchange: async () => {
        for (const arq of inp.files) {
          try {
            const id = novoId();
            await por('f', {id, dados: await reduzir(arq)});
            r.fotos.push({id, n: v.proximaFoto++, data: hojeISO(extra.capture ? Date.now() : arq.lastModified || Date.now())});
            await salvar();
          } catch { aviso('Não consegui guardar a foto.'); }
        }
        pintar();
      }});
      return el('span', {}, el('button', {onclick: () => inp.click()}, rotulo), inp);
    };
    detalhe.append(el('label', {}, 'Descrição', texto), fotos, el('div', {class: 'opc'}, entrada({capture: 'environment'}, '📷 Tirar foto'), entrada({multiple: true}, 'Da galeria')));
  };
  for (const s of ['OK', 'NC', 'NA']) botoes.append(el('button', {class: s, onclick: () => {
    const r = resp(); r.s = r.s === s ? '' : s; salvar(); pintar(); atualizaResumo();
  }}, s));
  card.append(...[el('div', {}, it.texto), el('div', {}, ...refs, botaoAjuda), crit, ajuda, botoes, detalhe].filter(Boolean));
  pintar();
  return card;
}
async function reduzir(arq) {
  const bmp = await createImageBitmap(arq, {imageOrientation: 'from-image'});
  const e = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const cv = el('canvas', {width: Math.round(bmp.width * e), height: Math.round(bmp.height * e)});
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', 0.8);
}

// ---------- cópia de segurança ----------
async function exportar(v) {
  await filaGravacao;
  const fotos = [];
  for (const id of fotosDe(v)) { const f = await ler('f', id); if (f) fotos.push(f); }
  const blob = new Blob([JSON.stringify({app: 'vistoria-chaves', versao: 1, vistoria: v, fotos})], {type: 'application/json'});
  const nome = `vistoria-${(v.info.cliente || 'sem-nome').replace(/[^\p{L}\p{N}]+/gu, '-')}-${v.info.data}.json`;
  const a = el('a', {href: URL.createObjectURL(blob), download: nome});
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  aviso('Cópia salva na pasta Downloads.');
}
async function importar(arq) {
  if (!arq) return;
  try {
    const d = JSON.parse(await arq.text()), v = d.vistoria;
    if (d.app !== 'vistoria-chaves' || !v?.id || !v.info || !v.respostas || !v.comodos?.every(c => c.tipo === 'geral' || TIPOS.some(t => t[0] === c.tipo))) throw 0;
    if (await ler('v', v.id)) { aviso('Essa vistoria já está no aparelho; nada foi alterado.'); return; }
    for (const f of d.fotos) if (String(f.dados).startsWith('data:image/')) await por('f', {id: f.id, dados: f.dados});
    await por('v', v);
    desenhar();
    aviso('Vistoria importada.');
  } catch { aviso('Arquivo inválido.'); }
}

abrir().then(d => { db = d; pilha = [inicio]; desenhar(); if (!perfil().responsavel && !perfil().registro) ir(meusDados); }).catch(() => aviso('Este navegador não permite salvar dados.'));
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
