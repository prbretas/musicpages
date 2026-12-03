/**
 * script-modes.js
 * Guia dos modos gregos: botão "Entender os modos" no hero da escala que abre
 * um painel explicando o modo selecionado em relação à sua tonalidade-mãe
 * (a escala maior de onde ele vem), à relativa menor e aos outros seis modos.
 *
 * Responde à dúvida clássica: "G mixolídio é o 5º grau de qual escala?" —
 * de C maior, que tem as mesmas notas de A menor. Nunca de E maior/menor.
 *
 * Sem build step, IIFE. Depende de InfoGuide.openHTML (script-info.js) e,
 * opcionalmente, de AudioEngine para tocar o modo.
 */

/* global document, window, InfoGuide, AudioEngine */

var ModesGuide = (function () {
  'use strict';

  var CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var CHROMATIC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  var FLAT_MAJOR_KEYS = { F: 1, Bb: 1, Eb: 1, Ab: 1, Db: 1, Gb: 1, Cb: 1 };

  /** Os sete modos, na ordem dos graus da escala maior. */
  var MODES = [
    { id: 'jonico', nome: 'Jônio', grau: '1', romano: 'I', familia: 'maior', formula: '1 2 3 4 5 6 7',
      intervalos: [0, 2, 4, 5, 7, 9, 11], caracteristica: null,
      cor: 'A escala maior comum. Alegre, estável, resolvida.',
      uso: 'Pop, folk, hinos, canções infantis. O "normal" de onde os outros partem.',
      acorde: 'Maj7', brilho: 2 },
    { id: 'dorico', nome: 'Dórico', grau: '2', romano: 'ii', familia: 'menor', formula: '1 2 b3 4 5 6 b7',
      intervalos: [0, 2, 3, 5, 7, 9, 10], caracteristica: 6,
      cor: 'Menor, mas com a 6ª maior: menos triste, mais "cool".',
      uso: 'Funk, soul, jazz modal ("So What"), rock (Santana), celta.',
      acorde: 'm7', brilho: 1 },
    { id: 'frigio', nome: 'Frígio', grau: '3', romano: 'iii', familia: 'menor', formula: '1 b2 b3 4 5 b6 b7',
      intervalos: [0, 1, 3, 5, 7, 8, 10], caracteristica: 2,
      cor: 'Menor com a 2ª menor: som espanhol, tenso, misterioso.',
      uso: 'Flamenco, metal, trilhas de suspense.',
      acorde: 'm7', brilho: -1 },
    { id: 'lidio', nome: 'Lídio', grau: '4', romano: 'IV', familia: 'maior', formula: '1 2 3 #4 5 6 7',
      intervalos: [0, 2, 4, 6, 7, 9, 11], caracteristica: 4,
      cor: 'Maior com a 4ª aumentada: sonhador, "flutuante", mágico.',
      uso: 'Trilhas de cinema (John Williams), Steve Vai, temas épicos.',
      acorde: 'Maj7(#11)', brilho: 3 },
    { id: 'mixolidio', nome: 'Mixolídio', grau: '5', romano: 'V', familia: 'maior', formula: '1 2 3 4 5 6 b7',
      intervalos: [0, 2, 4, 5, 7, 9, 10], caracteristica: 7,
      cor: 'Maior com a 7ª menor: alegre, mas com "pegada" de blues.',
      uso: 'Blues, rock clássico, country, forró, funk; acordes dominantes (7).',
      acorde: '7', brilho: 1 },
    { id: 'eolio', nome: 'Eólio', grau: '6', romano: 'vi', familia: 'menor', formula: '1 2 b3 4 5 b6 b7',
      intervalos: [0, 2, 3, 5, 7, 8, 10], caracteristica: null,
      cor: 'A escala menor natural. Triste, melancólica, introspectiva.',
      uso: 'Baladas, rock, pop melancólico, música clássica.',
      acorde: 'm7', brilho: 0 },
    { id: 'locrio', nome: 'Lócrio', grau: '7', romano: 'vii°', familia: 'diminuta', formula: '1 b2 b3 4 b5 b6 b7',
      intervalos: [0, 1, 3, 5, 6, 8, 10], caracteristica: 5,
      cor: 'Menor com 2ª e 5ª diminutas: instável, quase sem "casa".',
      uso: 'Raro como centro; aparece sobre acordes m7(b5) e no metal.',
      acorde: 'm7(b5)', brilho: -2 }
  ];

  /** Mapeia o tipo de escala do seletor para o índice do modo (0 = jônio). */
  var TYPE_TO_MODE = {
    maior: 0, jonico: 0, dorico: 1, frigio: 2, lidio: 3, mixolidio: 4, eolio: 5, menor_natural: 5, locrio: 6
  };

  var _last = null; // último scale-changed

  // ------------------------------------------------------------------
  // Teoria
  // ------------------------------------------------------------------
  function pc(name) {
    var n = String(name || '').replace('♯', '#').replace('♭', 'b');
    var i = CHROMATIC_SHARP.indexOf(n);
    if (i === -1) i = CHROMATIC_FLAT.indexOf(n);
    if (i === -1) {
      var alt = { 'E#': 5, 'B#': 0, 'Fb': 4, 'Cb': 11 };
      if (alt[n] !== undefined) return alt[n];
    }
    return i;
  }

  function noteName(index, flat) {
    return (flat ? CHROMATIC_FLAT : CHROMATIC_SHARP)[((index % 12) + 12) % 12];
  }

  function pretty(n) {
    return String(n).replace('#', '♯').replace(/b$/, '♭');
  }

  /**
   * Dado tônica e tipo, devolve o contexto: índice do modo, tonalidade-mãe
   * (maior), relativa menor e os sete modos com suas tônicas.
   */
  function analyze(tonica, tipo) {
    var modeIdx = TYPE_TO_MODE[tipo];
    if (modeIdx === undefined) return null;
    var t = pc(tonica);
    if (t === -1) return null;
    var parent = (t - MODES[modeIdx].intervalos[0] - [0, 2, 4, 5, 7, 9, 11][modeIdx] + 24) % 12;
    var flat = !!FLAT_MAJOR_KEYS[noteName(parent, true)] && noteName(parent, true) !== noteName(parent, false);
    // Preferência de bemol: tonalidades maiores com bemóis (F, Bb, Eb, Ab, Db, Gb)
    var parentName = flat ? noteName(parent, true) : noteName(parent, false);
    if (parentName === 'F') flat = true;
    var majorScale = [0, 2, 4, 5, 7, 9, 11].map(function (iv) { return (parent + iv) % 12; });
    var modes = MODES.map(function (m, i) {
      var root = majorScale[i];
      return {
        def: m,
        root: root,
        rootName: pretty(noteName(root, flat)),
        notes: m.intervalos.map(function (iv) { return pretty(noteName(root + iv, flat)); }),
        current: i === modeIdx
      };
    });
    return {
      tonica: pretty(noteName(t, flat)),
      modeIdx: modeIdx,
      mode: MODES[modeIdx],
      parent: parent,
      parentName: pretty(parentName),
      relativeMinor: pretty(noteName(parent + 9, flat)),
      flat: flat,
      modes: modes
    };
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function _notesRow(notes, highlightIdx) {
    return '<span class="mg-notes">' + notes.map(function (n, i) {
      return '<span class="mg-note' + (i === 0 ? ' mg-note--root' : '') + (highlightIdx != null && i === highlightIdx ? ' mg-note--char' : '') + '">' + esc(n) + '</span>';
    }).join('') + '</span>';
  }

  function _comparisonHTML(ctx) {
    var m = ctx.mode;
    if (m.caracteristica == null) {
      return '<p>' + esc(ctx.tonica + ' ' + m.nome) + ' é a própria escala ' + (m.familia === 'maior' ? 'maior' : 'menor natural') +
        ' de ' + esc(ctx.tonica) + ' — é a referência com que os outros modos são comparados.</p>';
    }
    var baseName = m.familia === 'maior' ? 'maior' : 'menor natural';
    var baseIv = m.familia === 'maior' ? MODES[0].intervalos : MODES[5].intervalos;
    var t = pc(ctx.tonica);
    var degree = m.caracteristica; // 1-based
    var modeNote = pretty(noteName(t + m.intervalos[degree - 1], ctx.flat));
    var baseNote = pretty(noteName(t + baseIv[degree - 1], ctx.flat));
    var dir = m.intervalos[degree - 1] < baseIv[degree - 1] ? 'um semitom abaixo' : 'um semitom acima';
    return '<p><strong>Comparado com ' + esc(ctx.tonica) + ' ' + baseName + '</strong> (mesma tônica), só uma nota muda: ' +
      'a <strong>' + degree + 'ª</strong> fica ' + dir + ' — <strong>' + esc(modeNote) + '</strong> em vez de ' + esc(baseNote) + '. ' +
      'Essa é a <strong>nota característica</strong> do ' + esc(m.nome.toLowerCase()) + ': é ela que dá a cor do modo. ' +
      'Para o modo soar, insista nela e volte sempre para a tônica ' + esc(ctx.tonica) + '.</p>';
  }

  function render(ctx) {
    var m = ctx.mode;
    var charIdx = m.caracteristica != null ? m.caracteristica - 1 : null;
    var modeFull = ctx.tonica + ' ' + m.nome;
    var html = '';

    // 1) Resposta direta
    html += '<div class="mg-answer">' +
      '<p class="mg-answer__big"><strong>' + esc(modeFull) + '</strong> é o <strong>' + m.grau + 'º modo</strong> de <strong>' + esc(ctx.parentName) + ' maior</strong>.</p>' +
      '<p>Tem exatamente as mesmas notas de <strong>' + esc(ctx.parentName) + ' maior</strong> e de <strong>' + esc(ctx.relativeMinor) + ' menor</strong> (a relativa). ' +
      'O que muda é qual nota soa como "casa": aqui é <strong>' + esc(ctx.tonica) + '</strong>.</p>' +
      _notesRow(ctx.modes[ctx.modeIdx].notes, charIdx) +
      '<p class="mg-formula">Fórmula: <code>' + m.formula + '</code> · acorde da tônica: <code>' + esc(ctx.tonica + m.acorde) + '</code></p>' +
      '</div>';

    // 2) A dúvida clássica
    html += '<h4>De qual tonalidade ele vem?</h4>' +
      '<p>Modos gregos nascem da <strong>escala maior</strong>: cada modo começa num grau dela. ' +
      esc(modeFull) + ' começa no ' + m.grau + 'º grau de ' + esc(ctx.parentName) + ' maior — por isso "é de" ' + esc(ctx.parentName) + ' maior ' +
      '<em>e também</em> de ' + esc(ctx.relativeMinor) + ' menor, porque as duas são a mesma coleção de notas (relativas). ' +
      'Não existe uma versão "de maior" e outra "de menor" do mesmo modo: é uma coisa só, vista de dois nomes.</p>' +
      '<p>' + esc(ctx.tonica) + ' aparece como grau em outras tonalidades também (é a 2ª de ' + esc(pretty(noteName(pc(ctx.tonica) - 2, ctx.flat))) + ' maior, a 4ª de ' +
      esc(pretty(noteName(pc(ctx.tonica) - 5, ctx.flat))) + ' maior…), mas aí o modo seria outro: <strong>o par tônica + modo define a tonalidade-mãe sem ambiguidade</strong>.</p>';

    // 3) Nota característica
    html += '<h4>O que dá a cor do modo</h4>' + _comparisonHTML(ctx) +
      '<p class="mg-cor">' + esc(m.cor) + ' <span class="mg-uso">Onde aparece: ' + esc(m.uso) + '</span></p>';

    // 4) Tabela dos 7 modos desta tonalidade-mãe
    html += '<h4>Os 7 modos de ' + esc(ctx.parentName) + ' maior — mesmas notas, sete "casas"</h4>' +
      '<div class="mg-table-wrap"><table class="mg-table"><thead><tr><th>Grau</th><th>Modo</th><th>Notas</th><th>Caráter</th><th></th></tr></thead><tbody>';
    ctx.modes.forEach(function (row) {
      var d = row.def;
      var ci = d.caracteristica != null ? d.caracteristica - 1 : null;
      html += '<tr class="' + (row.current ? 'is-current' : '') + ' mg-fam-' + d.familia + '">' +
        '<td class="mg-grau">' + d.romano + '</td>' +
        '<td class="mg-modo"><strong>' + esc(row.rootName + ' ' + d.nome) + '</strong><small>' + (d.familia === 'maior' ? 'tipo maior' : d.familia === 'menor' ? 'tipo menor' : 'tipo diminuto') + ' · ' + d.formula + '</small></td>' +
        '<td>' + _notesRow(row.notes, ci) + '</td>' +
        '<td class="mg-carater">' + esc(d.cor) + '</td>' +
        '<td><button type="button" class="btn-xs mg-play" data-root="' + row.root + '" data-mode="' + d.id + '" aria-label="Ouvir ' + esc(row.rootName + ' ' + d.nome) + '">▶</button></td>' +
        '</tr>';
    });
    html += '</tbody></table></div>' +
      '<p class="mg-brilho">Do mais "claro" ao mais "escuro": Lídio → Jônio → Mixolídio → Dórico → Eólio → Frígio → Lócrio. Cada passo abaixa uma nota em um semitom.</p>';

    // 5) Mesma tônica, outros climas (modos paralelos) — "E menor" não diz
    //    qual: eólio, dórico ou frígio, cada um de uma tonalidade-mãe
    html += '<h4>Quero ' + esc(ctx.tonica) + ' em outro clima — modos com a mesma tônica</h4>' +
      '<p>"' + esc(ctx.tonica) + ' maior" ou "' + esc(ctx.tonica) + ' menor" ainda não diz qual modo: há três de cada tipo, e cada um vem de uma tonalidade-mãe diferente. ' +
      'Só uma nota muda entre eles (em rosa).</p>' +
      '<div class="mg-table-wrap"><table class="mg-table"><thead><tr><th>Tipo</th><th>Modo</th><th>Notas</th><th>Vem de</th><th>Clima</th><th></th></tr></thead><tbody>';
    var t0 = pc(ctx.tonica);
    var order = [3, 0, 4, 1, 5, 2, 6]; // lídio, jônio, mixo, dórico, eólio, frígio, lócrio (do mais claro ao mais escuro)
    order.forEach(function (mi) {
      var d = MODES[mi];
      var parentRoot = (t0 - [0, 2, 4, 5, 7, 9, 11][mi] + 12) % 12;
      var parentNm = pretty(noteName(parentRoot, ctx.flat));
      var relMinor = pretty(noteName(parentRoot + 9, ctx.flat));
      var notes = d.intervalos.map(function (iv) { return pretty(noteName(t0 + iv, ctx.flat)); });
      var ci = d.caracteristica != null ? d.caracteristica - 1 : null;
      var tipo = d.familia === 'maior' ? 'maior' : d.familia === 'menor' ? 'menor' : 'diminuto';
      html += '<tr class="' + (mi === ctx.modeIdx ? 'is-current' : '') + '">' +
        '<td class="mg-grau">' + tipo + '</td>' +
        '<td class="mg-modo"><strong>' + esc(ctx.tonica + ' ' + d.nome) + '</strong><small>' + d.formula + '</small></td>' +
        '<td>' + _notesRow(notes, ci) + '</td>' +
        '<td class="mg-modo"><strong>' + esc(parentNm) + ' maior</strong><small>= ' + esc(relMinor) + ' menor · ' + d.grau + 'º grau</small></td>' +
        '<td class="mg-carater">' + esc(d.cor.split('.')[0]) + '.</td>' +
        '<td><button type="button" class="btn-xs mg-play" data-root="' + t0 + '" data-mode="' + d.id + '" aria-label="Ouvir ' + esc(ctx.tonica + ' ' + d.nome) + '">▶</button></td>' +
        '</tr>';
    });
    html += '</tbody></table></div>' +
      '<p class="mg-brilho">Exemplo: "E menor" pode ser E eólio (de G maior), E dórico (de D maior) ou E frígio (de C maior). ' +
      'Tocar ' + esc(ctx.tonica) + ' menor "normal" é tocar ' + esc(ctx.tonica) + ' eólio — dois nomes para a mesma coisa. ' +
      'E não precisa "pensar na mãe" para tocar: a tonalidade-mãe explica o parentesco e ajuda a achar os shapes no braço; quem define o que se ouve é o acorde que está soando.</p>';

    // 6) Como praticar
    html += '<h4>Como ouvir o modo de verdade</h4>' +
      '<ol>' +
      '<li>Toque (ou deixe soando) o acorde <strong>' + esc(ctx.tonica + m.acorde) + '</strong> — ele fixa ' + esc(ctx.tonica) + ' como casa.</li>' +
      '<li>Improvise com as notas acima, começando e terminando em ' + esc(ctx.tonica) +
      (charIdx != null ? ', e passe pela nota característica <strong>' + esc(ctx.modes[ctx.modeIdx].notes[charIdx]) + '</strong>' : '') + '.</li>' +
      '<li>Compare: toque o acorde de ' + esc(ctx.parentName) + ' e as mesmas notas viram ' + esc(ctx.parentName) + ' maior. É o acorde que decide o modo, não as notas.</li>' +
      '</ol>' +
      '<p class="info-tip">No braço, ligue "Intervalos (R, 3, 5…)" para ver cada nota como grau em relação a ' + esc(ctx.tonica) + '. No campo harmônico, o acorde I é o acorde do modo.</p>';

    return html;
  }

  function _renderNotModal(tonica, tipo) {
    return '<p>Os <strong>modos gregos</strong> são as sete "versões" da escala maior: a mesma sequência de notas começando de cada um dos seus graus. ' +
      'A escala selecionada (<strong>' + esc(tonica) + '</strong>, ' + esc(tipo) + ') não é um modo grego — ' +
      'menor harmônica, menor melódica, pentatônicas e blues são outras famílias, com modos próprios.</p>' +
      '<p>Para explorar os modos, escolha no seletor de escala um de: Jônio, Dórico, Frígio, Lídio, Mixolídio, Eólio ou Lócrio (ou Maior / Menor natural, que são Jônio e Eólio).</p>' +
      '<p class="info-tip">Dica: a pentatônica menor de ' + esc(tonica) + ' cabe dentro de ' + esc(tonica) + ' dórico, eólio e frígio; a pentatônica maior cabe em jônio, lídio e mixolídio.</p>';
  }


  // ------------------------------------------------------------------
  // Outras escalas (não são modos gregos): o que é, de onde vem, como usar
  // ------------------------------------------------------------------
  /**
   * Cada entrada: steps (intervalos em semitons a partir da tônica), formula,
   * familia ('maior'|'menor'|'simetrica'|'outra'), o que é, de onde vem
   * (relacoes = funções que recebem a tônica e devolvem {label, root, steps}),
   * notas-chave (índices na escala), uso, acordes e passos de prática.
   */
  function nn(i, f) { return pretty(noteName(i, f)); }

  var SCALE_GUIDE = {
    menor_harmonica: {
      nome: 'Menor Harmônica', familia: 'menor', steps: [0, 2, 3, 5, 7, 8, 11], formula: '1 2 b3 4 5 b6 7', chave: [6], acorde: 'm(Maj7)',
      oque: 'A escala menor natural com a 7ª elevada em um semitom (sensível). Esse semitom final puxa forte para a tônica.',
      origem: function (t, f) {
        return [
          { label: 'Vem da menor natural de ' + t + ' (eólio)', root: 0, steps: MODES[5].intervalos, nota: 'só a 7ª muda: sobe um semitom' },
          { label: 'Relativa maior: ' + nn(pc(t) + 3, f) + ' maior', root: 3, steps: MODES[0].intervalos, nota: 'mesma armadura, antes da alteração' }
        ];
      },
      porque: 'Foi criada para que o acorde V do tom menor seja dominante (com 3ª maior): em ' + '{T}' + ' menor, o V vira ' + '{V}7' + ' em vez de ' + '{V}m7' + '. É o som clássico da cadência V7 → im.',
      cor: 'Dramática, "árabe"/cigana por causa do salto de tom e meio entre a b6 e a 7.',
      uso: 'Música clássica, flamenco, metal neoclássico (Yngwie), tango, música árabe e klezmer; solos sobre o acorde V7 de um tom menor.',
      pratica: ['Toque {V}7 → {T}m e ouça a 7ª (nota-chave) resolvendo na tônica.', 'Improvise só no trecho em que o acorde V7 aparece; no resto use a menor natural.', 'Repare no salto b6 → 7 (3 semitons): é a assinatura da escala.']
    },
    menor_melodica: {
      nome: 'Menor Melódica', familia: 'menor', steps: [0, 2, 3, 5, 7, 9, 11], formula: '1 2 b3 4 5 6 7', chave: [5, 6], acorde: 'm(Maj7)',
      oque: 'A escala menor com 6ª e 7ª maiores: é a escala maior com a 3ª abaixada. Na tradição clássica desce como menor natural; no jazz é usada igual subindo e descendo.',
      origem: function (t, f) {
        return [
          { label: 'É ' + t + ' maior com a 3ª menor', root: 0, steps: MODES[0].intervalos, nota: 'só a 3ª muda' },
          { label: 'Corrige a menor harmônica', root: 0, steps: [0, 2, 3, 5, 7, 8, 11], nota: 'sobe também a 6ª para suavizar o salto b6–7' }
        ];
      },
      porque: 'Nasceu para evitar o salto "duro" da menor harmônica mantendo a sensível (7ª maior). No jazz é uma escala-mãe tão importante quanto a maior: seus modos dão a alterada, a lídia dominante e a lócria #2.',
      cor: 'Menor, mas suave e elegante; soa "sofisticada".',
      uso: 'Jazz, bossa nova, trilhas; sobre acordes m(Maj7), m6 e, nos seus modos, sobre dominantes alterados (7alt, 7#11).',
      pratica: ['Toque {T}m(Maj7) ou {T}m6 e deixe a 7ª maior soar.', 'Compare com {T} maior: só a 3ª muda — treine ouvir essa diferença.', 'Suba na melódica e desça na natural, como nos exercícios clássicos.']
    },
    pentatonica_maior: {
      nome: 'Pentatônica Maior', familia: 'maior', steps: [0, 2, 4, 7, 9], formula: '1 2 3 5 6', chave: [], acorde: '6/9',
      oque: 'Cinco notas: a escala maior sem a 4ª e a 7ª — justamente as duas que criam semitons. Sem semitons, nada "briga": tudo soa bem.',
      origem: function (t, f) {
        return [
          { label: 'Vem de ' + t + ' maior', root: 0, steps: MODES[0].intervalos, nota: 'retire a 4ª e a 7ª' },
          { label: 'Mesmas notas da pentatônica menor de ' + nn(pc(t) + 9, f), root: 9, steps: [0, 3, 5, 7, 10], nota: 'relativa — igual à relação maior/menor' }
        ];
      },
      porque: 'Por não ter semitons é a escala mais "segura" para improvisar: qualquer nota funciona sobre o acorde maior.',
      cor: 'Alegre, aberta, folclórica. Presente em música de quase todas as culturas.',
      uso: 'Country, folk, sertanejo, pop, rock sulista, música chinesa e celta; solos sobre acordes maiores e progressões I–IV–V.',
      pratica: ['No braço, ligue "Só pentatônica" com a escala maior: as notas que sobram são esta escala.', 'Toque {T} e {T}6/9 e improvise livremente — não há nota errada.', 'Pratique o "shape 1" do CAGED e depois mova para os outros.']
    },
    pentatonica_menor: {
      nome: 'Pentatônica Menor', familia: 'menor', steps: [0, 3, 5, 7, 10], formula: '1 b3 4 5 b7', chave: [], acorde: 'm7',
      oque: 'Cinco notas: a menor natural sem a 2ª e a 6ª. É a escala mais tocada da guitarra — a base do blues e do rock.',
      origem: function (t, f) {
        return [
          { label: 'Vem de ' + t + ' menor natural', root: 0, steps: MODES[5].intervalos, nota: 'retire a 2ª e a b6' },
          { label: 'Mesmas notas da pentatônica maior de ' + nn(pc(t) + 3, f), root: 3, steps: [0, 2, 4, 7, 9], nota: 'relativa' },
          { label: 'Cabe dentro de ' + t + ' dórico, eólio e frígio', root: 0, steps: MODES[1].intervalos, nota: 'por isso funciona sobre quase todo acorde menor' }
        ];
      },
      porque: 'Sem semitons e sem as notas que definem o modo (2ª e 6ª), funciona sobre acordes menores de qualquer tipo — e, no blues, até sobre acordes maiores/dominantes.',
      cor: 'Crua, direta, com "atitude". Soa a blues e rock imediatamente.',
      uso: 'Blues, rock, funk, soul, hip-hop; solos sobre {T}m, {T}m7 e sobre o blues de 12 compassos em {T}.',
      pratica: ['Toque {T}m7 e improvise; depois tente sobre {T}7 (blues) e ouça a "tensão boa".', 'Acrescente a b5 (nota azul) e você está na escala de blues.', 'Use bends na b3 e na b7 — é onde o blues mora.']
    },
    blues_maior: {
      nome: 'Blues Maior', familia: 'maior', steps: [0, 2, 3, 4, 7, 9], formula: '1 2 b3 3 5 6', chave: [2], acorde: '7 ou 6',
      oque: 'A pentatônica maior com uma nota a mais: a b3, a "nota azul", que escorrega para a 3ª maior.',
      origem: function (t, f) {
        return [
          { label: 'Pentatônica maior de ' + t + ' + b3', root: 0, steps: [0, 2, 4, 7, 9], nota: 'a nota azul entra entre a 2ª e a 3ª' },
          { label: 'Mesmas notas do blues menor de ' + nn(pc(t) + 9, f), root: 9, steps: [0, 3, 5, 6, 7, 10], nota: 'relativa' }
        ];
      },
      porque: 'A b3 passando para a 3ª imita a voz do cantor de blues "deslizando" para a nota. É a nota que não está na escala, mas que faz o estilo.',
      cor: 'Alegre com um toque de malícia; som de country-blues e rock-and-roll.',
      uso: 'Country, rockabilly, gospel, blues "alegre"; sobre acordes maiores e dominantes.',
      pratica: ['Toque b3 → 3 (hammer-on) resolvendo no acorde {T} — é a frase mais clássica do estilo.', 'Alterne com o blues menor de {T} no mesmo trecho: é o jogo maior/menor do blues.', 'Use sobre {T}7 nos compassos de I do blues de 12 compassos.']
    },
    blues_menor: {
      nome: 'Blues Menor', familia: 'menor', steps: [0, 3, 5, 6, 7, 10], formula: '1 b3 4 b5 5 b7', chave: [3], acorde: '7 ou m7',
      oque: 'A pentatônica menor com a b5 — a "nota azul" (blue note). Seis notas, uma delas feita para passar, não para parar.',
      origem: function (t, f) {
        return [
          { label: 'Pentatônica menor de ' + t + ' + b5', root: 0, steps: [0, 3, 5, 7, 10], nota: 'a nota azul entra entre a 4ª e a 5ª' },
          { label: 'Mesmas notas do blues maior de ' + nn(pc(t) + 3, f), root: 3, steps: [0, 2, 3, 4, 7, 9], nota: 'relativa' }
        ];
      },
      porque: 'A b5 é dissonante contra qualquer acorde — e é isso que dá a tensão do blues. Toque-a de passagem, entre a 4ª e a 5ª, com bend ou slide.',
      cor: 'A escala do blues e do rock pesado: tensa, expressiva, "suja" na medida.',
      uso: 'Blues, rock, hard rock, metal, funk; sobre {T}7, {T}m7 e o blues de 12 compassos.',
      pratica: ['Toque 4 → b5 → 5 em slide sobre o acorde {T}7.', 'Não pare na b5: use-a como ponte.', 'Combine com a pentatônica maior de {T} nos acordes maiores do blues.']
    },
    diminuta_tom_e_semitom: {
      nome: 'Diminuta (tom–semitom)', familia: 'simetrica', steps: [0, 2, 3, 5, 6, 8, 9, 11], formula: '1 2 b3 4 b5 b6 6 7', chave: [], acorde: 'dim7',
      oque: 'Oito notas alternando tom e semitom. Simétrica: repete-se a cada 3 semitons, então só existem 3 escalas diminutas diferentes.',
      origem: function (t, f) {
        return [
          { label: 'Mesma escala a partir de ' + nn(pc(t) + 3, f) + ', ' + nn(pc(t) + 6, f) + ' e ' + nn(pc(t) + 9, f), root: 3, steps: [0, 2, 3, 5, 6, 8, 9, 11], nota: 'as notas do acorde ' + t + 'dim7 são todas "tônicas"' },
          { label: 'Contém o acorde ' + t + 'dim7', root: 0, steps: [0, 3, 6, 9], nota: 'e mais quatro notas um tom acima de cada uma' }
        ];
      },
      porque: 'É a escala do acorde diminuto: todas as notas de {T}dim7 estão nela, e as outras quatro são "extensões" que combinam.',
      cor: 'Instável, tensa, giratória — o som de suspense e de acordes de passagem.',
      uso: 'Sobre acordes dim7 (jazz, choro, bossa) e em trilhas de suspense; a versão semitom–tom é usada sobre dominantes.',
      pratica: ['Toque {T}dim7 e suba a escala: repare que ela "gira" a cada 3 casas.', 'No choro/bossa, use nos acordes diminutos de passagem.', 'Pratique em 4 pontos do braço: a mesma digitação serve a cada 3 casas.']
    },
    diminuta_semitom_e_tom: {
      nome: 'Diminuta (semitom–tom)', familia: 'simetrica', steps: [0, 1, 3, 4, 6, 7, 9, 10], formula: '1 b2 b3 3 b5 5 6 b7', chave: [1, 4], acorde: '7(b9)',
      oque: 'Oito notas alternando semitom e tom — a mesma escala diminuta começando na outra ordem. É a escala dos acordes dominantes com b9 e #9.',
      origem: function (t, f) {
        return [
          { label: 'É a diminuta tom–semitom de ' + nn(pc(t) + 1, f), root: 1, steps: [0, 2, 3, 5, 6, 8, 9, 11], nota: 'mesmas notas, outro ponto de partida' },
          { label: 'Contém ' + t + '7, ' + t + '7(b9), ' + t + '7(#9) e ' + t + '13', root: 0, steps: [0, 4, 7, 10], nota: 'todas as tensões "bonitas" do dominante' }
        ];
      },
      porque: 'Sobre {T}7 ela traz b9, #9, #11 e 13 — as tensões típicas do jazz — sem a b13. É a primeira escala "de fora" que o jazzista aprende.',
      cor: 'Jazzística, tensa mas elegante; som de bebop e de dominante que vai resolver.',
      uso: 'Jazz, bossa, funk sofisticado; sobre {T}7 resolvendo para o acorde a uma 4ª acima ({IV}).',
      pratica: ['Toque {T}7(b9) → {IV} e improvise só no compasso do dominante.', 'Repare no padrão de 4 notas que se repete a cada 3 casas.', 'Compare com a mixolídia de {T}: as notas a mais são as tensões.']
    },
    tons_inteiros: {
      nome: 'Tons Inteiros', familia: 'simetrica', steps: [0, 2, 4, 6, 8, 10], formula: '1 2 3 #4 #5 b7', chave: [3, 4], acorde: '7(#5)',
      oque: 'Seis notas, todas a um tom de distância. Simétrica: repete-se a cada 2 semitons — só existem 2 escalas de tons inteiros.',
      origem: function (t, f) {
        return [
          { label: 'Mesma escala a partir de qualquer uma das suas notas', root: 2, steps: [0, 2, 4, 6, 8, 10], nota: 'nenhuma nota é "mais tônica" que a outra' },
          { label: 'Contém o acorde ' + t + '7(#5) / aug', root: 0, steps: [0, 4, 8, 10], nota: 'e as tensões 9 e #11' }
        ];
      },
      porque: 'Sem semitons e sem 5ª justa, ela não tem centro: dá sensação de sonho, de flutuar — o oposto da menor harmônica.',
      cor: 'Onírica, etérea, "sequência de sonho" no cinema; também cômica/misteriosa.',
      uso: 'Impressionismo (Debussy), jazz (Monk), trilhas; sobre acordes aumentados e 7(#5).',
      pratica: ['Toque {T}aug ou {T}7(#5) e deixe a escala flutuar.', 'Suba de 2 em 2 casas numa corda só: é a escala inteira.', 'Use no último compasso antes de resolver: o "sonho" acaba na tônica seguinte.']
    },
    cromatica: {
      nome: 'Cromática', familia: 'outra', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], formula: 'todas as 12 notas', chave: [], acorde: '—',
      oque: 'As doze notas, uma a cada semitom. Não é bem uma "escala" para improvisar: é o alfabeto completo de onde todas as outras tiram suas letras.',
      origem: function (t, f) {
        return [
          { label: 'Toda escala é um subconjunto dela', root: 0, steps: MODES[0].intervalos, nota: 'ex.: ' + t + ' maior usa 7 das 12' },
          { label: 'No braço: uma casa = uma nota da cromática', root: 0, steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], nota: '12 casas = oitava' }
        ];
      },
      porque: 'Serve para aprender o braço e o teclado (toda casa/tecla tem nome) e para as "notas de passagem" cromáticas que ligam duas notas de uma escala.',
      cor: 'Sem centro; em passagens rápidas soa a jazz/bebop, em acordes soa a cluster.',
      uso: 'Exercícios de técnica e de leitura; notas de passagem no jazz, choro e metal; aproximação cromática de acordes.',
      pratica: ['Suba uma corda inteira casa por casa dizendo o nome de cada nota.', 'Ligue duas notas vizinhas da escala com a cromática do meio (ex.: 4 → #4 → 5).', 'Toque o acorde {T} e aproxime cada nota dele por um semitom abaixo.']
    },
    egipcia: {
      nome: 'Egípcia (suspensa)', familia: 'outra', steps: [0, 2, 5, 7, 10], formula: '1 2 4 5 b7', chave: [2], acorde: 'sus4 ou 7sus4',
      oque: 'Pentatônica sem terça: nem maior nem menor. É a pentatônica "suspensa" — o 2º modo da pentatônica maior.',
      origem: function (t, f) {
        return [
          { label: 'Mesmas notas da pentatônica maior de ' + nn(pc(t) + 10, f), root: 10, steps: [0, 2, 4, 7, 9], nota: 'e da pentatônica menor de ' + nn(pc(t) + 7, f) },
          { label: 'Contém ' + t + 'sus4 e ' + t + '7sus4', root: 0, steps: [0, 5, 7, 10], nota: 'acordes sem terça' }
        ];
      },
      porque: 'Sem a 3ª, não define maior nem menor: fica "aberta", ambígua — ótima sobre acordes sus e em músicas modais.',
      cor: 'Aberta, antiga, cerimonial; som de trilha de filme épico e de música oriental.',
      uso: 'Música modal, trilhas, rock progressivo, jazz modal sobre {T}7sus4 e quartais.',
      pratica: ['Toque {T}sus4 e improvise: repare que nada define alegre/triste.', 'Troque para {T} maior e depois {T}m com as mesmas notas: a escala "aceita" os dois.', 'Construa acordes empilhando 4ªs com essas notas.']
    },
    hirajoshi: {
      nome: 'Hirajoshi (japonesa)', familia: 'menor', steps: [0, 2, 3, 7, 8], formula: '1 2 b3 5 b6', chave: [1, 4], acorde: 'm ou m(b6)',
      oque: 'Pentatônica japonesa com semitons (2–b3 e 5–b6). Diferente das pentatônicas ocidentais, os dois semitons dão o caráter.',
      origem: function (t, f) {
        return [
          { label: 'É ' + t + ' menor natural sem a 4ª e a b7', root: 0, steps: MODES[5].intervalos, nota: 'ficam os semitons 2–b3 e 5–b6' },
          { label: 'Afinação do koto (Hirajōshi)', root: 0, steps: [0, 2, 3, 7, 8], nota: 'as 5 cordas do instrumento' }
        ];
      },
      porque: 'Os semitons logo depois da 2ª e da 5ª criam a tensão típica da música tradicional japonesa.',
      cor: 'Melancólica, contemplativa, inconfundivelmente japonesa.',
      uso: 'Música japonesa tradicional, trilhas e games, metal e rock que buscam esse clima (Marty Friedman).',
      pratica: ['Toque {T}m e deixe a b6 "cair" na 5ª: é a frase típica.', 'Toque cada nota com vibrato lento, imitando o koto.', 'Compare com a pentatônica menor de {T}: troque 4 e b7 por 2 e b6.']
    },
    iwato: {
      nome: 'Iwato (japonesa)', familia: 'outra', steps: [0, 1, 5, 6, 10], formula: '1 b2 4 b5 b7', chave: [1, 3], acorde: 'dim ou 7(b9)',
      oque: 'Pentatônica japonesa muito tensa: dois semitons (1–b2, 4–b5) e sem 5ª justa. É o 5º modo da Hirajoshi.',
      origem: function (t, f) {
        return [
          { label: 'Mesmas notas da Hirajoshi de ' + nn(pc(t) + 4, f), root: 4, steps: [0, 2, 3, 7, 8], nota: 'outro ponto de partida' },
          { label: 'Cabe em ' + t + ' lócrio', root: 0, steps: MODES[6].intervalos, nota: 'b2, b5 e b7 em comum' }
        ];
      },
      porque: 'Sem 5ª justa e com a b2 colada na tônica, não há descanso: é a mais instável das pentatônicas.',
      cor: 'Sombria, tensa, cerimonial — som de teatro Nō e de trilhas de suspense.',
      uso: 'Música japonesa tradicional, trilhas, metal; sobre acordes m7(b5) e dominantes com b9.',
      pratica: ['Toque {T}dim ou {T}m7(b5) e explore a escala devagar.', 'Resolva a b2 na tônica no final de cada frase.', 'Compare com a Hirajoshi de ' + '{HIRA}' + ': mesmas notas, outra "casa".']
    }
  };
  SCALE_GUIDE.dupla_harmonica_maior = {
      nome: 'Dupla Harmônica Maior (Bizantina)', familia: 'maior', steps: [0, 1, 4, 5, 7, 8, 11], formula: '1 b2 3 4 5 b6 7', chave: [1, 5], acorde: ' ou Maj7',
      oque: 'A escala maior com a 2ª e a 6ª abaixadas. Fica com dois saltos de tom e meio (b2→3 e b6→7), e é isso que dá o som "oriental" imediato. Também chamada bizantina, árabe ou Hijaz Kar.',
      origem: function (t, f) {
        return [
          { label: 'É ' + t + ' maior com b2 e b6', root: 0, steps: MODES[0].intervalos, nota: 'duas notas abaixadas' },
          { label: 'Com b7 vira o frígio dominante de ' + t, root: 0, steps: [0, 1, 4, 5, 7, 8, 10], nota: 'a "prima" mais comum (flamenco)' },
          { label: 'Seu 4º modo é a menor húngara de ' + nn(pc(t) + 5, f), root: 5, steps: [0, 2, 3, 6, 7, 8, 11], nota: 'mesmas notas, "casa" na 4ª' },
          { label: 'Junta ' + t + ' maior harmônica e o frígio dominante', root: 0, steps: [0, 2, 4, 5, 7, 8, 11], nota: 'b6 da primeira, b2 da segunda' }
        ];
      },
      porque: 'As duas tensões (b2 e b6) estão a um semitom da tônica e da 5ª: cada uma "cai" na nota do acorde {T}. Por isso a escala soa tensa e resolvida ao mesmo tempo — perfeita para solos sobre {T} maior com clima oriental.',
      cor: 'Oriental, dramática, de deserto e de suspense épico.',
      uso: 'Surf rock ("Misirlou"), metal, trilhas, música árabe, grega e bizantina; solos sobre {T} e {T}Maj7.',
      pratica: ['Deixe {T} soando e toque b2 → 1 e b6 → 5: são as frases que definem a escala.', 'Compare com {T} frígio dominante trocando a 7ª: com 7ª maior é "bizantina", com b7 é "espanhola".', 'Ligue "Intervalos" no braço e localize os dois saltos de tom e meio (3 casas).']
    };
  SCALE_GUIDE.menor_hungara = {
      nome: 'Menor Húngara (Dupla Harmônica Menor)', familia: 'menor', steps: [0, 2, 3, 6, 7, 8, 11], formula: '1 2 b3 #4 5 b6 7', chave: [3, 6], acorde: 'm ou m(Maj7)',
      oque: 'A menor harmônica com a 4ª aumentada. Dois saltos de tom e meio (b3→#4 e b6→7) — a versão menor da dupla harmônica, também chamada cigana ou menor cigana.',
      origem: function (t, f) {
        return [
          { label: 'É ' + t + ' menor harmônica com #4', root: 0, steps: [0, 2, 3, 5, 7, 8, 11], nota: 'só a 4ª muda' },
          { label: 'É o 4º modo da dupla harmônica maior de ' + nn(pc(t) + 7, f), root: 7, steps: [0, 1, 4, 5, 7, 8, 11], nota: 'mesmas notas — a "irmã" maior' },
          { label: 'Comparada com ' + t + ' menor natural', root: 0, steps: MODES[5].intervalos, nota: '#4 e 7ª maior' }
        ];
      },
      porque: 'Atenção ao nome: "dupla harmônica menor" tem 3ª menor (b3), 2ª natural e #4 — não confundir com a dupla harmônica maior, que tem b2 e 3ª maior. As duas têm o mesmo par de saltos de tom e meio, só que em lugares diferentes.',
      cor: 'Cigana, dramática, ornamentada; melancolia intensa com dança.',
      uso: 'Música cigana e klezmer, Liszt e Brahms, metal sinfônico/neoclássico, jazz manouche; sobre {T}m e {T}m(Maj7).',
      pratica: ['Toque {T}m e a frase #4 → 5 → b6 → 5: é o ornamento cigano típico.', 'Suba a escala devagar e sinta os dois saltos de 3 casas.', 'Troque para a dupla harmônica maior de ' + '{V}' + ': são as mesmas notas, outra tônica.']
    };
  SCALE_GUIDE.frigio_dominante = {
      nome: 'Frígio Dominante (Espanhola)', familia: 'maior', steps: [0, 1, 4, 5, 7, 8, 10], formula: '1 b2 3 4 5 b6 b7', chave: [1, 2], acorde: '7',
      oque: 'O modo frígio com a 3ª maior — ou o 5º modo da menor harmônica. Tem a b2 "espanhola" e o acorde de tônica dominante (7). Também chamada Hijaz, espanhola ou frígia maior.',
      origem: function (t, f) {
        return [
          { label: 'É o 5º modo de ' + nn(pc(t) + 5, f) + ' menor harmônica', root: 5, steps: [0, 2, 3, 5, 7, 8, 11], nota: 'mesmas notas; aqui a "casa" é o V' },
          { label: 'É ' + t + ' frígio com 3ª maior', root: 0, steps: MODES[2].intervalos, nota: 'só a 3ª muda' },
          { label: 'Com 7ª maior vira a dupla harmônica maior de ' + t, root: 0, steps: [0, 1, 4, 5, 7, 8, 11], nota: 'a "prima" bizantina' }
        ];
      },
      porque: 'É a escala natural sobre o acorde {T}7 quando ele resolve para ' + '{IV}' + 'm (V7 → im do tom menor). Por isso o flamenco e o klezmer vivem nela: a cadência andaluza (Am–G–F–E) termina no E frígio dominante.',
      cor: 'Flamenco, Oriente Médio, calor e tensão; festiva e dramática ao mesmo tempo.',
      uso: 'Flamenco, klezmer, música árabe e judaica, metal; sobre {T}7 e {T}7(b9), e na cadência andaluza.',
      pratica: ['Toque {T}7 → {IV}m e improvise sobre o {T}7.', 'Toque a cadência andaluza em {IV} menor (im–bVII–bVI–V) e solte a escala no último acorde.', 'Compare com a dupla harmônica maior de {T}: só a 7ª muda.']
    };
  SCALE_GUIDE.maior_harmonica = {
      nome: 'Maior Harmônica', familia: 'maior', steps: [0, 2, 4, 5, 7, 8, 11], formula: '1 2 3 4 5 b6 7', chave: [5], acorde: 'Maj7',
      oque: 'A escala maior com a 6ª abaixada. É o "espelho" da menor harmônica: lá a 7ª sobe numa escala menor; aqui a 6ª desce numa escala maior.',
      origem: function (t, f) {
        return [
          { label: 'É ' + t + ' maior com b6', root: 0, steps: MODES[0].intervalos, nota: 'só a 6ª muda' },
          { label: 'Mesmas notas de ' + t + ' menor harmônica, exceto a 3ª', root: 0, steps: [0, 2, 3, 5, 7, 8, 11], nota: 'maior × menor harmônica' },
          { label: 'Com b2 vira a dupla harmônica maior de ' + t, root: 0, steps: [0, 1, 4, 5, 7, 8, 11], nota: 'o próximo passo "oriental"' }
        ];
      },
      porque: 'Explica os acordes "emprestados" mais usados no tom maior: {IV}m, bVI e o iiº — todos nascem da b6. Quando uma música em {T} maior passa por {IV}m, ela está usando a maior harmônica.',
      cor: 'Maior com uma sombra: doce, nostálgica, com uma surpresa na b6.',
      uso: 'Jazz e bossa (empréstimo modal), pop (cadência IVm → I), música clássica romântica; sobre {T}Maj7 e nos acordes {IV}m e bVI.',
      pratica: ['Toque {T} → {IV} → {IV}m → {T} e use a escala nos dois últimos acordes.', 'Compare com {T} maior: só a 6ª muda — ouça a "sombra".', 'Compare com {T} menor harmônica: só a 3ª muda.']
    };

  // Egípcia/Hirajoshi/Iwato: aliases do seletor
  SCALE_GUIDE.man_gong = SCALE_GUIDE.pentatonica_menor;
  SCALE_GUIDE.ritusen = SCALE_GUIDE.pentatonica_maior;

  function _fill(text, t, f) {
    var tp = pc(t);
    return text
      .replace(/\{T\}/g, pretty(t))
      .replace(/\{V\}/g, pretty(noteName(tp + 7, f)))
      .replace(/\{IV\}/g, pretty(noteName(tp + 5, f)))
      .replace(/\{HIRA\}/g, pretty(noteName(tp + 4, f)));
  }

  function _notesFrom(root, steps, f) {
    return steps.map(function (iv) { return pretty(noteName(root + iv, f)); });
  }

  function renderScale(tonica, tipo) {
    var g = SCALE_GUIDE[tipo];
    if (!g) return null;
    var t = pc(tonica);
    var f = /b$/.test(String(tonica).replace('♭', 'b')) || tonica === 'F';
    var tn = pretty(noteName(t, f));
    var notes = _notesFrom(t, g.steps, f);
    var famLabel = { maior: 'tipo maior', menor: 'tipo menor', simetrica: 'simétrica', outra: 'nem maior nem menor' }[g.familia];
    var html = '';

    html += '<div class="mg-answer">' +
      '<p class="mg-answer__big"><strong>' + esc(tn + ' ' + g.nome) + '</strong> · ' + famLabel + '</p>' +
      '<p>' + esc(g.oque) + '</p>' +
      '<span class="mg-notes">' + notes.map(function (n, i) {
        var cls = 'mg-note' + (i === 0 ? ' mg-note--root' : '') + (g.chave.indexOf(i) !== -1 ? ' mg-note--char' : '');
        return '<span class="' + cls + '">' + esc(n) + '</span>';
      }).join('') + '</span>' +
      '<p class="mg-formula">Fórmula: <code>' + esc(g.formula) + '</code>' + (g.acorde !== '—' ? ' · acorde da tônica: <code>' + esc(g.acorde.split(' ou ').map(function (a) { return tn + a; }).join(' ou ')) + '</code>' : '') + '</p>' +
      '</div>';

    html += '<h4>De onde ela vem</h4>';
    var rel = g.origem(tn, f);
    html += '<div class="mg-table-wrap"><table class="mg-table"><tbody>';
    rel.forEach(function (r) {
      html += '<tr><td class="mg-modo"><strong>' + esc(r.label) + '</strong>' + (r.nota ? '<small>' + esc(r.nota) + '</small>' : '') + '</td>' +
        '<td>' + _notesRow(_notesFrom(t + r.root, r.steps, f), null) + '</td>' +
        '<td><button type="button" class="btn-xs mg-play" data-root="' + ((t + r.root) % 12) + '" data-steps="' + r.steps.join(',') + '" aria-label="Ouvir">▶</button></td></tr>';
    });
    html += '</tbody></table></div>';
    html += '<p>' + _fill(esc(g.porque), tn, f) + '</p>';

    html += '<h4>Como soa e onde usar</h4>' +
      '<p class="mg-cor">' + esc(g.cor) + ' <span class="mg-uso">Onde aparece: ' + _fill(esc(g.uso), tn, f) + '</span></p>';

    html += '<h4>Como praticar</h4><ol>' + g.pratica.map(function (p) { return '<li>' + _fill(esc(p), tn, f) + '</li>'; }).join('') + '</ol>' +
      '<p class="info-tip">No braço, ligue "Intervalos (R, 3, 5…)" para ver cada nota como grau em relação a ' + esc(tn) + '. As notas em rosa são as que dão a cor desta escala.</p>';
    return html;
  }

  // ------------------------------------------------------------------
  // Áudio
  // ------------------------------------------------------------------
  function playMode(root, modeId) {
    if (typeof AudioEngine === 'undefined' || !AudioEngine.isSupported || !AudioEngine.isSupported()) return;
    var def = null;
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === modeId) def = MODES[i];
    if (!def) return;
    var base = 60 + root;
    var seq = def.intervalos.concat([12]);
    var env = { attack: 0.005, decay: 0.12, sustain: 0.5, release: 0.8 };
    seq.forEach(function (iv, i) {
      window.setTimeout(function () { AudioEngine.playNote(base + iv, undefined, env); }, i * 300);
    });
    // Acorde da tônica no fim, para fixar a "casa"
    var chord = def.familia === 'maior' ? [0, 4, 7, def.intervalos[6]] : def.familia === 'menor' ? [0, 3, 7, 10] : [0, 3, 6, 10];
    window.setTimeout(function () {
      chord.forEach(function (iv, i) {
        window.setTimeout(function () { AudioEngine.playNote(base + iv, undefined, { attack: 0.005, decay: 0.15, sustain: 0.6, release: 1.8 }); }, i * 40);
      });
    }, seq.length * 300 + 200);
  }

  function playSteps(root, steps) {
    if (typeof AudioEngine === 'undefined' || !AudioEngine.isSupported || !AudioEngine.isSupported()) return;
    var base = 60 + root;
    var seq = steps.concat([12]);
    var env = { attack: 0.005, decay: 0.12, sustain: 0.5, release: 0.8 };
    seq.forEach(function (iv, i) {
      window.setTimeout(function () { AudioEngine.playNote(base + iv, undefined, env); }, i * 280);
    });
  }

  // ------------------------------------------------------------------
  // UI
  // ------------------------------------------------------------------
  function open() {
    if (typeof InfoGuide === 'undefined' || !InfoGuide.openHTML) return;
    var tonica = _last ? _last.tonica : (document.getElementById('tonica') || {}).value;
    var tipo = _last ? _last.tipoEscala : (document.getElementById('tipoEscala') || {}).value;
    var ctx = analyze(tonica, tipo);
    var sel = document.getElementById('tipoEscala');
    var tipoLabel = sel && sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].textContent : tipo;
    if (ctx) {
      InfoGuide.openHTML('Modos gregos — ' + ctx.tonica + ' ' + ctx.mode.nome, '<div class="mg">' + render(ctx) + '</div>', true);
    } else {
      var scaleHTML = renderScale(tonica, tipo);
      if (scaleHTML) {
        InfoGuide.openHTML('Entender a escala — ' + pretty(tonica) + ' ' + SCALE_GUIDE[tipo].nome, '<div class="mg">' + scaleHTML + '</div>', true);
      } else {
        InfoGuide.openHTML('Modos gregos', '<div class="mg">' + _renderNotModal(pretty(tonica || ''), tipoLabel || '') + '</div>', false);
      }
    }
    var modal = document.querySelector('.info-modal');
    if (modal) {
      modal.querySelectorAll('.mg-play').forEach(function (b) {
        b.addEventListener('click', function () {
          var steps = b.getAttribute('data-steps');
          if (steps) playSteps(Number(b.getAttribute('data-root')), steps.split(',').map(Number));
          else playMode(Number(b.getAttribute('data-root')), b.getAttribute('data-mode'));
        });
      });
    }
  }

  function _buttonLabel() {
    var tipo = _last ? _last.tipoEscala : (document.getElementById('tipoEscala') || {}).value;
    return TYPE_TO_MODE[tipo] !== undefined ? 'Entender os modos' : 'Entender esta escala';
  }

  function _addButton() {
    var hero = document.getElementById('scaleHeroText');
    if (!hero) return;
    var existing = hero.querySelector('.scale-hero__modes');
    if (existing) { existing.querySelector('span').textContent = _buttonLabel(); return; }
    var more = hero.querySelector('.scale-hero__more');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scale-hero__modes';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span></span>';
    btn.querySelector('span').textContent = _buttonLabel();
    btn.addEventListener('click', open);
    if (more) more.parentNode.insertBefore(btn, more);
    else hero.appendChild(btn);
  }

  function init() {
    document.addEventListener('scale-changed', function (e) {
      _last = e.detail || null;
      window.setTimeout(_addButton, 0);
    });
    _addButton();
    window.setTimeout(_addButton, 300);
    window.setTimeout(_addButton, 1500);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, open: open, analyze: analyze, render: render, renderScale: renderScale, playMode: playMode, playSteps: playSteps, MODES: MODES, SCALE_GUIDE: SCALE_GUIDE };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModesGuide;
}
