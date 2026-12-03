/**
 * script-chord-library.js
 * ChordLibrary — Biblioteca de Acordes (portada da página /dashboard/chords do MusicOS).
 *
 * - Filtros: fundamental (12 notas ou todas) × tipo (maior, menor, 7, m7, maj7, dim, m7b5).
 * - Diagrama SVG no estilo do MusicOS: nome da nota dentro das bolinhas,
 *   fundamental em vermelho, demais notas do acorde em roxo; X = muda, O = solta.
 * - Clicar no diagrama toca o acorde; setas trocam a posição quando há mais de uma.
 * - Fonte dos acordes: LocalChordDB (script-chord-diagrams.js) — guitarra em afinação padrão.
 *
 * Sem build step, IIFE.
 */

/* global document, window, ChordVisualizer */

var ChordLibrary = (function () {
  'use strict';

  var ROOTS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var TYPES = [
    { id: '', label: 'Maior' },
    { id: 'm', label: 'Menor' },
    { id: '7', label: '7' },
    { id: 'm7', label: 'm7' },
    { id: 'maj7', label: 'maj7' },
    { id: 'dim', label: 'dim' },
    { id: 'dim7', label: 'dim7' },
    { id: 'm7b5', label: 'm7b5' },
    { id: 'aug', label: 'aug' },
    { id: 'sus2', label: 'sus2' },
    { id: 'sus4', label: 'sus4' },
    { id: '7sus4', label: '7sus4' },
    { id: '6', label: '6' },
    { id: 'm6', label: 'm6' },
    { id: 'add9', label: 'add9' },
    { id: '9', label: '9' },
    { id: 'm9', label: 'm9' },
    { id: 'maj9', label: 'maj9' },
    { id: 'mmaj7', label: 'm(Maj7)' },
    { id: '7b9', label: '7(b9)' },
    { id: '7#5', label: '7(#5)' },
    { id: 'maj7#5', label: 'maj7(#5)' },
    { id: '7b5', label: '7(b5)' },
    { id: 'maj7b5', label: 'maj7(b5)' }
  ];
  var TUNING = ['E', 'A', 'D', 'G', 'B', 'E'];
  var CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var INTERVALS = {
    '': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'maj7': [0, 4, 7, 11],
    'dim': [0, 3, 6], 'dim7': [0, 3, 6, 9], 'm7b5': [0, 3, 6, 10], 'aug': [0, 4, 8],
    'sus2': [0, 2, 7], 'sus4': [0, 5, 7], '7sus4': [0, 5, 7, 10],
    '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], 'add9': [0, 4, 7, 14],
    '9': [0, 4, 7, 10, 14], 'm9': [0, 3, 7, 10, 14], 'maj9': [0, 4, 7, 11, 14],
    'mmaj7': [0, 3, 7, 11], '7b9': [0, 4, 7, 10, 13], '7#5': [0, 4, 8, 10], 'maj7#5': [0, 4, 8, 11],
    'b5': [0, 4, 6], '7b5': [0, 4, 6, 10], 'maj7b5': [0, 4, 6, 11], 'sus2b5': [0, 2, 6]
  };

  /** Normaliza a grafia da qualidade vinda de outros módulos (Maj7, mMaj7, Maj7#5, +, °…). */
  var TYPE_ALIASES = {
    'maj': '', 'major': '', 'M': '', 'min': 'm', 'minor': 'm', '-': 'm',
    'Maj7': 'maj7', 'M7': 'maj7', 'Δ7': 'maj7', 'Δ': 'maj7',
    'mMaj7': 'mmaj7', 'mM7': 'mmaj7', 'm(Maj7)': 'mmaj7', 'minmaj7': 'mmaj7',
    'Maj7#5': 'maj7#5', 'maj7(#5)': 'maj7#5', 'Maj7+5': 'maj7#5',
    '7(#5)': '7#5', '7+5': '7#5', '7+': '7#5', 'aug7': '7#5',
    '7(b9)': '7b9', '7-9': '7b9',
    '+': 'aug', '#5': 'aug', '°': 'dim', 'o': 'dim', '°7': 'dim7', 'o7': 'dim7',
    'ø': 'm7b5', 'ø7': 'm7b5', 'm7(b5)': 'm7b5', 'min7b5': 'm7b5',
    'Maj9': 'maj9', 'M9': 'maj9', 'sus': 'sus4', '7sus': '7sus4',
    'Maj7b5': 'maj7b5', 'maj7(b5)': 'maj7b5', '7(b5)': '7b5', '(b5)': 'b5', 'sus2(b5)': 'sus2b5'
  };
  function normalizeType(type) {
    var t = String(type || '');
    if (INTERVALS.hasOwnProperty(t)) return t;
    if (TYPE_ALIASES.hasOwnProperty(t)) return TYPE_ALIASES[t];
    var lower = t.toLowerCase();
    if (INTERVALS.hasOwnProperty(lower)) return lower;
    return t;
  }

  var _root = 'all';
  var _type = 'all';
  var _container = null;
  var _grid = null;
  var _count = null;
  var _idx = {}; // posição escolhida por acorde

  function pretty(n) { return String(n).replace('#', '♯'); }

  function noteAt(open, fret) {
    var i = CHROMATIC.indexOf(open);
    return i === -1 ? '?' : CHROMATIC[(i + fret) % 12];
  }

  /** Sufixo bonito do acorde (m(Maj7), 7(b9), maj7(#5)…). */
  function typeLabel(type) {
    for (var i = 0; i < TYPES.length; i++) {
      if (TYPES[i].id === type) {
        if (type === '') return '';
        if (type === 'm') return 'm';
        return TYPES[i].label;
      }
    }
    return type;
  }

  function chordNotes(root, type) {
    var r = CHROMATIC.indexOf(root);
    var t = normalizeType(type);
    return (INTERVALS[t] || INTERVALS['']).map(function (s) { return CHROMATIC[(r + s) % 12]; });
  }

  function db() {
    return (typeof ChordVisualizer !== 'undefined' && ChordVisualizer.LocalChordDB) ? ChordVisualizer.LocalChordDB : null;
  }

  // ------------------------------------------------------------------
  // Formas móveis (pestana) por qualidade — geram as outras posições.
  // Cada template é relativo à casa f da fundamental na corda indicada
  // (6ª = forma de E, 5ª = forma de A, 4ª = forma de D). -1 = corda muda.
  // ------------------------------------------------------------------
  // 'x' = corda muda. Os números são deslocamentos em relação à casa da
  // fundamental (podem ser negativos, ex.: forma de C9 na 5ª corda).
  var X = 'x';
  var TEMPLATES = {
    '':       { 6: [0, 2, 2, 1, 0, 0],    5: [X, 0, 2, 2, 2, 0],    4: [X, X, 0, 2, 3, 2] },
    'm':      { 6: [0, 2, 2, 0, 0, 0],    5: [X, 0, 2, 2, 1, 0],    4: [X, X, 0, 2, 3, 1] },
    '7':      { 6: [0, 2, 0, 1, 0, 0],    5: [X, 0, 2, 0, 2, 0],    4: [X, X, 0, 2, 1, 2] },
    'm7':     { 6: [0, 2, 0, 0, 0, 0],    5: [X, 0, 2, 0, 1, 0],    4: [X, X, 0, 2, 1, 1] },
    'maj7':   { 6: [0, X, 1, 1, 0, X],    5: [X, 0, 2, 1, 2, 0],    4: [X, X, 0, 2, 2, 2] },
    'dim':    { 6: [0, 1, 2, 0, X, X],    5: [X, 0, 1, 2, 1, X],    4: [X, X, 0, 1, 3, 1] },
    'dim7':   { 6: [0, X, -1, 0, -1, X], 5: [X, 0, 1, 2, 1, 2],    4: [X, X, 0, 1, 0, 1] },
    'm7b5':   { 6: [0, X, 0, 0, -1, X],   5: [X, 0, 1, 0, 1, X],    4: [X, X, 0, 1, 1, 1] },
    'aug':    { 6: [0, 3, 2, 1, 1, 0],    5: [X, 0, 3, 2, 2, X],    4: [X, X, 0, 3, 3, 2] },
    'sus2':   { 6: [0, 2, 4, 4, 0, 0],    5: [X, 0, 2, 2, 0, 0],    4: [X, X, 0, 2, 3, 0] },
    'sus4':   { 6: [0, 2, 2, 2, 0, 0],    5: [X, 0, 2, 2, 3, 0],    4: [X, X, 0, 2, 3, 3] },
    '7sus4':  { 6: [0, 2, 0, 2, 0, 0],    5: [X, 0, 2, 0, 3, 0],    4: [X, X, 0, 2, 1, 3] },
    '6':      { 6: [0, 2, 2, 1, 2, 0],    5: [X, 0, 2, 2, 2, 2],    4: [X, X, 0, 2, 0, 2] },
    'm6':     { 6: [0, 2, 2, 0, 2, 0],    5: [X, 0, 2, 2, 1, 2],    4: [X, X, 0, 2, 0, 1] },
    'add9':   { 6: [0, 2, 2, 1, 0, 2],    5: [X, 0, 2, 4, 2, 0] },
    '9':      { 6: [0, 2, 0, 1, 0, 2],    5: [X, 0, -1, 0, 0, 0] },
    'm9':     { 6: [0, 2, 0, 0, 0, 2],    5: [X, 0, -2, 0, 0, 0] },
    'maj9':   { 6: [0, 2, 1, 1, 0, 2],    5: [X, 0, -1, 1, 0, 0] },
    'mmaj7':  { 6: [0, 2, 1, 0, 0, 0],    5: [X, 0, 2, 1, 1, 0],    4: [X, X, 0, 2, 2, 1] },
    '7b9':    { 6: [0, 2, 0, 1, 0, 1],    5: [X, 0, 2, 3, 2, 3] },
    '7#5':    { 6: [0, X, 0, 1, 1, 0],    5: [X, 0, 3, 0, 2, X],    4: [X, X, 0, 3, 1, 2] },
    'b5':     { 6: [0, X, X, 1, -1, X],   5: [X, 0, 1, X, 2, X],    4: [X, X, 0, 1, X, 2] },
    '7b5':    { 6: [0, X, 0, 1, -1, X],   5: [X, 0, 1, 0, 2, X],    4: [X, X, 0, 1, 1, 2] },
    'maj7b5': { 6: [0, X, 1, 1, -1, X],   5: [X, 0, 1, 1, 2, X],    4: [X, X, 0, 1, 2, 2] },
    'sus2b5': { 6: [0, 1, 4, X, X, X],    5: [X, 0, 1, 4, X, X],    4: [X, X, 0, 1, X, 0] },
    'maj7#5': { 6: [0, X, 1, 1, 1, X],    5: [X, 0, 3, 1, 2, X],    4: [X, X, 0, 3, 2, 2] }
  };

  function movableShapes(root, type) {
    type = normalizeType(type);
    var t = TEMPLATES[type];
    if (!t) return [];
    var rootPc = CHROMATIC.indexOf(root);
    if (rootPc === -1) return [];
    var out = [];
    [6, 5, 4].forEach(function (str) {
      var tpl = t[str];
      if (!tpl) return;
      var openIdx = CHROMATIC.indexOf(TUNING[6 - str]);
      var f = (rootPc - openIdx + 12) % 12;
      var offsets = tpl.filter(function (x) { return x !== X; });
      var minOff = Math.min.apply(null, offsets);
      // Posição aberta (f = 0) só vale se nenhum dedo cair abaixo da pestana;
      // senão, usa a repetição uma oitava acima
      if (f === 0 && minOff < 0) f = 12;
      if (f + minOff < 0) f += 12;
      var frets = tpl.map(function (x) { return x === X ? -1 : f + x; });
      var maxF = Math.max.apply(null, frets);
      if (maxF > 15) return;
      // Pestana: do primeiro ao último dedo na casa f, desde que não cruze corda muda
      var zeroIdx = [];
      tpl.forEach(function (x, i) { if (x === 0) zeroIdx.push(i); });
      var hasBarre = false;
      if (zeroIdx.length >= 2 && f > 0) {
        hasBarre = true;
        for (var z = zeroIdx[0]; z <= zeroIdx[zeroIdx.length - 1]; z++) if (tpl[z] === X) hasBarre = false;
      }
      var lowest = Math.min.apply(null, frets.filter(function (x) { return x > 0; }));
      var fingers = frets.map(function (x) {
        if (x <= 0) return 0;
        return Math.max(1, Math.min(4, x - lowest + 1));
      });
      out.push({
        chordName: root + type,
        frets: frets,
        fingers: fingers,
        startFret: isFinite(lowest) ? lowest : 1,
        barre: hasBarre ? { fret: f, fromString: zeroIdx[0], toString: zeroIdx[zeroIdx.length - 1] } : null,
        source: 'template'
      });
    });
    return out;
  }

  /** Posições do banco + formas móveis, sem repetições, da mais grave para a mais aguda. */
  function allShapes(root, type) {
    type = normalizeType(type);
    var name = root + type;
    var base = db() ? db().getChordShapes(name) : [];
    var seen = {};
    var out = [];
    base.concat(movableShapes(root, type)).forEach(function (sh) {
      var key = sh.frets.join(',');
      if (seen[key]) return;
      seen[key] = true;
      out.push(sh);
    });
    out.sort(function (a, b) { return (a.startFret || 0) - (b.startFret || 0); });
    return out;
  }

  // ------------------------------------------------------------------
  // Diagrama SVG (estilo MusicOS: notas nas bolinhas)
  // ------------------------------------------------------------------
  function renderDiagram(shape, root, notes) {
    var NS = 'http://www.w3.org/2000/svg';
    var W = 132, padL = 22, padR = 14, padT = 30, padB = 22;
    var drawW = W - padL - padR;
    var frets = shape.frets;
    var fretted = frets.filter(function (f) { return f > 0; });
    var minF = fretted.length ? Math.min.apply(null, fretted) : 1;
    var maxF = fretted.length ? Math.max.apply(null, fretted) : 1;
    var win = Math.max(4, maxF - minF + 1);
    var start = fretted.length ? (maxF <= 4 ? 1 : minF) : 1;
    var showNut = start === 1;
    var rowStep = 20;
    var drawH = rowStep * win;
    var H = padT + drawH + padB + (showNut ? 5 : 0);
    var colStep = drawW / 5;
    var nutY = padT;
    var top = nutY + (showNut ? 5 : 0);

    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', String(W));
    svg.setAttribute('height', String(H));
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Diagrama do acorde');

    function el(tag, attrs, text) {
      var e = document.createElementNS(NS, tag);
      for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, String(attrs[k]));
      if (text !== undefined) e.textContent = text;
      svg.appendChild(e);
      return e;
    }

    var sx = function (s) { return padL + s * colStep; };
    var fy = function (f) { return top + (f - start + 0.5) * rowStep; };

    if (showNut) {
      el('rect', { x: padL - 2, y: nutY, width: drawW + 4, height: 5, rx: 2, 'class': 'cl-nut' });
    } else {
      el('text', { x: padL - 6, y: top + rowStep * 0.5 + 4, 'text-anchor': 'end', 'font-size': 9, 'class': 'cl-fretnum' }, start + 'fr');
    }
    for (var i = 0; i <= win; i++) {
      el('line', { x1: padL, y1: top + i * rowStep, x2: padL + drawW, y2: top + i * rowStep, 'class': 'cl-fret' });
    }
    for (var s = 0; s < 6; s++) {
      el('line', { x1: sx(s), y1: top, x2: sx(s), y2: top + win * rowStep, 'class': 'cl-string' });
      el('text', { x: sx(s), y: H - 6, 'text-anchor': 'middle', 'font-size': 9, 'class': 'cl-label' }, TUNING[s]);
    }
    if (shape.barre) {
      var b = shape.barre;
      el('rect', { x: sx(b.fromString) - 6, y: fy(b.fret) - 6, width: sx(b.toString) - sx(b.fromString) + 12, height: 12, rx: 6, 'class': 'cl-barre' });
    }
    for (var k = 0; k < 6; k++) {
      var f = frets[k];
      if (f === -1) {
        el('text', { x: sx(k), y: padT - 8, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, 'class': 'cl-mute' }, '×');
      } else if (f === 0) {
        el('circle', { cx: sx(k), cy: padT - 11, r: 4.5, 'class': 'cl-open' });
      } else {
        var n = noteAt(TUNING[k], f);
        var isRoot = n === root;
        var inChord = notes.indexOf(n) !== -1;
        el('circle', { cx: sx(k), cy: fy(f), r: 8.5, 'class': 'cl-dot' + (isRoot ? ' cl-dot--root' : (inChord ? ' cl-dot--chord' : '')) });
        el('text', { x: sx(k), y: fy(f) + 3.2, 'text-anchor': 'middle', 'font-size': 8, 'font-weight': 700, 'class': 'cl-dot-text' }, pretty(n));
      }
    }
    return svg;
  }

  // ------------------------------------------------------------------
  // Cards
  // ------------------------------------------------------------------
  function renderCard(root, type) {
    var name = root + type;
    var shapes = allShapes(root, type);
    var notes = chordNotes(root, type);
    var card = document.createElement('div');
    card.className = 'chord-lib-card';

    var head = document.createElement('div');
    head.className = 'chord-lib-card__head';
    var title = document.createElement('b');
    title.textContent = pretty(root) + typeLabel(type);
    var sub = document.createElement('span');
    sub.textContent = notes.map(pretty).join(' ');
    head.appendChild(title);
    head.appendChild(sub);
    card.appendChild(head);

    if (!shapes.length) {
      var empty = document.createElement('p');
      empty.className = 'chord-lib-card__empty';
      empty.textContent = 'Sem diagrama para esta qualidade.';
      card.appendChild(empty);
      return card;
    }

    var idx = _idx[name] || 0;
    if (idx >= shapes.length) idx = 0;
    var shape = shapes[idx];

    var play = document.createElement('button');
    play.type = 'button';
    play.className = 'chord-lib-card__play';
    play.title = 'Tocar acorde';
    play.setAttribute('aria-label', 'Tocar ' + title.textContent);
    play.appendChild(renderDiagram(shape, root, notes));
    play.addEventListener('click', function () {
      if (typeof ChordVisualizer !== 'undefined' && ChordVisualizer.playChord) ChordVisualizer.playChord(shape);
      document.dispatchEvent(new window.CustomEvent('chord-selected', { detail: { name: title.textContent, notes: notes.slice(), source: 'library' } }));
    });
    card.appendChild(play);

    if (shapes.length > 1) {
      var nav = document.createElement('div');
      nav.className = 'chord-lib-card__nav';
      var prev = document.createElement('button');
      prev.type = 'button'; prev.className = 'btn-ghost btn-xs'; prev.textContent = '‹';
      prev.setAttribute('aria-label', 'Posição anterior');
      var lbl = document.createElement('span');
      lbl.textContent = (idx + 1) + '/' + shapes.length;
      var next = document.createElement('button');
      next.type = 'button'; next.className = 'btn-ghost btn-xs'; next.textContent = '›';
      next.setAttribute('aria-label', 'Próxima posição');
      prev.addEventListener('click', function () { _idx[name] = (idx + shapes.length - 1) % shapes.length; render(); });
      next.addEventListener('click', function () { _idx[name] = (idx + 1) % shapes.length; render(); });
      nav.appendChild(prev); nav.appendChild(lbl); nav.appendChild(next);
      card.appendChild(nav);
    }
    return card;
  }

  function render() {
    if (!_grid) return;
    _grid.innerHTML = '';
    var total = 0;
    ROOTS.forEach(function (r) {
      if (_root !== 'all' && r !== _root) return;
      TYPES.forEach(function (t) {
        if (_type !== 'all' && t.id !== _type) return;
        _grid.appendChild(renderCard(r, t.id));
        total++;
      });
    });
    if (_count) _count.textContent = total + (total === 1 ? ' acorde' : ' acordes');
    _syncFilters();
  }

  function _syncFilters() {
    var btns = _container.querySelectorAll('[data-lib-root]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-lib-root') === _root;
      btns[i].classList.toggle('chip--active', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    btns = _container.querySelectorAll('[data-lib-type]');
    for (var j = 0; j < btns.length; j++) {
      var on2 = btns[j].getAttribute('data-lib-type') === _type;
      btns[j].classList.toggle('chip--active', on2);
      btns[j].setAttribute('aria-pressed', on2 ? 'true' : 'false');
    }
  }

  function _chip(attr, value, label, onPick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute(attr, value);
    b.textContent = label;
    b.addEventListener('click', function () { onPick(value); render(); });
    return b;
  }

  function _buildFilters() {
    var box = document.createElement('div');
    box.className = 'chord-lib-filters';

    var r = document.createElement('div');
    r.className = 'chord-lib-filters__row';
    var rl = document.createElement('span'); rl.className = 'chord-lib-filters__label'; rl.textContent = 'Fundamental';
    r.appendChild(rl);
    r.appendChild(_chip('data-lib-root', 'all', 'Todas', function (v) { _root = v; }));
    ROOTS.forEach(function (n) { r.appendChild(_chip('data-lib-root', n, pretty(n), function (v) { _root = v; })); });
    box.appendChild(r);

    var t = document.createElement('div');
    t.className = 'chord-lib-filters__row';
    var tl = document.createElement('span'); tl.className = 'chord-lib-filters__label'; tl.textContent = 'Tipo';
    t.appendChild(tl);
    t.appendChild(_chip('data-lib-type', 'all', 'Todos', function (v) { _type = v; }));
    TYPES.forEach(function (ty) { t.appendChild(_chip('data-lib-type', ty.id, ty.label, function (v) { _type = v; })); });
    box.appendChild(t);

    _count = document.createElement('div');
    _count.className = 'chord-lib-count';
    box.appendChild(_count);
    return box;
  }

  function init() {
    _container = document.getElementById('chordLibraryContainer');
    if (!_container) return;
    _root = 'C';
    _container.appendChild(_buildFilters());
    _grid = document.createElement('div');
    _grid.className = 'chord-lib-grid';
    _container.appendChild(_grid);
    var hint = document.createElement('p');
    hint.className = 'section__hint';
    hint.style.marginTop = '14px';
    hint.textContent = 'Diagramas para guitarra em afinação padrão. Clique no diagrama para ouvir; use as setas para trocar a posição.';
    _container.appendChild(hint);
    render();

    // Segue a tônica ativa quando o usuário troca a escala
    document.addEventListener('scale-changed', function (e) {
      var d = e && e.detail;
      if (d && d.tonica && ROOTS.indexOf(d.tonica) !== -1 && _root !== 'all') { _root = d.tonica; render(); }
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, render: render, chordNotes: chordNotes, renderDiagram: renderDiagram, movableShapes: movableShapes, allShapes: allShapes, normalizeType: normalizeType, TYPES: TYPES, INTERVALS: INTERVALS };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ChordLibrary;
}
