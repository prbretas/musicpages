/**
 * script-key-strip.js
 * KeyStrip — faixa com as 12 tônicas na topbar (um clique troca a tonalidade).
 *
 * - Constrói os botões a partir das <option> de #topbarTonica (fonte única).
 * - Ao clicar, atualiza #topbarTonica e dispara `change` — o SidebarNav já
 *   sincroniza com #tonica e chama calcularEscala().
 * - Ouve `scale-changed` para marcar a tônica ativa.
 * - Em telas estreitas a faixa é ocultada via CSS e o <select> assume.
 *
 * Sem build step, padrão IIFE Vanilla JS.
 */

/* global document, window */

var KeyStrip = (function () {
  'use strict';

  var _strip = null;
  var _select = null;
  var _buttons = [];

  function _labelFor(value) {
    // "C#" → "C♯" (só na pílula; o valor interno continua "C#")
    return String(value).replace('#', '♯');
  }

  function _setActive(value) {
    for (var i = 0; i < _buttons.length; i++) {
      var on = _buttons[i].getAttribute('data-value') === value;
      _buttons[i].classList.toggle('key-strip__btn--active', on);
      _buttons[i].setAttribute('aria-checked', on ? 'true' : 'false');
      _buttons[i].tabIndex = on ? 0 : -1;
    }
  }

  function _choose(value) {
    if (!_select) return;
    if (_select.value !== value) {
      _select.value = value;
      var ev;
      try {
        ev = new window.Event('change', { bubbles: true });
      } catch (e) {
        ev = document.createEvent('Event');
        ev.initEvent('change', true, true);
      }
      _select.dispatchEvent(ev);
    }
    _setActive(value);
  }

  function _onKeydown(e) {
    var idx = _buttons.indexOf(e.currentTarget);
    if (idx === -1) return;
    var next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % _buttons.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (idx - 1 + _buttons.length) % _buttons.length;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = _buttons.length - 1;
    if (next === null) return;
    e.preventDefault();
    _buttons[next].focus();
    _choose(_buttons[next].getAttribute('data-value'));
  }

  function build() {
    _strip = document.getElementById('keyStrip');
    _select = document.getElementById('topbarTonica');
    if (!_strip || !_select) return;

    _strip.innerHTML = '';
    _buttons = [];

    var options = _select.querySelectorAll('option');
    for (var i = 0; i < options.length; i++) {
      var value = options[i].value;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'key-strip__btn' + (value.indexOf('#') !== -1 ? ' key-strip__btn--sharp' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('data-value', value);
      btn.setAttribute('aria-label', 'Tônica ' + options[i].textContent);
      btn.title = options[i].textContent;
      btn.textContent = _labelFor(value);
      btn.addEventListener('click', (function (v) {
        return function () { _choose(v); };
      })(value));
      btn.addEventListener('keydown', _onKeydown);
      _strip.appendChild(btn);
      _buttons.push(btn);
    }

    _setActive(_select.value);
  }

  function init() {
    build();

    document.addEventListener('scale-changed', function (e) {
      var detail = e && e.detail;
      if (detail && detail.tonica) _setActive(detail.tonica);
    });

    // Se o select ainda não tinha opções (clonadas pelo SidebarNav), tenta de novo.
    if (_buttons.length === 0) {
      window.setTimeout(build, 0);
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, build: build };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = KeyStrip;
}
