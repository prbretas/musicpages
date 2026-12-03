/**
 * script-hero-controls.js
 * O hero também controla a tonalidade (e fica sempre sincronizado com a
 * barra do topo, que continua sendo a fonte única):
 *  - clicar numa nota da escala a torna a nova tônica;
 *  - clicar na letra grande abre um seletor com as 12 tônicas;
 *  - o nome da escala vira um seletor com todas as escalas.
 *
 * Sem build step, IIFE.
 */

/* global document, window */

var HeroControls = (function () {
  'use strict';

  var NOTE_NAMES = { 'C': 'C', 'C#': 'C♯/D♭', 'D': 'D', 'D#': 'D♯/E♭', 'E': 'E', 'F': 'F', 'F#': 'F♯/G♭', 'G': 'G', 'G#': 'G♯/A♭', 'A': 'A', 'A#': 'A♯/B♭', 'B': 'B' };
  var FLAT_TO_SHARP = { 'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#', 'Cb': 'B', 'Fb': 'E', 'E#': 'F', 'B#': 'C' };

  var _pick = null;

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
  // Seletor de tônica (popover sob a letra grande)
  // ------------------------------------------------------------------
  function _closePick() {
    if (_pick) { _pick.remove(); _pick = null; }
    document.removeEventListener('pointerdown', _onDocDown, true);
    document.removeEventListener('keydown', _onDocKey);
    var t = document.querySelector('.scale-hero__tonica');
    if (t) t.setAttribute('aria-expanded', 'false');
  }
  function _onDocDown(e) { if (_pick && !_pick.contains(e.target) && !e.target.closest('.scale-hero__tonica')) _closePick(); }
  function _onDocKey(e) { if (e.key === 'Escape') _closePick(); }

  function _openPick(anchor) {
    _closePick();
    var sel = _topTonic();
    if (!sel) return;
    _pick = document.createElement('div');
    _pick.className = 'hero-pick';
    _pick.setAttribute('role', 'listbox');
    _pick.setAttribute('aria-label', 'Escolher tônica');
    var cur = sel.value;
    var opts = sel.querySelectorAll('option');
    for (var i = 0; i < opts.length; i++) {
      var v = opts[i].value;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'hero-pick__btn' + (v === cur ? ' is-on' : '') + (v.indexOf('#') !== -1 ? ' hero-pick__btn--sharp' : '');
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', v === cur ? 'true' : 'false');
      b.textContent = NOTE_NAMES[v] || v;
      b.addEventListener('click', (function (val) { return function () { setTonic(val); _closePick(); }; })(v));
      _pick.appendChild(b);
    }
    var hint = document.createElement('p');
    hint.className = 'hero-pick__hint';
    hint.textContent = 'Escolha a tônica. Toda a página acompanha.';
    _pick.appendChild(hint);
    anchor.parentNode.insertBefore(_pick, anchor.nextSibling);
    anchor.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', _onDocDown, true);
    document.addEventListener('keydown', _onDocKey);
    var on = _pick.querySelector('.is-on');
    if (on) on.focus();
  }

  // ------------------------------------------------------------------
  // Decorar o hero depois de cada render
  // ------------------------------------------------------------------
  function decorate() {
    var hero = document.getElementById('scaleHeroText');
    if (!hero) return;

    // 1) Letra grande → abre o seletor de tônica
    var tonica = hero.querySelector('.scale-hero__tonica');
    if (tonica && tonica.tagName !== 'BUTTON') {
      var tb = document.createElement('button');
      tb.type = 'button';
      tb.className = tonica.className + ' scale-hero__tonica--btn';
      tb.setAttribute('aria-haspopup', 'listbox');
      tb.setAttribute('aria-expanded', 'false');
      tb.title = 'Trocar a tônica';
      tb.setAttribute('aria-label', 'Tônica ' + tonica.textContent + ' — clique para trocar');
      tb.innerHTML = tonica.innerHTML + '<span class="scale-hero__caret" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span>';
      tb.addEventListener('click', function () { if (_pick) _closePick(); else _openPick(tb); });
      tonica.parentNode.replaceChild(tb, tonica);
    }

    // 2) Nome da escala → seletor de escala
    var name = hero.querySelector('.scale-hero__scale-name');
    var src = _topScale();
    if (name && src && name.tagName !== 'SELECT' && !hero.querySelector('.scale-hero__select')) {
      var wrap = document.createElement('span');
      wrap.className = 'scale-hero__select-wrap';
      var sel = document.createElement('select');
      sel.className = 'scale-hero__select';
      sel.setAttribute('aria-label', 'Tipo de escala');
      sel.title = 'Trocar a escala';
      for (var i = 0; i < src.children.length; i++) sel.appendChild(src.children[i].cloneNode(true));
      sel.value = src.value;
      sel.addEventListener('change', function () { setScale(sel.value); });
      wrap.appendChild(sel);
      // Texto visível (mantém a tipografia do hero); o select fica por cima, transparente
      var label = document.createElement('span');
      label.className = 'scale-hero__scale-name scale-hero__scale-name--btn';
      label.innerHTML = name.innerHTML + '<svg class="scale-hero__caret-sm" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
      wrap.appendChild(label);
      name.parentNode.replaceChild(wrap, name);
    }

    // 3) Chips de nota → trocam a tônica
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
      _closePick();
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
