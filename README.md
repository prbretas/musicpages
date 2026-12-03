# 🎵 MusicPages

Ferramenta interativa de teoria musical para guitarristas e músicos. Permite visualizar escalas, acordes, campo harmônico e praticar com metrônomo — tudo em uma única página, sem necessidade de instalação.

**[🔗 Acesse a aplicação ao vivo](https://prbretas.github.io/musicpages/)**

## Funcionalidades

### Calculadora de Escalas
- Tônica escolhida com um clique na faixa de 12 notas do topo (ou pelos seletores no celular)
- Seleção de tônica e tipo de escala (diatônicas, modos gregos, pentatônicas, blues, exóticas)
- Exibição das notas da escala e campo harmônico — clique na nota para ouvi-la, no acorde para ouvi-lo; botão "Tocar escala"
- Campo harmônico em tríades ou tétrades
- Tabela de intervalos e estruturas de escalas em semitons

### Braço do Instrumento (Fretboard)
- Fretboard interativo com destaque das notas da escala selecionada
- Suporte a múltiplos instrumentos (guitarra, baixo, ukulele, banjo, etc.)
- Afinação customizável
- Filtros: intervalos (R, 3, 5…) no lugar das notas, só pentatônica, destacar acorde da tônica, colorir shapes ligado/desligado
- Engine de áudio para tocar notas individualmente

### Visualizador de Acordes
- Diagramas SVG dos acordes do campo harmônico
- Navegação entre voicings (shapes) alternativos
- Base local de acordes com múltiplas posições

### Biblioteca de Acordes
- Todas as fundamentais × maior, menor, 7, m7, maj7, dim, m7b5 (guitarra, afinação padrão)
- Nome das notas nas bolinhas (fundamental em vermelho); clique para ouvir, setas para trocar a posição

### Exercícios (treino auditivo)
- Reconhecer intervalos, maior ou menor, qualidade do acorde (tétrades) e grau da escala ativa
- Três níveis, sessões de 10 perguntas, progresso salvo no navegador (localStorage)

### Teclado Virtual
- Representação visual de piano/teclado com destaque das notas da escala

### Círculo de Escalas e Ciclo de Quintas
- Visualização circular interativa das relações entre escalas
- Ciclo de quintas com indicação da tonalidade ativa

### Metrônomo Digital
- Controle de BPM (20–300) por campo, slider, ±5 e tap tempo
- Compasso 2/4, 3/4, 4/4, 5/4, 6/8, 7/8 com acento no primeiro tempo; subdivisão 1, 2, 3 ou 4 por tempo
- Presets de andamento (Grave, Largo, Adagio, Andante, Allegro, Vivace, Presto, Prestissimo)
- Indicador visual dos tempos do compasso
- Áudio agendado no relógio do Web Audio API (sem atraso)

### Songsterr
- Integração com busca de tabs no Songsterr

## Tecnologias

- **HTML5 / CSS3 / JavaScript** — Vanilla, sem frameworks ou build step
- **Padrão IIFE** — Módulos encapsulados sem poluir escopo global
- **Web Audio API** — Áudio de metrônomo e notas
- **SVG** — Diagramas de acorde renderizados dinamicamente
- **Custom Events** — Comunicação desacoplada entre módulos (`scale-changed`)
- **GitHub Pages** — Deploy estático

## Estrutura do Projeto

```
musicpages/
├── index.html                  # Página única da aplicação
├── styles/
│   ├── style.css               # Estilos principais
│   ├── style-fretboard.css     # Estilos do fretboard
│   └── style-responsive.css    # Media queries e responsividade
├── scripts/
│   ├── script.js               # Inicialização e utilitários
│   ├── script-nav.js           # Menu de navegação
│   ├── script-sidebar.js       # Sidebar + seletores da topbar
│   ├── script-key-strip.js     # Faixa de 12 tônicas na topbar
│   ├── script-studio-audio.js  # Som nas notas/acordes, tocar escala, tríades/tétrades
│   ├── script-fretboard-filters.js # Intervalos, pentatônica, acorde da tônica, shapes
│   ├── script-chord-library.js # Biblioteca de acordes
│   ├── script-exercises.js     # Exercícios de treino auditivo
│   ├── script-info.js          # Guia "i" (explicações de cada seção)
│   ├── script-tour.js          # Tour guiado pela tela (primeiros passos)
│   ├── script-trails.js        # Trilhas de estudo (montam a tela e guiam passo a passo)
│   ├── script-fret-glide.js    # "Deslizar" no braço (glissando opcional)
│   ├── script-play-mode.js     # Tela cheia para tocar (celular/tablet)
│   ├── script-analytics.js     # Estatísticas de uso (GoatCounter)
│   ├── script-modes.js         # Guia dos modos gregos e das escalas
│   ├── script-backing.js       # Base para praticar (progressões em loop + escalas que cabem)
│   ├── script-scale-hero.js    # Hero da escala ativa
│   ├── script-hero-controls.js # Hero também troca tônica/escala (sincronizado com o topo)
│   ├── script-escalas.js       # Motor de escalas e campo harmônico
│   ├── script-fretboard.js     # Renderização do fretboard
│   ├── script-metronome.js     # Metrônomo digital
│   ├── script-audio-engine.js  # Engine de áudio (Web Audio API)
│   ├── script-chord-diagrams.js # Visualizador de acordes SVG
│   ├── script-scale-circle.js  # Círculo de escalas
│   ├── script-circle-of-fifths.js # Ciclo de quintas
│   ├── script-keys.js          # Teclado virtual
│   ├── script-instrument-registry.js # Registro de instrumentos
│   ├── script-instrument-selector.js # Seletor de instrumento
│   ├── script-custom-tuning.js # Afinação customizada
│   ├── script-songsterr.js     # Integração Songsterr
│   └── script-tabinter.js      # Tabela de intervalos
├── tests/
│   └── cases/                  # Testes organizados por feature
├── img/                        # Imagens
└── package.json                # Dev dependencies (vitest, fast-check)
```

## Estatísticas de uso (painel ADM)

O site é estático (GitHub Pages), então as visitas são contadas pelo
[GoatCounter](https://www.goatcounter.com) — gratuito para uso pessoal, sem
cookies e sem dados pessoais. O código do site fica em `index.html`:

```html
<script>window.MUSICPAGES_ANALYTICS = { site: 'phrbretas' };</script>
```

1. Crie uma conta em https://www.goatcounter.com/signup com o código do site
   (ex.: `phrbretas` → painel em `https://phrbretas.goatcounter.com`).
2. Coloque esse código em `MUSICPAGES_ANALYTICS.site`. Vazio (`''`) desliga tudo.
3. O painel mostra visitas, visitantes únicos e os eventos de uso
   (`secao/...`, `acorde/tocar`, `exercicios/iniciar`, `metronomo/abrir`,
   `tela-cheia/...`, etc.). O login e a senha são os da conta GoatCounter —
   o link "Estatísticas" no rodapé do menu abre o painel.

Visitas em `localhost` não são contadas.

## Desenvolvimento

### Pré-requisitos

- Node.js (para rodar testes)
- Navegador moderno com suporte a Web Audio API

### Instalação

```bash
git clone https://github.com/prbretas/musicpages.git
cd musicpages
npm install
```

### Rodar localmente

Abra `index.html` diretamente no navegador ou use um servidor estático:

```bash
npx serve .
```

### Testes

```bash
npm test
```

Usa **vitest** com ambiente **jsdom** e **fast-check** para property-based testing.

## Roadmap

- [ ] Popups flutuantes para Metrônomo e Estrutura de Escalas
- [ ] Visualização de acordes no fretboard ao clicar no campo harmônico
- [ ] Shapes de escalas no fretboard (estilo CAGED) com cores por posição
- [ ] Persistência de voicing preferido por acorde

## Licença

Este projeto é de uso pessoal/educacional.
