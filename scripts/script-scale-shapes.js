/**
 * script-scale-shapes.js
 * Scale Shapes CAGED — módulo responsável por calcular e renderizar shapes
 * de escala no fretboard usando o método CAGED generalizado.
 *
 * Implementado como IIFE-style com variáveis/funções globais.
 * Compatível com navegadores sem build step (sem ES6 imports/exports).
 *
 * Requirements: 1.1-1.8, 2.1-2.5, 3.1-3.4, 4.1-4.6, 5.1-5.6
 */

(function() {
    'use strict';

    // ------------------------------------------------------------------
    // Constants
    // ------------------------------------------------------------------

    /**
     * Paleta de cores para shapes — pelo menos 12 cores distintas.
     * Cada entrada é um nome de classe CSS prefixado com "shape-".
     */
    var SHAPE_COLORS = [
        'shape-0',   // vermelho
        'shape-1',   // azul
        'shape-2',   // verde
        'shape-3',   // laranja
        'shape-4',   // roxo
        'shape-5',   // ciano
        'shape-6',   // magenta
        'shape-7',   // amarelo-escuro
        'shape-8',   // rosa
        'shape-9',   // verde-lima
        'shape-10',  // índigo
        'shape-11'   // marrom
    ];

    /**
     * Array cromático local (12 notas em sustenido).
     */
    var notasCromaticas = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

    // ------------------------------------------------------------------
    // Pure Helper Functions
    // ------------------------------------------------------------------

    /**
     * Determina a faixa de trastes (start, end) para um shape dado seu root fret.
     * A faixa é de 4 a 5 trastes, centralizada/iniciando no root.
     * O shape cobre startFret até endFret (inclusive), com endFret - startFret <= 4.
     *
     * @param {number} rootFret - Fret raiz do shape (0-based)
     * @param {number} numFrets - Total de frets do instrumento
     * @returns {{ startFret: number, endFret: number }}
     */
    function computeShapeRange(rootFret, numFrets) {
        // Shape starts at rootFret and spans 4 additional frets (5 frets total: startFret to startFret+4)
        var startFret = rootFret;
        var endFret = startFret + 4;

        // Clamp endFret to the instrument's available frets
        if (endFret > numFrets) {
            endFret = numFrets;
            // Try to maintain 5-fret span by shifting startFret back
            startFret = Math.max(0, endFret - 4);
        }

        return { startFret: startFret, endFret: endFret };
    }

    /**
     * Calcula a posição (fret) da primeira ocorrência de uma nota em cada corda.
     * Retorna um array com um fret number por corda.
     *
     * @param {string} targetNote - Nota alvo (ex: 'G')
     * @param {string[]} tuning - Afinação (ex: ['E','A','D','G','B','E'])
     * @param {number} numFrets - Número de trastes
     * @returns {number[]} Fret de primeira ocorrência por corda (index = string index)
     */
    function findNotePositions(targetNote, tuning, numFrets) {
        var targetIndex = notasCromaticas.indexOf(targetNote);
        if (targetIndex === -1) {
            // Return -1 for all strings if note is invalid
            return tuning.map(function() { return -1; });
        }

        return tuning.map(function(openNote) {
            var openIndex = notasCromaticas.indexOf(openNote);
            if (openIndex === -1) return -1;

            // Calculate semitone distance from open note to target
            var distance = (targetIndex - openIndex + 12) % 12;
            // distance is the fret number (0 means the note is the open string itself)
            if (distance <= numFrets) {
                return distance;
            }
            return -1;
        });
    }

    /**
     * Retorna todas as notas da escala alcançáveis numa faixa de trastes para uma corda.
     *
     * @param {string} openNote - Nota aberta da corda
     * @param {number} startFret - Primeiro fret da faixa (inclusive)
     * @param {number} endFret - Último fret da faixa (inclusive)
     * @param {string[]} scaleNotes - Notas da escala (ex: ['C','D','E','F','G','A','B'])
     * @param {number} numFrets - Total de frets do instrumento
     * @returns {Array<{note: string, fret: number}>} Notas encontradas com note e fret
     */
    function getScaleNotesInRange(openNote, startFret, endFret, scaleNotes, numFrets) {
        var openIndex = notasCromaticas.indexOf(openNote);
        if (openIndex === -1) return [];

        var results = [];
        // Clamp range to instrument frets
        var effectiveEnd = Math.min(endFret, numFrets);
        var effectiveStart = Math.max(startFret, 0);

        for (var fret = effectiveStart; fret <= effectiveEnd; fret++) {
            var noteIndex = (openIndex + fret) % 12;
            var noteName = notasCromaticas[noteIndex];

            // Check if this note is in the scale
            if (scaleNotes.indexOf(noteName) !== -1) {
                results.push({ note: noteName, fret: fret });
            }
        }

        return results;
    }

    // ------------------------------------------------------------------
    // Main Shape Computation
    // ------------------------------------------------------------------

    /**
     * Calcula os shapes para uma escala no fretboard.
     * Função PURA — sem dependência de DOM.
     *
     * Para cada nota da escala (grau), encontra a posição raiz na corda mais grave,
     * calcula a faixa de trastes (4-5 frets), e coleta todas as notas da escala
     * naquela faixa para cada corda.
     *
     * @param {Object} params
     * @param {string[]} params.scaleNotes - Notas da escala (ex: ['C','D','E','F','G','A','B'])
     * @param {string} params.tonic - Nota tônica
     * @param {string[]} params.tuning - Afinação atual (ex: ['E','A','D','G','B','E'])
     * @param {number} params.numFrets - Número de trastes do instrumento
     * @returns {Shape[]} Array de shapes, um por grau da escala
     */
    function computeShapes(params) {
        var scaleNotes = params.scaleNotes;
        var tonic = params.tonic;
        var tuning = params.tuning;
        var numFrets = params.numFrets;

        if (!scaleNotes || scaleNotes.length === 0) {
            return [];
        }

        var shapes = [];

        for (var i = 0; i < scaleNotes.length; i++) {
            var rootNote = scaleNotes[i];

            // Find root position on the first string (lowest/most grave string)
            var positions = findNotePositions(rootNote, tuning, numFrets);
            var rootFret = positions[0]; // First string (most grave)

            // If root note is not found on the first string, skip (shouldn't happen with valid input)
            if (rootFret === -1) {
                continue;
            }

            // Compute the fret range for this shape
            var range = computeShapeRange(rootFret, numFrets);

            // Collect all scale notes in range for each string
            var notes = [];
            for (var s = 0; s < tuning.length; s++) {
                var stringNotes = getScaleNotesInRange(tuning[s], range.startFret, range.endFret, scaleNotes, numFrets);
                // Add string index to each note
                for (var n = 0; n < stringNotes.length; n++) {
                    notes.push({
                        note: stringNotes[n].note,
                        fret: stringNotes[n].fret,
                        string: s
                    });
                }
            }

            shapes.push({
                index: i,
                rootNote: rootNote,
                rootFret: rootFret,
                startFret: range.startFret,
                endFret: range.endFret,
                notes: notes
            });
        }

        return shapes;
    }

    // ------------------------------------------------------------------
    // CAGED (portado do lib/music/caged.ts do MusicOS)
    // ------------------------------------------------------------------

    /** Ordem tradicional do CAGED. */
    var CAGED_ORDER = ['C', 'A', 'G', 'E', 'D'];

    /** Semitons de cada escala até a tônica do seu "maior pai" (a tonalidade dos desenhos). */
    var PARENT_MAJOR_OFFSET = {
        maior: 0, jonico: 0, pentatonica_maior: 0, blues_maior: 0,
        dorico: 10, frigio: 8, lidio: 7, mixolidio: 5, eolio: 3, locrio: 1,
        menor_natural: 3, menor_harmonica: 3, menor_melodica: 3,
        pentatonica_menor: 3, blues_menor: 3
    };

    /** Escalas da família menor usam as formas de acordes menores na própria tônica. */
    var MINOR_FAMILY = ['menor_natural', 'menor_harmonica', 'menor_melodica', 'eolio', 'pentatonica_menor', 'blues_menor'];

    /** Só escalas derivadas da maior têm desenhos CAGED. */
    function hasCagedShapes(tipoEscala) {
        return Object.prototype.hasOwnProperty.call(PARENT_MAJOR_OFFSET, tipoEscala);
    }

    function isMinorCaged(tipoEscala) {
        return MINOR_FAMILY.indexOf(tipoEscala) !== -1;
    }

    function _normalizeToSharp(note) {
        var flats = { 'DB': 'C#', 'EB': 'D#', 'GB': 'F#', 'AB': 'G#', 'BB': 'A#', 'CB': 'B', 'FB': 'E', 'E#': 'F', 'B#': 'C' };
        var up = String(note).toUpperCase();
        return flats[up] || up;
    }

    /** Tônica de referência dos desenhos: a própria (menores) ou a maior relativa (modos). */
    function getCagedKey(tonic, tipoEscala) {
        var root = notasCromaticas.indexOf(_normalizeToSharp(tonic));
        if (root === -1) return -1;
        if (isMinorCaged(tipoEscala)) return root;
        var offset = PARENT_MAJOR_OFFSET[tipoEscala] || 0;
        return (root + offset) % 12;
    }

    /**
     * Janelas de casas [lo, hi] de cada forma CAGED dentro de 0..numFrets.
     * A casa da pestana (k) é a distância em semitons entre a nota da forma e a
     * tônica da tonalidade; a região cobre k-1 até k+3 (e as repetições a ±12).
     */
    function getCagedWindows(tonic, tipoEscala, numFrets) {
        var key = getCagedKey(tonic, tipoEscala);
        var result = {};
        for (var i = 0; i < CAGED_ORDER.length; i++) {
            var shapeName = CAGED_ORDER[i];
            var k = (key - notasCromaticas.indexOf(shapeName) + 12) % 12;
            var windows = [];
            var bases = [k - 12, k, k + 12];
            for (var b = 0; b < bases.length; b++) {
                var lo = Math.max(0, bases[b] - 1);
                var hi = bases[b] + 3;
                if (hi >= 0 && lo <= numFrets) windows.push([lo, Math.min(hi, numFrets)]);
            }
            result[shapeName] = windows;
        }
        return result;
    }

    /**
     * Calcula os 5 shapes CAGED para a escala ativa. Função pura (sem DOM).
     * Retorna [] quando a escala não deriva da maior.
     *
     * @param {Object} params - { scaleNotes, tonic, tipoEscala, tuning, numFrets }
     * @returns {Shape[]} shapes na ordem C, A, G, E, D
     */
    function computeCagedShapes(params) {
        var scaleNotes = params.scaleNotes || [];
        var tuning = params.tuning || ['E', 'A', 'D', 'G', 'B', 'E'];
        var numFrets = params.numFrets || 24;
        if (!scaleNotes.length || !hasCagedShapes(params.tipoEscala)) return [];
        var sharpNotes = scaleNotes.map(_normalizeToSharp);
        var windows = getCagedWindows(params.tonic, params.tipoEscala, numFrets);
        var minor = isMinorCaged(params.tipoEscala);

        var shapes = [];
        for (var i = 0; i < CAGED_ORDER.length; i++) {
            var name = CAGED_ORDER[i];
            var wins = windows[name];
            var notes = [];
            var seen = {};
            for (var w = 0; w < wins.length; w++) {
                for (var s = 0; s < tuning.length; s++) {
                    var found = getScaleNotesInRange(_normalizeToSharp(tuning[s]), wins[w][0], wins[w][1], sharpNotes, numFrets);
                    for (var n = 0; n < found.length; n++) {
                        var id = s + ':' + found[n].fret;
                        if (seen[id]) continue;
                        seen[id] = true;
                        notes.push({ note: found[n].note, fret: found[n].fret, string: s });
                    }
                }
            }
            shapes.push({
                index: i,
                name: minor ? name + 'm' : name,
                rootNote: name,
                windows: wins,
                startFret: wins.length ? wins[0][0] : 0,
                endFret: wins.length ? wins[wins.length - 1][1] : 0,
                notes: notes
            });
        }
        return shapes;
    }

    // ------------------------------------------------------------------
    // ShapeOverlay Functions (DOM + pure)
    // ------------------------------------------------------------------

    /**
     * Retorna a classe CSS de cor para um dado índice de shape.
     * Função pura — usa módulo para wrapping quando o índice excede o tamanho da paleta.
     *
     * @param {number} shapeIndex - Índice do shape (0-based)
     * @returns {string} Nome da classe CSS (ex: 'shape-0', 'shape-1')
     */
    function getShapeColorClass(shapeIndex) {
        return SHAPE_COLORS[shapeIndex % SHAPE_COLORS.length];
    }

    /**
     * Aplica classes de shape nas note-cells do fretboard.
     * Não remove classes existentes (in-scale, color-X, tonic) — apenas adiciona.
     * Notas em overlap de 2 shapes adjacentes recebem ambas classes.
     *
     * @param {Shape[]} shapes - Array de shapes computados
     */
    function applyShapeOverlay(shapes) {
        if (!shapes || shapes.length === 0) return;

        for (var i = 0; i < shapes.length; i++) {
            var shape = shapes[i];
            var colorClass = getShapeColorClass(shape.index);

            for (var n = 0; n < shape.notes.length; n++) {
                var notePos = shape.notes[n];
                // Find the note-cell matching string and fret
                var cells = document.querySelectorAll(
                    '.note-cell-fret[data-string="' + notePos.string + '"][data-fret="' + notePos.fret + '"]'
                );
                for (var c = 0; c < cells.length; c++) {
                    cells[c].classList.add(colorClass);
                }
            }
        }
    }

    /**
     * Remove todas as classes que começam com "shape-" de todas note-cells do fretboard.
     */
    function clearShapeOverlay() {
        var cells = document.querySelectorAll('.note-cell-fret');
        for (var i = 0; i < cells.length; i++) {
            var classList = cells[i].classList;
            var toRemove = [];
            for (var j = 0; j < classList.length; j++) {
                if (classList[j].indexOf('shape-') === 0) {
                    toRemove.push(classList[j]);
                }
            }
            for (var k = 0; k < toRemove.length; k++) {
                classList.remove(toRemove[k]);
            }
        }
    }

    // ------------------------------------------------------------------
    // ShapeTogglePanel (UI de controle)
    // ------------------------------------------------------------------

    /**
     * Mapeamento de índice de shape → cor RGB para uso em background de botões.
     * Corresponde às cores definidas em style-fretboard.css para .shape-N.
     */
    var SHAPE_BUTTON_COLORS = [
        'rgb(220, 38, 38)',    // shape-0: red
        'rgb(37, 99, 235)',    // shape-1: blue
        'rgb(22, 163, 74)',    // shape-2: green
        'rgb(234, 88, 12)',    // shape-3: orange
        'rgb(147, 51, 234)',   // shape-4: purple
        'rgb(6, 182, 212)',    // shape-5: cyan
        'rgb(219, 39, 119)',   // shape-6: magenta
        'rgb(180, 160, 0)',    // shape-7: dark-yellow
        'rgb(236, 72, 153)',   // shape-8: pink
        'rgb(76, 175, 80)',    // shape-9: lime-green
        'rgb(63, 81, 181)',    // shape-10: indigo
        'rgb(141, 110, 99)'   // shape-11: brown
    ];

    /** @type {boolean[]} Estado interno dos toggles */
    var _toggleStates = [];
    var _keepToggleStates = false;
    var _lastScaleDetail = null;

    /** @type {HTMLElement|null} Referência ao container do painel */
    var _togglePanelContainer = null;

    /**
     * Renderiza o painel de toggles acima do fretboard.
     * Se chamado novamente, limpa e reconstrói o painel (idempotente).
     *
     * @param {number} shapeCount - Número de shapes a renderizar
     * @param {Function} onToggle - Callback(shapeIndex, isActive) ao clicar
     */
    function renderTogglePanel(shapeCount, onToggle, labels) {
        // Remove painel existente se houver
        if (_togglePanelContainer && _togglePanelContainer.parentNode) {
            _togglePanelContainer.parentNode.removeChild(_togglePanelContainer);
        }

        // Inicializa estados — todos ativos (ou mantém os anteriores, se pedido)
        var keep = _keepToggleStates && _toggleStates.length === shapeCount ? _toggleStates.slice() : null;
        _keepToggleStates = false;
        _toggleStates = [];
        for (var i = 0; i < shapeCount; i++) {
            _toggleStates.push(keep ? keep[i] : true);
        }

        // Cria container
        _togglePanelContainer = document.createElement('div');
        _togglePanelContainer.className = 'shape-toggle-panel';

        // Cria botões
        for (var j = 0; j < shapeCount; j++) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = (labels && labels[j]) ? String(labels[j]) : String(j + 1); // forma CAGED ou 1-based
            btn.setAttribute('data-shape-index', String(j));
            btn.style.backgroundColor = _toggleStates[j] ? SHAPE_BUTTON_COLORS[j % SHAPE_BUTTON_COLORS.length] : '#666';
            btn.className = 'shape-toggle-btn';

            // Closure para capturar índice
            (function(index) {
                btn.addEventListener('click', function() {
                    _toggleStates[index] = !_toggleStates[index];
                    var isActive = _toggleStates[index];

                    // Atualizar visual do botão
                    if (isActive) {
                        this.style.backgroundColor = SHAPE_BUTTON_COLORS[index % SHAPE_BUTTON_COLORS.length];
                    } else {
                        this.style.backgroundColor = '#666';
                    }

                    // Chamar callback
                    if (typeof onToggle === 'function') {
                        onToggle(index, isActive);
                    }
                });
            })(j);

            _togglePanelContainer.appendChild(btn);
        }

        // Inserir acima do fretboard no DOM
        var fretboardContainer = document.getElementById('fretboardContainer');
        var fretboard = document.getElementById('fretboard');
        if (fretboardContainer && fretboard) {
            fretboardContainer.insertBefore(_togglePanelContainer, fretboard);
        } else if (fretboardContainer) {
            // Fallback: append ao container se fretboard element não encontrado
            fretboardContainer.appendChild(_togglePanelContainer);
        }
    }

    /**
     * Reseta todos os toggles para o estado ativo (visible).
     * Atualiza estados internos e visual dos botões.
     */
    function resetToggles() {
        for (var i = 0; i < _toggleStates.length; i++) {
            _toggleStates[i] = true;
        }

        // Atualizar visual dos botões
        if (_togglePanelContainer) {
            var buttons = _togglePanelContainer.querySelectorAll('button');
            for (var j = 0; j < buttons.length; j++) {
                var idx = parseInt(buttons[j].getAttribute('data-shape-index'), 10);
                buttons[j].style.backgroundColor = SHAPE_BUTTON_COLORS[idx % SHAPE_BUTTON_COLORS.length];
            }
        }
    }

    /**
     * Retorna o estado atual de todos os toggles.
     * @returns {boolean[]} Array de estados (true=ativo/visível, false=inativo/oculto)
     */
    function getToggleStates() {
        return _toggleStates.slice(); // retorna cópia para evitar mutação externa
    }

    // ------------------------------------------------------------------
    // Hover Interaction (Pure computation)
    // ------------------------------------------------------------------

    /**
     * Calcula o estado de opacidade para cada shape dado um shape em hover.
     * Função PURA — testável sem DOM.
     *
     * @param {number} hoveredShapeIndex - Índice do shape sob hover (-1 = nenhum)
     * @param {number} totalShapes - Total de shapes
     * @returns {number[]} Array de opacidades (1.0 ou 0.3) por shape index
     */
    function computeHoverOpacities(hoveredShapeIndex, totalShapes) {
        var opacities = [];
        for (var i = 0; i < totalShapes; i++) {
            if (hoveredShapeIndex === -1) {
                opacities.push(1.0);
            } else {
                opacities.push(i === hoveredShapeIndex ? 1.0 : 0.3);
            }
        }
        return opacities;
    }

    // ------------------------------------------------------------------
    // Hover Interaction (DOM event delegation)
    // ------------------------------------------------------------------

    /**
     * Configura event listeners de hover nas note-cells com shape via event delegation.
     * - mouseenter: destaca shape do hovered note, esmurece os demais
     * - mouseleave: restaura opacidade de todos quando pointer sai de shape cells
     * - Respeita toggles: shapes desabilitados não participam do hover
     *
     * Usa event delegation no elemento #fretboard para eficiência.
     *
     * @param {Shape[]} shapes - Array de shapes computados
     * @returns {{ destroy: Function }} Objeto com método destroy() para remover listeners
     */
    function setupHoverInteraction(shapes) {
        var fretboard = document.getElementById('fretboard');
        if (!fretboard || !shapes || shapes.length === 0) {
            return { destroy: function() {} };
        }

        var totalShapes = shapes.length;

        /**
         * Determina quais índices de shape uma note-cell possui, baseado em suas classes CSS.
         * @param {HTMLElement} cell
         * @returns {number[]} Array de shape indices presentes na cell
         */
        function getShapeIndicesFromCell(cell) {
            var indices = [];
            var classList = cell.classList;
            for (var i = 0; i < classList.length; i++) {
                var cls = classList[i];
                if (cls.indexOf('shape-') === 0) {
                    var idx = parseInt(cls.substring(6), 10);
                    if (!isNaN(idx)) {
                        indices.push(idx);
                    }
                }
            }
            return indices;
        }

        /**
         * Aplica opacidades a todas note-cells com shape, respeitando toggle states.
         * @param {number[]} opacities - Array de opacidades por shape index
         */
        function applyOpacities(opacities) {
            var toggleStates = getToggleStates();
            var cells = fretboard.querySelectorAll('.note-cell-fret');
            for (var i = 0; i < cells.length; i++) {
                var cellIndices = getShapeIndicesFromCell(cells[i]);
                if (cellIndices.length === 0) continue;

                // Find the first active (toggled on) shape index for this cell
                var applicableOpacity = null;
                for (var j = 0; j < cellIndices.length; j++) {
                    var shapeIdx = cellIndices[j];
                    // Only consider shapes that are toggled on
                    if (shapeIdx < toggleStates.length && toggleStates[shapeIdx]) {
                        // Use the highest opacity among active shapes for this cell
                        var op = opacities[shapeIdx];
                        if (applicableOpacity === null || op > applicableOpacity) {
                            applicableOpacity = op;
                        }
                    }
                }

                if (applicableOpacity !== null) {
                    cells[i].style.opacity = String(applicableOpacity);
                }
            }
        }

        /**
         * Restaura opacidade de todas note-cells a 1.0.
         */
        function restoreAllOpacities() {
            var cells = fretboard.querySelectorAll('.note-cell-fret');
            for (var i = 0; i < cells.length; i++) {
                cells[i].style.opacity = '';
            }
        }

        /**
         * Handler para mouseover (delegado no fretboard).
         * Detecta se o target (ou ancestor) é uma note-cell com shape.
         */
        function handleMouseOver(event) {
            // Find the note-cell-fret element (target or closest ancestor within fretboard)
            var target = event.target;
            var cell = null;
            while (target && target !== fretboard) {
                if (target.classList && target.classList.contains('note-cell-fret')) {
                    cell = target;
                    break;
                }
                target = target.parentNode;
            }

            if (!cell) return;

            var shapeIndices = getShapeIndicesFromCell(cell);
            if (shapeIndices.length === 0) return;

            // Check toggle states — only consider active shapes
            var toggleStates = getToggleStates();
            var activeShapeIndex = -1;
            for (var i = 0; i < shapeIndices.length; i++) {
                var idx = shapeIndices[i];
                if (idx < toggleStates.length && toggleStates[idx]) {
                    activeShapeIndex = idx;
                    break; // Use the first active shape (lowest index)
                }
            }

            // If no active shape found on this cell, ignore hover
            if (activeShapeIndex === -1) return;

            var opacities = computeHoverOpacities(activeShapeIndex, totalShapes);
            applyOpacities(opacities);
        }

        /**
         * Handler para mouseout (delegado no fretboard).
         * Restaura opacidade quando pointer sai de shape cells.
         */
        function handleMouseOut(event) {
            // Check if the relatedTarget (where pointer is going) is still within a shape cell
            var relatedTarget = event.relatedTarget;
            var stillInShapeCell = false;

            // Walk up the relatedTarget to see if it's within a note-cell-fret with a shape
            var node = relatedTarget;
            while (node && node !== fretboard && node !== document) {
                if (node.classList && node.classList.contains('note-cell-fret')) {
                    var indices = getShapeIndicesFromCell(node);
                    if (indices.length > 0) {
                        // Check if any of these shapes are toggled on
                        var toggleStates = getToggleStates();
                        for (var i = 0; i < indices.length; i++) {
                            if (indices[i] < toggleStates.length && toggleStates[indices[i]]) {
                                stillInShapeCell = true;
                                break;
                            }
                        }
                    }
                    break;
                }
                node = node.parentNode;
            }

            if (!stillInShapeCell) {
                restoreAllOpacities();
            }
        }

        // Attach delegated event listeners
        fretboard.addEventListener('mouseover', handleMouseOver);
        fretboard.addEventListener('mouseout', handleMouseOut);

        return {
            destroy: function() {
                fretboard.removeEventListener('mouseover', handleMouseOver);
                fretboard.removeEventListener('mouseout', handleMouseOut);
                restoreAllOpacities();
            }
        };
    }

    // ------------------------------------------------------------------
    // Main Orchestration — scale-changed listener
    // ------------------------------------------------------------------

    /** @type {{ destroy: Function }|null} Referência ao hover interaction atual para cleanup */
    var _currentHoverInteraction = null;

    /** @type {Shape[]} Shapes computados atualmente ativos */
    var _currentShapes = [];

    /**
     * Toggle callback para o ShapeTogglePanel.
     * Quando um shape é toggled off, oculta suas notas (visibility hidden).
     * Quando toggled on, restaura visibilidade.
     *
     * @param {number} shapeIndex - Índice do shape toggled
     * @param {boolean} isActive - true = visível, false = oculto
     */
    function handleShapeToggle(shapeIndex, isActive) {
        if (!_currentShapes || !_currentShapes[shapeIndex]) return;
        _toggleStates[shapeIndex] = isActive;
        applyShapeVisibility();
    }

    /**
     * Mostra só as notas que pertencem a pelo menos um shape ativo.
     * Com todos os shapes desligados, as notas da escala continuam no braço,
     * mas apagadas (classe shape-dim, mesmo peso visual das notas fora da escala).
     */
    function applyShapeVisibility() {
        var anyActive = false;
        for (var t = 0; t < _toggleStates.length; t++) if (_toggleStates[t]) anyActive = true;

        var cells = document.querySelectorAll('.note-cell-fret');
        for (var i = 0; i < cells.length; i++) {
            var cell = cells[i];
            var classes = cell.classList;
            var inSomeShape = false;
            var inActiveShape = false;
            var dominant = -1; // shape ativo que dá a cor (o primeiro na ordem C A G E D)
            var oldDom = [];
            classes.remove('shape-dim');
            for (var j = 0; j < classes.length; j++) {
                if (classes[j].indexOf('shape-dom-') === 0) { oldDom.push(classes[j]); continue; }
                if (classes[j].indexOf('shape-') !== 0) continue;
                inSomeShape = true;
                var idx = parseInt(classes[j].slice(6), 10);
                if (_toggleStates[idx]) {
                    inActiveShape = true;
                    if (dominant === -1 || idx < dominant) dominant = idx;
                }
            }
            for (var d = 0; d < oldDom.length; d++) classes.remove(oldDom[d]);
            if (dominant !== -1) classes.add('shape-dom-' + dominant);
            if (!_currentShapes.length) {
                cell.style.visibility = '';
            } else if (!anyActive) {
                // Todos desligados: nada some, as notas da escala ficam apagadas
                cell.style.visibility = '';
                if (classes.contains('in-scale')) classes.add('shape-dim');
            } else if (inSomeShape && !inActiveShape) {
                // Fora dos shapes ativos: some; a corda solta (referência da
                // afinação) fica, apagada
                if (classes.contains('open-note')) {
                    cell.style.visibility = '';
                    classes.add('shape-dim');
                } else {
                    cell.style.visibility = 'hidden';
                }
            } else {
                cell.style.visibility = '';
            }
        }
    }

    /**
     * Handler principal para o evento scale-changed.
     * Orquestra o fluxo completo: compute → clear → apply → render → hover.
     *
     * @param {CustomEvent} event - Evento scale-changed com detail { notes, tonica, tipoEscala, tonicaIndex }
     */
    function handleScaleChanged(event) {
        var detail = event.detail || {};
        _lastScaleDetail = detail;
        var notes = detail.notes || [];
        var tonica = detail.tonica || '';

        // Destroy previous hover interaction if any
        if (_currentHoverInteraction && typeof _currentHoverInteraction.destroy === 'function') {
            _currentHoverInteraction.destroy();
            _currentHoverInteraction = null;
        }

        // When notes is empty: clear overlay + reset toggles and stop
        if (!notes || notes.length === 0) {
            clearShapeOverlay();
            resetToggles();
            _currentShapes = [];
            return;
        }

        // Get tuning from getActiveFretboardState() or use default
        var tuning = ['E', 'A', 'D', 'G', 'B', 'E'];
        if (typeof getActiveFretboardState === 'function') {
            var state = getActiveFretboardState();
            if (state && state.tuning && state.tuning.length > 0) {
                tuning = state.tuning;
            }
        }

        var numFrets = 24; // Default number of frets

        // Compute CAGED shapes (C, A, G, E, D). Escalas não derivadas da maior: sem shapes.
        var shapes = computeCagedShapes({
            scaleNotes: notes,
            tonic: tonica,
            tipoEscala: detail.tipoEscala || '',
            tuning: tuning,
            numFrets: numFrets
        });

        // Clear previous overlay
        clearShapeOverlay();

        // Store current shapes for toggle callback
        _currentShapes = shapes;

        if (shapes.length > 0) {
            // Apply shape overlay colors
            applyShapeOverlay(shapes);

            // Render toggle panel with callback (rótulos C, A, G, E, D)
            renderTogglePanel(shapes.length, handleShapeToggle, shapes.map(function (sh) { return sh.name; }));
            applyShapeVisibility();

            // Setup hover interaction
            _currentHoverInteraction = setupHoverInteraction(shapes);
        } else {
            // Sem desenhos: remove painel e garante todas as notas visíveis
            if (_togglePanelContainer && _togglePanelContainer.parentNode) {
                _togglePanelContainer.parentNode.removeChild(_togglePanelContainer);
                _togglePanelContainer = null;
            }
            _toggleStates = [];
            var all = document.querySelectorAll('.note-cell-fret');
            for (var v = 0; v < all.length; v++) all[v].style.visibility = '';
        }
    }

    /**
     * Instrumento ou afinação trocados: as cordas foram reconstruídas e as
     * classes dos shapes se perderam. Recalcula com a afinação nova, mantendo
     * quais shapes estavam ligados.
     */
    function handleFretboardRebuilt() {
        if (!_lastScaleDetail) return;
        _keepToggleStates = true;
        handleScaleChanged({ detail: _lastScaleDetail });
    }

    // Register the scale-changed event listener
    document.addEventListener('scale-changed', handleScaleChanged);
    document.addEventListener('fretboard-rebuilt', handleFretboardRebuilt);

    // ------------------------------------------------------------------
    // Expose internals via window for browser usage
    // ------------------------------------------------------------------

    window._ScaleShapesInternals = {
        CAGED_ORDER: CAGED_ORDER,
        hasCagedShapes: hasCagedShapes,
        getCagedKey: getCagedKey,
        getCagedWindows: getCagedWindows,
        computeCagedShapes: computeCagedShapes,
        applyShapeVisibility: applyShapeVisibility,
        SHAPE_COLORS: SHAPE_COLORS,
        SHAPE_BUTTON_COLORS: SHAPE_BUTTON_COLORS,
        notasCromaticas: notasCromaticas,
        computeShapeRange: computeShapeRange,
        findNotePositions: findNotePositions,
        getScaleNotesInRange: getScaleNotesInRange,
        computeShapes: computeShapes,
        getShapeColorClass: getShapeColorClass,
        applyShapeOverlay: applyShapeOverlay,
        clearShapeOverlay: clearShapeOverlay,
        renderTogglePanel: renderTogglePanel,
        resetToggles: resetToggles,
        getToggleStates: getToggleStates,
        computeHoverOpacities: computeHoverOpacities,
        setupHoverInteraction: setupHoverInteraction,
        handleScaleChanged: handleScaleChanged,
        handleShapeToggle: handleShapeToggle
    };

    // ------------------------------------------------------------------
    // Conditional module.exports for Vitest testability
    // ------------------------------------------------------------------

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            CAGED_ORDER: CAGED_ORDER,
            hasCagedShapes: hasCagedShapes,
            getCagedKey: getCagedKey,
            getCagedWindows: getCagedWindows,
            computeCagedShapes: computeCagedShapes,
            applyShapeVisibility: applyShapeVisibility,
            SHAPE_COLORS: SHAPE_COLORS,
            SHAPE_BUTTON_COLORS: SHAPE_BUTTON_COLORS,
            notasCromaticas: notasCromaticas,
            computeShapeRange: computeShapeRange,
            findNotePositions: findNotePositions,
            getScaleNotesInRange: getScaleNotesInRange,
            computeShapes: computeShapes,
            getShapeColorClass: getShapeColorClass,
            applyShapeOverlay: applyShapeOverlay,
            clearShapeOverlay: clearShapeOverlay,
            renderTogglePanel: renderTogglePanel,
            resetToggles: resetToggles,
            getToggleStates: getToggleStates,
            computeHoverOpacities: computeHoverOpacities,
            setupHoverInteraction: setupHoverInteraction,
            handleScaleChanged: handleScaleChanged,
            handleShapeToggle: handleShapeToggle
        };
    }

})();
