/**
 * script-backing.js
 * "Base para praticar": monte uma sequência de acordes (presets, acordes do
 * campo harmônico da escala ativa ou qualquer acorde), toque em loop e
 * improvise por cima no braço/teclado. Para cada acorde, mostra as escalas
 * que cabem — clicar numa delas troca a escala da página inteira.
 *
 * Sem build step, IIFE. Usa AudioEngine (som), ChordLibrary (notas dos
 * acordes), estruturasEscalas (escalas) e calcularEscala (trocar escala).
 */

/* global document, window, AudioEngine, ChordLibrary, estruturasEscalas, calcularEscala */

var Backing = (function () {
  'use strict';

  var CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var ROOT_OPTIONS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var QUALITIES = [
    ['', 'Maior'], ['m', 'Menor'], ['7', '7'], ['m7', 'm7'], ['maj7', 'maj7'], ['sus4', 'sus4'], ['sus2', 'sus2'],
    ['7sus4', '7sus4'], ['dim', 'dim'], ['dim7', 'dim7'], ['m7b5', 'm7(b5)'], ['aug', 'aug'], ['6', '6'], ['m6', 'm6'],
    ['9', '9'], ['m9', 'm9'], ['maj9', 'maj9'], ['add9', 'add9'], ['mmaj7', 'm(Maj7)'], ['7b9', '7(b9)'], ['7#5', '7(#5)'], ['5', '5 (power)']
  ];
  var INTERVALS_EXTRA = { '5': [0, 7] };

  /** Progressões prontas: graus em semitons a partir da tônica + qualidade. */
  var PRESETS = [
    { id: 'i-iv-v', nome: 'I – IV – V', desc: 'A base do rock e do pop', steps: [[0, ''], [5, ''], [7, ''], [7, '']] },
    { id: 'i-v-vi-iv', nome: 'I – V – vi – IV', desc: 'A progressão de mil hits', steps: [[0, ''], [7, ''], [9, 'm'], [5, '']] },
    { id: 'ii-v-i', nome: 'ii – V – I', desc: 'Jazz e bossa', steps: [[2, 'm7'], [7, '7'], [0, 'maj7'], [0, 'maj7']] },
    { id: 'blues', nome: 'Blues 12 compassos', desc: 'I7 – IV7 – V7', steps: [[0, '7'], [0, '7'], [0, '7'], [0, '7'], [5, '7'], [5, '7'], [0, '7'], [0, '7'], [7, '7'], [5, '7'], [0, '7'], [7, '7']] },
    { id: 'andaluza', nome: 'Cadência andaluza', desc: 'im – bVII – bVI – V (flamenco)', steps: [[0, 'm'], [10, ''], [8, ''], [7, '']] },
    { id: 'menor', nome: 'i – VI – III – VII', desc: 'Menor épico (pop/rock)', steps: [[0, 'm'], [8, ''], [3, ''], [10, '']] },
    { id: 'dorico', nome: 'i – IV (dórico)', desc: 'Funk, Santana, jazz modal', steps: [[0, 'm7'], [0, 'm7'], [5, '7'], [5, '7']] },
    { id: 'pedal', nome: 'Pedal em I', desc: 'Um acorde só, para testar escalas', steps: [[0, ''], [0, ''], [0, ''], [0, '']] },
    { id: 'pedal7', nome: 'Pedal em I7', desc: 'Dominante parado (blues, oriental)', steps: [[0, '7'], [0, '7'], [0, '7'], [0, '7']] },
    { id: 'pedalm', nome: 'Pedal em im', desc: 'Menor parado (modos menores)', steps: [[0, 'm'], [0, 'm'], [0, 'm'], [0, 'm']] }
  ];

  /** Escalas candidatas (ordem = preferência didática) com rótulo. */
  var SCALE_LABELS = {
    maior: 'Maior (jônio)', menor_natural: 'Menor natural (eólio)', dorico: 'Dórico', frigio: 'Frígio', lidio: 'Lídio', mixolidio: 'Mixolídio', locrio: 'Lócrio',
    pentatonica_maior: 'Pentatônica maior', pentatonica_menor: 'Pentatônica menor', blues_maior: 'Blues maior', blues_menor: 'Blues menor',
    menor_harmonica: 'Menor harmônica', menor_melodica: 'Menor melódica', maior_harmonica: 'Maior harmônica',
    frigio_dominante: 'Frígio dominante', dupla_harmonica_maior: 'Dupla harmônica (bizantina)', menor_hungara: 'Menor húngara',
    egipcia: 'Egípcia', hirajoshi: 'Hirajoshi', diminuta_tom_e_semitom: 'Diminuta (T-S)', diminuta_semitom_e_tom: 'Diminuta (S-T)', tons_inteiros: 'Tons inteiros'
  };
  var SCALE_ORDER = Object.keys(SCALE_LABELS);

  var _container = null;
  var _slots = [];          // [{ root: 'E', quality: '7' }]
  var _tonica = 'C';
  var _tipo = 'maior';
  var _fieldChords = [];    // acordes do campo harmônico atual
  var _playing = false;
  var _timer = null;
  var _step = 0;
  var _bpm = 90;
  var _beatsPerChord = 4;
  var _lastNotes = [];
  var _withMetronome = false;
  var _bpmInput = null;
  var _bpmLabel = null;
  var _syncing = false;

  /** Ajusta o BPM da base e, se pedido, o do metrônomo (mesmo valor). */
  function _setBpm(v, pushToMetronome) {
    _bpm = Math.min(220, Math.max(40, Math.round(v) || 90));
    if (_bpmInput && Number(_bpmInput.value) !== _bpm) _bpmInput.value = _bpm;
    if (_bpmLabel) _bpmLabel.textContent = String(_bpm);
    _save();
    if (pushToMetronome && typeof window.setBPM === 'function' && !_syncing) {
      _syncing = true;
      try { window.setBPM(_bpm); } catch (e) { /* ignore */ }
      _syncing = false;
    }
  }

  /** Liga/desliga o metrônomo acompanhando a base. */
  function _syncMetronome(on) {
    if (typeof window.startStopMetronome !== 'function' || typeof window.isMetronomePlaying !== 'function') return;
    if (typeof window.setBPM === 'function') { _syncing = true; try { window.setBPM(_bpm); } catch (e) { /* ignore */ } _syncing = false; }
    var playing = window.isMetronomePlaying();
    if (on && !playing) window.startStopMetronome();
    if (!on && playing) window.startStopMetronome();
  }

  // ------------------------------------------------------------------
  // Teoria
  // ------------------------------------------------------------------
  function pc(n) {
    var x = String(n).replace('♯', '#').replace('♭', 'b');
    var i = CHROMATIC.indexOf(x);
    if (i !== -1) return i;
    var flats = { 'Db': 1, 'Eb': 3, 'Gb': 6, 'Ab': 8, 'Bb': 10, 'Cb': 11, 'Fb': 4, 'E#': 5, 'B#': 0 };
    return flats[x] !== undefined ? flats[x] : -1;
  }
  var FLATS = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' };
  var MINORISH = { menor_natural: 1, eolio: 1, dorico: 1, frigio: 1, locrio: 1, pentatonica_menor: 1, blues_menor: 1, menor_harmonica: 1, menor_melodica: 1, menor_hungara: 1 };
  /** Tonalidades com bemóis (F, Bb, Eb, Ab, Db e as menores relativas) escrevem com bemol. */
  function _preferFlat() {
    var t = pc(_tonica);
    var first = _slots[0];
    var minor = first ? (/^(m|dim)/.test(first.quality) && !/^maj/.test(first.quality)) : !!MINORISH[_tipo];
    var parent = minor ? (t + 3) % 12 : t;
    return [5, 10, 3, 8, 1].indexOf(parent) !== -1;
  }
  function pretty(n) {
    var x = String(n);
    if (_preferFlat() && FLATS[x]) x = FLATS[x];
    return x.replace('#', '♯').replace(/b$/, '♭');
  }

  function chordIntervals(quality) {
    if (INTERVALS_EXTRA[quality]) return INTERVALS_EXTRA[quality];
    if (typeof ChordLibrary !== 'undefined' && ChordLibrary.INTERVALS) {
      var q = ChordLibrary.normalizeType ? ChordLibrary.normalizeType(quality) : quality;
      return ChordLibrary.INTERVALS[q] || ChordLibrary.INTERVALS[''];
    }
    return [0, 4, 7];
  }

  function chordNotes(root, quality) {
    var r = pc(root);
    return chordIntervals(quality).map(function (iv) { return CHROMATIC[(r + iv) % 12]; });
  }

  function scaleNotes(root, tipo) {
    if (typeof estruturasEscalas === 'undefined' || !estruturasEscalas[tipo]) return null;
    var r = pc(root);
    var out = [CHROMATIC[r]];
    var cur = r;
    var st = estruturasEscalas[tipo];
    for (var i = 0; i < st.length - 1; i++) { cur = (cur + st[i]) % 12; out.push(CHROMATIC[cur]); }
    return out;
  }

  /** Escalas com a mesma fundamental do acorde que contêm todas as notas dele. */
  function scalesForChord(root, quality) {
    var notes = chordNotes(root, quality).map(pc);
    var out = [];
    SCALE_ORDER.forEach(function (tipo) {
      var sn = scaleNotes(root, tipo);
      if (!sn) return;
      var set = {};
      sn.forEach(function (n) { set[pc(n)] = true; });
      var ok = notes.every(function (n) { return set[n]; });
      if (ok) out.push(tipo);
    });
    return out;
  }

  function label(root, quality) {
    var q = quality;
    for (var i = 0; i < QUALITIES.length; i++) if (QUALITIES[i][0] === quality) q = QUALITIES[i][1];
    if (q === 'Maior') q = '';
    if (q === 'Menor') q = 'm';
    if (q === '5 (power)') q = '5';
    return pretty(root) + q;
  }

  // ------------------------------------------------------------------
  // Áudio / transporte
  // ------------------------------------------------------------------
  function _beatMs() { return 60000 / _bpm; }

  function playChordNow(root, quality, seconds) {
    if (typeof AudioEngine === 'undefined' || !AudioEngine.isSupported || !AudioEngine.isSupported()) return;
    var r = pc(root);
    var base = 48 + r; // oitava grave (C3) para a base
    var ivs = chordIntervals(quality);
    var midis = ivs.map(function (iv) { return base + iv; });
    if (midis.length <= 3) midis.push(base + 12); // dobra a fundamental
    var env = { attack: 0.01, decay: 0.3, sustain: 0.55, release: Math.max(0.6, seconds - 0.25) };
    midis.forEach(function (m, i) {
      window.setTimeout(function () { AudioEngine.playNote(m, undefined, env); }, i * 25);
    });
  }

  function _highlight(idx) {
    var cards = _container.querySelectorAll('.bk-slot');
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('is-now', i === idx);
    var slot = _slots[idx];
    if (!slot) return;
    var notes = chordNotes(slot.root, slot.quality);
    _lastNotes = notes;
    try {
      document.dispatchEvent(new CustomEvent('chord-selected', {
        detail: { name: label(slot.root, slot.quality), notes: notes.map(pretty), source: 'backing' }
      }));
    } catch (e) { /* ignore */ }
    _renderScales(idx);
  }

  function _tick() {
    if (!_playing || !_slots.length) return;
    var idx = _step % _slots.length;
    var slot = _slots[idx];
    var dur = (_beatMs() * _beatsPerChord) / 1000;
    playChordNow(slot.root, slot.quality, dur);
    // batida leve nos outros tempos para marcar o pulso
    for (var b = 1; b < _beatsPerChord; b++) {
      (function (bb) {
        window.setTimeout(function () {
          if (!_playing) return;
          var r = pc(slot.root);
          AudioEngine.playNote(36 + r, undefined, { attack: 0.005, decay: 0.08, sustain: 0.2, release: 0.15 });
        }, bb * _beatMs());
      }(b));
    }
    _highlight(idx);
    _step++;
    _timer = window.setTimeout(_tick, _beatMs() * _beatsPerChord);
  }

  function play() {
    if (_playing || !_slots.length) return;
    _playing = true;
    _step = 0;
    _container.classList.add('is-playing');
    var btn = _container.querySelector('.bk-play');
    if (btn) btn.textContent = '■ Parar';
    // O metrônomo passa a usar o BPM da base; se "junto" estiver ligado, começa com ela
    if (typeof window.setBPM === 'function') { _syncing = true; try { window.setBPM(_bpm); } catch (e) { /* ignore */ } _syncing = false; }
    if (_withMetronome) _syncMetronome(true);
    _tick();
  }

  function stop() {
    _playing = false;
    window.clearTimeout(_timer);
    _container.classList.remove('is-playing');
    var btn = _container.querySelector('.bk-play');
    if (btn) btn.textContent = '▶ Tocar base';
    var cards = _container.querySelectorAll('.bk-slot.is-now');
    for (var i = 0; i < cards.length; i++) cards[i].classList.remove('is-now');
    if (typeof AudioEngine !== 'undefined' && AudioEngine.stopAllNotes) AudioEngine.stopAllNotes();
    if (_withMetronome) _syncMetronome(false);
  }

  // ------------------------------------------------------------------
  // Render
  // ------------------------------------------------------------------
  function _h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function _renderSlots() {
    var box = _container.querySelector('.bk-slots');
    box.innerHTML = '';
    if (!_slots.length) {
      box.appendChild(_h('p', 'bk-empty', 'Sua base está vazia. Escolha uma progressão pronta, clique nos acordes da escala ou monte o seu acorde abaixo.'));
      return;
    }
    _slots.forEach(function (slot, i) {
      var card = _h('div', 'bk-slot');
      card.setAttribute('data-idx', i);
      card.appendChild(_h('span', 'bk-slot__n', String(i + 1)));
      card.appendChild(_h('b', 'bk-slot__name', label(slot.root, slot.quality)));
      card.appendChild(_h('small', 'bk-slot__notes', chordNotes(slot.root, slot.quality).map(pretty).join(' ')));
      var rm = _h('button', 'bk-slot__rm', '×');
      rm.type = 'button';
      rm.setAttribute('aria-label', 'Remover ' + label(slot.root, slot.quality));
      rm.addEventListener('click', function (e) { e.stopPropagation(); _slots.splice(i, 1); _save(); _renderSlots(); if (_playing && !_slots.length) stop(); });
      card.appendChild(rm);
      card.addEventListener('click', function () {
        playChordNow(slot.root, slot.quality, 2.2);
        _highlight(i);
      });
      box.appendChild(card);
    });
  }

  function _renderFieldChips() {
    var box = _container.querySelector('.bk-field');
    box.innerHTML = '';
    if (!_fieldChords.length) return;
    box.appendChild(_h('span', 'bk-label', 'Acordes de ' + pretty(_tonica) + ' ' + (SCALE_LABELS[_tipo] || _tipo) + ':'));
    _fieldChords.forEach(function (ch) {
      var b = _h('button', 'chip', ch.degree ? ch.degree + ' ' + ch.name : ch.name);
      b.type = 'button';
      b.title = 'Adicionar ' + ch.name + ' à base';
      b.addEventListener('click', function () { addChord(ch.root, ch.quality); });
      box.appendChild(b);
    });
  }

  function _renderScales(idx) {
    var box = _container.querySelector('.bk-scales');
    box.innerHTML = '';
    var slot = _slots[idx];
    if (!slot) return;
    var list = scalesForChord(slot.root, slot.quality);
    var head = _h('div', 'bk-scales__head');
    head.appendChild(_h('b', '', 'Escalas que cabem em ' + label(slot.root, slot.quality) + ':'));
    head.appendChild(_h('small', '', 'todas contêm as notas do acorde (' + chordNotes(slot.root, slot.quality).map(pretty).join(' ') + '). Clique para trocar a escala da página e tocar por cima.'));
    box.appendChild(head);
    var row = _h('div', 'bk-scales__row');
    if (!list.length) row.appendChild(_h('span', 'bk-empty', 'Nenhuma escala com essa fundamental contém todas as notas — tente uma escala pela fundamental de outro acorde da base.'));
    list.slice(0, 10).forEach(function (tipo) {
      var b = _h('button', 'chip bk-scale', pretty(slot.root) + ' ' + SCALE_LABELS[tipo]);
      b.type = 'button';
      if (tipo === _tipo && pc(slot.root) === pc(_tonica)) b.classList.add('chip--active');
      b.addEventListener('click', function () { setPageScale(slot.root, tipo); });
      row.appendChild(b);
    });
    box.appendChild(row);
  }

  function setPageScale(root, tipo) {
    var sel = document.getElementById('tonica');
    var tsel = document.getElementById('tipoEscala');
    if (!sel || !tsel) return;
    var r = CHROMATIC[pc(root)];
    var has = false;
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === r) has = true;
    if (!has) return;
    sel.value = r;
    tsel.value = tipo;
    var top = document.getElementById('topbarTonica'); if (top) top.value = r;
    var topT = document.getElementById('topbarEscala'); if (topT) topT.value = tipo;
    if (typeof calcularEscala === 'function') calcularEscala();
  }

  function _save() {
    try { window.localStorage.setItem('musicpages-backing', JSON.stringify({ slots: _slots, bpm: _bpm, beats: _beatsPerChord, metro: _withMetronome })); } catch (e) { /* ignore */ }
  }

  function _load() {
    try {
      var d = JSON.parse(window.localStorage.getItem('musicpages-backing') || 'null');
      if (d && Array.isArray(d.slots)) { _slots = d.slots.slice(0, 16); _bpm = d.bpm || 90; _beatsPerChord = d.beats || 4; _withMetronome = !!d.metro; }
    } catch (e) { /* ignore */ }
  }

  function addChord(root, quality) {
    if (_slots.length >= 16) return;
    _slots.push({ root: CHROMATIC[pc(root)], quality: quality });
    _save();
    _renderSlots();
    _renderScales(_slots.length - 1);
  }

  function loadPreset(id) {
    var p = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) p = PRESETS[i];
    if (!p) return;
    var t = pc(_tonica);
    _slots = p.steps.map(function (st) { return { root: CHROMATIC[(t + st[0]) % 12], quality: st[1] }; });
    _save();
    _renderSlots();
    _renderScales(0);
  }

  function _build() {
    _container.innerHTML = '';

    // Presets
    var presets = _h('div', 'bk-presets');
    presets.appendChild(_h('span', 'bk-label', 'Progressões prontas (na tônica da página):'));
    PRESETS.forEach(function (p) {
      var b = _h('button', 'chip', p.nome);
      b.type = 'button';
      b.title = p.desc;
      b.addEventListener('click', function () { loadPreset(p.id); });
      presets.appendChild(b);
    });
    _container.appendChild(presets);

    // Acordes do campo
    _container.appendChild(_h('div', 'bk-field'));

    // Montar acorde
    var custom = _h('div', 'bk-custom');
    custom.appendChild(_h('span', 'bk-label', 'Montar acorde:'));
    var rootSel = document.createElement('select');
    rootSel.className = 'bk-select';
    rootSel.setAttribute('aria-label', 'Fundamental');
    ROOT_OPTIONS.forEach(function (r) { var o = document.createElement('option'); o.value = r; o.textContent = pretty(r); rootSel.appendChild(o); });
    var qSel = document.createElement('select');
    qSel.className = 'bk-select';
    qSel.setAttribute('aria-label', 'Tipo do acorde');
    QUALITIES.forEach(function (q) { var o = document.createElement('option'); o.value = q[0]; o.textContent = q[1]; qSel.appendChild(o); });
    var add = _h('button', 'btn-sm', '+ Adicionar');
    add.type = 'button';
    add.addEventListener('click', function () { addChord(rootSel.value, qSel.value); });
    var hear = _h('button', 'btn-sm btn-ghost', '▶ Ouvir');
    hear.type = 'button';
    hear.addEventListener('click', function () { playChordNow(rootSel.value, qSel.value, 2.2); });
    custom.appendChild(rootSel); custom.appendChild(qSel); custom.appendChild(hear); custom.appendChild(add);
    _container.appendChild(custom);

    // Slots
    _container.appendChild(_h('div', 'bk-slots'));

    // Transporte
    var tr = _h('div', 'bk-transport');
    var playBtn = _h('button', 'btn-sm bk-play', '▶ Tocar base');
    playBtn.type = 'button';
    playBtn.addEventListener('click', function () { if (_playing) stop(); else play(); });
    tr.appendChild(playBtn);

    var bpmWrap = _h('label', 'bk-ctl');
    bpmWrap.appendChild(_h('span', '', 'BPM'));
    var bpm = document.createElement('input');
    bpm.type = 'range'; bpm.min = 40; bpm.max = 220; bpm.value = _bpm; bpm.className = 'bk-range';
    var bpmVal = _h('b', '', String(_bpm));
    bpm.addEventListener('input', function () { _setBpm(Number(bpm.value), true); });
    bpmWrap.appendChild(bpm); bpmWrap.appendChild(bpmVal);
    tr.appendChild(bpmWrap);
    _bpmInput = bpm; _bpmLabel = bpmVal;

    // Metrônomo junto: o click do metrônomo toca em sincronia com a base
    var metro = _h('button', 'btn-sm bk-metro', '');
    metro.type = 'button';
    metro.setAttribute('aria-pressed', _withMetronome ? 'true' : 'false');
    metro.classList.toggle('is-on', _withMetronome);
    metro.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6l3 18H6L9 3z"/><path d="M12 15 17 6"/></svg><span>Metrônomo junto</span>';
    metro.title = 'Liga o click do metrônomo (mesmo BPM) junto com a base';
    metro.addEventListener('click', function () {
      _withMetronome = !_withMetronome;
      metro.setAttribute('aria-pressed', _withMetronome ? 'true' : 'false');
      metro.classList.toggle('is-on', _withMetronome);
      _save();
      if (_playing) _syncMetronome(_withMetronome);
    });
    tr.appendChild(metro);

    var beats = _h('div', 'segmented bk-beats');
    [2, 4, 8].forEach(function (n) {
      var b = _h('button', 'segmented__btn' + (n === _beatsPerChord ? ' segmented__btn--active' : ''), n + ' tempos');
      b.type = 'button';
      b.setAttribute('aria-pressed', n === _beatsPerChord ? 'true' : 'false');
      b.addEventListener('click', function () {
        _beatsPerChord = n; _save();
        var all = beats.querySelectorAll('button');
        for (var i = 0; i < all.length; i++) {
          all[i].setAttribute('aria-pressed', all[i] === b ? 'true' : 'false');
          all[i].classList.toggle('segmented__btn--active', all[i] === b);
        }
      });
      beats.appendChild(b);
    });
    tr.appendChild(_h('span', 'bk-label', 'por acorde:'));
    tr.appendChild(beats);

    var clear = _h('button', 'btn-sm btn-ghost', 'Limpar');
    clear.type = 'button';
    clear.addEventListener('click', function () { stop(); _slots = []; _save(); _renderSlots(); _container.querySelector('.bk-scales').innerHTML = ''; });
    tr.appendChild(clear);
    _container.appendChild(tr);

    // Escalas que cabem
    _container.appendChild(_h('div', 'bk-scales'));

    _renderSlots();
    if (_slots.length) _renderScales(0);
  }

  // ------------------------------------------------------------------
  // Acordes do campo harmônico da escala ativa
  // ------------------------------------------------------------------
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  function _collectField() {
    _fieldChords = [];
    var items = document.querySelectorAll('#campoHarmonicoResultado .harmonic-field__item');
    for (var i = 0; i < items.length; i++) {
      var chordEl = items[i].querySelector('.harmonic-field__chord');
      var degEl = items[i].querySelector('.harmonic-field__degree');
      if (!chordEl) continue;
      var name = chordEl.textContent.trim().replace('♯', '#').replace('♭', 'b');
      var m = name.match(/^([A-G][#b]?)(.*)$/);
      if (!m) continue;
      var quality = m[2];
      // Mapeia nomes do campo (Maj7, mMaj7, Maj7#5…) para os tipos da biblioteca
      var q = (typeof ChordLibrary !== 'undefined' && ChordLibrary.normalizeType) ? ChordLibrary.normalizeType(quality) : quality;
      if (quality === 'Maj') q = '';
      _fieldChords.push({ root: m[1], quality: q, name: pretty(name), degree: degEl ? degEl.textContent.trim() : ROMAN[i] });
    }
  }

  function init() {
    _container = document.getElementById('backingContainer');
    if (!_container) return;
    _load();
    var tsel = document.getElementById('tonica');
    var ttype = document.getElementById('tipoEscala');
    if (tsel) _tonica = tsel.value || 'C';
    if (ttype) _tipo = ttype.value || 'maior';
    _build();
    document.addEventListener('scale-changed', function (e) {
      var d = e.detail || {};
      if (d.tonica) _tonica = d.tonica;
      if (d.tipoEscala) _tipo = d.tipoEscala;
      window.setTimeout(function () { _collectField(); _renderFieldChips(); }, 50);
    });
    window.setTimeout(function () { _collectField(); _renderFieldChips(); }, 400);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    // Metrônomo mudou de BPM: a base acompanha (sem devolver o evento)
    document.addEventListener('bpm-changed', function (e) {
      if (_syncing) return;
      var v = e.detail && e.detail.bpm;
      if (v) _setBpm(v, false);
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, play: play, stop: stop, addChord: addChord, loadPreset: loadPreset, scalesForChord: scalesForChord, chordNotes: chordNotes, PRESETS: PRESETS };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Backing;
}
