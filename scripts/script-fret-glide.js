/**
 * script-fret-glide.js
 * "Deslizar" no braço: com o botão ligado, arrastar o dedo/mouse pelas
 * notas toca cada uma por onde passa, como o glissando do teclado.
 * Opcional (desligado por padrão) porque, no celular, deslizar deixa de
 * rolar o braço para o lado. Lembrado no navegador.
 *
 * Sem build step, IIFE. Usa AudioEngine.
 */

/* global document, window */

var FretGlide = (function () {
  'use strict';

  var KEY = 'musicpages-fret-glide';
  var _on = false;
  var _btn = null;
  var _pointers = {}; // pointerId → célula atual

  function _load() { try { _on = window.localStorage.getItem(KEY) === '1'; } catch (e) { _on = false; } }
  function _save() { try { window.localStorage.setItem(KEY, _on ? '1' : '0'); } catch (e) { /* ignore */ } }

  function _paint() {
    var fb = document.getElementById('fretboard');
    if (fb) fb.classList.toggle('is-glide', _on);
    if (_btn) {
      _btn.classList.toggle('is-on', _on);
      _btn.setAttribute('aria-pressed', _on ? 'true' : 'false');
    }
  }

  function _play(cell) {
    var midi = parseInt(cell.dataset.midi, 10);
    if (isNaN(midi) || !window.AudioEngine || !window.AudioEngine.playNote) return;
    if (window.AudioEngine.stopNote) window.AudioEngine.stopNote(midi);
    window.AudioEngine.playNote(midi, undefined, { hold: true, release: 1.4, sustain: 0.6 });
    cell.classList.add('is-gliding');
  }
  function _stop(cell) {
    if (!cell) return;
    var midi = parseInt(cell.dataset.midi, 10);
    if (!isNaN(midi) && window.AudioEngine && window.AudioEngine.stopNote) window.AudioEngine.stopNote(midi);
    cell.classList.remove('is-gliding');
  }

  function _onDown(e) {
    if (!_on) return;
    var cell = e.target && e.target.closest ? e.target.closest('#fretboard .note-cell-fret') : null;
    if (!cell) return;
    // A própria célula já toca no pointerdown; só registramos o ponteiro
    _pointers[e.pointerId] = cell;
    // Solta a captura implícita do toque para o elementFromPoint funcionar em todos os navegadores
    try { if (cell.hasPointerCapture && cell.hasPointerCapture(e.pointerId)) cell.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }

  function _onMove(e) {
    var current = _pointers[e.pointerId];
    if (!current) return;
    if (e.cancelable) e.preventDefault();
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var cell = el && el.closest ? el.closest('#fretboard .note-cell-fret') : null;
    if (!cell || cell === current) return;
    _stop(current);
    _play(cell);
    _pointers[e.pointerId] = cell;
  }

  function _onUp(e) {
    var current = _pointers[e.pointerId];
    if (!current) return;
    _stop(current);
    delete _pointers[e.pointerId];
  }

  function toggle() {
    _on = !_on;
    _save();
    _paint();
    if (!_on) { Object.keys(_pointers).forEach(function (id) { _stop(_pointers[id]); }); _pointers = {}; }
    if (typeof window.Analytics !== 'undefined' && window.Analytics.event) { try { window.Analytics.event('fret-glide-' + (_on ? 'on' : 'off')); } catch (err) { /* ignore */ } }
  }

  function _ensureButton() {
    if (_btn && _btn.isConnected) return;
    var host = document.querySelector('#fretboardContainer .instrument-selector-wrapper');
    if (!host) return;
    _btn = document.createElement('button');
    _btn.type = 'button';
    _btn.className = 'btn-sm fret-glide';
    _btn.setAttribute('aria-pressed', 'false');
    _btn.title = 'Deslizar: arraste pelas notas para tocar cada uma por onde passar (como no teclado). No celular, com isso ligado o braço não rola para o lado pelo toque.';
    _btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14c3-6 6-6 9 0s6 6 7 0"/><path d="M15 4l5 0 0 5"/></svg><span>Deslizar</span>';
    _btn.addEventListener('click', toggle);
    host.appendChild(_btn);
    _paint();
  }

  function init() {
    _load();
    _ensureButton();
    document.addEventListener('pointerdown', _onDown, true);
    document.addEventListener('pointermove', _onMove, { passive: false });
    document.addEventListener('pointerup', _onUp);
    document.addEventListener('pointercancel', _onUp);
    // O braço é reconstruído em várias situações: garante botão e classe
    document.addEventListener('fretboard-rebuilt', function () { _ensureButton(); _paint(); });
    document.addEventListener('instrument-changed', function () { window.setTimeout(function () { _ensureButton(); _paint(); }, 0); });
    window.setTimeout(function () { _ensureButton(); _paint(); }, 600);
    window.setTimeout(function () { _ensureButton(); _paint(); }, 2000);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, toggle: toggle, isOn: function () { return _on; } };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = FretGlide;
}
