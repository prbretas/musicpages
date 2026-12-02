/**
 * script-workbench.js
 * Workbench — abas do painel inferior e leitura da escala ativa no palco.
 *
 * - Abas: um painel visível por vez (role=tab / role=tabpanel), navegação por
 *   setas, estado lembrado em localStorage e refletido no hash (#panel-xxx).
 * - Readout: linha compacta acima do braço com "C Maior · C D E F G A B",
 *   atualizada a cada `scale-changed`.
 * - Atalho: links/botões com data-panel="xxx" em qualquer lugar abrem a aba.
 *
 * Sem build step, padrão IIFE Vanilla JS.
 */

/* global document, window, localStorage */

var Workbench = (function () {
  'use strict';

  var STORAGE_KEY = 'musicpages-panel';
  var DEFAULT_PANEL = 'escala';

  var _tabs = [];
  var _panels = {};

  function _pretty(note) {
    return String(note).replace('#', '♯').replace(/b$/, '♭');
  }

  // ------------------------------------------------------------------
  // Abas
  // ------------------------------------------------------------------
  function show(id, opts) {
    if (!_panels[id]) return false;
    opts = opts || {};

    for (var i = 0; i < _tabs.length; i++) {
      var tab = _tabs[i];
      var on = tab.getAttribute('data-panel') === id;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      tab.classList.toggle('tab--active', on);
    }
    for (var key in _panels) {
      if (!Object.prototype.hasOwnProperty.call(_panels, key)) continue;
      var panel = _panels[key];
      if (key === id) {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }
    }

    try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* sem storage */ }

    if (!opts.silent && window.history && window.history.replaceState) {
      try { window.history.replaceState(null, '', '#panel-' + id); } catch (e) { /* ignore */ }
    }

    if (opts.focus && _tabs.length) {
      for (var j = 0; j < _tabs.length; j++) {
        if (_tabs[j].getAttribute('data-panel') === id) { _tabs[j].focus(); break; }
      }
    }
    return true;
  }

  function current() {
    for (var i = 0; i < _tabs.length; i++) {
      if (_tabs[i].getAttribute('aria-selected') === 'true') {
        return _tabs[i].getAttribute('data-panel');
      }
    }
    return null;
  }

  function _onTabKeydown(e) {
    var idx = _tabs.indexOf(e.currentTarget);
    if (idx === -1) return;
    var next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % _tabs.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + _tabs.length) % _tabs.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = _tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    show(_tabs[next].getAttribute('data-panel'), { focus: true });
  }

  function _initialPanel() {
    var fromHash = (window.location.hash || '').replace(/^#panel-/, '');
    if (fromHash && _panels[fromHash]) return fromHash;
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved && _panels[saved]) return saved;
    } catch (e) { /* sem storage */ }
    return DEFAULT_PANEL;
  }

  function _setupTabs() {
    var tabEls = document.querySelectorAll('.tabs [role="tab"][data-panel]');
    _tabs = Array.prototype.slice.call(tabEls);
    _panels = {};
    for (var i = 0; i < _tabs.length; i++) {
      var id = _tabs[i].getAttribute('data-panel');
      var panel = document.getElementById('panel-' + id);
      if (!panel) continue;
      _panels[id] = panel;
      _tabs[i].addEventListener('click', (function (pid) {
        return function () { show(pid); };
      })(id));
      _tabs[i].addEventListener('keydown', _onTabKeydown);
    }

    // Atalhos espalhados pela página (ex.: botão "ver acordes")
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-panel]:not([role="tab"])') : null;
      if (!el) return;
      var pid = el.getAttribute('data-panel');
      if (_panels[pid]) {
        e.preventDefault();
        show(pid);
      }
    });

    if (_tabs.length) show(_initialPanel(), { silent: true });
  }

  // ------------------------------------------------------------------
  // Readout (linha acima do braço)
  // ------------------------------------------------------------------
  function _renderReadout(detail) {
    var el = document.getElementById('stageReadout');
    if (!el || !detail) return;

    var scaleSelect = document.getElementById('tipoEscala');
    var scaleLabel = detail.tipoEscala;
    if (scaleSelect) {
      var opt = scaleSelect.querySelector('option[value="' + detail.tipoEscala + '"]');
      if (opt) scaleLabel = opt.textContent;
    }

    var notes = detail.notes || [];
    var notesHtml = '';
    for (var i = 0; i < notes.length; i++) {
      notesHtml += '<span class="stage-readout__note' + (i === 0 ? ' stage-readout__note--tonic' : '') + '">' +
        _pretty(notes[i]) + '</span>';
    }

    el.innerHTML =
      '<span class="stage-readout__key">' +
        '<b>' + _pretty(detail.tonica) + '</b> ' + scaleLabel +
      '</span>' +
      '<span class="stage-readout__notes" aria-label="Notas da escala">' + notesHtml + '</span>';
  }

  function init() {
    _setupTabs();
    document.addEventListener('scale-changed', function (e) {
      _renderReadout(e && e.detail);
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, show: show, current: current };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Workbench;
}
