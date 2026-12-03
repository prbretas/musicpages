/**
 * script-hero-controls.js
 * Notas do hero clicáveis: clicar numa nota a torna a nova tônica mantendo
 * as mesmas notas (modo relativo). A barra do topo continua sendo a fonte
 * única e fica sempre sincronizada.
 *
 * Sem build step, IIFE.
 */

/* global document, window */

var HeroControls = (function () {
  'use strict';

  var FLAT_TO_SHARP = { 'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#', 'Cb': 'B', 'Fb': 'E', 'E#': 'F', 'B#': 'C' };

  function _fire(el) {
    var ev;
    try { ev = new window.Event('change', { bubbles: true }); }
    catch (e) { ev = document.createEvent('Event'); ev.initEvent('change', true, true); }
    el.dispatchEvent(ev);
  }

  function _topTonic() { return document.getElementById('topbarTonica') || document.getElementById('tonica'); }
  function _topScale() { return document.getElementById('topbarEscala') || document.getElementById('tipoEscala'); }

  /** Converte o rótulo do chip ("D♭", "F#", "Bb") para o valor do select ("C#", "F#", "A#"). */
  function _toValue(label) {
    var n = String(label).replace('♯', '#').replace('♭', 'b').trim();
    if (FLAT_TO_SHARP[n]) return FLAT_TO_SHARP[n];
    return n;
  }

  function setTonic(value) {
    var sel = _topTonic();
    if (!sel) return;
    if (sel.value !== value) { sel.value = value; _fire(sel); }
    if (typeof window.Analytics !== 'undefined' && window.Analytics.event) { try { window.Analytics.event('hero-tonic'); } catch (e) { /* ignore */ } }
  }


  // ------------------------------------------------------------------
  // Modo relativo: clicar numa nota do hero mantém as mesmas notas e
  // muda para o modo que começa nela (C maior → G = V → G mixolídio;
  // C dórico = notas de Bb maior → G = VI → G eólio).
  // ------------------------------------------------------------------
  var MODE_ORDER = ['jonico', 'dorico', 'frigio', 'lidio', 'mixolidio', 'eolio', 'locrio'];
  var MODE_INDEX = { maior: 0, jonico: 0, dorico: 1, frigio: 2, lidio: 3, mixolidio: 4, eolio: 5, menor_natural: 5, locrio: 6 };

  /** Dado o tipo atual e a posição (0-based) da nota clicada na escala, devolve o tipo relativo (ou null = transpor). */
  function relativeType(tipo, idx) {
    if (MODE_INDEX.hasOwnProperty(tipo)) {
      var m = (MODE_INDEX[tipo] + idx) % 7;
      var diatonicGroup = (tipo === 'maior' || tipo === 'menor_natural');
      if (m === 0) return diatonicGroup ? 'maior' : 'jonico';
      if (m === 5) return diatonicGroup ? 'menor_natural' : 'eolio';
      return MODE_ORDER[m];
    }
    // Pentatônicas e blues: relativa maior ↔ menor (mesmas notas)
    if (tipo === 'pentatonica_maior' && idx === 4) return 'pentatonica_menor';
    if (tipo === 'pentatonica_menor' && idx === 1) return 'pentatonica_maior';
    if (tipo === 'blues_maior' && idx === 5) return 'blues_menor';
    if (tipo === 'blues_menor' && idx === 1) return 'blues_maior';
    return null;
  }

  function _typeLabel(value) {
    var sel = _topScale();
    var o = sel ? sel.querySelector('option[value="' + value + '"]') : null;
    return o ? o.textContent.replace(/\s*\(.*\)$/, '') : value;
  }

  /** Nova tônica mantendo as mesmas notas quando dá (modo relativo); senão transpõe. */
  function setTonicRelative(value, idx) {
    var tSel = _topTonic(), sSel = _topScale();
    if (!tSel || !sSel) return;
    var rel = relativeType(sSel.value, idx);
    if (rel && rel !== sSel.value) { sSel.value = rel; _fire(sSel); }
    setTonic(value);
  }

  function setScale(value) {
    var sel = _topScale();
    if (!sel) return;
    if (sel.value !== value) { sel.value = value; _fire(sel); }
    if (typeof window.Analytics !== 'undefined' && window.Analytics.event) { try { window.Analytics.event('hero-scale'); } catch (e) { /* ignore */ } }
  }

  // ------------------------------------------------------------------
  // Decorar o hero depois de cada render
  // ------------------------------------------------------------------
  function decorate() {
    var hero = document.getElementById('scaleHeroText');
    if (!hero) return;

    // Chips de nota → trocam a tônica (modo relativo)
    var chips = hero.querySelectorAll('.scale-hero__notes .note-chip');
    for (var c = 0; c < chips.length; c++) {
      var chip = chips[c];
      if (chip.tagName === 'BUTTON') continue;
      var nb = document.createElement('button');
      nb.type = 'button';
      nb.className = chip.className + ' note-chip--btn';
      nb.innerHTML = chip.innerHTML;
      var val = _toValue(chip.textContent);
      var isTonic = chip.classList.contains('note-chip--tonic');
      var curType = _topScale() ? _topScale().value : '';
      var rel = isTonic ? null : relativeType(curType, c);
      nb.title = isTonic ? 'Tônica atual' : (rel ? chip.textContent + ' ' + _typeLabel(rel) + ' (mesmas notas)' : 'Tornar ' + chip.textContent + ' a tônica');
      nb.setAttribute('aria-label', nb.title);
      if (!isTonic) nb.addEventListener('click', (function (v, i) { return function () { setTonicRelative(v, i); }; })(val, c));
      chip.parentNode.replaceChild(nb, chip);
    }
    var notes = hero.querySelector('.scale-hero__notes');
    if (notes && !hero.querySelector('.scale-hero__notes-hint')) {
      var h = document.createElement('p');
      h.className = 'scale-hero__notes-hint';
      h.textContent = 'Clique numa nota: ela vira a tônica mantendo as mesmas notas (muda o modo). Para transpor, use o topo.';
      notes.parentNode.insertBefore(h, notes.nextSibling);
    }
  }

  function init() {
    decorate();
    document.addEventListener('scale-changed', function () {
      // O hero se redesenha no mesmo evento; decorar logo depois
      window.setTimeout(decorate, 0);
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { decorate: decorate, setTonic: setTonic, setScale: setScale, setTonicRelative: setTonicRelative, relativeType: relativeType };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HeroControls;
}
