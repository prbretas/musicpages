/**
 * script-studio-audio.js
 * StudioAudio — som no transpositor (portado do ScaleNotesPanel do MusicOS).
 *
 * - Clicar numa nota da escala toca a nota; clicar num acorde do campo
 *   harmônico toca o acorde (arpejo leve).
 * - Botão "Tocar escala" toca a escala ascendente + oitava.
 * - Alternador Tríades / Tétrades no campo harmônico (muda a saída de
 *   calcularEscala via window.MUSICPAGES_TRIADS).
 *
 * Usa o AudioEngine (script-audio-engine.js). Sem build step, IIFE.
 */

/* global document, window, AudioEngine, calcularEscala */

var StudioAudio = (function () {
  'use strict';

  var CHROMATIC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FLATS = { 'Db': 1, 'Eb': 3, 'Gb': 6, 'Ab': 8, 'Bb': 10, 'Cb': 11, 'Fb': 4, 'E#': 5, 'B#': 0 };

  function _available() {
    return typeof AudioEngine !== 'undefined' && AudioEngine.isSupported && AudioEngine.isSupported();
  }

  /** "C♯" / "Db" / "G##" → classe de altura 0..11 (ou -1). */
  function pitchClass(name) {
    var n = String(name).replace(/♯/g, '#').replace(/♭/g, 'b').replace(/𝄪/g, '##').trim();
    if (n.length === 0) return -1;
    var base = n.charAt(0).toUpperCase();
    var idx = CHROMATIC.indexOf(base);
    if (idx === -1) return -1;
    var acc = n.slice(1);
    if (FLATS[base + acc] !== undefined) return FLATS[base + acc];
    for (var i = 0; i < acc.length; i++) {
      if (acc.charAt(i) === '#') idx += 1;
      else if (acc.charAt(i) === 'b') idx -= 1;
    }
    return ((idx % 12) + 12) % 12;
  }

  /** MIDI ascendente a partir de C4 (60): cada nota acima da anterior. */
  function ascendingMidis(names, startOctaveMidi) {
    var base = startOctaveMidi || 60;
    var prev = base - 1;
    var out = [];
    for (var i = 0; i < names.length; i++) {
      var pc = pitchClass(names[i]);
      if (pc < 0) continue;
      var m = base + pc;
      while (m <= prev) m += 12;
      prev = m;
      out.push(m);
    }
    return out;
  }

  function playMidi(midi, timbre) {
    if (!_available()) return;
    AudioEngine.playNote(midi, timbre);
  }

  /** Acorde com arpejo leve (strum). */
  function playChordMidis(midis, strumMs) {
    if (!_available()) return;
    var gap = strumMs === undefined ? 40 : strumMs;
    var env = { attack: 0.005, decay: 0.15, sustain: 0.6, release: 1.8 };
    midis.forEach(function (m, i) {
      window.setTimeout(function () { AudioEngine.playNote(m, undefined, env); }, i * gap);
    });
  }

  /** Sequência (escala), uma nota após a outra. */
  function playSequenceMidis(midis, stepMs) {
    if (!_available()) return;
    var step = stepMs || 320;
    var env = { attack: 0.005, decay: 0.12, sustain: 0.5, release: 0.8 };
    midis.forEach(function (m, i) {
      window.setTimeout(function () { AudioEngine.playNote(m, undefined, env); }, i * step);
    });
  }

  // ------------------------------------------------------------------
  // Ligação com o DOM do transpositor
  // ------------------------------------------------------------------
  var _notes = [];

  function _wireNotes() {
    var list = document.querySelector('#escalaResultado .scale-notes');
    if (!list) return;
    var midis = ascendingMidis(_notes, 60);
    var items = list.querySelectorAll('.scale-notes__item');
    for (var i = 0; i < items.length; i++) {
      (function (item, idx) {
        if (item.classList.contains('scale-notes__item--plain')) return;
        item.classList.add('is-playable');
        item.setAttribute('role', 'button');
        item.tabIndex = 0;
        item.title = 'Tocar nota';
        var go = function () { if (midis[idx] !== undefined) playMidi(midis[idx]); };
        item.addEventListener('click', go);
        item.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
      })(items[i], i);
    }
  }

  function _wireChords() {
    var list = document.querySelector('#campoHarmonicoResultado .harmonic-field');
    if (!list) return;
    var items = list.querySelectorAll('.harmonic-field__item');
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        if (item.classList.contains('harmonic-field__item--plain')) return;
        var noteEls = item.querySelectorAll('.harmonic-field__note');
        var names = [];
        for (var k = 0; k < noteEls.length; k++) names.push(noteEls[k].textContent);
        if (!names.length) return;
        item.classList.add('is-playable');
        item.setAttribute('role', 'button');
        item.tabIndex = 0;
        item.title = 'Tocar acorde';
        var chordName = (item.querySelector('.harmonic-field__chord') || {}).textContent || '';
        var go = function () {
          var midis = ascendingMidis(names, 48); // fundamental a partir de C3
          playChordMidis(midis);
          document.dispatchEvent(new window.CustomEvent('chord-selected', { detail: { name: chordName, notes: names.slice(), source: 'field' } }));
        };
        item.addEventListener('click', go);
        item.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
      })(items[i]);
    }
  }

  function _ensureControls() {
    // Botão "Tocar escala" ao lado do título "Notas da escala"
    var notesBox = document.getElementById('escalaResultado');
    var notesH2 = notesBox && notesBox.parentNode ? notesBox.parentNode.querySelector('h2') : null;
    if (notesH2 && !document.getElementById('playScaleBtn')) {
      var head = document.createElement('div');
      head.className = 'box-head';
      notesH2.parentNode.insertBefore(head, notesH2);
      head.appendChild(notesH2);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'playScaleBtn';
      btn.className = 'btn-primary btn-sm';
      btn.textContent = '▶ Tocar escala';
      btn.title = 'Ouvir a escala ascendente';
      btn.addEventListener('click', function () {
        var midis = ascendingMidis(_notes, 60);
        if (midis.length) midis.push(midis[0] + 12);
        playSequenceMidis(midis);
      });
      head.appendChild(btn);
    }

    // Alternador Tríades / Tétrades no campo harmônico
    var fieldBox = document.getElementById('campoHarmonicoResultado');
    var fieldH2 = fieldBox && fieldBox.parentNode ? fieldBox.parentNode.querySelector('h2') : null;
    if (fieldH2 && !document.getElementById('chordKindToggle')) {
      var head2 = document.createElement('div');
      head2.className = 'box-head';
      fieldH2.parentNode.insertBefore(head2, fieldH2);
      head2.appendChild(fieldH2);
      var seg = document.createElement('div');
      seg.id = 'chordKindToggle';
      seg.className = 'segmented';
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Tipo de acorde do campo harmônico');
      var opts = [['triads', 'Tríades'], ['tetrads', 'Tétrades']];
      opts.forEach(function (o) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'segmented__btn';
        b.setAttribute('data-kind', o[0]);
        b.textContent = o[1];
        b.setAttribute('aria-pressed', (o[0] === 'triads') === !!window.MUSICPAGES_TRIADS ? 'true' : 'false');
        b.addEventListener('click', function () {
          window.MUSICPAGES_TRIADS = o[0] === 'triads';
          try { window.localStorage.setItem('musicpages-chord-kind', o[0]); } catch (e) { /* sem storage */ }
          _syncToggle();
          if (typeof calcularEscala === 'function') calcularEscala();
        });
        seg.appendChild(b);
      });
      head2.appendChild(seg);
    }
    _syncToggle();
  }

  function _syncToggle() {
    var seg = document.getElementById('chordKindToggle');
    if (!seg) return;
    var btns = seg.querySelectorAll('.segmented__btn');
    for (var i = 0; i < btns.length; i++) {
      var on = (btns[i].getAttribute('data-kind') === 'triads') === !!window.MUSICPAGES_TRIADS;
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      btns[i].classList.toggle('segmented__btn--active', on);
    }
  }

  function init() {
    try {
      window.MUSICPAGES_TRIADS = window.localStorage.getItem('musicpages-chord-kind') === 'triads';
    } catch (e) { window.MUSICPAGES_TRIADS = false; }

    _ensureControls();

    document.addEventListener('scale-changed', function (e) {
      var d = e && e.detail;
      if (d && d.notes) _notes = d.notes.slice();
      _ensureControls();
      _wireNotes();
      _wireChords();
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return {
    init: init,
    pitchClass: pitchClass,
    ascendingMidis: ascendingMidis,
    playMidi: playMidi,
    playChordMidis: playChordMidis,
    playSequenceMidis: playSequenceMidis
  };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StudioAudio;
}
