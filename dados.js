'use strict';
// Critérios transcritos da ABNT NBR 15575:2013. Confirmar na edição aplicável ao projeto.
const CRITERIOS = {
  D1: ['15575-1, 16.1.1', 'Pé-direito mínimo de 2,50 m. Em vestíbulos, halls, corredores, sanitários e despensas, 2,30 m. Com vigas ou tetos inclinados, ao menos 80 % do teto na altura mínima; o restante, 2,30 m.'],
  D2: ['15575-3, 17.2.1', 'Planicidade do piso: irregularidade de até 3 mm com régua de 2 m, em qualquer direção. Não vale para mudança de plano nem acabamento em relevo.'],
  D3: ['15575-3, 9.2.1', 'Desnível abrupto no mesmo ambiente: até 5 mm sem tratamento; acima disso, exige sinalização. Áreas comuns: NBR 9050.'],
  D4: ['15575-3, 9.2.2', 'Frestas ou juntas sem preenchimento no piso: no máximo 4 mm (exceto juntas de movimentação externas).'],
  D5: ['15575-3, 9.3.1', 'Piso sem arestas contundentes.'],
  D6: ['15575-3, 9.1.1', 'Coeficiente de atrito conforme NBR 13818, Anexo N, em áreas molhadas, rampas, escadas comuns e terraços. Pedir especificação ou laudo do material.'],
  D7: ['15575-3, 10.4.1', 'Área molhada: face inferior e encontros secos após lâmina de no mínimo 10 mm por 72 h. É ensaio: pedir o registro; em campo, procurar manchas.'],
  D8: ['15575-4, 10.2.2', 'Parede junto a área molhável: sem umidade perceptível no ambiente vizinho.'],
  D9: ['15575-4, 7.2.2.3', 'Fissura em parede é tolerável se não for vista a olho nu a 1,00 m, em cone de até 60° (interno: 250 lux ou mais; fachada: luz natural sem nebulosidade). Internamente, também se a soma dos comprimentos não passar de 0,1 m por m² de parede.'],
  D10: ['15575-4, 7.2.2.3', 'Som cavo tolerável em parede, sem descontinuidade nem risco de queda: interno, até 0,15 m² por área ou 15 % do elemento; fachada, até 0,10 m² ou 5 % do pano.'],
  D11: ['15575-4, 10.1.1', 'Fachada e junção janela-parede estanques à chuva. Esquadrias: NBR 10821-2.'],
  D12: ['15575-4, 7.7.1', 'Guarda-corpos conforme NBR 14718. Pedir comprovação.'],
  D13: ['15575-6, 15.5.1', 'Esgoto sem retorno de gases nem quebra do fecho hídrico (NBR 8160).'],
  D14: ['15575-6, 10.1.2', 'Peças de utilização de água sem vazamento (NBR 5626).'],
  D15: ['15575-6, 9.1.1', 'Tubulações, equipamentos e acessórios hidrossanitários aterrados conforme NBR 5410. Não cobre as tomadas em geral.'],
  D16: ['15575-1, 5.4.3', 'Manual de uso, operação e manutenção conforme NBR 14037, com os prazos de garantia. Prazos: ver NBR 17170 e a data do projeto.']
};

const i = (texto, ...refs) => ({texto, refs});
// PADRÃO DE AJUDA: para dar exemplos a qualquer item, envolva-o assim:
//   comAjuda(i('Texto do item'), 'Explicação curta', [['Situação', 'O que fazer'], ...])
// Se mudar o texto de um item já usado, passe o texto antigo em "id" para não perder respostas salvas.
const comAjuda = (item, texto, exemplos = [], id) => ({...item, ajuda: {texto, exemplos}, id});

const AJUDA_CERTIFICADOS = comAjuda(i('Laudos ou certificados pedidos (quando houver motivo)'),
  'Comprovam que o material atende à norma dele: certificado de produto, laudo de laboratório ou ficha do fabricante (vale menos). Não se pede material por material: peça só do item com problema ou dúvida. Se não entregarem, marque NA e anote "solicitado e não apresentado".',
  [['Piso escorregadio em área molhada ou varanda', 'Laudo do coeficiente de atrito'],
   ['Guarda-corpo frouxo ou duvidoso', 'Ensaio conforme a NBR 14718'],
   ['Infiltração ou mancha perto de área molhada', 'Registro do teste de estanqueidade'],
   ['Esquadria deixando passar água', 'Ensaio conforme a NBR 10821'],
   ['Porta corta-fogo (áreas comuns)', 'Certificação do produto']],
  'Certificados de conformidade dos materiais');

const AJUDA_SOM = ['Bata de leve com o martelo de borracha ou bastão e compare o som. Um som oco indica peça ou reboco possivelmente solto.', [
  ['Som diferente em relação às peças vizinhas', 'Marcar o contorno com fita e fotografar'],
  ['Peça oca, trincada ou estufada', 'NC, com atenção ao risco de soltar'],
  ['Parede com área oca', 'Medir a área e comparar com o limite D10']]];
const AJUDA_PRUMO = ['Prumo é a parede na vertical, planicidade é a falta de ondulações e esquadro é o canto a 90°.', [
  ['Prumo', 'Encostar o nível ou prumo em mais de um ponto da parede'],
  ['Planicidade', 'Encostar a régua de 2 m em várias direções e medir a folga'],
  ['Esquadro', 'Marcar 60 cm numa parede e 80 cm na outra: a diagonal deve dar 100 cm']]];
const AJUDA_DR = ['O DR desliga a energia quando há fuga de corrente, protegendo contra choque. Teste com a energia ligada, avisando quem estiver no imóvel. Este teste não mede a sensibilidade do DR.', [
  ['Apertou o botão "T" e desarmou', 'OK; religar em seguida'],
  ['Apertou e não desarmou', 'NC'],
  ['Não existe DR no quadro', 'NC e conferir o projeto'],
  ['Sem energia', 'NA, anotando o motivo']]];
const AJUDA_TERRA = ['Use o testador de tomada, que indica pelas luzes se há terra e se os fios estão trocados. É uma verificação simples: não mede a qualidade do aterramento.', [
  ['Testador indica ligação correta', 'OK'],
  ['Indica falta de terra ou inversão', 'NC, anotando qual tomada'],
  ['Sem energia', 'NA, anotando o motivo'],
  ['Dúvida no resultado', 'Pedir verificação por eletricista, sem abrir o quadro ou a tomada']]];

const DIM = ['Dimensões', [i('Área e medidas conforme planta e contrato'), i('Pé-direito conforme projeto','D1'), i('Acabamentos conforme memorial')]];
const PISO = ['Piso, rodapé e soleira', [i('Sem peças trincadas, riscadas ou manchadas','D5'), comAjuda(i('Sem som cavo'), ...AJUDA_SOM), i('Nível, planicidade e sem ressaltos','D2','D3'), i('Rejunte contínuo e uniforme','D4'), i('Rodapés e soleiras bem fixados')]];
const PAREDE = ['Paredes e teto', [i('Sem fissuras ou trincas','D9'), comAjuda(i('Revestimento sem som cavo ou descolamento','D10'), ...AJUDA_SOM), i('Sem manchas, umidade ou bolhas','D7','D8'), comAjuda(i('Prumo, planicidade e esquadro'), ...AJUDA_PRUMO), i('Pintura uniforme, sem falhas ou respingos'), i('Forro de gesso sem fissuras ou desníveis')]];
const PORTA = ['Portas', [i('Abre e fecha sem arrastar'), i('Fechadura, maçaneta, dobradiças e chaves'), i('Folha e batente sem danos; pintura completa')]];
const JANELA = ['Janelas', [i('Abre, corre e trava corretamente'), i('Vidros sem riscos, trincas ou folgas'), i('Vedação, peitoril e drenos sem falhas','D11'), i('Sem ferrugem ou pintura descascando')]];
const ELET = ['Elétrica', [i('Pontos conforme projeto'), i('Tomadas energizadas, tensão correta'), i('Interruptores e iluminação funcionando'), i('Espelhos fixos e alinhados')]];
const COMUNS = [DIM, PISO, PAREDE, PORTA, JANELA, ELET];

// chave, rótulo, nome do ambiente, quantidade inicial, grupos de itens
const TIPOS = [
  ['sala','Salas','Sala',1, [...COMUNS, ['Sala', [i('Pontos de TV, dados e telefone'), i('Previsão e dreno de ar-condicionado (se no memorial)')]]]],
  ['quarto','Quartos','Quarto',2, [...COMUNS, ['Quarto', [i('Previsão e dreno de ar-condicionado (se no memorial)')]]]],
  ['banheiro','Banheiros (incluindo suítes e DCE)','Banheiro',1, [...COMUNS, ['Louças, metais e água', [
    i('Vaso firme, sem trincas; descarga funciona e não vaza'), i('Lavatório e bancada firmes, sem trincas'), i('Metais, registros e sifão sem vazamento ou danos','D14'),
    i('Ponto do chuveiro em altura adequada, sem vazar'), i('Caimento do box leva a água ao ralo, sem empoçar'), i('Ralos escoam; sem retorno de mau cheiro','D13'),
    i('Sem manchas no entorno e no teto abaixo (impermeabilização)','D7'), i('Desnível ou contenção do box','D3'), i('Ventilação ou exaustão funcionando')]]]],
  ['cozinha','Cozinhas','Cozinha',1, [...COMUNS, ['Cozinha', [
    i('Bancada nivelada, sem trincas; água não empoça'), i('Cuba escoa bem'), i('Torneira, registros e sifão sem vazamentos ou danos','D14'),
    i('Flexíveis e ligações secos após uso','D14'), i('Ponto de filtro e de lava-louças'), i('Ponto de gás identificado, com registro e ventilação')]]]],
  ['servico','Áreas de serviço','Área de serviço',1, [...COMUNS, ['Área de serviço', [
    i('Tanque firme, escoa bem, sem vazamento','D14'), i('Pontos de máquina de lavar (água e esgoto)'), i('Caimento do piso leva a água ao ralo'), i('Ralo desobstruído','D13'), i('Aquecedor ou previsão: exaustão e ventilação')]]]],
  ['varanda','Varandas e sacadas','Varanda',1, [DIM, PISO, PAREDE, PORTA, ELET, ['Varanda', [
    i('Guarda-corpo firme, sem ferrugem (testar sem apoiar o corpo)','D12'), i('Caimento e ralo com teste de água'), i('Fachada e revestimento visíveis sem falhas','D9','D10','D11')]]]],
  ['outro','Outros cômodos (escritório, despensa, corredor)','Cômodo',0, COMUNS],
  ['vaga','Vagas de garagem','Vaga',1, [['Vaga', [i('Posição, dimensões e demarcação conforme contrato'), i('Piso sem danos, empoçamento ou infiltração no teto')]]]],
  ['deposito','Depósitos / hobby box','Depósito',0, [['Depósito', [i('Porta e fechadura funcionando'), i('Sem umidade ou infiltração'), i('Medidas conforme contrato')]]]]
];

const GERAL = ['Documentos e geral', [
  ['Documentos recebidos', [i('Memorial descritivo'), i('Contrato e material de venda'), i('Projetos (arquitetura, elétrica, hidrossanitária, gás)'), i('Habite-se e AVCB'), i('Manual do proprietário','D16'), AJUDA_CERTIFICADOS]],
  ['Entrada e instalações gerais', [i('Porta de entrada: fechaduras, olho mágico, campainha e numeração'), i('Interfone funcionando'), i('Quadro de disjuntores identificado, com tampa e sem fios soltos'), comAjuda(i('DR presente e botão de teste desarma'), ...AJUDA_DR), comAjuda(i('Aterramento conferido','D15'), ...AJUDA_TERRA), i('Medidores identificados; leituras anotadas')]]
]];
