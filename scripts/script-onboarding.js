/**
 * script-onboarding.js
 * Faixa de boas-vindas na primeira visita: três passos para o usuário não se
 * perder (escolher a escala, ver no instrumento, treinar o ouvido).
 * Some ao clicar em "Entendi" e não volta (localStorage).
 *
 * Sem build step, IIFE.
 */

/* global document, window */

var Onboarding = (function () {
  'use strict';

  var KEY = 'musicpages-onboarded';

  function _seen() {
    try { return window.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }

  function _markSeen() {
    try { window.localStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }
  }

  function _step(n, title, text, href) {
    var a = document.createElement(href ? 'a' : 'div');
    a.className = 'welcome__step';
    if (href) a.href = href;
    a.innerHTML =
      '<span class="welcome__num">' + n + '</span>' +
      '<span class="welcome__body"><b></b><small></small></span>';
    a.querySelector('b').textContent = title;
    a.querySelector('small').textContent = text;
    return a;
  }

  function render() {
    var main = document.getElementById('appMain');
    if (!main || document.querySelector('.welcome')) return;

    var box = document.createElement('section');
    box.className = 'welcome';
    box.setAttribute('aria-label', 'Como usar o MusicPages');

    var head = document.createElement('div');
    head.className = 'welcome__head';
    head.innerHTML = '<h2>Bem-vindo ao MusicPages</h2><p>Tudo na página acompanha a escala escolhida no topo. Três passos para começar:</p>';

    var steps = document.createElement('div');
    steps.className = 'welcome__steps';
    steps.appendChild(_step(1, 'Escolha a tônica e a escala', 'Na barra do topo. Tudo abaixo muda junto.', null));
    steps.appendChild(_step(2, 'Veja e ouça no instrumento', 'Braço, acordes e teclado mostram a escala. Clique para ouvir.', '#fretboardContainer'));
    steps.appendChild(_step(3, 'Treine o ouvido', 'Exercícios curtos de 10 perguntas, do iniciante ao avançado.', '#exercisesSection'));

    var foot = document.createElement('div');
    foot.className = 'welcome__foot';
    var tip = document.createElement('span');
    tip.className = 'welcome__tip';
    tip.innerHTML = 'Em dúvida sobre algum assunto, clique no <span class="info-btn info-btn--demo" aria-hidden="true">i</span> ao lado do título.';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-sm welcome__dismiss';
    btn.textContent = 'Entendi';
    btn.addEventListener('click', dismiss);
    foot.appendChild(tip);
    foot.appendChild(btn);

    box.appendChild(head);
    box.appendChild(steps);
    box.appendChild(foot);
    main.insertBefore(box, main.firstChild);
  }

  function dismiss() {
    var box = document.querySelector('.welcome');
    if (!box) return;
    _markSeen();
    box.classList.add('welcome--hide');
    window.setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 220);
  }

  function init() {
    if (_seen()) return;
    render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { init: init, render: render, dismiss: dismiss };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Onboarding;
}
