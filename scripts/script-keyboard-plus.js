/**
 * script-keyboard-plus.js
 * KeyboardPlus — extras do teclado virtual:
 *   - controle de oitava (C2–C6) que redesenha o teclado com outra altura;
 *   - acordes no teclado: chips do campo harmônico acima das teclas; clicar
 *     acende as notas do acorde (fundamental em destaque) e toca;
 *   - ouve `chord-selected` (vindo do campo harmônico, da biblioteca ou do
 *     visualizador) para acender o acorde escolhido em qualquer lugar da página.
 *
 * Sem build step, IIFE.
 */

/* global document, window, StudioAudio, calcularEscala */

var KeyboardPlus = (function () {
  'use strict';

  var MIN_OCT = 2, MAX_OCT = 6, DEFAULT_OCT = 4;
  var STORAGE = 'musicpages-key-octave';

  var _container = null;
  var _bar = null;
  var _chips = null;
  var _octLabel = null;
  var _chords = []; // [{name, notes:[...]}] do campo harmônico
  var _active = null; // {name, notes}

  function _pc(n) {
    return typeof StudioAudio !== 'undefined' ? StudioAudio.pitchClass(n) : -1;
  }

  function _octave() {
    var v = window.MUSICPAGES_KEY_OCTAVE;
    return Number.isInteger(v) ? v : DEFAULT_OCT;
  }

  function setOctave(o) {
    o = Math.min(MAX_OCT, Math.max(MIN_OCT, parseInt(o, 10)));
    if (isNaN(o)) return;
    window.MUSICPAGES_KEY_OCTAVE = o;
    try { window.localStorage.setItem(STORAGE, String(o)); } catch (e) { /* sem storage */ }
    if (typeof calcularEscala === 'function') calcularEscala(); // redesenha o teclado (e o resto segue igual)
  }

  // ------------------------------------------------------------------
  // Acordes no teclado
  // ------------------------------------------------------------------
  function _readChordsFromField() {
    var items = document.querySelectorAll('#campoHarmonicoResultado .harmonic-field__item');
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var nameEl = items[i].querySelector('.harmonic-field__chord');
      var noteEls = items[i].querySelectorAll('.harmonic-field__note');
      if (!nameEl || !noteEls.length) continue;
      var notes = [];
      for (var k = 0; k < noteEls.length; k++) notes.push(noteEls[k].textContent);
      out.push({ name: nameEl.textContent, degree: (items[i].querySelector('.harmonic-field__degree') || {}).textContent || '', notes: notes });
    }
    return out;
  }

  function highlight(chord) {
    _active = chord || null;
    var keys = document.querySelectorAll('#tecladoVirtualContainer .tecla');
    var pcs = chord ? chord.notes.map(_pc) : [];
    var rootPc = chord ? _pc(chord.notes[0]) : -1;
    for (var i = 0; i < keys.length; i++) {
      var m = parseInt(keys[i].getAttribute('data-midi'), 10);
      var on = !isNaN(m) && pcs.indexOf(m % 12) !== -1;
      keys[i].classList.toggle('chord-key', on);
      keys[i].classList.toggle('chord-root-key', on && m % 12 === rootPc);
    }
    _syncChips();
  }

  function playActive() {
    if (!_active || typeof StudioAudio === 'undefined') return;
    var base = (_octave() + 1) * 12;
    var midis = StudioAudio.ascendingMidis(_active.notes, base);
    StudioAudio.playChordMidis(midis, 45);
  }

  function _syncChips() {
    if (!_chips) return;
    var btns = _chips.querySelectorAll('[data-chord]');
    for (var i = 0; i < btns.length; i++) {
      var on = !!_active && btns[i].getAttribute('data-chord') === _active.name;
      btns[i].classList.toggle('chip--active', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var clear = _chips.querySelector('[data-chord-clear]');
    if (clear) clear.classList.toggle('chip--active', !_active);

    // Acorde vindo de fora do campo harmônico (biblioteca/visualizador): chip extra
    var inList = false;
    for (var k = 0; k < _chords.length && _active; k++) if (_chords[k].name === _active.name) inList = true;
    var custom = _chips.querySelector('[data-chord-custom]');
    if (_active && !inList) {
      if (!custom) {
        custom = document.createElement('button');
        custom.type = 'button';
        custom.className = 'chip chip--active';
        custom.setAttribute('data-chord-custom', '1');
        custom.addEventListener('click', function () { playActive(); });
        _chips.appendChild(custom);
      }
      custom.textContent = _active.name || _active.notes.join(' ');
      custom.title = _active.notes.join(' ') + ' — clique para ouvir';
      custom.classList.add('chip--active');
    } else if (custom && custom.parentNode) {
      custom.parentNode.removeChild(custom);
    }
  }

  function _renderChips() {
    if (!_chips) return;
    _chips.innerHTML = '';
    var label = document.createElement('span');
    label.className = 'kb-chips__label';
    label.textContent = 'Acordes no teclado';
    _chips.appendChild(label);

    var none = document.createElement('button');
    none.type = 'button';
    none.className = 'chip chip--active';
    none.setAttribute('data-chord-clear', '1');
    none.textContent = 'Escala';
    none.title = 'Mostrar só as notas da escala';
    none.addEventListener('click', function () { highlight(null); });
    _chips.appendChild(none);

    _chords.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('data-chord', c.name);
      b.textContent = c.name;
      b.title = (c.degree ? c.degree + ' · ' : '') + c.notes.join(' ') + ' — clique para acender e ouvir';
      b.addEventListener('click', function () {
        highlight(c);
        playActive();
      });
      _chips.appendChild(b);
    });

    if (!_chords.length) {
      var p = document.createElement('span');
      p.className = 'kb-chips__empty';
      p.textContent = 'Esta escala não forma campo harmônico.';
      _chips.appendChild(p);
    }
  }

  // ------------------------------------------------------------------
  // Barra de controles (oitava)
  // ------------------------------------------------------------------
  function _ensureBar() {
    if (_bar && _bar.parentNode) return;
    _container = document.getElementById('tecladoVirtualContainer');
    if (!_container || !_container.parentNode) return;

    _bar = document.createElement('div');
    _bar.className = 'kb-bar';

    var oct = document.createElement('div');
    oct.className = 'kb-octave';
    var lbl = document.createElement('span');
    lbl.className = 'kb-octave__label';
    lbl.textContent = 'Oitava';
    var down = document.createElement('button');
    down.type = 'button'; down.className = 'btn-round btn-round--sm'; down.textContent = '−';
    down.setAttribute('aria-label', 'Oitava abaixo');
    down.addEventListener('click', function () { setOctave(_octave() - 1); });
    _octLabel = document.createElement('b');
    _octLabel.className = 'kb-octave__value';
    var up = document.createElement('button');
    up.type = 'button'; up.className = 'btn-round btn-round--sm'; up.textContent = '+';
    up.setAttribute('aria-label', 'Oitava acima');
    up.addEventListener('click', function () { setOctave(_octave() + 1); });
    oct.appendChild(lbl); oct.appendChild(down); oct.appendChild(_octLabel); oct.appendChild(up);

    _chips = document.createElement('div');
    _chips.className = 'kb-chips';

    // Sustain (pedal): a nota continua soando depois de soltar a tecla
    var sus = document.createElement('button');
    sus.type = 'button';
    sus.className = 'btn-sm kb-sustain';
    sus.setAttribute('aria-pressed', 'false');
    sus.title = 'Sustain: as notas continuam soando depois de soltar (como o pedal do piano)';
    sus.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18h16M6 18V8a6 6 0 0 1 12 0v10"/></svg><span>Sustain</span>';
    try { window.MUSICPAGES_SUSTAIN = window.localStorage.getItem('musicpages-sustain') === '1'; } catch (e) { window.MUSICPAGES_SUSTAIN = false; }
    function paintSus() {
      sus.setAttribute('aria-pressed', window.MUSICPAGES_SUSTAIN ? 'true' : 'false');
      sus.classList.toggle('is-on', !!window.MUSICPAGES_SUSTAIN);
    }
    sus.addEventListener('click', function () {
      window.MUSICPAGES_SUSTAIN = !window.MUSICPAGES_SUSTAIN;
      try { window.localStorage.setItem('musicpages-sustain', window.MUSICPAGES_SUSTAIN ? '1' : '0'); } catch (e) { /* ignore */ }
      paintSus();
      if (!window.MUSICPAGES_SUSTAIN && window.AudioEngine && window.AudioEngine.stopAllNotes) window.AudioEngine.stopAllNotes();
    });
    paintSus();

    _bar.appendChild(_chips);
    _bar.appendChild(sus);
    _bar.appendChild(oct);
    _container.parentNode.insertBefore(_bar, _container);
  }

  function _syncOctave(keys) {
    if (!_octLabel) return;
    var o = _octave();
    var n = keys || 25;
    var top = o + Math.floor((n - 1) / 12);
    _octLabel.textContent = 'C' + o + '–' + (n % 12 === 1 ? 'C' + top : 'B' + top);
    var btns = _bar.querySelectorAll('.btn-round');
    if (btns[0]) btns[0].disabled = o <= MIN_OCT;
    if (btns[1]) btns[1].disabled = o >= MAX_OCT;
  }

  function init() {
    try {
      var saved = parseInt(window.localStorage.getItem(STORAGE), 10);
      if (!isNaN(saved)) window.MUSICPAGES_KEY_OCTAVE = Math.min(MAX_OCT, Math.max(MIN_OCT, saved));
    } catch (e) { /* sem storage */ }

    _ensureBar();

    document.addEventListener('keyboard-rendered', function (e) {
      _ensureBar();
      _syncOctave(e && e.detail ? e.detail.keys : undefined);
      if (_active) highlight(_active); // reaplica após redesenho
    });

    document.addEventListener('scale-changed', function () {
      _ensureBar();
      _chords = _readChordsFromField();
      // o acorde ativo deixa de valer quando a escala muda
      var still = null;
      for (var i = 0; i < _chords.length && _active; i++) if (_chords[i].name === _active.name) still = _chords[i];
      _active = still;
      _renderChips();
      highlight(_active);
    });

    document.addEventListener('chord-selected', function (e) {
      var d = e && e.detail;
      if (!d || !d.notes || !d.notes.length) return;
      highlight({ name: d.name || '', notes: d.notes.slice() });
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, setOctave: setOctave, highlight: highlight, playActive: playActive };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = KeyboardPlus;
}
