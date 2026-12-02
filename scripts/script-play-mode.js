/**
 * script-play-mode.js
 * Modo "tocar": fixa o braço do instrumento ou o teclado em tela cheia,
 * como nos apps de instrumento (GarageBand, Walk Band). Esconde o resto da
 * página, usa a Fullscreen API quando disponível, tenta travar em paisagem
 * no celular e amplia o instrumento (zoom) para caber na tela.
 *
 * Sem build step, IIFE. Uso: PlayMode.enter('fretboardContainer') / exit().
 */

/* global document, window, screen */

var PlayMode = (function () {
  'use strict';

  var TARGETS = {
    fretboardContainer: { title: 'Braço do instrumento', inner: '#fretboard' },
    tecladoVirtualSection: { title: 'Teclado', inner: '#tecladoVirtualContainer' }
  };

  var _active = null;      // id da seção ativa
  var _bar = null;         // barra superior do modo
  var _resizeTimer = null;
  var _enteredAt = 0;
  var _settleTimer = null;
  var _rotated = false;   // paisagem forçada por CSS (navegador não trava orientação)

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  function _fsElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function _requestFullscreen() {
    var el = document.documentElement;
    var fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!fn) return Promise.resolve(false);
    try {
      var p = fn.call(el, { navigationUI: 'hide' });
      return (p && p.then) ? p.then(function () { return true; }, function () { return false; }) : Promise.resolve(true);
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function _exitFullscreen() {
    if (!_fsElement()) return;
    var fn = document.exitFullscreen || document.webkitExitFullscreen;
    try { var p = fn && fn.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ }
  }

  /** Tenta travar em paisagem; resolve true se o navegador aceitou. */
  function _lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        var p = screen.orientation.lock('landscape');
        return (p && p.then) ? p.then(function () { return true; }, function () { return false; }) : Promise.resolve(true);
      }
    } catch (e) { /* ignore */ }
    return Promise.resolve(false);
  }

  function _isPortrait() {
    return window.innerHeight > window.innerWidth;
  }

  /**
   * Fallback para navegadores que não travam a orientação (iPhone): gira a
   * seção 90° via CSS para que o instrumento fique deitado mesmo com o
   * aparelho em pé.
   */
  function _applyRotation(section) {
    var want = _isPortrait();
    if (want === _rotated) return;
    _rotated = want;
    section.classList.toggle('is-play--rotated', want);
    // O teclado escolhe quantas oitavas desenhar pela largura disponível;
    // girado, a largura útil é a altura da janela → redesenha
    if (typeof window.calcularEscala === 'function') {
      try { window.calcularEscala(); } catch (e) { /* ignore */ }
    }
  }

  /** Largura útil para quem desenha instrumentos (teclado) — troca quando girado. */
  function effectiveWidth() {
    return (_active && _rotated) ? window.innerHeight : window.innerWidth;
  }

  function isRotated() { return !!(_active && _rotated); }

  /**
   * Pausa os toques e silencia tudo enquanto a tela gira/redimensiona e o
   * instrumento é reconstruído. Sem isso, um dedo que estava na tela no
   * momento da troca nunca recebe o "soltar" e a nota fica presa.
   */
  function _settle(ms) {
    if (window.AudioEngine && window.AudioEngine.stopAllNotes) window.AudioEngine.stopAllNotes();
    // Solta também o estado visual/pointers do teclado
    var pressed = document.querySelectorAll('.tecla.pressed');
    for (var i = 0; i < pressed.length; i++) pressed[i].classList.remove('pressed');
    if (window.__musicpagesKeyPointers) {
      for (var id in window.__musicpagesKeyPointers) delete window.__musicpagesKeyPointers[id];
    }
    document.body.classList.add('play-mode--settling');
    window.clearTimeout(_settleTimer);
    _settleTimer = window.setTimeout(function () {
      document.body.classList.remove('play-mode--settling');
      if (window.AudioEngine && window.AudioEngine.stopAllNotes) window.AudioEngine.stopAllNotes();
    }, ms || 700);
  }

  function _unlockOrientation() {
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
  }

  /** Largura/altura úteis do modo tocar (trocadas quando a seção está girada). */
  function _viewport() {
    return _rotated
      ? { w: window.innerHeight, h: window.innerWidth }
      : { w: window.innerWidth, h: window.innerHeight };
  }

  /** Amplia o instrumento para ocupar a tela (sem distorcer; hit-test continua correto). */
  function _fit() {
    if (!_active) return;
    var cfg = TARGETS[_active];
    var inner = document.querySelector(cfg.inner);
    if (!inner) return;
    var vp = _viewport();
    var barH = _bar ? _bar.offsetHeight : 0;
    var availH = vp.h - barH - 20;
    var availW = vp.w - 16;
    var zoom = 1;

    if (_active === 'tecladoVirtualSection') {
      var wrap = inner.firstElementChild;
      if (!wrap) return;
      wrap.style.zoom = '';
      var w = wrap.offsetWidth || 1;
      var h = wrap.offsetHeight || 150;
      zoom = Math.min(availW / w, availH / h);
      zoom = Math.max(1, Math.min(zoom, 3));
      wrap.style.zoom = zoom;
      inner.style.height = Math.max(h * zoom + 20, 230) + 'px';
    } else {
      var strings = inner.querySelectorAll('.string');
      if (!strings.length) return;
      inner.style.zoom = '';
      var contentH = strings.length * strings[0].offsetHeight + 60; // + numeração/padding
      zoom = Math.max(1, Math.min(availH / contentH, 2.6));
      inner.style.zoom = zoom;
    }
  }

  function _unfit() {
    for (var id in TARGETS) {
      if (!Object.prototype.hasOwnProperty.call(TARGETS, id)) continue;
      var inner = document.querySelector(TARGETS[id].inner);
      if (!inner) continue;
      inner.style.zoom = '';
      if (id === 'tecladoVirtualSection') {
        inner.style.height = '';
        if (inner.firstElementChild) inner.firstElementChild.style.zoom = '';
      }
    }
  }

  function _onResize() {
    if (!_active) return;
    _settle(700);
    window.clearTimeout(_resizeTimer);
    _resizeTimer = window.setTimeout(function () {
      var section = document.getElementById(_active);
      if (section && !document.body.classList.contains('play-mode--locked')) _applyRotation(section);
      _fit();
    }, 150);
  }

  function _onFsChange() {
    // Usuário saiu da tela cheia pelo sistema (gesto/Esc): fecha o modo
    if (Date.now() - _enteredAt < 800) return; // ignora eco do exit anterior
    if (_active && !_fsElement() && document.body.classList.contains('play-mode--fs')) exit();
  }

  function _onKey(e) {
    if (e.key === 'Escape' && _active) exit();
  }

  // ------------------------------------------------------------------
  // Barra do modo tocar
  // ------------------------------------------------------------------
  function _buildBar(section, cfg) {
    _bar = document.createElement('div');
    _bar.className = 'play-bar';

    var title = document.createElement('div');
    title.className = 'play-bar__title';
    title.textContent = cfg.title;

    var hint = document.createElement('div');
    hint.className = 'play-bar__hint';
    hint.textContent = _active === 'tecladoVirtualSection'
      ? 'Toque com vários dedos; deslize para glissando.'
      : 'Toque nas notas; arraste para rolar o braço.';

    var exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'btn-sm play-bar__exit';
    exitBtn.textContent = 'Sair';
    exitBtn.setAttribute('aria-label', 'Sair do modo tocar');
    exitBtn.addEventListener('click', exit);

    _bar.appendChild(title);
    _bar.appendChild(hint);

    // Teclado: leva o controle de oitava para a barra
    if (_active === 'tecladoVirtualSection') {
      var oct = section.querySelector('.kb-octave');
      if (oct) {
        oct.setAttribute('data-play-moved', '1');
        _bar.appendChild(oct);
      }
    }
    _bar.appendChild(exitBtn);
    section.insertBefore(_bar, section.firstChild);
  }

  function _restoreBar(section) {
    if (!_bar) return;
    var oct = _bar.querySelector('.kb-octave[data-play-moved]');
    if (oct) {
      oct.removeAttribute('data-play-moved');
      var kbBar = section.querySelector('.kb-bar');
      if (kbBar) kbBar.appendChild(oct);
    }
    if (_bar.parentNode) _bar.parentNode.removeChild(_bar);
    _bar = null;
  }

  // ------------------------------------------------------------------
  // API
  // ------------------------------------------------------------------
  function enter(sectionId) {
    var cfg = TARGETS[sectionId];
    var section = document.getElementById(sectionId);
    if (!cfg || !section) return;
    if (_active) exit();

    _active = sectionId;
    _enteredAt = Date.now();
    _rotated = false;
    section.classList.add('is-play');
    document.body.classList.add('play-mode');
    _buildBar(section, cfg);
    _settle(900);

    _requestFullscreen().then(function (ok) {
      if (ok) document.body.classList.add('play-mode--fs');
      return _lockLandscape();
    }).then(function (locked) {
      if (locked) {
        document.body.classList.add('play-mode--locked');
      } else {
        // Sem trava de orientação: gira via CSS se o aparelho estiver em pé
        _applyRotation(section);
      }
      _fit();
      window.setTimeout(_fit, 400);
      window.setTimeout(_fit, 900);
    });

    window.addEventListener('resize', _onResize);
    window.addEventListener('orientationchange', _onResize);
    document.addEventListener('fullscreenchange', _onFsChange);
    document.addEventListener('webkitfullscreenchange', _onFsChange);
    document.addEventListener('keydown', _onKey);
    document.addEventListener('keyboard-rendered', _onResize);
    document.addEventListener('scale-changed', _onResize);
    _fit();
  }

  function exit() {
    if (!_active) return;
    var section = document.getElementById(_active);
    var id = _active;
    _active = null;

    window.removeEventListener('resize', _onResize);
    window.removeEventListener('orientationchange', _onResize);
    document.removeEventListener('fullscreenchange', _onFsChange);
    document.removeEventListener('webkitfullscreenchange', _onFsChange);
    document.removeEventListener('keydown', _onKey);
    document.removeEventListener('keyboard-rendered', _onResize);
    document.removeEventListener('scale-changed', _onResize);

    if (section) {
      _restoreBar(section);
      section.classList.remove('is-play');
    }
    document.body.classList.remove('play-mode');
    document.body.classList.remove('play-mode--fs');
    document.body.classList.remove('play-mode--locked');
    document.body.classList.remove('play-mode--settling');
    window.clearTimeout(_settleTimer);
    if (section) section.classList.remove('is-play--rotated');
    _rotated = false;
    if (window.AudioEngine && window.AudioEngine.stopAllNotes) window.AudioEngine.stopAllNotes();
    _unfit();
    _unlockOrientation();
    _exitFullscreen();

    // Devolve o scroll para a seção
    window.setTimeout(function () {
      var el = document.getElementById(id);
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' });
    }, 50);
  }

  function isActive() { return !!_active; }

  /**
   * O modo tocar faz sentido só no celular/tablet. Detecção pelo dispositivo
   * (Client Hints / user agent), não pelo tamanho da janela nem pela tela de
   * toque: um PC com janela pequena ou monitor touch continua sendo PC.
   */
  function isMobileLike() {
    try {
      var nav = window.navigator || {};
      // 1) Client Hints (Chrome/Edge): o navegador diz se é celular
      if (nav.userAgentData && nav.userAgentData.mobile === true) return true;
      var ua = nav.userAgent || '';
      // 2) User agent de celular/tablet
      if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone|Opera Mini/i.test(ua)) return true;
      // 3) iPadOS se identifica como Macintosh, mas tem toque
      if (/Macintosh/i.test(ua) && nav.maxTouchPoints > 1) return true;
      return false;
    } catch (e) {
      return false;
    }
  }

  /** Botão "Tela cheia" no título de cada instrumento (só em toque/celular). */
  function _addButtons() {
    if (!isMobileLike()) return;
    for (var id in TARGETS) {
      if (!Object.prototype.hasOwnProperty.call(TARGETS, id)) continue;
      var section = document.getElementById(id);
      if (!section || section.querySelector('.play-btn')) continue;
      var h2 = section.querySelector('h2');
      if (!h2) continue;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-sm play-btn';
      btn.setAttribute('data-play', id);
      btn.setAttribute('aria-label', 'Abrir ' + TARGETS[id].title + ' em tela cheia para tocar');
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/></svg>' +
        '<span>Tela cheia</span>';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        enter(this.getAttribute('data-play'));
      });
      h2.classList.add('has-play');
      h2.appendChild(btn);
    }
  }

  function init() {
    _addButtons();
    // Alguns módulos reconstroem o h2 mais tarde
    window.setTimeout(_addButtons, 400);
    window.setTimeout(_addButtons, 1600);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { enter: enter, exit: exit, isActive: isActive, isRotated: isRotated, effectiveWidth: effectiveWidth, isMobileLike: isMobileLike, init: init };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PlayMode;
}
