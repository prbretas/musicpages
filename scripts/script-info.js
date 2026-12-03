/**
 * script-info.js
 * InfoGuide — botão "i" ao lado do título de cada seção, abrindo um painel
 * que explica o conceito (o que é, como ler, como usar aqui, dica).
 *
 * O MusicPages é para quem está aprendendo: cada ferramenta vem com a
 * teoria por trás, em linguagem simples. Conteúdo em TOPICS (pt-BR).
 *
 * Sem build step, IIFE.
 */

/* global document, window */

var InfoGuide = (function () {
  'use strict';

  /**
   * Cada tópico: { title, html }. O html é escrito aqui mesmo (conteúdo
   * estático, sem entrada do usuário).
   */
  var TOPICS = {
    'scale-notes': {
      target: '#escalaResultado',
      title: 'Notas da escala',
      html:
        '<p><strong>Escala</strong> é um conjunto de notas organizadas em ordem, a partir de uma nota principal chamada <strong>tônica</strong>. ' +
        'A escala maior de Dó, por exemplo, é Dó Ré Mi Fá Sol Lá Si — sete notas separadas por <em>tons</em> e <em>semitons</em> numa ordem fixa (T T S T T T S).</p>' +
        '<p>Troque a <strong>tônica</strong> no topo da página e todas as notas se deslocam juntas, mantendo a mesma "receita" de distâncias. É isso que chamamos de <strong>transpor</strong>.</p>' +
        '<p><strong>Como usar:</strong> clique numa nota para ouvi-la e em "Tocar escala" para ouvir a sequência inteira, do grave ao agudo.</p>' +
        '<p class="info-tip">Dica: cante junto. Reconhecer a escala de ouvido vale mais do que decorar os nomes.</p>'
    },
    'harmonic-field': {
      target: '#campoHarmonicoResultado',
      title: 'Campo harmônico',
      html:
        '<p>O <strong>campo harmônico</strong> são os acordes que nascem da própria escala: empilhando notas de duas em duas (1ª, 3ª, 5ª) sobre cada grau. ' +
        'Os graus são escritos em algarismos romanos — maiúsculos para acordes maiores (I, IV, V), minúsculos para menores (ii, iii, vi) e com ° para o diminuto (vii°). ' +
        'Em <strong>tríades</strong> cada acorde tem 3 notas; em <strong>tétrades</strong>, 4 (entra a 7ª, que dá o som de jazz/bossa).</p>' +
        '<p><strong>Como usar:</strong> clique num acorde para ouvi-lo e vê-lo no braço e no teclado. Os acordes I, IV e V são a base de milhares de músicas — comece por eles; ii–V–I é a progressão mais comum do jazz.</p>' +
        '<p class="info-tip">Dica: as descrições de "sentimento" são só um guia; ouça e tire suas próprias conclusões.</p>'
    },
    scaleCircleContainer: {
      title: 'Círculo de escalas',
      html:
        '<p>As 12 notas da música ocidental dispostas em círculo, como um relógio. As notas que pertencem à escala ativa ficam coloridas; a <strong>tônica</strong> em âmbar.</p>' +
        '<p>Esse desenho mostra a <strong>forma</strong> da escala: a distância entre notas vizinhas é um semitom (uma "hora" do relógio). Uma escala maior sempre tem o mesmo desenho, só girado conforme a tônica.</p>' +
        '<p><strong>Comparar:</strong> escolha uma segunda escala para ver, em roxo, as notas em comum. Escalas relativas (Dó maior e Lá menor, por exemplo) têm exatamente as mesmas notas — só a tônica muda.</p>'
    },
    intervalSection: {
      title: 'Tabela de intervalos',
      html:
        '<p><strong>Intervalo</strong> é a distância entre duas notas, contada em semitons. A tabela parte da tônica (0) e vai até a oitava (12), mostrando para cada distância o nome do intervalo e a nota correspondente.</p>' +
        '<ul>' +
        '<li><strong>2ª, 3ª, 6ª e 7ª</strong> podem ser <em>maiores</em> ou <em>menores</em> (diferem por um semitom).</li>' +
        '<li><strong>4ª, 5ª e 8ª</strong> são <em>justas</em>; o trítono (6 semitons) é a 4ª aumentada / 5ª diminuta.</li>' +
        '</ul>' +
        '<p><strong>Como ler as linhas:</strong> <em>Nota</em> (com a mesma cor do braço), <em>Intervalo</em> (o nome da distância), <em>Tons</em> (½ = semitom) e <em>Semitons</em> — que são exatamente as casas que você anda no braço ou as teclas no piano. As células cheias são as notas da escala ativa.</p>' +
        '<p>Passe o mouse ou toque numa coluna para ver a explicação e uma música de referência; clique para ouvir o intervalo. Repare que a escala maior usa só intervalos maiores e justos — por isso soa "aberta"; a menor tem 3ª, 6ª e 7ª menores.</p>' +
        '<p class="info-tip">Para treinar o ouvido com intervalos, use a seção Exercícios.</p>'
    },
    fretboardContainer: {
      title: 'Braço do instrumento',
      html:
        '<p>O braço mostra onde cada nota fica em cada corda. Cada casa sobe um semitom; a 12ª casa repete a nota da corda solta uma oitava acima.</p>' +
        '<p>As bolinhas coloridas são as notas da <strong>escala ativa</strong>; a tônica tem um anel âmbar. Cada nota tem uma cor própria, para você reconhecê-la em qualquer lugar do braço.</p>' +
        '<p><strong>CAGED</strong> é um método que divide o braço em cinco regiões, cada uma com o formato de um acorde aberto conhecido (C, A, G, E e D). Ligue um desenho de cada vez para estudar uma região; com todos desligados o braço fica limpo.</p>' +
        '<p><strong>Filtros:</strong> "Intervalos" troca o nome da nota pelo grau em relação à tônica (R = tônica, 3 = terça, 5 = quinta…), o jeito mais rápido de enxergar acordes dentro da escala; "Só pentatônica" deixa visíveis as cinco notas mais usadas em solos; "Destacar acorde da tônica" circula as notas 1, 3 e 5.</p>' +
        '<p class="info-tip">Mude o instrumento e a afinação na barra acima do braço.</p>'
    },
    chordVisualizerContainer: {
      title: 'Acordes do campo harmônico',
      html:
        '<p>Diagramas dos acordes que pertencem à escala ativa. Cada diagrama é um pedaço do braço visto de frente: as linhas verticais são as cordas (da mais grave à esquerda para a mais aguda à direita), as horizontais são os trastes.</p>' +
        '<ul>' +
        '<li>Bolinha = onde apertar; o número é o dedo (1 indicador … 4 mínimo).</li>' +
        '<li><strong>×</strong> acima da corda = não toque essa corda; <strong>○</strong> = corda solta.</li>' +
        '<li>Uma barra sobre várias cordas é a <strong>pestana</strong> (um dedo deitado).</li>' +
        '<li>"3fr" indica que o diagrama começa na 3ª casa.</li>' +
        '</ul>' +
        '<p>Clique no acorde para ouvi-lo e vê-lo no braço; use as setas para outras posições (<em>voicings</em>) do mesmo acorde.</p>'
    },
    chordLibrarySection: {
      title: 'Biblioteca de acordes',
      html:
        '<p>Todos os acordes mais usados, organizados por <strong>fundamental</strong> (a nota que dá nome ao acorde) e por <strong>tipo</strong>:</p>' +
        '<ul>' +
        '<li><strong>Maior</strong> (1 3 5): som "feliz", estável.</li>' +
        '<li><strong>Menor</strong> (1 b3 5): som mais melancólico — a terça desce um semitom.</li>' +
        '<li><strong>7</strong> (dominante, 1 3 5 b7): cria tensão que pede resolução — típico do blues.</li>' +
        '<li><strong>m7</strong> e <strong>maj7</strong>: versões com sétima, mais suaves (bossa, jazz, soul).</li>' +
        '<li><strong>dim</strong> (1 b3 b5) e <strong>m7b5</strong>: acordes de passagem, instáveis.</li>' +
        '</ul>' +
        '<p>Aqui o nome da nota vai dentro da bolinha: a fundamental em vermelho, as demais em roxo. Assim você vê de onde vem o som de cada dedo. Clique no diagrama para ouvir e acender as notas no teclado.</p>'
    },
    tecladoVirtualSection: {
      title: 'Teclado',
      html:
        '<p>O piano é a forma mais clara de enxergar a teoria: as teclas brancas são as notas naturais (Dó Ré Mi Fá Sol Lá Si) e as pretas são os sustenidos/bemóis. De uma tecla à vizinha, branca ou preta, há sempre um semitom.</p>' +
        '<p>As teclas em azul pertencem à escala ativa; a tônica fica em âmbar. Escolha um acorde nos chips para ver as notas dele nas teclas — a fundamental em vermelho.</p>' +
        '<p><strong>Oitava:</strong> a mesma nota repete a cada 12 teclas, mais aguda. Use − e + para deslocar o teclado e ouvir a escala em outra região.</p>'
    },
    backingSection: {
      title: 'Base para praticar',
      html:
        '<p>Improvisar é escolher notas que combinam com o acorde que está soando. Esta seção faz a parte do "acorde soando": você monta uma <strong>sequência de acordes</strong> e ela toca em loop, para você tocar por cima no braço ou no teclado.</p>' +
        '<ul>' +
        '<li><strong>Progressões prontas</strong>: as mais usadas (I–IV–V, ii–V–I, blues, cadência andaluza…), sempre na tônica escolhida no topo.</li>' +
        '<li><strong>Acordes da escala</strong>: um clique adiciona o acorde do campo harmônico à base.</li>' +
        '<li><strong>Montar acorde</strong>: qualquer fundamental e tipo (7, m7, sus4, 7(b9), power chord…).</li>' +
        '</ul>' +
        '<p><strong>Escalas que cabem:</strong> para o acorde selecionado, a lista mostra as escalas com a mesma fundamental que contêm todas as notas dele. Cada uma dá um clima diferente sobre o mesmo acorde — sobre E7, por exemplo, cabem E mixolídio (rock/blues), E frígio dominante (espanhol) e E blues. Clique numa escala e toda a página muda para ela: braço, teclado, tabela.</p>' +
        '<p class="info-tip">É assim que os músicos "trocam de escala" no meio da música: o acorde muda, e a escala que cabe muda junto. Teste a mesma base com duas escalas e ouça a diferença.</p>'
    },
    exercisesSection: {
      title: 'Exercícios de treino auditivo',
      html:
        '<p><strong>Treino auditivo</strong> é aprender a reconhecer o que você ouve: intervalos, acordes, graus da escala. É a ponte entre a teoria que está na tela e a música que está no ouvido.</p>' +
        '<ul>' +
        '<li><strong>Intervalos:</strong> duas notas em sequência — qual a distância? Associe a músicas conhecidas (ex.: "Parabéns pra você" começa com uma 2ª maior; o tema de Star Wars, com uma 5ª justa).</li>' +
        '<li><strong>Maior ou menor:</strong> uma tríade — soa "aberta" (maior) ou "fechada" (menor)?</li>' +
        '<li><strong>Qualidade do acorde:</strong> tétrades — maj7 é doce, 7 é tenso, m7 é suave, m7b5 é sombrio.</li>' +
        '<li><strong>Grau da escala:</strong> ouve a tônica e depois uma nota — qual grau é? Usa a escala que estiver ativa no topo.</li>' +
        '</ul>' +
        '<p>Comece no nível iniciante, com poucas opções, e suba quando acertar 9 de 10 com folga. Ouça quantas vezes quiser antes de responder.</p>'
    },
    circleOfFifthsContainer: {
      title: 'Ciclo de quintas',
      html:
        '<p>O <strong>ciclo de quintas</strong> organiza as 12 tonalidades em círculo: cada passo no sentido horário sobe uma <strong>quinta justa</strong> (Dó → Sol → Ré → Lá…) e ganha um sustenido; no sentido anti-horário, uma quarta (Dó → Fá → Si♭…) e ganha um bemol.</p>' +
        '<p>O anel externo traz as tonalidades maiores; o interno, as <strong>relativas menores</strong> — que usam exatamente as mesmas notas (Dó maior / Lá menor).</p>' +
        '<p><strong>Para que serve:</strong> tonalidades vizinhas no círculo compartilham quase todas as notas, por isso soam bem juntas — é o mapa das modulações e dos empréstimos de acordes. A tonalidade ativa fica destacada; clique num segmento para ouvir a tônica.</p>'
    },
    metronome: {
      title: 'Metrônomo',
      html:
        '<p>O metrônomo marca o <strong>pulso</strong> — a batida constante da música. <strong>BPM</strong> é "batidas por minuto": 60 BPM é uma por segundo; 120, duas por segundo.</p>' +
        '<p><strong>Compasso</strong> é como as batidas se agrupam: em 4/4 o acento forte cai a cada 4 tempos (a maioria do pop/rock); 3/4 é a valsa; 6/8 agrupa de 3 em 3 colcheias (baladas, folk). O primeiro tempo soa mais agudo para você sentir o grupo.</p>' +
        '<p><strong>Subdivisão</strong> acrescenta cliques dentro de cada tempo (colcheias, tercinas, semicolcheias) — útil para estudar levadas e solos com precisão.</p>' +
        '<p class="info-tip">Estude devagar: comece num BPM em que você toca limpo e suba de 5 em 5. Os presets trazem os andamentos clássicos (Adagio, Allegro…).</p>'
    },
    player: {
      title: 'Player de estudo',
      html:
        '<p>Para aprender uma música de verdade você precisa ouvi-la devagar, repetir o trecho difícil e tocar junto com um pulso. O player faz as três coisas.</p>' +
        '<ul>' +
        '<li><strong>YouTube:</strong> cole o link. Velocidade de 50% a 150% sem mudar a afinação, loop A–B e volume. O YouTube não deixa ler o áudio, então o BPM você digita ou marca no <em>Tap</em>.</li>' +
        '<li><strong>Arquivo (MP3/WAV):</strong> fica só no seu navegador. O BPM é detectado automaticamente (aproximado — confira com o Tap se soar fora).</li>' +
        '<li><strong>Click:</strong> um metrônomo por cima da música, com volume próprio. Ele segue a velocidade: a 75% toca a 75% do BPM. Use "Sincronizar no 1" apertando no tempo forte para alinhar.</li>' +
        '</ul>' +
        '<p class="info-tip">Método: 1) descubra o BPM; 2) marque o trecho A–B do solo; 3) toque a 50–75% até sair limpo; 4) suba 5–10% por vez. Com a escala certa na página (veja "Base para praticar"), você enxerga as notas do solo no braço.</p>'
    },
    'scale-structure': {
      title: 'Estruturas de escalas',
      html:
        '<p>Toda escala pode ser descrita pela sequência de distâncias entre suas notas, em semitons (1 = semitom, 2 = tom, 3 = tom e meio). A escala maior é <strong>2 2 1 2 2 2 1</strong>; a menor natural, <strong>2 1 2 2 1 2 2</strong>.</p>' +
        '<p>Os <strong>modos gregos</strong> são a escala maior começando de cada um de seus graus: a mesma sequência "girada". Por isso Dó jônio, Ré dórico e Mi frígio usam as mesmas notas, mas soam diferentes — o que muda é onde está a tônica.</p>' +
        '<p>Pentatônicas têm 5 notas (sem os semitons da escala de origem), o que as torna "seguras" para improvisar. A linha destacada é a escala ativa.</p>'
    }
  };

  var _modal = null;
  var _lastFocus = null;

  function _buildModal() {
    if (_modal) return _modal;
    _modal = document.createElement('div');
    _modal.className = 'info-modal';
    _modal.setAttribute('hidden', '');
    _modal.innerHTML =
      '<div class="info-modal__backdrop" data-info-close></div>' +
      '<div class="info-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="infoModalTitle">' +
      '  <div class="info-modal__head">' +
      '    <span class="info-modal__badge" aria-hidden="true">i</span>' +
      '    <h3 id="infoModalTitle" class="info-modal__title"></h3>' +
      '    <button type="button" class="info-modal__close" data-info-close aria-label="Fechar">&times;</button>' +
      '  </div>' +
      '  <div class="info-modal__body"></div>' +
      '</div>';
    document.body.appendChild(_modal);
    _modal.addEventListener('click', function (e) {
      if (e.target && e.target.hasAttribute('data-info-close')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !_modal.hasAttribute('hidden')) close();
    });
    return _modal;
  }

  function open(topicId) {
    var t = TOPICS[topicId];
    if (!t) return;
    var m = _buildModal();
    m.querySelector('.info-modal__title').textContent = t.title;
    m.querySelector('.info-modal__body').innerHTML = t.html;
    _lastFocus = document.activeElement;
    m.removeAttribute('hidden');
    document.body.classList.add('info-open');
    m.querySelector('.info-modal__close').focus();
  }

  /** Abre o painel com título e HTML gerados em tempo de execução (ex.: guia dos modos). */
  function openHTML(title, html, extraClass) {
    var m = _buildModal();
    m.querySelector('.info-modal__title').textContent = title;
    m.querySelector('.info-modal__body').innerHTML = html;
    m.querySelector('.info-modal__dialog').classList.toggle('info-modal__dialog--wide', !!extraClass);
    _lastFocus = document.activeElement;
    m.removeAttribute('hidden');
    document.body.classList.add('info-open');
    m.querySelector('.info-modal__close').focus();
  }

  function close() {
    if (!_modal) return;
    _modal.setAttribute('hidden', '');
    document.body.classList.remove('info-open');
    if (_lastFocus && _lastFocus.focus) _lastFocus.focus();
  }

  function _button(topicId, label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'info-btn';
    b.setAttribute('data-info', topicId);
    b.setAttribute('aria-label', 'O que é: ' + label);
    b.title = 'O que é isso?';
    b.textContent = 'i';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      open(topicId);
    });
    return b;
  }

  /** Encontra o h2 de um tópico: o h2 irmão/ancestral do target, ou o primeiro h2 do container. */
  function _findHeading(id, t) {
    if (t.target) {
      var el = document.querySelector(t.target);
      if (!el) return null;
      var box = el.parentNode;
      return box ? box.querySelector('h2') : null;
    }
    var section = document.getElementById(id);
    if (!section) return null;
    var hs = section.querySelectorAll('h2');
    for (var i = 0; i < hs.length; i++) {
      // h2 direto da seção (não de sub-blocos com tópico próprio)
      if (hs[i].closest('section, [id]') === section) return hs[i];
    }
    return hs[0] || null;
  }

  var POPUP_TOPICS = { metronome: true, 'scale-structure': true };

  /** Coloca o botão "i" ao lado do h2 de cada seção que tem tópico. */
  function _decorate() {
    for (var id in TOPICS) {
      if (!Object.prototype.hasOwnProperty.call(TOPICS, id) || POPUP_TOPICS[id]) continue;
      var h2 = _findHeading(id, TOPICS[id]);
      if (!h2 || h2.querySelector('.info-btn') || h2.classList.contains('sr-only')) continue;
      h2.classList.add('has-info');
      h2.appendChild(_button(id, TOPICS[id].title));
    }
  }

  function _decoratePopups() {
    var popups = document.querySelectorAll('.floating-popup');
    for (var i = 0; i < popups.length; i++) {
      var head = popups[i].querySelector('.popup-header');
      if (!head || head.querySelector('.info-btn')) continue;
      var topic = null;
      if (popups[i].querySelector('#metronomeContainer')) topic = 'metronome';
      if (popups[i].querySelector('#scaleStructureSection')) topic = 'scale-structure';
      if (popups[i].querySelector('#playerContainer')) topic = 'player';
      if (!topic) continue;
      var closeBtn = head.querySelector('.popup-close-btn');
      var b = _button(topic, TOPICS[topic].title);
      b.classList.add('info-btn--popup');
      if (closeBtn) head.insertBefore(b, closeBtn); else head.appendChild(b);
    }
  }

  function init() {
    _decorate();
    // Popups são criados sob demanda: observa o body
    if (typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(function () { _decoratePopups(); });
      obs.observe(document.body, { childList: true, subtree: false });
    }
    _decoratePopups();
    // Alguns módulos reconstroem o próprio h2 (ciclo de quintas); repete após os renders
    document.addEventListener('scale-changed', function () { window.setTimeout(_decorate, 0); });
    window.setTimeout(_decorate, 300);
    window.setTimeout(_decorate, 1500);
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  return { init: init, open: open, openHTML: openHTML, close: close, TOPICS: TOPICS };
}());

if (typeof module !== 'undefined' && module.exports) {
  module.exports = InfoGuide;
}
