/**
 * CRIA UM ARRAY AUXILIAR que lista as 12 notas cromáticas, em ordem.
 * Onde notas alteradas em # ficam no index impar, e em b ficam na lista notasEnarmonicas
 * (Funções e constantes como notasCromaticas e notasEnarmonicas são importadas via script-escalasNEW.js)
 */

/**
 * Cria a Tabela de Intervalos Dinâmica e aplica destaque.
 * @param {number} tonicaIndex - Índice da nota base.
 * @param {Array<string>} escalaNotas - Array das notas que compõem a escala (para destaque).
 * @param {boolean} prefereBemol - Se for true, usa nomenclatura em bemol na linha 1.
 */
function gerarTabelaDeIntervalos(tonicaIndex, escalaNotas, prefereBemol) {
  let html = `<table class="interval-table">`;
  const tabelaContainer = document.getElementById("tabelaIntervalosResultado");

  // A Tabela é construída sempre a partir da Tônica (0 semitons) até a Oitava (12 semitons)
  const notasParaTabela = [];
  const grausParaTabela = [];
  
  // LINHA 1: Nomes das Notas
  for (let i = 0; i <= 12; i++) {
    const absoluteIndex = (tonicaIndex + i) % 12;
    
    // Obtém o nome da nota com base na preferência (Função global de script-escalasNEW.js)
    let nota = getCorrectedNoteName(absoluteIndex, prefereBemol);
    
    // A tônica (i=0) e a oitava (i=12) devem usar o nome corrigido da própria tônica.
    if (i === 0 || i === 12) {
      nota = getCorrectedNoteName(tonicaIndex, prefereBemol); 
    }
    
    notasParaTabela.push(nota);
    
    // Obtém o nome do grau (Ex: "3ªb", "5ª")
    const grauObj = nomenclaturaGrausIntervalos.find(g => g.semitons === i);
    grausParaTabela.push(grauObj ? grauObj.grau : i); // Usa o número de semitons como fallback
  }


  // CRUCIAL PARA O DESTAQUE: Cria um array com todas as representações enharmônicas válidas
  let escalaNotasEnarmonicas = [...escalaNotas];
  
  // Adiciona as enarmônicas das notas da escala.
  escalaNotas.forEach(nota => {
      const index = getChromaticIndex(nota); // Usa função global de script-escalasNEW.js
      if (index !== -1) {
          // Tenta adicionar a versão bemol
          if (notasEnarmonicas[index] && notasEnarmonicas[index] !== nota) {
              escalaNotasEnarmonicas.push(notasEnarmonicas[index]);
          } 
          // Tenta adicionar a versão sustenido
          const sharpName = notasCromaticas[index]; 
          if (sharpName && sharpName !== nota) {
               escalaNotasEnarmonicas.push(sharpName);
          }
      }
  });

  // Limpa o array e garante que todas as notas estejam em MAIÚSCULAS para comparação segura.
  escalaNotasEnarmonicas = Array.from(new Set(escalaNotasEnarmonicas.map(n => n.toUpperCase())));


  // --- INÍCIO DA MONTAGEM HTML ---
  // Quatro linhas com rótulo à esquerda, para que um iniciante saiba o que é
  // cada número: Nota / Intervalo / Tons / Semitons (= casas no braço).
  const inScale = (nota) => escalaNotasEnarmonicas.includes(nota.toUpperCase().replace(/X/g, '##'));
  const colorClass = (nota) => (typeof NOTE_COLORS !== 'undefined' && NOTE_COLORS[nota]) ? NOTE_COLORS[nota] : 'color-default';
  const tonicaNome = notasParaTabela[0];

  const rowLabel = (titulo, sub) =>
    `<th scope="row" class="it-label"><span class="it-label__title">${titulo}</span>` +
    (sub ? `<span class="it-label__sub">${sub}</span>` : '') + `</th>`;

  // LINHA 1: Nomes das Notas (C, C#, D, D#, ...) — com a cor de cada nota, como no braço
  html += `<tr>${rowLabel('Nota', '')}`;
  notasParaTabela.forEach((nota, index) => {
    const classeDestaque = inScale(nota) ? "note-in-scale" : "";
    const classeTonica = index === 0 ? "tonic-note" : "";
    const classeOitava = index === 12 ? "octave-note" : "";
    html += `<td class="note-cell ${colorClass(nota)} ${classeDestaque} ${classeTonica} ${classeOitava}" data-col="${index}">${nota}</td>`;
  });
  html += `</tr>`;

  // LINHA 2: Graus/Intervalos (T, 2ªb, 2ª, 3ªb, ...)
  html += `<tr>${rowLabel('Intervalo', 'nome da distância')}`;
  for (let i = 0; i <= 12; i++) {
    const classeDestaque = inScale(notasParaTabela[i]) ? "note-in-scale" : "";
    html += `<td class="degree-cell ${classeDestaque}" data-col="${i}">${grausParaTabela[i]}</td>`;
  }
  html += `</tr>`;

  // LINHA 3: Tons (0, ½, 1, 1½ ...)
  html += `<tr>${rowLabel('Tons', '½ = semitom')}`;
  for (let i = 0; i <= 12; i++) {
    const classeDestaque = inScale(notasParaTabela[i]) ? "note-in-scale" : "";
    html += `<td class="semitone-cell tone-cell ${classeDestaque}" data-col="${i}">${formatarTons(i)}</td>`;
  }
  html += `</tr>`;

  // LINHA 4: Semitons = casas no braço / teclas no piano
  html += `<tr>${rowLabel('Semitons', 'casas no braço')}`;
  for (let i = 0; i <= 12; i++) {
    const classeDestaque = inScale(notasParaTabela[i]) ? "note-in-scale" : "";
    html += `<td class="semitone-cell ${classeDestaque}" data-col="${i}">${i}</td>`;
  }
  html += `</tr>`;

  // --- FIM DA MONTAGEM HTML ---
  html += `</table>`;

  // Legenda viva: explica a coluna sob o mouse/toque
  html += `<div class="it-legend" id="intervalLegend" aria-live="polite">` +
          `<span class="it-legend__hint">Passe o mouse ou toque numa coluna para entender o intervalo — clique para ouvir.</span></div>`;

  tabelaContainer.innerHTML = html;
  _wireIntervalTable(tabelaContainer, notasParaTabela, grausParaTabela, tonicaIndex, tonicaNome);
}

/** 0 → "0", 1 → "½", 2 → "1", 3 → "1½" … */
function formatarTons(semitons) {
  const inteiros = Math.floor(semitons / 2);
  const meio = semitons % 2 === 1;
  if (inteiros === 0) return meio ? '½' : '0';
  return meio ? inteiros + '½' : String(inteiros);
}

/**
 * Explicação de cada intervalo em linguagem simples, com uma música de
 * referência (as duas primeiras notas da melodia formam o intervalo).
 */
const INTERVAL_GUIDE = {
  0:  { nome: 'Tônica', texto: 'A nota de partida. Tudo na tabela é medido a partir dela.', ref: '' },
  1:  { nome: '2ª menor', texto: 'Um semitom acima — a menor distância possível. Soa tensa, "apertada".', ref: 'Tema de "Tubarão"' },
  2:  { nome: '2ª maior', texto: 'Um tom acima. É o passo entre duas notas vizinhas da escala maior.', ref: '"Parabéns pra você"' },
  3:  { nome: '3ª menor', texto: 'Um tom e meio. A terça menor dá o som triste/melancólico do acorde menor.', ref: '"Hino Nacional" (bra-sil…)' },
  4:  { nome: '3ª maior', texto: 'Dois tons. A terça maior dá o som alegre/aberto do acorde maior.', ref: '"Oh When the Saints"' },
  5:  { nome: '4ª justa', texto: 'Dois tons e meio. Som estável e "aberto"; muito usada em hinos e fanfarras.', ref: '"Here Comes the Bride"' },
  6:  { nome: '4ª aumentada / 5ª diminuta (trítono)', texto: 'Três tons, bem no meio da oitava. O intervalo mais tenso — pede resolução.', ref: 'Tema de "Os Simpsons"' },
  7:  { nome: '5ª justa', texto: 'Três tons e meio. O intervalo mais estável depois da oitava; base do power chord.', ref: 'Tema de "Star Wars"' },
  8:  { nome: '6ª menor', texto: 'Quatro tons. Som dramático, de suspense.', ref: '"Love Story" (tema)' },
  9:  { nome: '6ª maior', texto: 'Quatro tons e meio. Som doce e aberto.', ref: '"My Way" / "Jingle Bells" (dashing…)' },
  10: { nome: '7ª menor', texto: 'Cinco tons. Dá o som de blues e de acorde dominante (7).', ref: 'Tema de "Star Trek"' },
  11: { nome: '7ª maior', texto: 'Cinco tons e meio. Um semitom abaixo da oitava; som sofisticado (maj7, bossa).', ref: '"Take On Me" (refrão)' },
  12: { nome: '8ª (oitava)', texto: 'Seis tons: a mesma nota, mais aguda. 12 semitons = 12 casas no braço.', ref: '"Somewhere Over the Rainbow"' }
};

/** Destaque de coluna, legenda e áudio ao passar/tocar na tabela. */
function _wireIntervalTable(container, notas, graus, tonicaIndex, tonicaNome) {
  const table = container.querySelector('.interval-table');
  const legend = container.querySelector('#intervalLegend');
  if (!table || !legend) return;
  const hintHTML = legend.innerHTML;
  let current = -1;

  function describe(col) {
    const g = INTERVAL_GUIDE[col] || { nome: graus[col], texto: '', ref: '' };
    const casas = col === 1 ? '1 casa' : col + ' casas';
    const inScale = table.querySelector(`.note-cell[data-col="${col}"]`).classList.contains('note-in-scale');
    legend.innerHTML =
      `<b class="it-legend__name">${g.nome}</b>` +
      `<span class="it-legend__notes">${tonicaNome} → ${notas[col]}</span>` +
      `<span class="it-legend__dist">${formatarTons(col)} ${col === 2 ? 'tom' : 'tons'} · ${col} semiton${col === 1 ? '' : 's'} · ${casas} no braço</span>` +
      `<span class="it-legend__text">${g.texto}${g.ref ? ' <i>Lembra: ' + g.ref + '.</i>' : ''}</span>` +
      (col > 0 ? `<span class="it-legend__scale">${inScale ? '✓ está na escala' : '— fora da escala'}</span>` : '');
  }

  function setCol(col) {
    if (col === current) return;
    table.querySelectorAll('td.is-hover').forEach(td => td.classList.remove('is-hover'));
    current = col;
    if (col < 0) { legend.innerHTML = hintHTML; return; }
    table.querySelectorAll(`td[data-col="${col}"]`).forEach(td => td.classList.add('is-hover'));
    describe(col);
  }

  table.addEventListener('mouseover', e => {
    const td = e.target.closest('td[data-col]');
    if (td) setCol(Number(td.dataset.col));
  });
  table.addEventListener('mouseleave', () => setCol(-1));
  table.addEventListener('click', e => {
    const td = e.target.closest('td[data-col]');
    if (!td) return;
    const col = Number(td.dataset.col);
    setCol(col);
    // Ouvir o intervalo: tônica e depois a nota (melódico), então as duas juntas
    if (typeof AudioEngine !== 'undefined' && AudioEngine.isSupported && AudioEngine.isSupported()) {
      const base = 60 + tonicaIndex;
      const env = { attack: 0.005, decay: 0.15, sustain: 0.55, release: 0.9 };
      AudioEngine.playNote(base, undefined, env);
      if (col > 0) {
        setTimeout(() => AudioEngine.playNote(base + col, undefined, env), 380);
        setTimeout(() => { AudioEngine.playNote(base, undefined, env); AudioEngine.playNote(base + col, undefined, env); }, 900);
      }
    }
  });
}
