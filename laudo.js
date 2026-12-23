'use strict';
const dataBR = d => d ? d.split('-').reverse().join('/') : 'não informada';
const hojeISO = (t = Date.now()) => new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const DOCS = 'Documentos recebidos';

// Reúne o que foi respondido. As fotos são renumeradas na ordem em que aparecem no laudo.
function apurar(v) {
  const r = {nc: [], na: [], pendentes: [], docs: [], fotos: [], ok: 0};
  for (const c of v.comodos) {
    let faltam = 0;
    for (const [g, itens] of gruposDe(c)) for (const it of itens) {
      const x = v.respostas[c.id]?.[chave(g, it)];
      const nums = (x?.fotos || []).map(f => {
        r.fotos.push({...f, n: r.fotos.length + 1, ambiente: c.nome, texto: it.texto, s: x.s});
        return r.fotos.length;
      });
      const linha = {ambiente: c.nome, grupo: g, texto: it.texto, refs: it.refs, s: x?.s || '', desc: (x?.desc || '').trim(), nums};
      if (g === DOCS) r.docs.push(linha);
      else if (linha.s === 'NC') r.nc.push(linha);
      else if (linha.s === 'NA') r.na.push(linha);
      else if (linha.s === 'OK') r.ok++;
      if (!linha.s && g !== DOCS) faltam++;
    }
    if (faltam) r.pendentes.push({ambiente: c.nome, faltam});
  }
  return r;
}

function composicao(v) {
  return TIPOS.map(([t, rotulo]) => [v.comodos.filter(c => c.tipo === t).length, rotulo]).filter(x => x[0]).map(([n, rotulo]) => `${rotulo}: ${n}`).join('; ');
}

const CAMPOS_LAUDO = [
  ['hora', 'Horário da vistoria', () => ''],
  ['cidade', 'Cidade (para local e data da assinatura)', () => ''],
  ['acompanhantes', 'Acompanhantes', () => ''],
  ['descricao', 'Descrição do imóvel e dos sistemas', v => `Unidade autônoma com a seguinte composição. ${composicao(v)}.`],
  ['objetivo', 'Objetivo', () => 'Constatar as condições físicas, o funcionamento e a conformidade aparente da unidade em relação ao memorial descritivo, aos projetos e aos documentos apresentados.'],
  ['finalidade', 'Finalidade', () => 'Subsidiar o recebimento do imóvel (entrega das chaves).'],
  ['metodologia', 'Metodologia', () => 'Vistoria de recebimento, visual e funcional, dos elementos aparentes e acessíveis, com lista de verificação por ambiente e registro fotográfico, tendo como referência a norma IBAPE-MG 004 (2016).'],
  ['limitacoes', 'Pressupostos e condições limitantes', () => 'Foram verificados apenas os elementos aparentes e acessíveis na data da vistoria. O trabalho não inclui diagnóstico de origem ou causa das não conformidades, ensaios destrutivos nem vícios ocultos. Os testes dependem do fornecimento de água, energia e gás informado na identificação.'],
  ['documentacao', 'Considerações sobre a documentação', () => ''],
  ['advertencia', 'Informe de advertência: risco à solidez ou à segurança (deixe vazio se não houver)', () => ''],
  ['conclusao', 'Conclusão e considerações finais', v => {
    const a = apurar(v);
    return a.nc.length
      ? `Na data da vistoria foram registradas ${a.nc.length} não conformidade(s), relacionadas neste laudo, cuja correção se recomenda antes do recebimento definitivo, com nova vistoria para conferência.`
      : 'Na data da vistoria não foram registradas não conformidades nos itens verificados.';
  }]
];
const valorLaudo = (v, k) => v.laudo?.[k] ?? CAMPOS_LAUDO.find(c => c[0] === k)[2](v);

function dadosLaudo() {
  const v = atual;
  v.laudo ||= {};
  for (const [k, x] of Object.entries(perfil())) if (!v.info[k] && x) { v.info[k] = x; salvar(); }
  $('#titulo').textContent = 'Dados do laudo';
  const ident = el('div', {class: 'card'});
  for (const [k, nome, tipo] of CAMPOS) {
    const c = el('input', {type: tipo || 'text', value: v.info[k] || '', oninput: () => { v.info[k] = c.value; salvar(); }});
    ident.append(el('label', {}, nome, c));
  }
  const textos = el('div', {class: 'card'});
  for (const [k, nome] of CAMPOS_LAUDO) {
    const curto = ['hora', 'cidade', 'acompanhantes'].includes(k);
    const c = el(curto ? 'input' : 'textarea', {value: valorLaudo(v, k), oninput: () => { v.laudo[k] = c.value; salvar(); }});
    if (k === 'hora') c.type = 'time';
    else if (!curto) c.rows = 4;
    textos.append(el('label', {}, nome, c));
  }
  const a = apurar(v);
  const falta = a.pendentes.reduce((s, p) => s + p.faltam, 0);
  tela.append(el('h2', {}, 'Identificação'), ident, el('h2', {}, 'Textos do laudo'), textos);
  if (falta) tela.append(el('div', {class: 'card nc'}, `Atenção: ${falta} item(ns) sem resposta. O laudo vai declarar que eles não foram verificados.`));
  tela.append(el('button', {class: 'pri', onclick: () => ir(verLaudo)}, 'Ver laudo'));
}

async function verLaudo() {
  const v = atual, i = v.info, a = apurar(v);
  $('#titulo').textContent = 'Laudo';
  const protocoloAntigo = i.protocolo && i.protocolo < '2013-07-19';
  const referencia = refs => protocoloAntigo ? '' : [...new Set(refs.map(r => CRITERIOS[r][0]))].map(s => 'NBR ' + s).join('; ');
  const normas = protocoloAntigo
    ? `Projeto protocolado em ${dataBR(i.protocolo)}, antes de 19/07/2013: a ABNT NBR 15575 não foi usada como referência.`
    : `Data do protocolo do projeto: ${dataBR(i.protocolo)}. As seções da ABNT NBR 15575 citadas são da edição de 2013; a aplicabilidade depende dessa data e da edição então vigente.`;

  const doc = el('article', {id: 'laudo'});
  let n = 0;
  const sec = (titulo, ...corpo) => doc.append(el('h3', {}, `${++n}. ${titulo}`), ...corpo);
  const par = t => el('p', {}, t);
  const tabela = (cab, linhas) => el('table', {},
    el('thead', {}, el('tr', {}, ...cab.map(c => el('th', {}, c)))),
    el('tbody', {}, ...linhas.map(l => el('tr', {}, ...l.map(c => el('td', {}, String(c)))))));

  doc.append(el('h1', {}, 'Laudo de vistoria de recebimento de imóvel'));
  sec('Identificação', tabela(['Campo', 'Informação'], [
    ['Contratante', i.cliente], ['Localização', [i.endereco, i.unidade].filter(Boolean).join(', ')], ['Construtora / incorporadora', i.construtora],
    ['Data e hora da vistoria', [dataBR(i.data), valorLaudo(v, 'hora')].filter(Boolean).join(' às ')], ['Acompanhantes', valorLaudo(v, 'acompanhantes')],
    ['Responsável técnico', i.responsavel], ['CREA / CAU', i.registro], ['ART / RRT', i.art], ['Água, energia, gás e leituras', i.ligacoes]
  ].map(([c, x]) => [c, x || 'não informado'])));
  sec('Objetivo', par(valorLaudo(v, 'objetivo')));
  sec('Finalidade', par(valorLaudo(v, 'finalidade')));
  sec('Metodologia', par(valorLaudo(v, 'metodologia')), par(normas));
  sec('Pressupostos e condições limitantes', par(valorLaudo(v, 'limitacoes')));
  const situacao = {OK: 'Recebido', NC: 'Não apresentado', NA: 'Não se aplica', '': 'Não registrado'};
  sec('Documentação analisada', tabela(['Documento', 'Situação', 'Observação'], a.docs.map(d => [d.texto, situacao[d.s], [d.desc, d.nums.length ? `Foto ${d.nums.join(', ')}` : ''].filter(Boolean).join(' · ')])),
    par(valorLaudo(v, 'documentacao') || ''));
  sec('Descrição do imóvel', par(valorLaudo(v, 'descricao')));
  const adv = valorLaudo(v, 'advertencia').trim();
  if (adv) sec('Informe de advertência', el('p', {class: 'alerta'}, adv));
  sec('Não conformidades', a.nc.length
    ? tabela(['Nº', 'Ambiente', 'Item', 'Descrição', 'Referência', 'Foto'], a.nc.map((x, k) => [k + 1, x.ambiente, `${x.grupo}: ${x.texto}`, x.desc || 'Sem descrição', referencia(x.refs), x.nums.join(', ')]))
    : par('Nenhuma não conformidade registrada nos itens verificados.'));
  const ressalvas = [par(`Itens verificados e conformes: ${a.ok}.`)];
  if (a.na.length) ressalvas.push(el('h4', {}, 'Itens não aplicáveis ou não testados'), tabela(['Ambiente', 'Item', 'Motivo', 'Foto'], a.na.map(x => [x.ambiente, x.texto, x.desc || 'não informado', x.nums.join(', ')])));
  if (a.pendentes.length) ressalvas.push(el('h4', {}, 'Itens NÃO verificados'), tabela(['Ambiente', 'Quantidade de itens sem verificação'], a.pendentes.map(p => [p.ambiente, p.faltam])));
  sec('Ressalvas', ...ressalvas);
  sec('Conclusão', par(valorLaudo(v, 'conclusao')));

  const imagens = [];
  if (a.fotos.length) {
    const grade = el('div', {class: 'relatorio'});
    for (const f of a.fotos) {
      const img = el('img', {alt: `Foto ${f.n}`});
      const x = await ler('f', f.id);
      if (x) { img.src = x.dados; imagens.push(img.decode().catch(() => {})); }
      const estado = {OK: 'conforme', NC: 'não conforme', NA: 'não se aplica ou não testado'}[f.s] || 'sem classificação';
      grade.append(el('figure', {}, img, el('figcaption', {}, `Foto ${f.n} – ${f.ambiente}: ${f.texto} (${estado}). Data: ${dataBR(f.data || i.data)}`)));
    }
    sec('Relatório fotográfico', grade);
    grade.previousSibling.classList.add('pagina');
  }
  sec('Encerramento',
    par(`${valorLaudo(v, 'cidade') || '____________________'}, ${dataBR(hojeISO())}.`),
    el('div', {class: 'assina'}, el('div', {}, i.responsavel || 'Responsável técnico', el('br'), i.registro || 'CREA / CAU'), el('div', {}, i.cliente || 'Contratante', el('br'), 'Contratante')));

  await Promise.all(imagens);
  tela.append(el('button', {class: 'pri', onclick: () => {
    const antes = document.title;
    document.title = `Laudo ${i.cliente || 'vistoria'} ${i.data}`.replace(/[\\/:*?"<>|]+/g, '-');
    window.addEventListener('afterprint', () => document.title = antes, {once: true});
    window.print();
  }}, 'Salvar em PDF'), el('p', {class: 'suave'}, 'Na tela de impressão, escolha "Salvar como PDF", papel A4. Confira o texto antes de assinar.'), doc);
}
