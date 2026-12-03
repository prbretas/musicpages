/**
 * script-trails.js
 * Trilhas de estudo: escolher uma trilha no menu monta a tela (só as
 * partes que ela usa), ajusta tônica/escala e mostra um cartão no topo
 * com os passos — cada passo tem um botão que faz a ação (troca a escala,
 * abre o guia de modos, carrega uma base, inicia um exercício…).
 *
 * Nada é bloqueado: a pessoa pode sair da trilha a qualquer momento e a
 * tela volta como estava. Progresso lembrado no navegador.
 *
 * Sem build step, IIFE. Usa Layout (partes), ModesGuide, Backing, Exercises.
 */

/* global document, window, Layout, ModesGuide, Backing, Exercises */

var Trails = (function () {
  'use strict';

  var KEY = 'musicpages-trail';
  var ALL_PARTS = ['scaleNotesBox', 'harmonicFieldBox', 'intervalSection', 'circleOfFifthsContainer', 'fretboardContainer', 'chordVisualizerContainer', 'chordLibrarySection', 'tecladoVirtualSection', 'backingSection', 'exercisesSection', 'songsterrContainer', 'cifraClubContainer'];

  /**
   * Passos: { t: título, x: texto, do: ação }
   * Ações: { scale: [tonica, tipo] } · { go: '#id' } · { modes: true }
   *        { backing: presetId } · { exercise: [id, nivel] } · { info: topicId }
   */
  var TRAILS = [
    {
      id: 'maior',
      nome: 'Primeiros passos: a escala maior',
      desc: 'A escala que organiza quase toda a música. De onde vêm as notas, os acordes e os graus.',
      show: ['scaleNotesBox', 'harmonicFieldBox', 'intervalSection', 'tecladoVirtualSection', 'fretboardContainer', 'exercisesSection'],
      start: ['C', 'maior'],
      steps: [
        { t: 'A fórmula T–T–ST–T–T–T–ST', x: 'Olhe as notas de Dó maior: C D E F G A B. Entre uma e outra há um tom (T) ou um semitom (ST). Essa fórmula é a escala maior, em qualquer tônica.', do: { scale: ['C', 'maior'], go: '#scaleNotesBox' } },
        { t: 'Ouça no teclado', x: 'Toque C D E F G A B C no teclado. Em Dó maior só entram as teclas brancas — os semitons caem entre E–F e B–C.', do: { go: '#tecladoVirtualSection' } },
        { t: 'Troque a tônica', x: 'Clique em G no topo. A fórmula é a mesma, por isso aparece um F♯: foi preciso subir meio tom para manter T–T–ST–T–T–T–ST.', do: { scale: ['G', 'maior'], go: '#scaleNotesBox' } },
        { t: 'Os graus e os intervalos', x: 'Cada nota tem um grau (1 a 7) e uma distância até a tônica. A tabela mostra em tons e semitons — e você pode ouvir cada intervalo.', do: { go: '#intervalSection' } },
        { t: 'O campo harmônico', x: 'Empilhando terças sobre cada grau nascem os acordes da tonalidade: I, ii, iii, IV, V, vi, vii°. Clique para ouvir e veja o padrão maior/menor.', do: { go: '#harmonicFieldBox' } },
        { t: 'Veja no braço', x: 'A mesma escala no instrumento. Ligue um shape CAGED por vez para estudar uma região.', do: { go: '#fretboardContainer' } },
        { t: 'Treine o ouvido', x: 'Exercício "Grau da escala", nível Iniciante: ouça a tônica e uma nota e diga o grau.', do: { exercise: ['graus', 1], go: '#exercisesSection' } }
      ]
    },
    {
      id: 'menores',
      nome: 'As três escalas menores',
      desc: 'Menor natural, harmônica e melódica: o que muda, por que muda e como soa cada uma.',
      show: ['scaleNotesBox', 'harmonicFieldBox', 'intervalSection', 'tecladoVirtualSection', 'fretboardContainer', 'exercisesSection'],
      start: ['A', 'menor_natural'],
      steps: [
        { t: 'Menor natural (relativa)', x: 'Lá menor tem as mesmas notas de Dó maior, começando no 6º grau. Por isso soa "triste": a 3ª é menor e a 7ª fica a um tom da tônica.', do: { scale: ['A', 'menor_natural'], go: '#scaleNotesBox' } },
        { t: 'Compare com a maior', x: 'Volte a Lá maior e ouça: 3ª, 6ª e 7ª descem meio tom na menor. A tônica é a mesma, o clima é outro.', do: { scale: ['A', 'maior'], go: '#tecladoVirtualSection' } },
        { t: 'Menor harmônica', x: 'Sobe-se a 7ª (G → G♯) para criar a sensível e o acorde V maior (E7). Nasce aquele salto de tom e meio, de sabor oriental/clássico.', do: { scale: ['A', 'menor_harmonica'], go: '#scaleNotesBox' } },
        { t: 'Menor melódica', x: 'Para suavizar o salto, sobe-se também a 6ª (F → F♯). Muito usada no jazz e na bossa.', do: { scale: ['A', 'menor_melodica'], go: '#scaleNotesBox' } },
        { t: 'Os acordes de cada uma', x: 'Veja como o campo harmônico muda: na harmônica aparece o V7 (E7); na melódica, IV maior.', do: { go: '#harmonicFieldBox' } },
        { t: 'Treine: maior ou menor?', x: 'Ouça tríades e diga a qualidade.', do: { exercise: ['maior-menor', 1], go: '#exercisesSection' } }
      ]
    },
    {
      id: 'modos',
      nome: 'Modos gregos',
      desc: 'Sete modos, uma escala-mãe. Entenda a relação com a maior e ouça o caráter de cada um.',
      show: ['scaleNotesBox', 'harmonicFieldBox', 'tecladoVirtualSection', 'fretboardContainer', 'backingSection'],
      start: ['D', 'dorico'],
      steps: [
        { t: 'Um modo é uma maior começando de outro grau', x: 'Ré dórico usa as notas de Dó maior começando em Ré. Abra o guia: ele mostra a escala-mãe, o grau e os modos paralelos.', do: { scale: ['D', 'dorico'], modes: true } },
        { t: 'Mesma tônica, modos diferentes', x: 'Fixe a tônica (Ré) e troque o modo: dórico → mixolídio → lídio. Repare qual nota muda em cada um — é ela que dá o caráter.', do: { scale: ['D', 'mixolidio'], go: '#scaleNotesBox' } },
        { t: 'Lídio: a 4ª aumentada', x: 'O modo "sonhador" das trilhas de cinema. A nota característica é a 4ª aumentada (G♯ em Ré lídio).', do: { scale: ['D', 'lidio'], go: '#scaleNotesBox' } },
        { t: 'Frígio: a 2ª menor', x: 'Sabor espanhol/nordestino. Em "Frevo Mulher" (Zé Ramalho) a harmonia Em–F reforça o Mi frígio.', do: { scale: ['E', 'frigio'], go: '#scaleNotesBox' } },
        { t: 'Improvise sobre uma base', x: 'Carregue a base ii–V–I e, no slot do acorde menor, veja "Escalas que cabem" — o dórico está lá. Toque por cima no braço ou no teclado.', do: { backing: 'ii-v-i', go: '#backingSection' } }
      ]
    },
    {
      id: 'acordes',
      nome: 'Acordes e campo harmônico',
      desc: 'Como os acordes nascem da escala, como se formam tríades e tétrades e onde tocá-los.',
      show: ['scaleNotesBox', 'harmonicFieldBox', 'chordVisualizerContainer', 'chordLibrarySection', 'tecladoVirtualSection'],
      start: ['C', 'maior'],
      steps: [
        { t: 'Tríades do campo', x: 'Em Dó maior: C, Dm, Em, F, G, Am, B°. Clique em cada um para ouvir — o padrão maior/menor é o mesmo em toda tonalidade.', do: { scale: ['C', 'maior'], go: '#harmonicFieldBox' } },
        { t: 'Tétrades', x: 'Acrescente a 7ª: Cmaj7, Dm7, Em7, Fmaj7, G7, Am7, Bm7(b5). Alterne Tríades/Tétrades no título do campo.', do: { go: '#harmonicFieldBox' } },
        { t: 'Veja no teclado', x: 'Escolha um acorde na linha "Acordes no teclado" e observe as notas em destaque: são notas da escala, pulando uma.', do: { go: '#tecladoVirtualSection' } },
        { t: 'Posições no braço', x: 'Cada acorde do campo tem várias posições — use as setas no diagrama.', do: { go: '#chordVisualizerContainer' } },
        { t: 'Além do campo', x: 'Na biblioteca há 24 tipos para qualquer fundamental (sus, add9, dim7, 7(#9)…), com o nome das notas nas bolinhas.', do: { go: '#chordLibrarySection' } },
        { t: 'Treine a qualidade', x: 'Ouça uma tétrade e diga se é maj7, m7, 7 ou m7(b5).', do: { exercise: ['tetrades', 1], go: '#exercisesSection' } }
      ]
    },
    {
      id: 'improviso',
      nome: 'Improvisação e prática',
      desc: 'Base em loop, escalas que cabem em cada acorde, braço e teclado. Para tocar, não só ler.',
      show: ['fretboardContainer', 'tecladoVirtualSection', 'backingSection', 'exercisesSection'],
      start: ['A', 'pentatonica_menor'],
      steps: [
        { t: 'Pentatônica menor', x: 'Cinco notas que funcionam em quase todo blues e rock. Ligue um shape CAGED no braço e decore a posição.', do: { scale: ['A', 'pentatonica_menor'], go: '#fretboardContainer' } },
        { t: 'Base de blues', x: 'Carregue o blues de 12 compassos em Lá, toque em loop e improvise com a pentatônica por cima. Comece devagar (70 BPM).', do: { backing: 'blues', go: '#backingSection' } },
        { t: 'Escalas que cabem', x: 'Clique num acorde da base e veja as escalas sugeridas. Troque a escala da página direto por ali.', do: { go: '#backingSection' } },
        { t: 'Mude a tonalidade', x: 'Troque a tônica no topo: a base, o braço e o teclado seguem juntos. Pratique a mesma ideia em várias tonalidades.', do: { go: '#fretboardContainer' } },
        { t: 'Ouvido', x: 'Exercício de intervalos, nível Iniciante — improvisar bem passa por ouvir bem.', do: { exercise: ['intervalos', 1], go: '#exercisesSection' } }
      ]
    }
  ];

  var _state = { id: null, step: 0, prevHidden: null };
  var _card = null;

  function _load() { try { var d = JSON.parse(window.localStorage.getItem(KEY) || 'null'); if (d && d.id) _state = d; } catch (e) { /* ignore */ } }
  function _save() { try { window.localStorage.setItem(KEY, JSON.stringify(_state)); } catch (e) { /* ignore */ } }
  function _find(id) { for (var i = 0; i < TRAILS.length; i++) if (TRAILS[i].id === id) return TRAILS[i]; return null; }
  function _h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function _fire(el) {
    var ev;
    try { ev = new window.Event('change', { bubbles: true }); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('change', true, true); }
    el.dispatchEvent(ev);
  }
  function _setScale(tonica, tipo) {
    var t = document.getElementById('topbarTonica') || document.getElementById('tonica');
    var s = document.getElementById('topbarEscala') || document.getElementById('tipoEscala');
    if (s && tipo && s.value !== tipo) { s.value = tipo; _fire(s); }
    if (t && tonica && t.value !== tonica) { t.value = tonica; _fire(t); }
  }

  function _currentHidden() {
    var h = {};
    ALL_PARTS.forEach(function (id) {
      var el = document.getElementById(id);
      h[id] = !!(el && el.classList.contains('is-hidden-part'));
    });
    return h;
  }

  function _applyShow(trail) {
    if (typeof Layout === 'undefined' || !Layout.setHidden) return;
    ALL_PARTS.forEach(function (id) { Layout.setHidden(id, trail.show.indexOf(id) === -1); });
  }

  function _runAction(a) {
    if (!a) return;
    if (a.scale) _setScale(a.scale[0], a.scale[1]);
    if (a.backing && typeof Backing !== 'undefined' && Backing.loadPreset) {
      if (typeof Layout !== 'undefined') Layout.setHidden('backingSection', false);
      window.setTimeout(function () { try { Backing.loadPreset(a.backing); } catch (e) { /* ignore */ } }, 80);
    }
    if (a.exercise && typeof Exercises !== 'undefined' && Exercises.start) {
      if (typeof Layout !== 'undefined') Layout.setHidden('exercisesSection', false);
      window.setTimeout(function () { try { Exercises.start(a.exercise[0], a.exercise[1]); } catch (e) { /* ignore */ } }, 80);
    }
    if (a.modes && typeof ModesGuide !== 'undefined' && ModesGuide.open) {
      window.setTimeout(function () { try { ModesGuide.open(); } catch (e) { /* ignore */ } }, 250);
    }
    if (a.go) {
      window.setTimeout(function () {
        var el = document.querySelector(a.go);
        if (!el) return;
        if (typeof Layout !== 'undefined') Layout.setHidden(a.go.slice(1), false);
        try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
      }, 120);
    }
  }

  // ------------------------------------------------------------------
  // Cartão da trilha (topo da página)
  // ------------------------------------------------------------------
  function _render() {
    var trail = _find(_state.id);
    var main = document.getElementById('appMain');
    if (!trail || !main) { if (_card) { _card.remove(); _card = null; } _markMenu(null); return; }
    if (!_card) {
      _card = _h('section', 'trail card');
      _card.setAttribute('aria-label', 'Trilha de estudo');
      main.insertBefore(_card, main.firstChild);
    }
    var i = Math.min(Math.max(0, _state.step), trail.steps.length - 1);
    var st = trail.steps[i];
    var dots = trail.steps.map(function (s, k) {
      return '<button type="button" class="trail__dot' + (k === i ? ' is-on' : (k < i ? ' is-done' : '')) + '" data-step="' + k + '" title="' + s.t + '" aria-label="Passo ' + (k + 1) + ': ' + s.t + '">' + (k + 1) + '</button>';
    }).join('');
    _card.innerHTML =
      '<div class="trail__head">' +
      '  <div><span class="trail__kicker">Trilha de estudo</span><h2 class="trail__name">' + trail.nome + '</h2></div>' +
      '  <button type="button" class="btn-xs btn-ghost trail__exit" title="Sair da trilha e voltar a tela como estava">Sair da trilha</button>' +
      '</div>' +
      '<div class="trail__dots" role="tablist">' + dots + '</div>' +
      '<div class="trail__step">' +
      '  <div class="trail__num">Passo ' + (i + 1) + ' de ' + trail.steps.length + '</div>' +
      '  <h3 class="trail__title">' + st.t + '</h3>' +
      '  <p class="trail__text">' + st.x + '</p>' +
      '  <div class="trail__nav">' +
      '    <button type="button" class="btn-sm btn-primary trail__do">' + _doLabel(st.do) + '</button>' +
      '    <span class="trail__spacer"></span>' +
      '    <button type="button" class="btn-sm trail__prev"' + (i === 0 ? ' disabled' : '') + '>Anterior</button>' +
      '    <button type="button" class="btn-sm trail__next">' + (i === trail.steps.length - 1 ? 'Concluir' : 'Próximo') + '</button>' +
      '  </div>' +
      '</div>';
    _card.querySelector('.trail__exit').addEventListener('click', function () { exit(); });
    _card.querySelector('.trail__do').addEventListener('click', function () { _runAction(st.do); });
    _card.querySelector('.trail__prev').addEventListener('click', function () { goStep(i - 1); });
    _card.querySelector('.trail__next').addEventListener('click', function () { if (i === trail.steps.length - 1) finish(); else goStep(i + 1); });
    var ds = _card.querySelectorAll('.trail__dot');
    for (var k = 0; k < ds.length; k++) ds[k].addEventListener('click', function () { goStep(parseInt(this.getAttribute('data-step'), 10)); });
    _markMenu(trail.id);
  }

  function _doLabel(a) {
    if (!a) return 'Ver';
    if (a.exercise) return 'Começar o exercício';
    if (a.backing) return 'Carregar a base';
    if (a.modes) return 'Abrir o guia dos modos';
    if (a.scale) return 'Aplicar e ver';
    return 'Ir até lá';
  }

  function _markMenu(id) {
    var links = document.querySelectorAll('[data-trail]');
    for (var i = 0; i < links.length; i++) links[i].classList.toggle('is-active', links[i].getAttribute('data-trail') === id);
  }

  // ------------------------------------------------------------------
  // API
  // ------------------------------------------------------------------
  function start(id) {
    var trail = _find(id);
    if (!trail) return;
    if (!_state.id) _state.prevHidden = _currentHidden();
    _state.id = id;
    _state.step = 0;
    _save();
    _applyShow(trail);
    if (trail.start) _setScale(trail.start[0], trail.start[1]);
    _render();
    _runAction(trail.steps[0].do);
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    if (typeof window.Analytics !== 'undefined' && window.Analytics.event) { try { window.Analytics.event('trail-' + id); } catch (e) { /* ignore */ } }
  }

  function goStep(n) {
    var trail = _find(_state.id);
    if (!trail) return;
    _state.step = Math.min(Math.max(0, n), trail.steps.length - 1);
    _save();
    _render();
    _runAction(trail.steps[_state.step].do);
    if (_card) { try { _card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* ignore */ } }
  }

  function finish() {
    if (_card) {
      _card.innerHTML = '<div class="trail__head"><div><span class="trail__kicker">Trilha concluída</span><h2 class="trail__name">Boa! Escolha outra trilha no menu ou continue explorando.</h2></div><button type="button" class="btn-xs btn-ghost trail__exit">Fechar</button></div>';
      _card.querySelector('.trail__exit').addEventListener('click', function () { exit(); });
    }
    _markMenu(null);
    _state.id = null; _state.step = 0; _state.prevHidden = null;
    _save();
    // Mantém a tela da trilha (a pessoa ainda está estudando); "Personalizar tela" mostra o resto
  }

  function exit() {
    var prev = _state.prevHidden;
    _state = { id: null, step: 0, prevHidden: null };
    _save();
    if (prev && typeof Layout !== 'undefined' && Layout.setHidden) {
      ALL_PARTS.forEach(function (id) { Layout.setHidden(id, !!prev[id]); });
    }
    _render();
  }

  function _buildMenu() {
    var list = document.querySelector('[data-trail-list]');
    if (!list) return;
    list.innerHTML = '';
    TRAILS.forEach(function (t) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#';
      a.setAttribute('data-trail', t.id);
      a.title = t.desc;
      a.innerHTML = '<span class="nav-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V5M4 12h16M14 7l6 5-6 5"/></svg></span><span>' + t.nome + '</span>';
      a.addEventListener('click', function (e) {
        e.preventDefault();
        if (typeof window.SidebarNav !== 'undefined' && window.SidebarNav.close) { try { window.SidebarNav.close(); } catch (err) { /* ignore */ } }
        start(t.id);
      });
      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function init() {
    _load();
    _buildMenu();
    if (_state.id) _render();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  return { start: start, exit: exit, goStep: goStep, finish: finish, TRAILS: TRAILS };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Trails;
}
