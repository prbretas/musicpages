/**
 * script-fretboard-filters.js
 * FretboardFilters — filtros do braço (portado do FretboardSection do MusicOS).
 *
 * - "Intervalos": mostra R, b2, 2, b3, 3, 4, b5, 5, b6, 6, b7, 7 em vez do nome da nota
 *   (via data-interval + CSS, sem tocar no texto da célula — o script-fretboard.js
 *   usa textContent para destacar a escala).
 * - "Só pentatônica": esmaece as notas da escala que não estão na pentatônica
 *   (maior: 1 2 3 5 6; menor: 1 b3 4 5 b7).
 * - "Destacar acorde": anel nas notas da tríade da tônica (1, 3, 5 da escala).
 * - "Colorir shapes": liga/desliga a coloração por shape (as notas continuam visíveis).
 * - Atalhos "Todos" / "Nenhum" para os botões de shape.
 *
 * Reaplica os filtros a cada `scale-changed` e a cada re-render do braço
 * (MutationObserver). Sem build step, IIFE.
 */

/* global document, window, MutationObserver */

var FretboardFilters = (function () {
  'use strict';

  var CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLATS = { 'DB': 1, 'EB': 3, 'GB': 6, 'AB': 8, 'BB': 10, 'CB': 11, 'FB': 4 };
  var INTERVALS = ['R', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'];
  var STORAGE = 'musicpages-fret-filters';

  var _state = { intervals: false, penta: false, chord: false, shapes: true };
  var _scale = { tonicPc: -1, pcs: [] };
  var _bar = null;
  var _observer = null;
  var _pending = null;

  function pc(name) {
    var n = String(name).replace(/♯/g, '#').replace(/♭/g, 'b').trim();
    if (!n) return -1;
    var up = n.toUpperCase();
    if (FLATS[up] !== undefined) return FLATS[up];
    var base = up.charAt(0);
    var idx = CHROMATIC.indexOf(base);
    if (idx === -1) return -1;
    for (var i = 1; i < up.length; i++) {
      if (up.charAt(i) === '#') idx++;
      else if (up.charAt(i) === 'B') idx--;
    }
    return ((idx % 12) + 12) % 12;
  }

  function _has(semi) {
    return _scale.pcs.indexOf((_scale.tonicPc + semi) % 12) !== -1;
  }

  /** Pentatônica derivada da escala ativa, ou null se não se aplica. */
  function pentaPcs() {
    if (_scale.tonicPc < 0 || _scale.pcs.length < 5) return null;
    var steps = _has(4) ? [0, 2, 4, 7, 9] : (_has(3) ? [0, 3, 5, 7, 10] : null);
    if (!steps) return null;
    for (var i = 0; i < steps.length; i++) if (!_has(steps[i])) return null;
    return steps.map(function (s) { return (_scale.tonicPc + s) % 12; });
  }

  /** Tríade da tônica: 1º, 3º e 5º graus da escala (ou null). */
  function tonicTriadPcs() {
    if (_scale.pcs.length < 5) return null;
    var ordered = _scale.pcs.slice();
    return [ordered[0], ordered[2 % ordered.length], ordered[4 % ordered.length]];
  }

  function apply() {
    var board = document.getElementById('fretboard');
    if (!board) return;

    board.classList.toggle('show-intervals', _state.intervals);
    board.classList.toggle('penta-only', _state.penta);
    board.classList.toggle('shapes-off', !_state.shapes);

    var penta = _state.penta ? pentaPcs() : null;
    var triad = _state.chord ? tonicTriadPcs() : null;

    var cells = board.querySelectorAll('.note-cell-fret');
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var p = pc(cell.textContent);
      if (p < 0) continue;
      if (_scale.tonicPc >= 0) {
        cell.setAttribute('data-interval', INTERVALS[(p - _scale.tonicPc + 12) % 12]);
      }
      cell.classList.toggle('not-penta', !!penta && penta.indexOf(p) === -1);
      cell.classList.toggle('tonic-chord', !!triad && triad.indexOf(p) !== -1 && cell.classList.contains('in-scale'));
    }

    _syncBar();
  }

  function _scheduleApply() {
    if (_pending) return;
    _pending = window.setTimeout(function () { _pending = null; apply(); }, 30);
  }

  // ------------------------------------------------------------------
  // Barra de filtros
  // ------------------------------------------------------------------
  function _check(id, label, key, hint) {
    var wrap = document.createElement('label');
    wrap.className = 'fret-filter';
    wrap.title = hint || '';
    var input = document.createElement('input');
    input.type = 'checkbox';
    input.id = id;
    input.checked = !!_state[key];
    input.addEventListener('change', function () {
      _state[key] = input.checked;
      _save();
      apply();
    });
    wrap.appendChild(input);
    var span = document.createElement('span');
    span.textContent = label;
    wrap.appendChild(span);
    return wrap;
  }

  function _shapeBtns(allOn) {
    var panel = document.querySelector('.shape-toggle-panel');
    if (!panel) return;
    var btns = panel.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var off = btns[i].style.backgroundColor === 'rgb(102, 102, 102)';
      if (allOn && off) btns[i].click();
      if (!allOn && !off) btns[i].click();
    }
  }

  function _ensureBar() {
    if (_bar && _bar.parentNode) return;
    var board = document.getElementById('fretboard');
    if (!board || !board.parentNode) return;

    _bar = document.createElement('div');
    _bar.className = 'fret-filters';
    _bar.setAttribute('aria-label', 'Filtros do braço');

    _bar.appendChild(_check('fretFilterIntervals', 'Intervalos (R, 3, 5…)', 'intervals', 'Mostrar o intervalo em relação à tônica em vez do nome da nota'));
    _bar.appendChild(_check('fretFilterPenta', 'Só pentatônica', 'penta', 'Esmaecer as notas da escala que não estão na pentatônica'));
    _bar.appendChild(_check('fretFilterChord', 'Destacar acorde da tônica', 'chord', 'Anel nas notas da tríade da tônica (1, 3, 5)'));
    _bar.appendChild(_check('fretFilterShapes', 'Colorir shapes', 'shapes', 'Colorir as notas por shape (desligue para ver as cores das notas)'));

    var quick = document.createElement('span');
    quick.className = 'fret-filters__quick';
    var all = document.createElement('button');
    all.type = 'button';
    all.className = 'btn-ghost btn-sm';
    all.textContent = 'Todos os shapes';
    all.addEventListener('click', function () { _shapeBtns(true); });
    var none = document.createElement('button');
    none.type = 'button';
    none.className = 'btn-ghost btn-sm';
    none.textContent = 'Nenhum';
    none.addEventListener('click', function () { _shapeBtns(false); });
    quick.appendChild(all);
    quick.appendChild(none);
    _bar.appendChild(quick);

    board.parentNode.insertBefore(_bar, board);
  }

  function _syncBar() {
    if (!_bar) return;
    var penta = _bar.querySelector('#fretFilterPenta');
    var chord = _bar.querySelector('#fretFilterChord');
    var pentaOk = !!pentaPcs();
    var chordOk = !!tonicTriadPcs();
    if (penta) {
      penta.disabled = !pentaOk;
      penta.parentNode.classList.toggle('is-disabled', !pentaOk);
      penta.parentNode.title = pentaOk ? 'Esmaecer as notas da escala que não estão na pentatônica' : 'Não se aplica a esta escala';
    }
    if (chord) {
      chord.disabled = !chordOk;
      chord.parentNode.classList.toggle('is-disabled', !chordOk);
    }
  }

  function _save() {
    try { window.localStorage.setItem(STORAGE, JSON.stringify(_state)); } catch (e) { /* sem storage */ }
  }

  function _load() {
    try {
      var raw = window.localStorage.getItem(STORAGE);
      if (raw) {
        var obj = JSON.parse(raw);
        for (var k in _state) if (Object.prototype.hasOwnProperty.call(obj, k)) _state[k] = !!obj[k];
      }
    } catch (e) { /* sem storage */ }
  }

  function init() {
    _load();
    _ensureBar();

    document.addEventListener('scale-changed', function (e) {
      var d = e && e.detail;
      if (d && d.notes && d.tonica) {
        _scale.tonicPc = pc(d.tonica);
        _scale.pcs = d.notes.map(pc).filter(function (x) { return x >= 0; });
      }
      _ensureBar();
      _scheduleApply();
    });

    var board = document.getElementById('fretboard');
    if (board && typeof MutationObserver !== 'undefined') {
      _observer = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].type === 'childList') { _scheduleApply(); return; }
          if (muts[i].type === 'attributes' && muts[i].attributeName === 'class') {
            var t = muts[i].target;
            if (t && t.classList && t.classList.contains('note-cell-fret')) { _scheduleApply(); return; }
          }
        }
      });
      _observer.observe(board, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, apply: apply, pentaPcs: pentaPcs, tonicTriadPcs: tonicTriadPcs, pc: pc };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = FretboardFilters;
}
