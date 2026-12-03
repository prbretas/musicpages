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

    // 5) Como praticar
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
      InfoGuide.openHTML('Modos gregos', '<div class="mg">' + _renderNotModal(pretty(tonica || ''), tipoLabel || '') + '</div>', false);
    }
    var modal = document.querySelector('.info-modal');
    if (modal) {
      modal.querySelectorAll('.mg-play').forEach(function (b) {
        b.addEventListener('click', function () {
          playMode(Number(b.getAttribute('data-root')), b.getAttribute('data-mode'));
        });
      });
    }
  }

  function _addButton() {
    var hero = document.getElementById('scaleHeroText');
    if (!hero || hero.querySelector('.scale-hero__modes')) return;
    var more = hero.querySelector('.scale-hero__more');
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scale-hero__modes';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>Entender os modos</span>';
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

  return { init: init, open: open, analyze: analyze, render: render, playMode: playMode, MODES: MODES };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModesGuide;
}
