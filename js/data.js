// ==========================================
// VARIÁVEIS GLOBAIS E UTILITÁRIOS
// ==========================================
const $ = id => document.getElementById(id);
const hide = id => $(id).classList.add('hidden');
const show = id => $(id).classList.remove('hidden');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const toRoman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][n] || n;

let activeArtifactsCamp = [], activeArtifactsRogue = [], stats = { maxLevel: 1, wins: 0, losses: 0 }, rosterMemory = [], deployedRoster = [], unlockedBeasts = [], shopItems = [], game, renderer, lastState = null;
let reliquaryViewMode = 'camp';

const getActiveArtifacts = () => { return (game && game.isRoguelite) ? activeArtifactsRogue : activeArtifactsCamp; };

// ==========================================
// DADOS DO JOGO (TERRENOS, TAGS E MAGIAS)
// ==========================================
// ==========================================
// DADOS DO JOGO: TERRENOS (SISTEMA QUADRADO COM VARIAÇÕES)
// ==========================================
// Assumindo um Tileset de 4 Colunas x 11 Linhas.
// Cada linha é um terreno, cada coluna é uma variação visual daquele terreno.

// ==========================================
// DADOS DO JOGO: TERRENOS (Mapeamento Imagem IA 4x11)
// ==========================================

// ==========================================
// DADOS DO JOGO: TERRENOS (Mapeamento Imagem 6x11)
// ==========================================

// ==========================================
// DADOS DO JOGO: TERRENOS — HEXES AQUARELADOS (img/tiles/hexes/<terreno>/)
// ==========================================
// Cada pasta de terreno guarda as variações numeradas (ex.: desert1, desert2)
// e cada variação é uma animação de 4 frames. Terrenos com mais de uma
// variação usam `variantFrames`: cada hex escolhe a variante pela posição
// (determinístico), e todas as variantes animam juntas.

// Frames aquarelados padrão: hex_watercolor_frame_<i>_of_4_<stamp>.png
const wcFrames = (folder, stamps) => stamps.map((ts, i) => `img/tiles/hexes/${folder}/hex_watercolor_frame_${i + 1}_of_4_${ts}.png`);
// Frames numerados: <base><i>_of_4[_<stamp>].png (ex.: desert2_1_of_4.png, mountain1_2_of_4_1795...png)
const numFrames = (folder, base, stamps) => [1, 2, 3, 4].map(i => `img/tiles/hexes/${folder}/${base}${i}_of_4${stamps ? '_' + stamps[i - 1] : ''}.png`);
// Frames com total arbitrario: <prefixo><i>_of_<denom>[_<stamp>].png
// count = quantos frames existem; denom = denominador no nome do arquivo (ex.: shallow2 -> _of_12)
const hexFramesN = (folder, prefix, count, stamps, denom) => Array.from({ length: count }, (_, k) => `img/tiles/hexes/${folder}/${prefix}${k + 1}_of_${denom || count}${stamps ? '_' + stamps[k] : ''}.png`);

const TERRAINS = {
    // Planície — aquarela animada
    PLAINS: { id: 'PLAINS', name: 'Planície', cost: 1, def: 0.00, color: '#5b8c42', icon: null, animated: true, frameMs: 200,
        frames: wcFrames('grassland', ['1795795463526', '1795795463639', '1795795463700', '1795795463758']),
        customSprite: 'img/tiles/hexes/grassland/hex_watercolor_frame_1_of_4_1795795463526.png', cols: 1, variations: [{ x: 0, y: 0 }] },

    // Floresta — 2 variações aquareladas, 4 frames cada
    FOREST: { id: 'FOREST', name: 'Floresta', cost: 2, def: 0.20, color: '#1e4d2b', icon: null, animated: true, frameMs: 200,
        variantFrames: [
            numFrames('forest', 'forest1_'),
            wcFrames('forest', ['1795794344629', '1795794344702', '1795794344780', '1795794344864'])
        ],
        frames: numFrames('forest', 'forest1_'),
        customSprite: 'img/tiles/hexes/forest/forest1_1_of_4.png', cols: 1, variations: [{ x: 0, y: 1 }] },

    // Montanha — 2 variações aquareladas, 4 frames cada
    MOUNTAIN: { id: 'MOUNTAIN', name: 'Montanha', cost: 3, def: 0.40, color: '#5b5b5b', icon: null, animated: true, frameMs: 220,
        variantFrames: [
            numFrames('mountain', 'mountain1_', ['1795734374695', '1795734374793', '1795734374860', '1795734374990']),
            wcFrames('mountain', ['1795796394012', '1795796394109', '1795796394175', '1795796394273'])
        ],
        frames: numFrames('mountain', 'mountain1_', ['1795734374695', '1795734374793', '1795734374860', '1795734374990']),
        customSprite: 'img/tiles/hexes/mountain/mountain1_1_of_4_1795734374695.png', cols: 1, variations: [{ x: 0, y: 2 }] },

    // Água / Lago — 2 variações: shallow (4 frames) + shallow2 (12 frames)
    WATER: { id: 'WATER', name: 'Lago', cost: 2, def: -0.10, color: '#3498db', icon: null, animated: true, frameMs: 160,
        variantFrames: [
            hexFramesN('shallowwater', 'shallow_', 4, ['1795715587916', '1795715588036', '1795715588111', '1795715588191']),
            hexFramesN('shallowwater', 'shallow2_', 10, ['1795812992339', '1795812992393', '1795812992445', '1795812992505', '1795812992589', '1795812992666', '1795812992738', '1795812992865', '1795812992901', '1795812992946'], 12)
        ],
        frames: hexFramesN('shallowwater', 'shallow_', 4, ['1795715587916', '1795715588036', '1795715588111', '1795715588191']),
        customSprite: 'img/tiles/hexes/shallowwater/shallow_1_of_4_1795715587916.png', cols: 1, variations: [{ x: 0, y: 3 }] },

    // Mar / Água Funda — 3 variações: deepwater1 (4), deep (6) e aquarela (4)
    SEA: { id: 'SEA', name: 'Mar', cost: 3, def: -0.20, color: '#2980b9', icon: null, animated: true, frameMs: 160,
        variantFrames: [
            numFrames('deepwater', 'deepwater1_', ['1795715732469', '1795715732574', '1795715732657', '1795715732744']),
            hexFramesN('deepwater', 'deep_', 6, ['1795808610306', '1795808610363', '1795808610408', '1795808610473', '1795808610634', '1795808610715']),
            wcFrames('deepwater', ['1795796288004', '1795796288086', '1795796288152', '1795796288266'])
        ],
        frames: numFrames('deepwater', 'deepwater1_', ['1795715732469', '1795715732574', '1795715732657', '1795715732744']),
        customSprite: 'img/tiles/hexes/deepwater/deepwater1_1_of_4_1795715732469.png', cols: 1, variations: [{ x: 0, y: 4 }] },

    // Deserto — 2 variações (desert1/desert2), 4 frames cada
    DESERT: { id: 'DESERT', name: 'Deserto', cost: 2, def: 0.00, color: '#e6c86e', icon: null, animated: true, frameMs: 200,
        variantFrames: [
            ['img/tiles/hexes/desert/desert1_frame_1_of_4.png', 'img/tiles/hexes/desert/desert1_2_of_4.png', 'img/tiles/hexes/desert/desert1_3_of_4.png', 'img/tiles/hexes/desert/desert1_4_of_4.png'],
            numFrames('desert', 'desert2_')
        ],
        frames: ['img/tiles/hexes/desert/desert1_frame_1_of_4.png', 'img/tiles/hexes/desert/desert1_2_of_4.png', 'img/tiles/hexes/desert/desert1_3_of_4.png', 'img/tiles/hexes/desert/desert1_4_of_4.png'],
        customSprite: 'img/tiles/hexes/desert/desert1_frame_1_of_4.png', cols: 1, variations: [{ x: 0, y: 0 }] },

    // Neve — aquarela animada
    SNOW: { id: 'SNOW', name: 'Neve', cost: 2, def: -0.15, color: '#cce6f4', icon: null, animated: true, frameMs: 200,
        frames: wcFrames('snow', ['1795730046633', '1795730046748', '1795730046873', '1795730046932']),
        customSprite: 'img/tiles/hexes/snow/hex_watercolor_frame_1_of_4_1795730046633.png', cols: 1, variations: [{ x: 0, y: 0 }] },

    // Pântano — aquarela animada
    SWAMP: { id: 'SWAMP', name: 'Pântano', cost: 2, def: 0.10, color: '#3b5323', icon: null, animated: true, frameMs: 240,
        frames: wcFrames('swamp', ['1795796688043', '1795796688131', '1795796688233', '1795796688319']),
        customSprite: 'img/tiles/hexes/swamp/hex_watercolor_frame_1_of_4_1795796688043.png', cols: 1, variations: [{ x: 0, y: 7 }] },

    // Vila — 2 variações aquareladas, 4 frames cada
    VILLAGE: { id: 'VILLAGE', name: 'Vila', cost: 1, def: 0.20, color: '#c49a45', icon: null, animated: true, frameMs: 220,
        variantFrames: [
            wcFrames('vilages', ['1795735258037', '1795735258221', '1795735258289', '1795735258351']),
            wcFrames('vilages', ['1795742025674', '1795742025781', '1795742025885', '1795742025942'])
        ],
        frames: wcFrames('vilages', ['1795735258037', '1795735258221', '1795735258289', '1795735258351']),
        customSprite: 'img/tiles/hexes/vilages/hex_watercolor_frame_1_of_4_1795735258037.png', cols: 1, variations: [{ x: 0, y: 8 }, { x: 1, y: 8 }, { x: 2, y: 8 }, { x: 3, y: 8 }, { x: 4, y: 8 }, { x: 5, y: 8 }] },

    // Castelo — 2 variações aquareladas, 4 frames cada
    CASTLE: { id: 'CASTLE', name: 'Castelo', cost: 1, def: 0.60, color: '#3d444a', icon: null, animated: true, frameMs: 220,
        variantFrames: [
            wcFrames('castles', ['1795742883022', '1795742883115', '1795742883183', '1795742883284']),
            wcFrames('castles', ['1795743114034', '1795743114159', '1795743114314', '1795743114414'])
        ],
        frames: wcFrames('castles', ['1795742883022', '1795742883115', '1795742883183', '1795742883284']),
        customSprite: 'img/tiles/hexes/castles/hex_watercolor_frame_1_of_4_1795742883022.png', cols: 1, variations: [{ x: 0, y: 9 }, { x: 1, y: 9 }, { x: 2, y: 9 }, { x: 3, y: 9 }, { x: 4, y: 9 }, { x: 5, y: 9 }] },

    // Savana — aquarela animada
    SAVANNA: { id: 'SAVANNA', name: 'Savana', cost: 1, def: 0.05, color: '#d4a373', icon: null, animated: true, frameMs: 200,
        frames: wcFrames('savana', ['1795783795871', '1795783796018', '1795783796090', '1795783796184']),
        customSprite: 'img/tiles/hexes/savana/hex_watercolor_frame_1_of_4_1795783795871.png', cols: 1, variations: [{ x: 0, y: 0 }] },

    // Floresta em Chamas (fallback do tileset antigo)
    BURNING_FOREST: { id: 'BURNING_FOREST', name: 'Floresta em Chamas', cost: 2, def: -0.50, color: '#d35400', icon: null, variations: [{ x: 0, y: 11 }, { x: 1, y: 11 }, { x: 2, y: 11 }, { x: 3, y: 11 }, { x: 4, y: 11 }, { x: 5, y: 11 }] },

    // Cinzas — aquarela animada (pasta cinzas/)
    ASHES: { id: 'ASHES', name: 'Cinzas', cost: 2, def: -0.50, color: '#444444', icon: null, animated: true, frameMs: 220,
        frames: wcFrames('cinzas', ['1795785239298', '1795785239370', '1795785239427', '1795785239504']),
        customSprite: 'img/tiles/hexes/cinzas/hex_watercolor_frame_1_of_4_1795785239298.png', cols: 1, variations: [{ x: 0, y: 12 }, { x: 1, y: 12 }, { x: 2, y: 12 }, { x: 3, y: 12 }, { x: 4, y: 12 }, { x: 5, y: 12 }] },

    // Água Eletrizada (sprite individual antigo; sem pasta nova)
    ELECTRIC_WATER: { id: 'ELECTRIC_WATER', name: 'Água Eletrizada', cost: 2, def: -0.50, color: '#1c4568', icon: null, customSprite: 'img/tiles/agua_eletrificada.png', cols: 6 },

    // ==========================================
    // TERRENOS ESPECIAIS (hexes aquarelados em img/tiles/hexes/)
    // ==========================================
    QUICKSAND: { id: 'QUICKSAND', name: 'Areia Movediça', cost: 3, def: -0.20, color: '#d4a373', icon: null, customSprite: 'img/tiles/areia_movedica.png', cols: 6 },
    LAVA_RIFT: { id: 'LAVA_RIFT', name: 'Fenda de Lava', cost: 3, def: -0.50, color: '#c0392b', icon: null, animated: true, frameMs: 120,
        variantFrames: [
            numFrames('lava', 'lava1_', ['1795782969897', '1795782969945', '1795782970067', '1795782970140']),
            wcFrames('lava', ['1795796577192', '1795796577351', '1795796577444', '1795796577547'])
        ],
        frames: numFrames('lava', 'lava1_', ['1795782969897', '1795782969945', '1795782970067', '1795782970140']),
        customSprite: 'img/tiles/hexes/lava/lava1_1_of_4_1795782969897.png', cols: 1 },
    MANA_RIFT: { id: 'MANA_RIFT', name: 'Fenda de Mana', cost: 2, def: 0.10, color: '#9b59b6', icon: null, animated: true, frameMs: 200,
        frames: wcFrames('mana', ['1795734575616', '1795734575725', '1795734575859', '1795734575941']),
        customSprite: 'img/tiles/hexes/mana/hex_watercolor_frame_1_of_4_1795734575616.png', cols: 1 },
    REEF: { id: 'REEF', name: 'Recife', cost: 2, def: 0.30, color: '#1abc9c', icon: null, animated: true, frameMs: 180,
        frames: wcFrames('recife', ['1795729406865', '1795729406968', '1795729407061', '1795729407122']),
        customSprite: 'img/tiles/hexes/recife/hex_watercolor_frame_1_of_4_1795729406865.png', cols: 1 },
    // Jazida de DNA — 2 variações (dna1 + aquarela), 4 frames cada
    DNA_DEPOSIT: { id: 'DNA_DEPOSIT', name: 'Jazida de DNA', cost: 1, def: 0.10, color: '#2ecc71', icon: null, animated: true, frameMs: 200,
        variantFrames: [
            numFrames('dna', 'dna1_'),
            wcFrames('dna', ['1795743523345', '1795743523485', '1795743523640', '1795743523707'])
        ],
        frames: numFrames('dna', 'dna1_'),
        customSprite: 'img/tiles/hexes/dna/dna1_1_of_4.png', cols: 1 },
    GOLD_DEPOSIT: { id: 'GOLD_DEPOSIT', name: 'Jazida de Ouro', cost: 1, def: 0.10, color: '#f1c40f', icon: null, animated: true, frameMs: 140,
        frames: wcFrames('gold', ['1795742561503', '1795742561663', '1795742561742', '1795742561802']),
        customSprite: 'img/tiles/hexes/gold/hex_watercolor_frame_1_of_4_1795742561503.png', cols: 1 },
    BLACK_MARKET: { id: 'BLACK_MARKET', name: 'Mercado Negro', cost: 1, def: 0.20, color: '#2c3e50', icon: null, animated: true, frameMs: 200,
        frames: wcFrames('merchant', ['1795746191036', '1795746191186', '1795746191254', '1795746191329']),
        customSprite: 'img/tiles/hexes/merchant/hex_watercolor_frame_1_of_4_1795746191036.png', cols: 1 }
};

const TAGS = {
    FIRE: { name: 'Ígneo', col: '#e67e22', req: 3, desc: '(3) Causa 20% de dano em área.' },
    SILVESTRE: { name: 'Silvestre', col: '#27ae60', req: 3, desc: '(3) Cura +5 HP e 15% chance de Atordoar.' },
    ABYSSAL: { name: 'Abissal', col: '#3498db', req: 3, desc: '(3) 20% de Esquiva e sem atraso de terreno.' },
    ROCK: { name: 'Rochoso', col: '#95a5a6', req: 3, desc: '(3) +30% Defesa Base (Máx 60%).' },
    SAND: { name: 'Arenoso', col: '#f1c40f', req: 3, desc: '(3) Ganham "Bater e Correr".' },
    ICE: { name: 'Gélido', col: '#00ffff', req: 3, desc: '(3) Ataques reduzem MP do alvo em 2.' },
    UMBRAL: { name: 'Umbral', col: '#8e44ad', req: 3, desc: '(3) Ganham 25% de Roubo de Vida.' },
    CELESTIAL: { name: 'Celestial', col: '#fffbc2', req: 3, desc: '(3) Curam 10 HP e removem debuffs em volta.' },
    PRIMAL: { name: 'Primal', col: '#e74c3c', req: 2, desc: '(2) Ganham +1 de Ataque por turno vivo.' },
    WING: { name: 'Alado', col: '#ecf0f1', req: 2, desc: '(2) Custo 1 em tudo e sem defesa negativa.' },
    VENOM: { name: 'Venenoso', col: '#9b59b6', req: 2, desc: '(2) Veneno tira 10 HP e 100% de chance.' },
    STALKER: { name: 'Rastreador', col: '#d35400', req: 3, desc: '(3) Flanquear inimigo ignora def e dobra dano.' },
    CARAPACE: { name: 'Carapaça', col: '#7f8c8d', req: 2, desc: '(2) Refletem 10% do dano recebido.' },
    MYSTIC: { name: 'Místico', col: '#9b59b6', req: 2, desc: '(2) 30% chance de resetar MP (Ação Extra).' },
    ELECTRIC: { name: 'Elétrico', col: '#f1c40f', req: 2, desc: 'Especialistas em correntes elétricas.' }
};

const MANA_TYPES = {
    FIRE: { icon: null, col: '#e67e22', name: 'Fogo' },
    SILVESTRE: { icon: null, col: '#27ae60', name: 'Vida' },
    ABYSSAL: { icon: null, col: '#3498db', name: 'Abissal' },
    ROCK: { icon: null, col: '#95a5a6', name: 'Terra' },
    SAND: { icon: null, col: '#f1c40f', name: 'Areia' },
    ICE: { icon: null, col: '#00ffff', name: 'Gelo' },
    UMBRAL: { icon: null, col: '#8e44ad', name: 'Umbra' },
    CELESTIAL: { icon: null, col: '#fffbc2', name: 'Luz' },
    PRIMAL: { icon: null, col: '#e74c3c', name: 'Primal' },
    WING: { icon: null, col: '#ecf0f1', name: 'Vento' },
    VENOM: { icon: null, col: '#9b59b6', name: 'Veneno' },
    STALKER: { icon: null, col: '#d35400', name: 'Sombra' },
    CARAPACE: { icon: null, col: '#7f8c8d', name: 'Pedra' },
    MYSTIC: { icon: null, col: '#9b59b6', name: 'Arcano' },
    ELECTRIC: { icon: null, col: '#f1c40f', id: 'ELECTRIC', name: 'Energia' }
};


// ==========================================
// SISTEMA DE DESBLOQUEIO DE HERÓIS (estilo Smash Bros)
// 5 heróis básicos no início; derrote DESAFIANTES para desbloquear
// os demais. DESAFIANTES aparecem aleatoriamente no início de batalhas.
// ==========================================
const BASE_UNLOCKED_LEADERS = ['mage', 'orc', 'paladin', 'ranger', 'vampire'];

window.getUnlockedLeaders = function () {
    if (window.DEV_MODE || localStorage.getItem('ht_dev_mode') === 'true') return LEADERS.map(l => l.id);
    try {
        const saved = JSON.parse(localStorage.getItem('ht_unlocked_leaders'));
        if (Array.isArray(saved) && saved.length > 0) return saved;
    } catch (e) {}
    return [...BASE_UNLOCKED_LEADERS];
};

window.isLeaderUnlocked = function (leaderId) {
    return window.getUnlockedLeaders().includes(leaderId);
};

window.unlockLeader = function (leaderId) {
    const current = window.getUnlockedLeaders();
    if (!current.includes(leaderId)) {
        current.push(leaderId);
        localStorage.setItem('ht_unlocked_leaders', JSON.stringify(current));
        return true; // newly unlocked
    }
    return false;
};

// Sorteia um líder DESAFIANTE (que ainda não foi desbloqueado)
window.pickChallenger = function () {
    const unlocked = window.getUnlockedLeaders();
    // No modo DEV, garante-se que haja pelo menos um desafiante disponível
    const candidates = window.DEV_MODE ? LEADERS : LEADERS.filter(l => !unlocked.includes(l.id));
    if (candidates.length === 0) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
};

const SPELLS = [
    { id: 'sl_ember', name: 'Centelha', icon: null, level: 1, tags: ['FIRE'], type: 'atk', range: 2, cost: { FIRE: 1 }, targetTerrain: true, desc: 'Causa dano de fogo.', effect: async (g, c, t) => { let dmg = SP('sl_ember', 12); t.hp -= dmg; if (window.battleFX) battleFX.burst(t, '#e67e22'); showPopup(`-${dmg}`, t, '#e67e22'); addLog(`🔥 ${c.name} lançou Centelha em ${t.name}!`, '#e67e22'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_heal', name: 'Cura Menor', icon: null, level: 1, tags: ['SILVESTRE'], type: 'def', range: 3, cost: { SILVESTRE: 1 }, desc: 'Cura um aliado.', effect: async (g, c, t) => { let heal = SP('sl_heal', 15); let h = Math.min(t.maxHp - t.hp, heal); t.hp += h; showPopup(`+${h}`, t, '#2ecc71'); addLog(`💚 ${c.name} curou ${t.name}!`, '#27ae60'); return true; } },
    { id: 'sl_tidal', name: 'Onda Menor', icon: null, level: 1, tags: ['ABYSSAL'], type: 'atk', range: 0, cost: { ABYSSAL: 1 }, desc: 'Causa dano em inimigos adjacentes.', effect: async (g, c, t) => { let dmg = SP('sl_tidal', 5); let n = Hex.getNeighbors(c.q, c.r); let hit = 0; for (let nb of n) { let u = g.getUnitAt(nb.q, nb.r); if (u && u.faction !== c.faction) { u.hp -= dmg; showPopup(`-${dmg}`, u, '#3498db'); hit++; if (u.hp <= 0) g.handleDeath(u, c); } } addLog(`💧 ${c.name} lançou Onda Menor!`, '#3498db'); g.checkWin(); return hit > 0 || true; } },
    { id: 'sl_rock_wall', name: 'Pele de Pedra', icon: null, level: 1, tags: ['ROCK', 'CARAPACE'], type: 'def', range: 3, cost: { ROCK: 1 }, desc: 'Um aliado ganha +30% Defesa base por 1 turno.', effect: async (g, c, t) => { t.status = 'shielded'; showPopup("Escudo", t, '#95a5a6'); addLog(`🪨 ${t.name} ganhou Pele de Pedra!`, '#95a5a6'); return true; } },
    { id: 'sl_venom_spit', name: 'Cuspe Venenoso', icon: null, level: 1, tags: ['VENOM'], type: 'atk', range: 2, cost: { VENOM: 1 }, desc: 'Envenena 1 inimigo.', effect: async (g, c, t) => { t.status = 'poison'; if (window.battleFX) battleFX.burst(t, '#9b59b6'); showPopup("Veneno", t, '#9b59b6'); addLog(`☠️ ${c.name} envenenou ${t.name}!`, '#9b59b6'); return true; } },
    { id: 'sl_gust', name: 'Rajada', icon: null, level: 1, tags: ['WING'], type: 'def', range: 3, cost: { WING: 1 }, desc: 'Um aliado ganha +2 de Movimento neste turno.', effect: async (g, c, t) => { t.mp += 2; showPopup("+2 Mov", t, '#ecf0f1'); addLog(`🪶 ${t.name} ganhou Rajada!`, '#ecf0f1'); return true; } },
    { id: 'sl_sand_throw', name: 'Poeira Ofuscante', icon: null, level: 1, tags: ['SAND'], type: 'atk', range: 2, cost: { SAND: 1 }, desc: 'Causa dano e reduz 1 MP.', effect: async (g, c, t) => { let dmg = SP('sl_sand_throw', 3); t.hp -= dmg; t.mp = Math.max(0, t.mp - 1); showPopup(`-${dmg}`, t, '#f1c40f'); addLog(`🌪️ ${c.name} lançou Poeira em ${t.name}!`, '#f1c40f'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_ice_shard', name: 'Estilhaço de Gelo', icon: null, level: 1, tags: ['ICE'], type: 'atk', range: 3, cost: { ICE: 1 }, desc: 'Causa dano de gelo.', effect: async (g, c, t) => { let dmg = SP('sl_ice_shard', 8); t.hp -= dmg; if (window.battleFX) battleFX.burst(t, '#00ffff'); showPopup(`-${dmg}`, t, '#00ffff'); addLog(`🧊 ${c.name} atirou Estilhaço!`, '#00ffff'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_dark_touch', name: 'Toque Sombrio', icon: null, level: 1, tags: ['UMBRAL'], type: 'atk', range: 1, cost: { UMBRAL: 1 }, desc: 'Drena HP de um inimigo adjacente.', effect: async (g, c, t) => { let dmg = SP('sl_dark_touch', 8); t.hp -= dmg; c.hp = Math.min(c.maxHp, c.hp + Math.floor(dmg / 2)); if (window.battleFX) battleFX.burst(t, '#8e44ad'); showPopup(`-${dmg}`, t, '#8e44ad'); showPopup(`+${Math.floor(dmg / 2)}`, c, '#8e44ad'); addLog(`🌑 ${c.name} drenou vida!`, '#8e44ad'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_guiding_light', name: 'Luz Guia', icon: null, level: 1, tags: ['CELESTIAL'], type: 'def', range: 0, cost: { CELESTIAL: 1 }, desc: 'Cura aliados próximos.', effect: async (g, c, t) => { let heal = SP('sl_guiding_light', 8); let hit = false; Hex.getNeighbors(c.q, c.r).forEach(n => { let u = g.getUnitAt(n.q, n.r); if (u && u.faction === c.faction) { u.status = null; let h = Math.min(u.maxHp - u.hp, heal); u.hp += h; showPopup(`+${h}`, u, '#fffbc2'); hit = true; } }); if (!hit) { let h = Math.min(c.maxHp - c.hp, heal); c.hp += h; c.status = null; showPopup(`+${h}`, c, '#fffbc2'); } return true; } },
    { id: 'sl_savage_cry', name: 'Grito Selvagem', icon: null, level: 1, tags: ['PRIMAL'], type: 'def', range: 0, cost: { PRIMAL: 1 }, desc: 'O Líder ganha ATK neste turno.', effect: async (g, c, t) => { let atk = SP('sl_savage_cry', 6); c.furyAtk = (c.furyAtk || 0) + atk; showPopup(`+${atk} ATK`, c, '#e74c3c'); return true; } },
    { id: 'sl_arcane_dart', name: 'Dardo Arcano', icon: null, level: 1, tags: ['MYSTIC'], type: 'atk', range: 3, cost: { MYSTIC: 1 }, desc: 'Causa dano arcano.', effect: async (g, c, t) => { let dmg = SP('sl_arcane_dart', 10); t.hp -= dmg; showPopup(`-${dmg}`, t, '#9b59b6'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },

    // Level 2, 3, 4, 5
    { id: 'sl_tornado', name: 'Tornado', icon: null, level: 2, tags: ['WING'], type: 'atk', range: 99, cost: { WING: 2 }, desc: 'Causa 12 de dano a todos os inimigos.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.hp -= 12; showPopup("-12", u, '#ecf0f1'); if (u.hp <= 0) g.handleDeath(u, c); }); addLog(`🌪️ Um Tornado varreu o mapa!`, '#ecf0f1'); g.checkWin(); return true; } },
    { id: 'sl_thorn_armor', name: 'Armadura de Espinhos', icon: null, level: 2, tags: ['CARAPACE'], type: 'def', range: 3, cost: { CARAPACE: 2 }, desc: 'Dá Carapaça (+Def e Reflete Dano) a um aliado.', effect: async (g, c, t) => { if (!t.abilities.includes('carapace')) t.abilities.push('carapace'); t.status = 'shielded'; showPopup("Espinhos", t, '#7f8c8d'); return true; } },
    { id: 'sl_assassinate', name: 'Ataque Furtivo', icon: null, level: 2, tags: ['STALKER'], type: 'atk', range: 4, cost: { STALKER: 2 }, desc: 'Causa 22 de dano massivo num inimigo.', effect: async (g, c, t) => { t.hp -= 22; showPopup("-22", t, '#d35400'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_quicksand', name: 'Dunas Movediças', icon: null, level: 3, tags: ['SAND'], type: 'atk', range: 99, cost: { SAND: 3 }, desc: 'Prende (Amarrar) TODOS os inimigos e causa 8 dano.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.status = 'bind'; u.hp -= 8; showPopup("Preso!", u, '#f1c40f'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_fireball', name: 'Bola de Fogo', icon: null, level: 2, tags: ['FIRE'], type: 'atk', range: 3, cost: { FIRE: 2 }, targetTerrain: true, desc: 'Causa 18 de dano de fogo.', effect: async (g, c, t) => { t.hp -= 18; showPopup("-18", t, '#e67e22'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_regen', name: 'Regeneração', icon: null, level: 2, tags: ['SILVESTRE'], type: 'def', range: 99, cost: { SILVESTRE: 2 }, desc: 'Cura 15 HP de todas as unidades aliadas.', effect: async (g, c, t) => { g.units.filter(u => u.faction === c.faction).forEach(u => { let h = Math.min(u.maxHp - u.hp, 15); u.hp += h; if (h > 0) showPopup(`+${h}`, u, '#27ae60'); }); return true; } },
    { id: 'sl_freeze', name: 'Toque Glacial', icon: null, level: 2, tags: ['ICE'], type: 'atk', range: 2, cost: { ICE: 2 }, desc: 'Atordoa 1 inimigo por 1 turno completo.', effect: async (g, c, t) => { t.status = 'stun'; showPopup("Congelado", t, '#00ffff'); return true; } },
    { id: 'sl_shadow_step', name: 'Passo Sombrio', icon: null, level: 2, tags: ['UMBRAL', 'STALKER'], type: 'atk', range: 99, cost: { UMBRAL: 2 }, desc: 'Teleporta o Líder para perto de um alvo fraco.', effect: async (g, c, t) => { let ws = g.units.filter(u => u.faction !== c.faction && u.hp <= u.maxHp * 0.5).sort((a, b) => a.hp - b.hp); if (!ws.length) { showMessage("Nenhum alvo fraco!", "#8e44ad"); return false; } let tgt = ws[0]; let nb = Hex.getNeighbors(tgt.q, tgt.r).find(n => g.map.has(`${n.q},${n.r}`) && !g.getUnitAt(n.q, n.r)); if (!nb) { showMessage("Sem espaço!", "#8e44ad"); return false; } c.q = nb.q; c.r = nb.r; c.vq = nb.q; c.vr = nb.r; renderer.centerOn(nb.q, nb.r); showPopup("Teleporte", c, '#8e44ad'); return true; } },
    { id: 'sl_primal_rage', name: 'Fúria Primal', icon: null, level: 2, tags: ['PRIMAL'], type: 'def', range: 99, cost: { PRIMAL: 2 }, desc: 'Concede +8 ATK a aliados neste turno.', effect: async (g, c, t) => { g.units.filter(u => u.faction === c.faction && !u.isLeader).forEach(u => { u.furyAtk = (u.furyAtk || 0) + 8; showPopup("+8 ATK", u, '#e74c3c'); }); return true; } },
    { id: 'sl_light_beam', name: 'Raio de Luz', icon: null, level: 2, tags: ['CELESTIAL'], type: 'def', range: 0, cost: { CELESTIAL: 2 }, desc: 'Remove debuffs de aliados próximos e cura 10 HP.', effect: async (g, c, t) => { Hex.getNeighbors(c.q, c.r).forEach(n => { let u = g.getUnitAt(n.q, n.r); if (u && u.faction === c.faction) { u.status = null; let h = Math.min(u.maxHp - u.hp, 10); u.hp += h; showPopup(`+${h}`, u, '#fffbc2'); } }); return true; } },
    { id: 'sl_sandstorm', name: 'Tempestade de Areia', icon: null, level: 2, tags: ['SAND'], type: 'atk', range: 99, cost: { SAND: 2 }, desc: 'Reduz MP de todos os inimigos em 2.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.mp = Math.max(0, u.mp - 2); showPopup("-2 MP", u, '#f1c40f'); }); return true; } },
    { id: 'sl_inferno', name: 'Inferno', icon: null, level: 3, tags: ['FIRE'], type: 'atk', range: 99, cost: { FIRE: 3 }, desc: 'Causa 12 de dano a TODOS os inimigos.', effect: async (g, c, t) => { let enemies = g.units.filter(u => u.faction !== c.faction); enemies.forEach(u => { u.hp -= 12; showPopup("-12", u, '#e67e22'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_nature_shield', name: 'Escudo Natural', icon: null, level: 3, tags: ['SILVESTRE'], type: 'def', range: 0, cost: { SILVESTRE: 3 }, desc: 'Cura 30 HP do Líder e remove todos debuffs.', effect: async (g, c, t) => { let h = Math.min(c.maxHp - c.hp, 30); c.hp += h; c.status = null; showPopup(`+${h}`, c, '#27ae60'); return true; } },
    { id: 'sl_blizzard', name: 'Nevasca', icon: null, level: 3, tags: ['ICE'], type: 'atk', range: 99, cost: { ICE: 3 }, targetTerrain: true, desc: 'Causa 10 de dano e Atrasa 2 MP.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.hp -= 10; u.mp = Math.max(0, u.mp - 2); showPopup("-10", u, '#00ffff'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_void_drain', name: 'Drenagem do Vazio', icon: null, level: 3, tags: ['UMBRAL'], type: 'atk', range: 3, cost: { UMBRAL: 3 }, desc: 'Drena 15 HP de um alvo.', effect: async (g, c, t) => { t.hp -= 15; c.hp = Math.min(c.maxHp, c.hp + 15); showPopup("-15", t, '#8e44ad'); showPopup("+15", c, '#8e44ad'); if (t.hp <= 0) g.handleDeath(t, c); g.checkWin(); return true; } },
    { id: 'sl_stone_rain', name: 'Chuva de Pedras', icon: null, level: 3, tags: ['ROCK', 'CARAPACE'], type: 'atk', range: 0, cost: { ROCK: 3 }, desc: 'Causa 8 de dano a inimigos adjacentes.', effect: async (g, c, t) => { let hit = false; Hex.getNeighbors(c.q, c.r).forEach(n => { let u = g.getUnitAt(n.q, n.r); if (u && u.faction !== c.faction) { u.hp -= 8; showPopup("-8", u, '#95a5a6'); hit = true; if (u.hp <= 0) g.handleDeath(u, c); } }); g.checkWin(); return true; } },
    { id: 'sl_mass_venom', name: 'Praga', icon: null, level: 3, tags: ['VENOM'], type: 'atk', range: 99, cost: { VENOM: 3 }, desc: 'Envenena TODOS os inimigos.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.status = 'poison'; showPopup("Praga", u, '#9b59b6'); }); return true; } },
    { id: 'sl_storm_wing', name: 'Tempestade Alada', icon: null, level: 3, tags: ['WING'], type: 'atk', range: 4, cost: { WING: 3 }, desc: 'Todas as unidades ALADAS atacam o alvo.', effect: async (g, c, t) => { let wings = g.units.filter(u => u.faction === c.faction && u.tags.includes('WING') && u.hp > 0); if (!wings.length) return false; for (let w of wings) { if (t.hp > 0) { t.hp -= w.atk; showPopup(`-${w.atk}`, t, '#ecf0f1'); if (t.hp <= 0) g.handleDeath(t, w); } } g.checkWin(); return true; } },
    { id: 'sl_meteor', name: 'Meteorito', icon: null, level: 4, tags: ['FIRE'], type: 'atk', range: 99, cost: { FIRE: 3, ROCK: 1 }, desc: 'Causa 30 de dano em área a todos os inimigos.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.hp -= 30; showPopup("-30", u, '#e67e22'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_resurrection', name: 'Ressurreição', icon: null, level: 4, tags: ['CELESTIAL', 'SILVESTRE'], type: 'def', range: 1, cost: { CELESTIAL: 2, SILVESTRE: 2 }, desc: 'Revive a última fera morta num espaço adjacente.', effect: async (g, c, t, cH) => { if (!g.lastDeadAlly) return false; if (g.getUnitAt(cH.q, cH.r)) return false; let d = g.lastDeadAlly; d.q = cH.q; d.r = cH.r; d.vq = cH.q; d.vr = cH.r; d.hp = Math.floor(d.maxHp * 0.5); d.hasAttacked = false; d.status = null; g.units.push(d); g.lastDeadAlly = null; showPopup("Revivido!", d, '#fffbc2'); return true; } },
    { id: 'sl_mind_control', name: 'Controle Mental', icon: null, level: 4, tags: ['MYSTIC'], type: 'atk', range: 3, cost: { MYSTIC: 3 }, desc: 'Converte um inimigo temporariamente por 2 turnos.', effect: async (g, c, t) => { if (t.isBoss) return false; t._origFaction = t.faction; t.faction = 1; t._mcDuration = 2; t.mp = t.maxMp; t.hasAttacked = false; t.status = null; showPopup("Controlado!", t, '#9b59b6'); return true; } },
    { id: 'sl_tidal_wave', name: 'Maré Gigante', icon: null, level: 4, tags: ['ABYSSAL'], type: 'atk', range: 99, cost: { ABYSSAL: 3 }, desc: 'Causa 20 de dano a todos os inimigos e empurra.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.hp -= 20; u.mp = Math.max(0, u.mp - 3); showPopup("-20", u, '#3498db'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_apocalypse', name: 'Apocalipse', icon: null, level: 5, tags: ['FIRE'], type: 'atk', range: 99, cost: { FIRE: 4, PRIMAL: 1 }, desc: 'Causa 40 de dano verdadeiro a todos.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.hp -= 40; showPopup("-40", u, '#e74c3c'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_phoenix_rebirth', name: 'Renascimento Fênix', icon: null, level: 5, tags: ['CELESTIAL', 'FIRE'], type: 'def', range: 99, cost: { CELESTIAL: 3, FIRE: 2 }, desc: 'Cura TODOS os aliados para HP Máx.', effect: async (g, c, t) => { g.units.filter(u => u.faction === c.faction).forEach(u => { u.hp = u.maxHp; u.status = null; showPopup("PLENO", u, '#fffbc2'); }); return true; } },
    { id: 'sl_world_freeze', name: 'Congelamento Mundial', icon: null, level: 5, tags: ['ICE'], type: 'atk', range: 99, cost: { ICE: 4 }, desc: 'Atordoa TODOS os inimigos por 1 turno e causa 15 dano.', effect: async (g, c, t) => { g.units.filter(u => u.faction !== c.faction).forEach(u => { u.status = 'stun'; u.hp -= 15; showPopup("CONGELADO", u, '#00ffff'); if (u.hp <= 0) g.handleDeath(u, c); }); g.checkWin(); return true; } },
    { id: 'sl_soul_harvest', name: 'Colheita de Almas', icon: null, level: 5, tags: ['UMBRAL', 'VENOM'], type: 'atk', range: 99, cost: { UMBRAL: 3, VENOM: 2 }, desc: 'Drena 25% do HP atual de TODOS inimigos.', effect: async (g, c, t) => { let total = 0; g.units.filter(u => u.faction !== c.faction && u.hp > 0).forEach(u => { let d = Math.floor(u.hp * 0.25); u.hp -= d; total += d; showPopup(`-${d}`, u, '#8e44ad'); if (u.hp <= 0) g.handleDeath(u, c); }); c.hp = Math.min(c.maxHp, c.hp + total); showPopup(`+${total}`, c, '#8e44ad'); g.checkWin(); return true; } },
    {
        id: 'sl_marca_cacador', name: 'Marca do Caçador', icon: null,
        desc: 'Marca a presa. O alvo recebe o DOBRO de dano de aliados com a tag STALKER!',
        level: 1, type: 'atk', range: 4, tags: ['STALKER', 'PRIMAL'], cost: { 'STALKER': 1 },
        effect: async (game, caster, target) => {
            if (target) {
                target.status = 'marked';
                if (typeof showPopup === 'function') showPopup("Marcado!", target, '#e74c3c');
            }
            return true;
        }
    },
    {
        id: 'sl_escavar', name: 'Escavar', icon: null,
        desc: 'Cava um buraco e fica oculto. No próximo turno, clique num local para emergir e atacar!',
        level: 1, type: 'def', range: 0, tags: ['ROCK', 'PRIMAL'], cost: { 'ROCK': 0 },
        effect: async (game, caster) => {
            caster.status = 'digging';
            caster.isHidden = true;
            caster.filter = caster.faction === 1 ? 'opacity(0.5) grayscale(100%)' : 'opacity(0)';

            // TRAVA DE TURNO: Grava em qual rodada ele começou a cavar
            caster._digTurn = game.turnCount;

            // Força a finalização do turno da unidade (ele não pode andar debaixo da terra no mesmo turno)
            caster.hasAttacked = true;
            caster.mp = 0;

            if (typeof showPopup === 'function') showPopup("Escavou!", caster, '#7f8c8d');
            return true;
        }
    },

    //SPELLS DE TERRENO
    {
        id: 'sl_combustao', name: 'Incendiar', icon: null,
        desc: 'Causa 15 de dano. Incendeia florestas ou derrete o gelo do alvo.',
        level: 1, type: 'atk', range: 3, tags: ['FIRE'], cost: { 'FIRE': 1 }, targetTerrain: true,
        effect: async (game, caster, target, targetHex) => {
            if (target) { target.hp -= 5; if (window.battleFX) battleFX.burst(target, '#e74c3c'); if (typeof showPopup === 'function') showPopup("-5", target, '#e74c3c'); if (target.hp <= 0) game.handleDeath(target, caster); }
            return true;
        }
    },
    {
        id: 'sl_zero_absoluto', name: 'Congelar', icon: null,
        desc: 'Causa 15 de dano. Congela a água sob o alvo, espalhando para águas adjacentes.',
        level: 1, type: 'atk', range: 3, tags: ['ICE'], cost: { 'ICE': 1 }, targetTerrain: true,
        effect: async (game, caster, target, targetHex) => {
            if (target) { target.hp -= 5; if (window.battleFX) battleFX.burst(target, '#00ffff'); if (typeof showPopup === 'function') showPopup("-5", target, '#00ffff'); if (target.hp <= 0) game.handleDeath(target, caster); }
            return true;
        }
    },
    {
        id: 'sl_curto_circuito', name: 'Curto-Circuito', icon: null,
        desc: 'Causa 15 de dano. Se atingir a água, espalha eletricidade.',
        level: 1, type: 'atk', range: 3, tags: ['ELECTRIC'], cost: { 'ELECTRIC': 1 }, targetTerrain: true,
        effect: async (game, caster, target, targetHex) => {
            if (target) { target.hp -= 5; if (window.battleFX) battleFX.burst(target, '#f1c40f'); if (typeof showPopup === 'function') showPopup("-5", target, '#f1c40f'); if (target.hp <= 0) game.handleDeath(target, caster); }
            return true;
        }
    },
    //Spells de Líder
    { id: 'sl_mordida_vamp', name: 'Mordida Vampírica', icon: null, cost: { 'UMBRAL': 3 }, level: 1, type: 'atk', range: 1, tags: ['UMBRAL'], desc: 'Causa dano e cura o Lord Vampiro.', effect: async (game, caster, target) => { if (!target) return false; let dmg = SP('sl_mordida_vamp', 18); target.hp -= dmg; caster.hp = Math.min(caster.maxHp, caster.hp + Math.floor(dmg * 0.6)); if (window.battleFX) battleFX.burst(target, '#8e44ad'); showPopup(`-${dmg} HP`, target, '#fff'); showPopup(`+${Math.floor(dmg * 0.6)} HP`, caster, '#2ecc71'); if (target.hp <= 0) game.handleDeath(target, caster); return true; } },
    { id: 'sl_bencao_paladina', name: 'Bênção Divina', icon: null, cost: { 'CELESTIAL': 4 }, level: 1, type: 'def', range: 2, tags: ['CELESTIAL'], desc: 'Cura um aliado em 40 HP e remove debuffs.', effect: async (game, caster, target) => { if (!target || target.faction !== 1) return false; target.hp = Math.min(target.maxHp, target.hp + 40); target.status = null; showPopup("+40 HP", target, '#f1c40f'); return true; } },
    { id: 'sl_bombardeio', name: 'Bombardeio Naval', icon: null, cost: { 'ABYSSAL': 4 }, level: 1, type: 'atk', range: 3, tags: ['ABYSSAL'], desc: 'Causa dano massivo a um inimigo distante.', effect: async (game, caster, target) => { if (!target) return false; let dmg = SP('sl_bombardeio', 22); target.hp -= dmg; if (window.battleFX) battleFX.aoeBurst(target, '#3498db'); showPopup(`-${dmg}`, target, '#e74c3c'); if (target.hp <= 0) game.handleDeath(target, caster); return true; } },
    { id: 'sl_tiro_preciso', name: 'Tiro Preciso', icon: null, cost: { 'STALKER': 3 }, level: 1, type: 'atk', range: 4, tags: ['STALKER'], desc: 'Causa dano perfurante de longa distância.', effect: async (game, caster, target) => { if (!target) return false; let dmg = SP('sl_tiro_preciso', 26); target.hp -= dmg; if (window.battleFX) battleFX.burst(target, '#d35400'); showPopup(`-${dmg}`, target, '#e74c3c'); if (target.hp <= 0) game.handleDeath(target, caster); return true; } },
    { id: 'sl_bola_fogo', name: 'Bola de Fogo', icon: null, cost: { 'FIRE': 3 }, level: 1, type: 'atk', range: 2, tags: ['FIRE'], targetTerrain: true, desc: 'Causa dano e queima o inimigo.', effect: async (game, caster, target) => { if (!target) return false; let dmg = SP('sl_bola_fogo', 22); target.hp -= dmg; target.status = 'burn'; if (window.battleFX) battleFX.aoeBurst(target, '#e67e22'); showPopup(`-${dmg}`, target, '#e67e22'); if (target.hp <= 0) game.handleDeath(target, caster); return true; } },
    { id: 'sl_grito_orc', name: 'Grito de Guerra', icon: null, cost: { 'PRIMAL': 4 }, level: 1, type: 'def', range: 0, tags: ['PRIMAL'], desc: 'Concede Ação Extra para o Chefe Orc.', effect: async (game, caster) => { caster.hasAttacked = false; caster.mp = caster.maxMp; showPopup("Ação Extra!", caster, '#e74c3c'); return true; } },
    { id: 'sl_erguer_esq', name: 'Erguer Esqueleto', icon: null, cost: { 'UMBRAL': 4 }, level: 1, type: 'def', range: 1, tags: ['UMBRAL'], desc: 'Invoca um Esqueleto para lutar por você.', effect: async (game, caster, target, targetHex) => { if (target) return false; let d = new Unit({ q: targetHex.q, r: targetHex.r, faction: 1, name: "Esqueleto", emoji: "💀", hp: 25, maxHp: 25, mp: 3, maxMp: 3, atk: 8, range: 1, abilities: [], tags: ['UMBRAL', 'MYSTIC'], isNew: false }); game.units.push(d); showPopup("Erguido!", d, '#8e44ad'); return true; } },
    { id: 'sl_explosao_arcana', name: 'Explosão Arcana', icon: null, cost: { 'MYSTIC': 5 }, level: 1, type: 'atk', range: 2, tags: ['MYSTIC'], desc: 'Dano mágico alto no alvo.', effect: async (game, caster, target) => { if (!target) return false; let dmg = SP('sl_explosao_arcana', 30); target.hp -= dmg; if (window.battleFX) battleFX.aoeBurst(target, '#9b59b6'); showPopup(`-${dmg}`, target, '#9b59b6'); if (target.hp <= 0) game.handleDeath(target, caster); return true; } },
    { id: 'sl_forma_urso', name: 'Postura do Urso', icon: null, cost: {}, level: 1, type: 'def', range: 0, tags: ['PRIMAL'], desc: 'Gratuito. Alterna para Urso: Alcance 1, mais HP e ataque e mais lento.', effect: async (game, caster) => { if (caster.emoji === '🐻') return false; if (caster.emoji === '🦅') { caster.maxHp -= 20; caster.hp = Math.min(caster.maxHp, caster.hp); caster.abilities = caster.abilities.filter(a => a !== 'pierce', 'flying'); } caster.emoji = '🐻'; caster.range = 1; caster.maxMp = Math.max(1, caster.maxMp - 1); caster.mp = Math.max(0, caster.mp - 1); caster.atk += 10; showPopup("Forma Urso!", caster, '#f39c12'); return true; } },
    { id: 'sl_forma_falcao', name: 'Postura do Falcão', icon: null, cost: {}, level: 1, type: 'def', range: 0, tags: ['PRIMAL'], desc: 'Gratuito. Alterna para Falcão: Perde o ataque do Urso, ganha 3 de Alcance, ataques Perfurantes e voar.', effect: async (game, caster) => { if (caster.emoji === '🦅') return false; if (caster.emoji === '🐻') { caster.maxHp -= 20; caster.hp = Math.min(caster.maxHp, caster.hp); caster.maxMp += 2; caster.mp += 2; caster.atk = Math.max(1, caster.atk - 5); } caster.emoji = '🦅'; caster.range = 3; if (!caster.abilities.includes('pierce', 'flying')) caster.abilities.push('pierce', 'flying'); showPopup("Forma Falcão!", caster, '#3498db'); return true; } },
    { id: 'sl_forma_dragao', name: 'Postura do Dragao', icon: null, cost: { 'PRIMAL': 10, 'SILVESTRE': 7 }, level: 5, type: 'def', range: 0, tags: ['PRIMAL'], desc: 'Transformação Suprema! +Ataque e HP, Voo e Dano em Área.', effect: async (game, caster) => { caster.emoji = '🐉'; caster.name = "Dragão Supremo"; caster.maxHp += 50; caster.hp += 50; caster.atk += 30; caster.maxMp += 1; caster.mp += 1; if (!caster.abilities.includes('flying')) caster.abilities.push('flying'); if (!caster.abilities.includes('corte_amplo')) caster.abilities.push('corte_amplo'); if (typeof showPopup === 'function') showPopup("DRAGÃO DESPERTO!", caster, '#c0392b'); return true; } },
    { id: 'sl_execucao', name: 'Execução', icon: null, cost: { 'STALKER': 2 }, level: 1, type: 'atk', range: 1, tags: ['STALKER'], desc: 'Ataque fatal. Se o alvo morrer, você recupera seu turno e movimento.', effect: async (game, caster, target) => { if (!target) return false; caster._isExecuting = true; await game.executeCombat(caster, target); caster._isExecuting = false; return true; } },
    { id: 'sl_evocar_dragao', name: 'Evocar Dragão Ígneo', icon: null, cost: { 'MYSTIC': 8, 'FIRE': 8 }, level: 2, type: 'def', range: 1, tags: ['MYSTIC'], desc: 'Invoca um Dragão no campo que dura até o fim da batalha.', effect: async (game, caster, target, targetHex) => { if (target) return false; let d = new Unit({ q: targetHex.q, r: targetHex.r, faction: 1, name: "Dragão Evocado", baseName: "Dragão Evocado", emoji: "🐉", sprite: 'img/sprites/Novos 8bits/boss/earth-dragon.png', filter: 'brightness(115%) sepia(50%) hue-rotate(-35deg) saturate(260%)', hp: 60, maxHp: 60, mp: 4, maxMp: 4, atk: 18, range: 2, abilities: ['burn'], tags: ['FIRE'], isNew: false }); game.units.push(d); showPopup("Invocado!", d, '#e74c3c'); return true; } },
    { id: 'sl_evocar_lobo', name: 'Evocar Lobo de Mana', icon: null, cost: { 'MYSTIC': 4 }, level: 1, type: 'def', range: 1, tags: ['MYSTIC'], desc: 'Invoca um Lobo espiritual (Fera) para lutar ao seu lado.', effect: async (game, caster, target, targetHex) => { if (target) return false; let d = new Unit({ q: targetHex.q, r: targetHex.r, faction: 1, name: "Lobo de Mana", baseName: "Lobo de Mana", emoji: "🐺", sprite: 'img/units/lobo.png', filter: 'saturate(280%) hue-rotate(200deg) brightness(110%) drop-shadow(0 0 4px rgba(155,89,182,.6))', hp: 35, maxHp: 35, mp: 4, maxMp: 4, atk: 12, range: 1, abilities: ['dodge'], tags: ['MYSTIC'], isNew: false }); game.units.push(d); showPopup("Invocado!", d, '#9b59b6'); return true; } },
    { id: 'sl_evocar_golem', name: 'Evocar Golem de Pedra', icon: null, cost: { 'MYSTIC': 2, 'ROCK': 2 }, level: 1, type: 'def', range: 1, tags: ['MYSTIC'], desc: 'Invoca um Golem resistente de Pedra.', effect: async (game, caster, target, targetHex) => { if (target) return false; let d = new Unit({ q: targetHex.q, r: targetHex.r, faction: 1, name: "Golem de Pedra", baseName: "Golem de Pedra", emoji: "🪨", sprite: 'img/sprites/golem.png', hp: 80, maxHp: 80, mp: 2, maxMp: 2, atk: 10, range: 1, abilities: ['carapace'], tags: ['ROCK'], isNew: false }); game.units.push(d); showPopup("Invocado!", d, '#95a5a6'); return true; } },
    { id: 'sl_cancao_sereia', name: 'Canção da Sereia', icon: null, cost: { 'ABYSSAL': 5 }, level: 2, type: 'atk', range: 3, tags: ['ABYSSAL'], desc: 'Atrai o inimigo 1 casa para perto e aplica Encantar (Atordoado).', effect: async (game, caster, target) => { if (!target) return false; target.status = 'stun'; let path = Hex.getNeighbors(target.q, target.r).sort((a, b) => Hex.distance(a, caster) - Hex.distance(b, caster)); for (let h of path) { if (game.map.has(`${h.q},${h.r}`) && !game.getUnitAt(h.q, h.r)) { await game.moveUnit(target, h.q, h.r); break; } } showPopup("Encantado!", target, '#ff69b4'); return true; } },
    { id: 'sl_turno_extra', name: 'Pó de Fada', icon: null, cost: { 'MYSTIC': 5 }, level: 2, type: 'def', range: 2, tags: ['SILVESTRE'], desc: 'Zera o cooldown de um aliado, permitindo que ele ande e ataque novamente.', effect: async (game, caster, target) => { if (!target || target === caster || target.faction !== 1) return false; target.hasAttacked = false; target.mp = target.maxMp; showPopup("Turno Extra!", target, '#f1c40f'); return true; } },
    { id: 'sl_caldeirao', name: 'Caldeirão Sombrio', icon: null, cost: { 'UMBRAL': 2 }, level: 2, type: 'def', range: 1, tags: ['VENOM'], desc: 'Sacrifica um aliado adjacente para curar todo o exército em 30 HP.', effect: async (game, caster, target) => { if (!target || target.faction !== 1 || target.isLeader) return false; game.handleDeath(target, caster); game.units.filter(u => u.faction === 1).forEach(u => { u.hp = Math.min(u.maxHp, u.hp + 30); showPopup("+30 HP", u, '#2ecc71'); }); return true; } },
    { id: 'sl_barreira_gelo', name: 'Barreira de Gelo', icon: null, cost: { 'ICE': 2 }, level: 1, type: 'def', range: 0, tags: ['ICE'], desc: 'Cria uma armadura gélida: ganha escudo imediato e cura 15 HP.', effect: async (game, caster) => { caster.status = 'shielded'; caster.hp = Math.min(caster.maxHp, caster.hp + 15); showPopup("Barreira Ativa!", caster, '#00ffff'); return true; } },
    { id: 'sl_vendaval', name: 'Vendaval Rasante', icon: null, cost: { 'WING': 3 }, level: 1, type: 'atk', range: 2, tags: ['WING'], desc: 'Causa dano e o caster recupera movimento (Hit & Run).', effect: async (game, caster, target) => { if (!target) return false; let dmg = SP('sl_vendaval', 16); target.hp -= dmg; caster.hasAttacked = false; caster.mp = caster.maxMp; if (window.battleFX) battleFX.burst(target, '#ecf0f1'); showPopup(`-${dmg}`, target, '#aaa'); showPopup("Vento a Favor!", caster, '#f1c40f'); if (target.hp <= 0) game.handleDeath(target, caster); return true; } },
    { id: 'sl_furia_tempestade', name: 'Fúria da Tempestade', icon: null, desc: 'Lança um raio colossal. Inimigos adjacentes ao alvo também sofrem dano e ficam Atordoados!', level: 1, type: 'atk', targetTerrain: true, range: 3, tags: ['ELECTRIC'], cost: { 'ELECTRIC': 5 }, effect: async (game, caster, target, targetHex) => { let dmg = SP('sl_furia_tempestade', 22); target.hp -= dmg; if (window.battleFX) battleFX.aoeBurst(target, '#f1c40f'); if (typeof showPopup === 'function') showPopup(`-${dmg}`, target, '#f1c40f'); if (target.hp <= 0) game.handleDeath(target, caster); let neighbors = Hex.getNeighbors(target.q, target.r); for (let n of neighbors) { let u = game.getUnitAt(n.q, n.r); if (u && u.faction !== caster.faction && u !== target && u.hp > 0) { u.hp -= dmg; u.status = 'stun'; if (window.battleFX) battleFX.burst(u, '#f1c40f'); if (typeof showPopup === 'function') showPopup("Zzz", u, '#f1c40f'); if (u.hp <= 0) game.handleDeath(u, caster); } } return true; } },
    {
        id: 'sl_miasma_curativo', name: 'Miasma Alquímico', icon: null, desc: 'Nuvem tóxica em área 1. Inimigos recebem 18 de dano. Aliados com a tag POISON recuperam 25 HP.', level: 1, type: 'atk', range: 3, tags: ['VENOM'], cost: { 'VENOM': 5 }, targetTerrain: true, effect: async (game, caster, target, targetHex) => {
            let affectedHexes = [targetHex, ...Hex.getNeighbors(targetHex.q, targetHex.r).map(n => game.map.get(`${n.q},${n.r}`))].filter(Boolean); for (let h of affectedHexes) {
                let u = game.getUnitAt(h.q, h.r); if (u && u.hp > 0) {
                    if (u.faction === caster.faction) { if (u.tags && u.tags.includes('POISON')) { u.hp = Math.min(u.maxHp, u.hp + 30); if (typeof showPopup === 'function') showPopup("+30", u, '#2ecc71'); } } else {
                        // Se for inimigo, dano neles!
                        u.hp -= 20;
                        if (typeof showPopup === 'function') showPopup("-20", u, '#9b59b6');
                        if (u.hp <= 0) game.handleDeath(u, caster);
                    }
                }
            }
            return true;
        }
    }
];


const LEADER_GRIMOIRE_TAGS = {
    'mage': ['MYSTIC'],
    'orc': ['PRIMAL'],
    'necro': ['UMBRAL'],
    'paladin': ['CELESTIAL', 'CARAPACE'],
    'ranger': ['SILVESTRE', 'STALKER'],
    'pyro': ['FIRE'],
    'admiral': ['ABYSSAL'],
    'vampire': ['UMBRAL', 'STALKER'],
    'L_CENTAUR': ['MYSTIC', 'SILVESTRE'],
    'L_ANUBIS': ['UMBRAL', 'SAND'],
    'L_SHAPESHIFTER': ['PRIMAL', 'SILVESTRE'],
    'L_EXECUTIONER': ['STALKER'],
    'L_SUMMONER': ['MYSTIC'],
    'L_GENIE': ['MYSTIC', 'SAND'],
    'L_TROLL': ['PRIMAL', 'SILVESTRE'],
    'L_SIREN': ['ABYSSAL', 'MYSTIC'],
    'L_FAIRY': ['MYSTIC', 'SILVESTRE'],
    'L_WITCH': ['UMBRAL', 'VENOM'],
    'L_BARBARIAN': ['PRIMAL', 'ICE'],
    'L_TREX': ['PRIMAL', 'ROCK', 'STALKER'],
    'L_ICE_QUEEN': ['ICE'],
    'L_HARPY': ['WING', 'STALKER'],
    'ld_dragao_galatico': ['FIRE', 'CELESTIAL'],
    'ld_gargula': ['ROCK', 'WING'],
    'ld_golem_gelo': ['ICE', 'ROCK'],
    'ld_porco_eletrico': ['ELECTRIC', 'CARAPACE'],
    'ld_escaravelho': ['SAND', 'VENOM'],
    'ld_doutor_praga': ['VENOM']
};

const LEADERS = [
    { id: 'mage', name: 'Arquimago', loreFaction: 'ORDEM', emoji: '🧙🏻‍♂️', hp: 60, atk: 12, mp: 4, range: 2, limit: 3, knownSpells: ['sl_arcane_dart'], desc: 'Consegue utilizar duas magias por turno.', tags: ['MYSTIC'], sprite: 'img/sprites/Novos Aquarela/mage.png' },
    { id: 'orc', name: 'Chefe Orc', loreFaction: 'PRIMORDIAL', emoji: '👹', hp: 80, atk: 15, mp: 5, range: 1, limit: 6, abilities: ['leadership'], knownSpells: ['sl_savage_cry'], desc: 'Líder de Horda (+10% ATK por aliado).', tags: ['PRIMAL'], sprite: 'img/sprites/Novos Aquarela/orclord.png' , evolutionLevel: 2},
    { id: 'necro', name: 'Necromante', loreFaction: 'SOMBRAS', emoji: '💀', hp: 60, atk: 12, mp: 4, range: 2, limit: 6, knownSpells: ['sl_dark_touch'], desc: 'Exército Morto (Domina como Umbral ao matar).', tags: ['UMBRAL'], sprite: 'img/sprites/Novos Aquarela/necromante.png' , evolutionLevel: 2},
    { id: 'paladin', name: 'Paladina', loreFaction: 'ORDEM', emoji: '🛡️', hp: 85, atk: 10, mp: 4, range: 1, limit: 3, abilities: ['leadership'], knownSpells: ['sl_heal', 'sl_guiding_light'], desc: 'Unidades compradas ganham Celestial. Aliados até 2 hexes curam 2 HP/turno.', tags: ['CELESTIAL', 'CARAPACE'], sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-15.png' },
    { id: 'ranger', name: 'Arqueira', loreFaction: 'SILVESTRE', emoji: '🏹', hp: 65, atk: 14, mp: 5, range: 3, limit: 3, abilities: ['camouflage'], knownSpells: ['sl_gust', 'sl_heal'], desc: 'Alcance longo. Doma Silvestres facilmente. Aliados adjacentes +1 Alcance.', tags: ['SILVESTRE', 'STALKER'], fav: ['FOREST'], sprite: 'img/sprites/Novos Aquarela/forestelf-archer.png' },
    { id: 'pyro', name: 'Piromante', loreFaction: 'FORASTEIROS', emoji: '🔥', hp: 55, atk: 16, mp: 4, range: 2, limit: 3, knownSpells: ['sl_ember', 'sl_bola_fogo'], desc: 'Feras compradas e domadas vêm com queimadura e ganham a tag Ígnea.', tags: ['FIRE'], abilities: ['burn'], sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-2.png' },
    { id: 'admiral', name: 'Almirante', loreFaction: 'ABISSAL', emoji: '🏴‍☠️', hp: 65, atk: 13, mp: 5, range: 1, limit: 3, knownSpells: ['sl_tidal', 'sl_dark_touch'], desc: 'Custo de movimento na Água é livre (1). Encontra e doma mais feras Abissais.', tags: ['ABYSSAL'], fav: ['WATER'], sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (6).png' },
    { id: 'vampire', name: 'Lord Vampiro', loreFaction: 'SOMBRAS', emoji: '🧛🏻‍♂️', hp: 65, atk: 16, mp: 6, range: 1, limit: 5, knownSpells: ['sl_mordida_vamp', 'sl_dark_touch'], desc: 'Roubo de vida. Doma feras abatidas como Rastreadores.', tags: ['UMBRAL', 'STALKER'], abilities: ['lifesteal'], sprite: 'img/sprites/Novos Aquarela/forma-base--diminua-o-overdesign-e-remova-as-asas.png' },
    { id: 'L_CENTAUR', name: 'Centauro Espectral', scale: 1.2, loreFaction: 'SILVESTRE', emoji: '🏇', hp: 70, maxHp: 70, mp: 6, maxMp: 6, limit: 3, atk: 12, range: 1, tags: ['MYSTIC', 'SILVESTRE'], fav: ['PLAINS'], knownSpells: ['sl_arcane_dart', 'sl_heal'], desc: 'Ganha +10% de ATK Base por cada hexágono percorrido antes de atacar no turno.', sprite: 'img/sprites/Novos 8bits/leaders/mystic-centaur.png' },
    { id: 'L_ANUBIS', name: 'Anubis', loreFaction: 'DESERTO', emoji: '🐕‍🦺', hp: 80, maxHp: 80, mp: 3, maxMp: 3, atk: 16, range: 1, limit: 3, tags: ['UMBRAL', 'SAND'], fav: ['DESERT'], knownSpells: ['sl_dark_touch', 'sl_sand_throw'], desc: 'Sempre que elimina um inimigo, ganha +1 ATK permanentemente (Acumula na run).', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-6.png' },
    { id: 'L_SHAPESHIFTER', name: 'Metamorfo', loreFaction: 'SILVESTRE', emoji: '🕵️‍♂️', hp: 85, maxHp: 85, mp: 4, maxMp: 4, atk: 12, limit: 3, range: 1, tags: ['PRIMAL', 'SILVESTRE'], fav: ['FOREST'], knownSpells: ['sl_savage_cry', 'sl_heal'], desc: 'Alterna posturas sem custo. Urso (+Def, Alc:1) ou Falcão (Perfurante, Alc:3).', sprite: 'img/sprites/Novos 8bits/units/satiro.png' },
    { id: 'L_EXECUTIONER', name: 'Carrasco', loreFaction: 'SOMBRAS', emoji: '🪓', hp: 90, maxHp: 90, mp: 3, maxMp: 3, atk: 14, limit: 3, range: 1, tags: ['STALKER'], fav: ['MOUNTAIN'], desc: 'Possui o ataque especial Execução. Se matar o alvo, recupera a ação e o movimento.', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas--dark-fantasy--ultra-armored--shock-trooper--no-background--realist-.png' },
    { id: 'L_SUMMONER', name: 'Invocador', loreFaction: 'ORDEM', emoji: '👨‍🎨', hp: 60, maxHp: 60, mp: 3, maxMp: 3, atk: 8, limit: 3, range: 2, tags: ['MYSTIC'], knownSpells: ['sl_evocar_lobo', 'sl_arcane_dart'], desc: 'Mestre dos tokens. Evoca criaturas direto no tabuleiro usando mana.', sprite: 'img/lideres/invocador.png' },
    { id: 'L_GENIE', name: 'Gênia', loreFaction: 'FORASTEIROS', emoji: '🧞‍♀️', hp: 75, maxHp: 75, mp: 5, maxMp: 4, atk: 12, limit: 3, range: 2, tags: ['MYSTIC', 'SAND'], fav: ['DESERT'], knownSpells: ['sl_arcane_dart', 'sl_sand_throw'], desc: '"Três Desejos": Ouro, Recursos ou Item Épico por fase.', sprite: 'img/sprites/aparicao_argentea.png' },
    { id: 'L_TROLL', name: 'Troll', loreFaction: 'SILVESTRE', emoji: '🧌', hp: 130, maxHp: 130, mp: 3, maxMp: 3, atk: 14, range: 1, limit: 3, tags: ['PRIMAL', 'SILVESTRE'], fav: ['MOUNTAIN', 'FOREST'], knownSpells: ['sl_savage_cry', 'sl_heal'], desc: 'O Tanque Absoluto. Recupera 15% do HP se passar o turno sem atacar em Montanhas/Florestas.', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-tudo--no-background--realist--1.png' },
    { id: 'L_SIREN', name: 'Sereia', loreFaction: 'ABISSAL', emoji: '🧜🏻‍♀️', hp: 70, maxHp: 70, mp: 3, maxMp: 3, atk: 10, range: 2, limit: 3, abilities: ['dive'], tags: ['ABYSSAL', 'MYSTIC'], fav: ['WATER'], knownSpells: ['sl_tidal', 'sl_arcane_dart'], desc: 'Usa a Canção da Sereia para puxar inimigos para perto e atordoá-los.', sprite: 'img/sprites/Novos Aquarela/forma-base--corrija-a-cauda-e-o-overdesign.png' },
    { id: 'L_FAIRY', name: 'Fada', loreFaction: 'SILVESTRE', emoji: '🧚🏻‍♀️', hp: 60, maxHp: 60, mp: 5, maxMp: 5, atk: 10, range: 2, limit: 3, tags: ['MYSTIC', 'SILVESTRE'], fav: ['FOREST'], knownSpells: ['sl_heal', 'sl_arcane_dart'], desc: 'Maga de Suporte. Suas magias curam aliados em área ou concedem turnos extras.', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas--elvish-fairy--no-background--realist-.png' },
    { id: 'L_WITCH', name: 'Bruxa', loreFaction: 'SOMBRAS', emoji: '🧙🏼‍♀️', hp: 65, maxHp: 65, mp: 4, maxMp: 4, atk: 12, range: 2, limit: 3, tags: ['VENOM', 'UMBRAL'], fav: ['FOREST'], knownSpells: ['sl_venom_spit', 'sl_dark_touch'], desc: 'Alquimista. Sacrifica aliado com Caldeirão para curar a equipe.', sprite: 'img/sprites/Novos Aquarela/witch.png' , evolutionLevel: 2},
    { id: 'L_BARBARIAN', name: 'Rei Bárbaro', loreFaction: 'ORDEM', emoji: '🤴', hp: 80, maxHp: 80, mp: 4, maxMp: 4, atk: 12, limit: 3, range: 1, tags: ['PRIMAL', 'ICE'], fav: ['SNOW'], knownSpells: ['sl_savage_cry', 'sl_ice_shard'], desc: 'Fúria Imortal: Quanto mais HP perder, mais forte ele fica.', sprite: 'img/sprites/Novos Aquarela/strangeking-day.png' },
    { id: 'L_TREX', name: 'T-Rex', loreFaction: 'PRIMORDIAL', scale: 2, emoji: '🦖', hp: 150, maxHp: 150, mp: 3, maxMp: 2, atk: 25, range: 1, limit: 3, tags: ['PRIMAL', 'ROCK', 'STALKER'], fav: ['DIRT'], knownSpells: ['sl_savage_cry', 'sl_rock_wall'], desc: 'Kaiju. Bate em todos à frente. A cada passo, esmaga florestas e vilas, tornando-as planícies.', sprite: 'img/sprites/Novos Aquarela/rockrex.png' },
    { id: 'L_ICE_QUEEN', name: 'Rainha do Gelo', loreFaction: 'ORDEM', emoji: '👸🏼', hp: 75, maxHp: 75, mp: 3, maxMp: 3, atk: 12, limit: 3, range: 2, tags: ['ICE'], fav: ['SNOW'], filter: 'hue-rotate(180deg)', abilities: ['frost_armor', 'freeze'], knownSpells: ['sl_ice_shard', 'sl_barreira_gelo'], desc: 'Magia glacial. Inimigos que a atacam corpo-a-corpo sofrem Congelamento (Chilled) instantâneo.', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite (1).png' },
    { id: 'L_HARPY', name: 'Matriarca Harpia', loreFaction: 'PRIMORDIAL', emoji: '🦅', hp: 65, maxHp: 65, mp: 5, maxMp: 5, atk: 14, limit: 3, range: 1, tags: ['WING', 'PRIMAL'], fav: ['MOUNTAIN'], filter: 'saturate(150%)', abilities: ['flying', 'dodge'], knownSpells: ['sl_gust', 'sl_savage_cry'], desc: 'Senhora dos ventos. Ignora terrenos pesados e tem esquiva alta.', sprite: 'img/sprites/Novos 8bits/leaders/harpia.png' , evolutionLevel: 2},
    { id: 'shaman', name: 'Xamã da Tempestade', loreFaction: 'TEMPESTADE', scale: 1.4, emoji: '🧙‍♂️', desc: 'Mestre dos raios. Seus feitiços ricocheteiam e causam caos nas fileiras inimigas.', limit: 3, hp: 75, mp: 4, atk: 12, range: 2, limit: 6, tags: ['ELECTRIC', 'MYSTIC'], fav: ['MOUNTAIN'], filter: 'hue-rotate(45deg) saturate(200%)', knownSpells: ['sl_furia_tempestade', 'sl_arcane_dart'], sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega - 2026-12-03T233941.748.png' },
    { id: 'ld_dragao_galatico', name: 'Dragão Galático', loreFaction: 'FORASTEIROS', emoji: '🌌', maxHp: 180, hp: 180, mp: 5, maxMp: 5, atk: 45, range: 1, limit: 3, scale: 1.5, fav: 'MOUNTAIN', tags: ['CELESTIAL', 'FIRE'], abilities: ['flying'], knownSpells: ['sl_guiding_light', 'sl_ember'], sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--2.png', desc: 'Uma entidade cósmica. Sobrevoa os perigos e incendeia o campo.', },
    { id: 'ld_gargula', name: 'Gárgula Anciã', loreFaction: 'PRIMORDIAL', emoji: '🗿', maxHp: 200, hp: 200, mp: 3, maxMp: 3, atk: 35, range: 1, limit: 3, fav: 'MOUNTAIN', tags: ['ROCK', 'WING'], abilities: ['flying', 'counter'], knownSpells: ['sl_rock_wall', 'sl_gust'], desc: 'Estátua viva de altíssima defesa. Voa e pune quem a ataca de perto.', sprite: 'img/sprites/Novos 8bits/leaders/gargula.png' , evolutionLevel: 2},
    { id: 'ld_golem_gelo', name: 'Golem de Gelo', loreFaction: 'ORDEM', emoji: '🧊', maxHp: 250, hp: 250, mp: 3, maxMp: 3, atk: 30, range: 1, limit: 3, fav: 'SNOW', tags: ['ROCK', 'ICE'], abilities: [], knownSpells: ['sl_rock_wall', 'sl_ice_shard'], desc: 'Um colosso glacial. Caminha devagar, mas congela os mares.', sprite: 'img/sprites/Novos 8bits/boss/ice-golem.png' },
    { id: 'ld_porco_eletrico', name: 'Porco-Espinho Elétrico', loreFaction: 'TEMPESTADE', emoji: '🦔', maxHp: 140, hp: 140, mp: 7, maxMp: 7, atk: 25, range: 1, limit: 3, tags: ['CARAPACE', 'ELECTRIC'], abilities: ['counter', 'eletric'], desc: 'Agulhas carregadas. Eletrocuta a água para criar armadilhas pelo mapa.', sprite: 'img/sprites/Novos 8bits/units/eletric-hedgehog.png' },
    { id: 'ld_escaravelho', name: 'Escaravelho das Pragas', loreFaction: 'DESERTO', emoji: '🪲', maxHp: 160, hp: 160, mp: 4, maxMp: 4, atk: 35, range: 1, limit: 3, scale: 1.2, tags: ['SAND', 'VENOM'], abilities: ['poison'], fav: 'DESERT', sprite: 'img/sprites/Novos 8bits/units/scorpion.png', desc: 'Emerge das areias espalhando toxinas mortais pelo campo.', },
    { id: 'ld_doutor_praga', name: 'Doutor da Praga', loreFaction: 'SOMBRAS', emoji: '🐦‍⬛', maxHp: 130, hp: 130, mp: 4, maxMp: 4, atk: 20, range: 2, limit: 3, tags: ['VENOM'], abilities: ['poison'], sprite: 'img/sprites/Novos Aquarela/plaguedoctor.png', desc: 'Mestre alquimista. Todas as feras aliadas compradas se tornam Venenosas.', knownSpells: ['sl_miasma_curativo', 'sl_venom_spit'] , evolutionLevel: 2},
    { id: 'ld_orixa', name: 'Orixá', loreFaction: 'DESERTO', emoji: '🔮', maxHp: 75, hp: 75, mp: 5, maxMp: 5, atk: 13, range: 2, limit: 3, tags: ['MYSTIC', 'SAND'], fav: ['DESERT'], abilities: ['crystal_skin'], knownSpells: ['sl_arcane_dart', 'sl_sand_throw'], sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--13.png', desc: 'Guardião das areias sagradas. Pele de Cristal o protege das intempéries do deserto.' },
    { id: 'ld_valquiria', name: 'Valquíria Gélida', loreFaction: 'ORDEM', emoji: '❄️', maxHp: 85, hp: 85, mp: 5, maxMp: 5, atk: 15, range: 1, limit: 3, tags: ['ICE', 'WING'], fav: ['SNOW'], abilities: ['flying', 'frost_armor'], knownSpells: ['sl_ice_shard', 'sl_gust'], sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (1).png', desc: 'Enviada dos céus do norte. Voa sobre o campo e congela quem ousa atacá-la.' },
    { id: 'ld_cthullu', name: 'Cthullu', loreFaction: 'ABISSAL', emoji: '🐙', maxHp: 110, hp: 110, mp: 4, maxMp: 4, atk: 18, range: 2, limit: 3, tags: ['ABYSSAL', 'UMBRAL'], fav: ['WATER'], abilities: ['bind', 'dive'], knownSpells: ['sl_tidal', 'sl_dark_touch'], sprite: 'img/sprites/Novos Aquarela/cthulhu.png', desc: 'O horror antigo desperta. Amarra os inimigos com tentáculos e se esconde nas profundezas.' },
    {"id": "ld_arcanjo", "name": "Arcanjo Celestial", "loreFaction": "ORDEM", "emoji": "👼", "hp": 75, "atk": 16, "mp": 5, "range": 2, "limit": 3, "abilities": ["flying", "electric"], "tags": ["CELESTIAL", "ELECTRIC"], "knownSpells": ["sl_guiding_light", "sl_furia_tempestade"], "sprite": "img/sprites/Novos Aquarela/archangel.png", "desc": "Guerreiro sagrado dos céus. Voa sobre os perigos e alveja inimigos com raios sagrados."},
    {"id": "ld_darkelf_prince", "name": "Príncipe Elfo Sombrio", "loreFaction": "SOMBRAS", "emoji": "🧝", "hp": 70, "atk": 17, "mp": 5, "range": 1, "limit": 4, "abilities": ["swift", "dodge"], "tags": ["UMBRAL", "STALKER"], "sprite": "img/sprites/Novos Aquarela/prince-darkelf.png", "desc": "Nobre das sombras. Golpes ágeis que impedem o contra-ataque adversário."},
    {"id": "ld_death_mage", "name": "Mago da Morte", "loreFaction": "SOMBRAS", "emoji": "💀", "hp": 60, "atk": 15, "mp": 4, "range": 2, "limit": 4, "abilities": ["lifesteal"], "tags": ["UMBRAL", "MYSTIC"], "knownSpells": ["sl_dark_touch", "sl_arcane_dart"], "sprite": 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--10.png', "desc": "Conjurador das trevas que absorve a essência vital dos oponentes atingidos."},
    {"id": "ld_ghost_warrior", "name": "Guerreiro Fantasma", "loreFaction": "SOMBRAS", "emoji": "👻", "hp": 85, "atk": 14, "mp": 4, "range": 1, "limit": 4, "abilities": ["dodge", "counter"], "tags": ["UMBRAL", "ROCK"], "knownSpells": ["sl_dark_touch", "sl_rock_wall"], "sprite": "img/sprites/Novos Aquarela/frostghost-warrior.png", "desc": "Espírito guerreiro incorpóreo de alta esquiva e contra-ataques ferozes."},
    {"id": "ld_hunter", "name": "Caçador Feroz", "loreFaction": "SILVESTRE", "emoji": "🏹", "hp": 68, "atk": 16, "mp": 5, "range": 2, "limit": 4, "abilities": ["hit_run", "swift"], "tags": ["SILVESTRE", "STALKER"], "sprite": "img/sprites/Novos Aquarela/hunter.png", "desc": "Rastreador implacável que golpeia e reposiciona imediatamente no campo."},
    {"id": "ld_medusa", "name": "Medusa Górgona", "loreFaction": "DESERTO", "emoji": "🐍", "hp": 75, "atk": 14, "mp": 4, "range": 2, "limit": 3, "abilities": ["poison", "bind"], "tags": ["VENOM", "SAND"], "knownSpells": ["sl_venom_spit", "sl_sand_throw"], "sprite": 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (4).png', "desc": "Olhar petrificante que prende e envenena adversários à distância."},
    {"id": "ld_succubus", "name": "Súcubo Voraz", "loreFaction": "SOMBRAS", "emoji": "😈", "hp": 70, "atk": 16, "mp": 5, "range": 1, "limit": 4, "abilities": ["lifesteal", "dodge"], "tags": ["UMBRAL", "MYSTIC"], "knownSpells": ["sl_dark_touch", "sl_arcane_dart"], "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T231514.258.png', "desc": "Sedutora das trevas que recupera vigor massivo ao causar dano corpo-a-corpo."},
    {"id": "ld_feiticeira", "name": "Feiticeira Elemental", "loreFaction": "ORDEM", "emoji": "🔮", "hp": 65, "atk": 15, "mp": 5, "range": 2, "limit": 3, "abilities": ["crystal_skin"], "tags": ["MYSTIC", "CELESTIAL"], "knownSpells": ["sl_arcane_dart", "sl_guiding_light"], "sprite": 'img/sprites/Novos Aquarela/forma-base--fa-a-um-personagem-parecido-com-esse--mas-mude-tudo.png', "desc": "Mestra dos elementos dotada de Pele de Cristal protetora contra condições nocivas."},
    {"id": "ld_forest_elf", "name": "Elfo da Floresta", "loreFaction": "SILVESTRE", "emoji": "🧝‍♂️", "hp": 70, "atk": 15, "mp": 5, "range": 2, "limit": 3, "abilities": ["camouflage", "swift"], "tags": ["SILVESTRE", "WING"], "knownSpells": ["sl_heal", "sl_gust"], "sprite": "img/sprites/Novos Aquarela/forestelf-archer.png", "desc": "Guardião dos bosques antigos que se oculta na folhagem para emboscar intrusos."},
    {"id": "ld_templar", "name": "Cavaleiro Templário", "loreFaction": "ORDEM", "emoji": "⚔️", "hp": 90, "atk": 14, "mp": 4, "range": 1, "limit": 3, "abilities": ["leadership", "carapace"], "tags": ["CELESTIAL", "CARAPACE"], "knownSpells": ["sl_guiding_light", "sl_rock_wall"], "sprite": 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-15.png', "desc": "Paladino de armadura sagrada que reflete dano e fortalece seus companheiros."},
    {"id": "ld_rei_estranho", "name": "Rei Estranho", "loreFaction": "FORASTEIROS", "emoji": "👑", "hp": 85, "maxHp": 85, "mp": 4, "maxMp": 4, "atk": 14, "range": 1, "limit": 3, "abilities": ["lifesteal"], "tags": ["UMBRAL", "MYSTIC"], "knownSpells": ["sl_dark_touch", "sl_arcane_dart"], "fav": ["ASHES"], "sprite": 'img/sprites/Novos Aquarela/strangeking-day.png', "desc": "Monarca amaldiçoado: muda conforme o dia — humano ao sol, ogre à noite."}
];

const FACTIONS = { WILD: { id: 0 }, PLAYER: { id: 1 }, AI: { id: 2 } };

const ABILITY_DESCRIPTIONS = {
    dodge: 'Esquiva: 30% chance de ignorar dano.',
    lifesteal: 'Roubo de Vida: Cura 80% do dano causado.',
    poison: 'Veneno: 30% chance de envenenar.',
    stun: 'Atordoamento: 25% chance de atordoar.',
    bind: 'Amarrar: Zera o MP do alvo no próximo turno.',
    burn: 'Queimadura: Causa 10 de dano verdadeiro após o golpe.',
    pierce: 'Perfuração: Ignora a Defesa de terrenos.',
    counter: 'Contra-ataque Letal: Ao ser atacada, revida com 20% mais dano.',
    freeze: 'Congelamento: 25% chance de atordoar e causar 5 de dano puro.',
    leadership: 'Liderança: Aliados ao redor ganham +2 ATK e +20% DEF.',
    electric: 'Eletricidade: Rebate para inimigos adjacentes (50% Dano).',
    hit_run: 'Bater e Correr: Permite mover-se após o ataque.',
    swift: 'Ataque Rápido: O alvo não contra-ataca o golpe.',
    crystal_skin: 'Pele de Cristal: +40% de Defesa base e Imunidade a status.',
    corte_amplo: 'Corte Amplo: Causa 50% de dano aos inimigos adjacentes.',
    carapace: 'Carapaça: Reflete 20% do dano.',
    flying: 'Voo: Ignora o custo de terrenos difíceis. Move-se por 1 MP em qualquer lugar.',
    frost_armor: 'Gelo Retributivo: Inimigos que atacarem a 1 casa de distância sofrem Congelamento.',
    camouflage: 'Camuflagem: fica invisível na floresta, se não se mover, até ser encontrado e realiza um ataque de oportunidade',
    dive: 'Mergulho: Fica invisível na água, até ser encontrado e realiza um ataque de oportunidade',
};

const DAY_NIGHT_UNITS = {
    "Boto": {
        "day": "img/sprites/Novos 8bits/units/boto-dia.png",
        "night": "img/sprites/Novos 8bits/units/boto-night.png"
    },
    "Rei Bárbaro": {
        "day": "img/sprites/Novos Aquarela/strangeking-day.png",
        "night": "img/sprites/Novos Aquarela/strangeking-night.png"
    },
    "Rei Humano": {
        "day": "img/sprites/Novos Aquarela/strangeking-day.png",
        "night": "img/sprites/Novos Aquarela/strangeking-night.png"
    },
    "Rei Estranho": {
        "day": "img/sprites/Novos Aquarela/strangeking-day.png",
        "night": "img/sprites/Novos Aquarela/strangeking-night.png"
    }
};

// ==========================================
// FEITICEIRA ELEMENTAL — FORMAS POR ELEMENTO
// ==========================================
// A Feiticeira troca de sprite conforme o elemento ativo.
// O sistema de elementos define `unit.witchElement = 'FIRE' | 'ICE' | ...`
// (a implementar futuramente); enquanto isso, ela usa a forma base.
const WITCH_ELEMENT_FORMS = {
    "FIRE": "img/sprites/Novos 8bits/leaders/feiticeira-fogo.png",
    "ICE": "img/sprites/Novos 8bits/leaders/feiticeira-gelo.png",
    "CELESTIAL": "img/sprites/Novos 8bits/leaders/feiticeira-luz.png",
    "METAL": "img/sprites/Novos 8bits/leaders/feiticeira-metal.png",
    "ROCK": "img/sprites/Novos 8bits/leaders/feiticeira-metal.png",
    "SILVESTRE": "img/sprites/Novos 8bits/leaders/feiticeira-plant.png",
    "SAND": "img/sprites/Novos 8bits/leaders/feiticeira-sand.png",
    "VENOM": "img/sprites/Novos 8bits/leaders/feiticeira-sangue.png",
    "ELECTRIC": "img/sprites/Novos 8bits/leaders/feiticeira-tempestade.png",
    "UMBRAL": "img/sprites/Novos 8bits/leaders/feiticeira-umbral.png"
};

// Helper: sprite da Feiticeira para um elemento (retorna null se forma base)
function getWitchElementSprite(elementTag) {
    return (elementTag && typeof WITCH_ELEMENT_FORMS !== 'undefined') ? (WITCH_ELEMENT_FORMS[elementTag] || null) : null;
}

const UNIT_EVO_SPRITES = {
    "Morcego": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite-13.png",
        "2": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-13.png",
        "3": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-12.png"
    },
    "Urso": {
        "1": "img/sprites/Novos 8bits/units/bear.png",
        "2": "img/sprites/Novos 8bits/units/bear (2).png",
        "3": "img/sprites/Novos 8bits/boss/werebear.png"
    },
    "Corvo": {
        "1": "img/sprites/Novos Aquarela/crow.png",
        "2": "img/sprites/Novos Aquarela/crow-2.png",
        "3": "img/units/corvo_umbral.png"
    },
    "Coruja Umbral": {
        "1": "img/sprites/Novos 8bits/units/coruja-umbral.png",
        "2": "img/sprites/Novos 8bits/units/coruja-umbral-2.png"
    },
    "Porco-Espinho Elétrico": {
        "1": "img/sprites/Novos 8bits/units/eletric-hedgehog.png",
        "2": "img/sprites/Novos 8bits/units/eletric-hedgeho-2.png"
    },
    "Raposa": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite-17.png",
        "2": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--5.png",
        "3": "img/sprites/Novos Aquarela/forma-base-atual.png"
    },
    "Sapo": {
        "1": "img/sprites/Novos 8bits/units/frog.png",
        "2": "img/sprites/Novos 8bits/units/frog-2.png",
        "3": "img/sprites/Novos 8bits/units/winged-frog.png"
    },
    "Gatuno": {
        "1": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-rogue--no-background--realist- (1).png",
        "2": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-rogue--no-background--realist-.png"
    },
    "Rato": {
        "1": "img/sprites/Novos 8bits/units/giant rat.png",
        "2": "img/sprites/Novos 8bits/units/giant-rat-2.png",
        "3": "img/sprites/Novos 8bits/boss/ratking.png"
    },
    "Hotweiler": {
        "0": "img/sprites/Novos 8bits/baby/baby-hotweiler.png",
        "1": "img/sprites/Novos 8bits/units/hotweiler.png",
        "2": "img/sprites/Novos 8bits/units/hotweiler-2.png",
        "3": "img/units/hotweiler_anciao.png"
    },
    "Cão Infernal": {
        "1": "img/sprites/Novos 8bits/units/hotweiler.png",
        "2": "img/sprites/Novos 8bits/units/hotweiler-2.png",
        "3": "img/units/hotweiler_anciao.png"
    },
    "Javali": {
        "1": "img/sprites/Novos 8bits/units/javali.png",
        "2": "img/sprites/Novos 8bits/units/javali-2.png",
        "3": "img/sprites/Novos 8bits/units/javali-3.png"
    },
    "Leão": {
        "0": "img/units/leao_jovem.png",
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-02T210914.694.png",
        "2": "img/sprites/Novos Aquarela/pokemon-upgrade-mega - 2026-12-02T210912.495.png",
        "3": "img/sprites/Novos 8bits/units/lion-3.png"
    },
    "Leão Selvagem": {
        "0": "img/units/leao_jovem.png",
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-02T210914.694.png",
        "2": "img/sprites/Novos Aquarela/pokemon-upgrade-mega - 2026-12-02T210912.495.png",
        "3": "img/sprites/Novos 8bits/units/lion-3.png"
    },
    "Lagarto": {
        "1": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-lagarto-guerreiro--no-background--realist-.png",
        "2": "img/sprites/Novos Aquarela/pokemon-downgrade-baby-9.png",
        "3": "img/sprites/Novos Aquarela/pokemon-base-sprite-20.png"
    },
    "Lagarto Escarlate": {
        "1": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-lagarto-guerreiro--no-background--realist-.png",
        "2": "img/sprites/Novos Aquarela/pokemon-downgrade-baby-9.png",
        "3": "img/sprites/Novos Aquarela/pokemon-base-sprite-20.png"
    },
    "Macaco": {
        "1": "img/sprites/Novos 8bits/units/monkey.png",
        "2": "img/sprites/Novos 8bits/units/monkey-2.png",
        "3": "img/sprites/Novos 8bits/units/monkey-3.png"
    },
    "Papabard": {
        "1": "img/sprites/Novos 8bits/units/papabard.png",
        "2": "img/sprites/Novos 8bits/units/papabard-2.png"
    },
    "Pinguim": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite-9.png",
        "2": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-9.png",
        "3": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-8.png"
    },
    "Escorpião": {
        "1": "img/sprites/Novos 8bits/units/scorpion.png",
        "2": "img/sprites/Novos 8bits/units/scorpion-2.png",
        "3": "img/units/escorpiao_imperador.png"
    },
    "Tubarão": {
        "1": "img/sprites/Novos 8bits/units/shark.png",
        "2": "img/sprites/Novos 8bits/units/shark-2.png",
        "3": "img/sprites/Novos 8bits/units/zombie-shark.png"
    },
    "Trent": {
        "0": "img/sprites/Novos 8bits/baby/baby-trent.png",
        "1": "img/sprites/Novos Aquarela/slendertree.png",
        "2": "img/sprites/Novos Aquarela/slendertree2.png"
    },
    "Tuiuiú": {
        "0": "img/sprites/Novos 8bits/baby/baby-tuiuiu.png",
        "1": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png",
        "2": "img/sprites/Novos 8bits/units/tuiuiu-2.png",
        "3": "img/boss/tuiuiu_anciao.png"
    },
    "Tuiuiú Guardião": {
        "1": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png",
        "2": "img/sprites/Novos 8bits/units/tuiuiu-2.png"
    },
    "Tartaruga": {
        "0": "img/sprites/Novos 8bits/baby/baby-turtle.png",
        "1": "img/sprites/Novos 8bits/units/turtle.png",
        "2": "img/sprites/Novos 8bits/units/turtle-earth.png",
        "3": "img/sprites/Novos 8bits/units/turtle-3.png"
    },
    "Baleia": {
        "0": "img/sprites/Novos 8bits/baby/baby-whale.png",
        "1": "img/sprites/Novos 8bits/units/whale.png",
        "2": "img/sprites/Novos 8bits/boss/earth-whale.png",
        "3": "img/sprites/Novos 8bits/boss/cosmic-whale.png"
    },
    "Zumbi": {
        "1": "img/sprites/Novos 8bits/units/zombie.png",
        "2": "img/sprites/Novos 8bits/units/zombie-2.png"
    },
    "Zumbi Ancião": {
        "1": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-20.png",
        "2": "img/sprites/Novos 8bits/units/zombie-2.png"
    },
    "Banshee": {
        "0": "img/sprites/Novos 8bits/baby/baby-banshee.png",
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T232133.526.png",
        "2": "img/sprites/Novos 8bits/units/banshee-2.png"
    },
    "Centopeia Metálica": {
        "0": "img/sprites/Novos 8bits/baby/baby-centopeia-metalica.png",
        "1": "img/sprites/Novos 8bits/boss/centopeia-metalica-3.png",
        "2": "img/sprites/Novos 8bits/boss/centopeia-metalica-3.png"
    },
    "Leviatã": {
        "0": "img/sprites/Novos 8bits/boss/baby-leviatan.png",
        "1": "img/boss/leviata.png",
        "2": "img/sprites/Novos 8bits/boss/leviatan-2.png",
        "3": "img/sprites/Novos 8bits/boss/leviatan-3.png"
    },
    "Cuca": {
        "1": "img/sprites/Novos Aquarela/forma-base--mude-a-pose.png",
        "2": "img/sprites/Novos 8bits/boss/cuca-2.png"
    },
    "Capelobo": {
        "1": "img/sprites/Novos 8bits/boss/capelobo.png",
        "2": "img/sprites/Novos 8bits/boss/capelobo-2.png"
    },
    "Bigfoot": {
        "1": "img/sprites/Novos 8bits/units/bigfoot.png",
        "2": "img/sprites/Novos 8bits/boss/bigfoot-2.png"
    },
    "Grifo": {
        "1": "img/sprites/Novos 8bits/units/grifo.png",
        "2": "img/sprites/Novos 8bits/boss/grifo-2.png",
        "3": "img/sprites/Novos 8bits/boss/grifo-coruja.png"
    },
    "Ifrit": {
        "1": "img/sprites/Novos Aquarela/plaguedoctor-2-fire.png",
        "2": "img/sprites/Novos 8bits/boss/ifrit-2.png"
    },
    "Mapinguari": {
        "1": "img/sprites/Novos 8bits/boss/mapinguari.png",
        "2": "img/sprites/Novos 8bits/boss/mapinguari-2.png"
    },
    "Mosassauro": {
        "1": "img/sprites/Novos 8bits/units/mosassauro.png",
        "2": "img/sprites/Novos 8bits/boss/mosassauro-2.png"
    },
    "Nessie": {
        "1": "img/sprites/Novos 8bits/boss/ness.png",
        "2": "img/sprites/Novos 8bits/boss/ness-2.png"
    },
    "Verme da Areia": {
        "1": "img/sprites/Novos 8bits/boss/sand-worm.png",
        "2": "img/sprites/Novos 8bits/boss/sand-worm-2.png"
    },
    "Verme de Areia": {
        "1": "img/sprites/Novos 8bits/boss/sand-worm.png",
        "2": "img/sprites/Novos 8bits/boss/sand-worm-2.png"
    },
    "Treeslender": {
        "1": "img/sprites/Novos Aquarela/slendertree.png",
        "2": "img/sprites/Novos Aquarela/slendertree2.png",
        "3": "img/sprites/Novos 8bits/boss/treeslender-3.png"
    },
    "Wendigo": {
        "1": "img/sprites/Novos Aquarela/wendigo.png",
        "2": "img/sprites/Novos Aquarela/wendigo-2.png"
    },
    "Yeti": {
        "1": "img/sprites/Novos 8bits/boss/yeti.png",
        "2": "img/sprites/Novos 8bits/boss/yeti-2.png"
    },
    "Yeti Atirador": {
        "1": "img/sprites/Novos 8bits/boss/yeti.png",
        "2": "img/sprites/Novos 8bits/boss/yeti-2.png"
    },
    "Yurei": {
        "1": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-19.png",
        "2": "img/sprites/Novos 8bits/boss/yurei-2.png"
    },
    "Dragão Sombrio": {
        "1": "img/sprites/Novos Aquarela/darkdragon.png",
        "2": "img/sprites/Novos Aquarela/darkdragon-2.png",
        "3": "img/sprites/Novos Aquarela/darkdragon-3.png"
    },
    "Chefe Orc": {
        "1": "img/sprites/Novos Aquarela/orclord.png",
        "2": "img/sprites/Novos 8bits/leaders/orc-2.png"
    },
    "Necromante": {
        "1": "img/sprites/Novos Aquarela/necromante.png",
        "2": "img/sprites/Novos Aquarela/necromante-2.png"
    },
    "Arqueira": {
        "1": "img/sprites/Novos Aquarela/forestelf-archer.png",
        "2": "img/sprites/Novos Aquarela/forestelf-archer-2.png"
    },
    "Bruxa": {
        "1": "img/sprites/Novos Aquarela/witch.png",
        "2": "img/sprites/Novos Aquarela/witch-2.png"
    },
    "Sereia": {
        "1": "img/sprites/Novos Aquarela/forma-base--corrija-a-cauda-e-o-overdesign.png",
        "2": "img/sprites/Novos 8bits/leaders/siren-2.png"
    },
    "Lord Vampiro": {
        "1": "img/sprites/Novos Aquarela/forma-base--diminua-o-overdesign-e-remova-as-asas.png",
        "2": "img/sprites/Novos 8bits/leaders/vampire-2.png"
    },
    "Anubis": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite-6.png"
    },
    "Centauro Espectral": {
        "1": "img/sprites/Novos 8bits/leaders/mystic-centaur.png",
        "2": "img/sprites/Novos 8bits/leaders/mystic-centaur-2.png"
    },
    "Matriarca Harpia": {
        "1": "img/sprites/Novos 8bits/leaders/harpia.png",
        "2": "img/sprites/Novos 8bits/leaders/harpia-2.png"
    },
    "Gárgula Anciã": {
        "1": "img/sprites/Novos 8bits/leaders/gargula.png",
        "2": "img/sprites/Novos 8bits/leaders/gargula-2.png"
    },
    "Doutor da Praga": {
        "1": "img/sprites/Novos Aquarela/plaguedoctor.png",
        "2": "img/sprites/Novos Aquarela/plaguedoctor-2.png"
    },
    "Cthullu": {
        "1": "img/sprites/Novos Aquarela/cthulhu.png"
    },
    "T-Rex": {
        "1": "img/sprites/Novos Aquarela/rockrex.png",
        "2": "img/sprites/Novos Aquarela/rockrex-2.png"
    },
    "Rainha do Gelo": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite (1).png",
        "2": "img/sprites/Novos 8bits/leaders/yuki-2.png",
        "3": "img/sprites/Novos 8bits/leaders/yuki-3.png"
    },
    "Anjo": {
        "1": "img/sprites/Novos Aquarela/archangel.png",
        "2": "img/sprites/Novos Aquarela/archangel-2.png"
    },
    "Anjo Vingador": {
        "1": "img/sprites/Novos Aquarela/archangel.png",
        "2": "img/sprites/Novos Aquarela/archangel-2.png"
    },
    "Príncipe Elfo Sombrio": {
        "1": "img/sprites/Novos Aquarela/prince-darkelf.png",
        "2": "img/sprites/Novos Aquarela/prince-darkelf-2.png"
    },
    "Mago da Morte": {
        "1": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--10.png",
        "2": "img/sprites/Novos 8bits/leaders/death-mage-2.png",
        "3": "img/sprites/Novos 8bits/leaders/death-mage-3.png"
    },
    "Guerreiro Fantasma": {
        "1": "img/sprites/Novos Aquarela/frostghost-warrior.png",
        "2": "img/sprites/Novos Aquarela/frostghost-warrior-2.png",
        "3": "img/sprites/Novos Aquarela/frostghost-warrior-3.png"
    },
    "Caçador": {
        "1": "img/sprites/Novos Aquarela/hunter.png",
        "2": "img/sprites/Novos Aquarela/hunter-2.png"
    },
    "Medusa": {
        "1": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (4).png",
        "2": "img/sprites/Novos 8bits/leaders/medusa-2.png"
    },
    "Súcubo": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T231514.258.png",
        "2": "img/sprites/Novos 8bits/leaders/succubus-2.png"
    },
    "Sapo Guerreiro": {
        "1": "img/sprites/Novos 8bits/units/frog-warrior.png",
        "2": "img/sprites/Novos 8bits/units/frog-warrior-2.png"
    },
    "Manticora": {
        "1": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (5).png",
        "2": "img/sprites/Novos 8bits/boss/manticora-2.png"
    },
    "Morto-Vivo de Eldorado": {
        "1": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-18.png",
        "2": "img/sprites/Novos 8bits/leaders/eldourado-undead-2.png"
    },
    "Tigre": {
        "1": "img/sprites/Novos Aquarela/pr--evolu--o--downgrade---beb-- (4).png",
        "2": "img/sprites/Novos 8bits/units/white-tiger.png",
        "3": "img/sprites/Novos 8bits/boss/winged-tiger.png"
    },
    "Brontossauro": {
        "1": "img/sprites/Novos 8bits/boss/mokele-mbembe.png",
        "2": "img/sprites/Novos 8bits/boss/brachio-2.png"
    },
    "Dragão Esqueleto": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite-12.png",
        "2": "img/sprites/Novos 8bits/boss/skeleton-dragon-2.png"
    },
    "Cervo": {
        "1": "img/sprites/Novos Aquarela/cervo.png",
        "2": "img/sprites/Novos Aquarela/cervo-2.png"
    },
    "Cervo da Neve": {
        "1": "img/sprites/Novos Aquarela/cervo-2-snow.png",
        "2": "img/units/cervo-2.png"
    },
    "Coelho": {
        "1": "img/units/coelho.png",
        "2": "img/sprites/Novos 8bits/units/jackalope.png",
        "3": "img/units/jackalope-2.png"
    },
    "Jackalope": {
        "1": "img/sprites/Novos 8bits/units/jackalope.png",
        "2": "img/units/jackalope-2.png"
    },
    "Canguru": {
        "1": "img/sprites/Novos 8bits/units/canguru.png",
        "2": "img/sprites/Novos 8bits/boss/rock-canguru.png"
    },
    "Canguru Rochoso": {
        "1": "img/sprites/Novos 8bits/boss/rock-canguru.png"
    },
    "Pássaro Trovão": {
        "1": "img/units/passaro_trovao.png",
        "2": "img/sprites/Novos 8bits/units/thunderbird.png"
    },
    "Lobo": {
        "1": "img/units/lobo.png",
        "2": "img/units/lobo_alfa.png"
    },
    "Lobo do Inverno": {
        "1": "img/units/lobo_alfa.png"
    },
    "Vampiro Errante": {
        "1": "img/units/vampiro.png",
        "2": "img/sprites/Novos Aquarela/pokemon-base-sprite (2).png"
    },
    "Vampiro Ancião": {
        "1": "img/sprites/Novos Aquarela/pokemon-base-sprite (2).png"
    },
    "Bem-te-vi": {
        "1": "img/sprites/Novos Aquarela/bemtevi.png",
        "2": "img/sprites/Novos 8bits/boss/fenghuang-tevi.png"
    },
    "Raposa de Quatro Caudas": {
        "1": "img/sprites/Novos Aquarela/forma-base-atual.png",
        "2": "img/units/4_tails.png"
    }
};

const EVOS = {
    '🐺': () => { if (this.filter === 'none') this.filter = 'saturate(200%) hue-rotate(330deg)'; },
    '🐗': () => this.emoji = '🦏',
    '🐻': () => this.emoji = '🐼',
    '🐭': () => this.emoji = '🐀',
    '🐢': () => { this.emoji = '🦕'; this.name = "Dinossauro Escudo"; this.maxHp += 40; this.hp += 40; },
    '🐴': () => { this.emoji = '🦄'; this.name = "Unicórnio Místico"; if (!this.abilities.includes('dodge') && this.abilities.length < 2) this.abilities.push('dodge'); if (!this.tags.includes('CELESTIAL')) this.tags.push('CELESTIAL'); },
    '🐍': () => { this.emoji = '🐍'; this.name = "Basilisco"; },
    '🦂': () => { this.emoji = '🦂'; this.name = "Imperador do Deserto"; },
    '🐒': () => { this.emoji = '🦍'; this.name = "Gorila Rei"; },
    '🦊': () => { this.emoji = '🦊'; this.name = "Raposa de Nove Caudas"; },
    '🐸': () => { this.emoji = '🐸'; this.name = "Sapo-Boi Gigante"; },
    '🐦': () => { this.emoji = '🐦‍🔥'; this.name = "Fênix"; if (!this.tags.includes('CELESTIAL')) this.tags.push('CELESTIAL'); if (!this.tags.includes('FIRE')) this.tags.push('FIRE'); },
    'Anjo': ["Anjo Guardião", "Arcanjo Vingador"],
    'Anjo Vingador': ["Arcanjo Luminoso", "Serafim da Glória"],
    'Arqueira': ["Arqueira da Noite", "Arqueira Mestra Silvestre"],
    'Baleia': ["Baleia Terrestre", "Baleia Cósmica"],
    'Banshee': ["Banshee Espectral", "Banshee Rainha"],
    'Bigfoot': ["Bigfoot Neve", "Bigfoot Ancestral"],
    'Brontossauro': ["Brontossauro Titã", "Brontossauro Colossal"],
    'Bruxa': ["Bruxa do Caldeirão", "Bruxa Suprema"],
    'Canguru': ["Canguru Boxeador", "Canguru Campeão"],
    'Capelobo': ["Capelobo Selvagem", "Capelobo da Noite"],
    'Caçador': ["Caçador Experiente", "Mestre Caçador"],
    'Centauro Espectral': ["Centauro Sagrado", "Centauro Titânico"],
    'Centopeia Metálica': ["Centopeia Blindada", "Centopeia Mecânica Alfa"],
    'Cervo': ["Cervo Luminoso", "Cervo Divino"],
    'Chefe Orc': ["Orc Tirano", "Senhor da Guerra Orc"],
    'Coelho': ["Lebre Veloz", "Jackalope"],
    'Coruja Umbral': ["Coruja Umbral Alfa", "Coruja Umbral Soberana"],
    'Corvo': ["Corvo Alfa", "Corvo da Noite"],
    'Cuca': ["Cuca Feiticeira", "Cuca Anciã"],
    'Cão Infernal': ["Cão Infernal Alfa", "Hotweiler Ancião"],
    'Doutor da Praga': ["Mestre Alquimista da Peste", "Lorde da Praga"],
    'Dragão Esqueleto': ["Dragão Esqueleto Titânico", "Lorde Dragão Ósseo"],
    'Dragão Sombrio': ["Dragão da Noite", "Lorde Dragão das Trevas"],
    'Enguia Elétrica': ["Enguia Chocante", "Leviatã das Tormentas"],
    'Escorpião': ["Escorpião Negro", "Escorpião Ancião"],
    'Gatuno': ["Gatuno das Sombras", "Mestre Gatuno"],
    'Grifo': ["Grifo Nobre", "Grifo Majestoso"],
    'Guerreiro Fantasma': ["Guerreiro Fantasma Espectral", "Guerreiro Fantasma Soberano"],
    'Gárgula Anciã': ["Gárgula Colossal", "Gárgula Primordial"],
    'Hotweiler': ["Hotweiler Feroz", "Hotweiler Ancião"],
    'Ifrit': ["Ifrit Flamejante", "Ifrit Vulcânico"],
    'Javali': ["Javali de Guerra", "Javali Colossal"],
    'Lagarto': ["Lagarto Escarlate", "Lagarto Basilisco"],
    'Lagarto Escarlate': ["Lagarto Ancião", "Lagarto Basilisco"],
    'Leviatã': ["Leviatã das Profundezas", "Leviatã Supremo"],
    'Leão': ["Leão Dourado", "Leão Celestial"],
    'Leão Selvagem': ["Leão Dourado", "Leão Celestial"],
    'Lord Vampiro': ["Lorde Vampiro Alfa", "Vampiro Soberano"],
    'Macaco': ["Gorila Rei", "Macaco Celestial"],
    'Mago da Morte': ["Mago da Morte Ancião", "Arquimago da Morte"],
    'Manticora': ["Manticora das Dunas", "Manticora Alfa"],
    'Mapinguari': ["Mapinguari Selvagem", "Mapinguari Titânico"],
    'Matriarca Harpia': ["Harpia Tempestuosa", "Rainha Harpia"],
    'Medusa': ["Medusa Górgona", "Rainha Górgona"],
    'Morcego': ["Morcego Gigante", "Vampiro Sombrio"],
    'Morsa': ["Morsa de Batalha", "Morsa Colossal"],
    'Morto-Vivo de Eldorado': ["Guerreiro Dourado Umbral", "Campeão Dourado de Eldorado"],
    'Mosassauro': ["Mosassauro Rei", "Mosassauro Abissal"],
    'Necromante': ["Lorde Necromante", "Arquinecromante"],
    'Nessie': ["Nessie Antigo", "Nessie Soberano"],
    'Papabard': ["Papabard Cantor", "Papabard Místico"],
    'Pinguim': ["Pinguim Deslizante", "Pinguim Imperador"],
    'Porco-Espinho Elétrico': ["Ouriço de Alta Voltagem", "Ouriço Tempestuoso"],
    'Príncipe Elfo Sombrio': ["Lorde Elfo Sombrio", "Rei Elfo das Sombras"],
    'Pássaro Trovão': ["Águia Tempestade", "Ziz Trovejante"],
    'Rainha do Gelo': ["Rainha do Inverno", "Imperatriz Glacial"],
    'Raposa': ["Raposa de Fogo", "Raposa de Nove Caudas"],
    'Rato': ["Rato Voraz", "Rei dos Ratos"],
    'Salamandra': ["Salamandra de Fogo", "Salamandra Vulcânica"],
    'Sapo': ["Sapo-Boi Guerreiro", "Sapo Alado Celestial"],
    'Sapo Guerreiro': ["Sapo Gladiador", "Sapo Campeão"],
    'Sereia': ["Sereia Encantadora", "Rainha das Marés"],
    'Súcubo': ["Súcubo Encantadora", "Rainha dos Pesadelos"],
    'T-Rex': ["T-Rex Blindado", "T-Rex Titânico"],
    'Tartaruga': ["Tartaruga da Terra", "Dinossauro Escudo"],
    'Tigre': ["Tigre Branco", "Tigre Alado"],
    'Treeslender': ["Treeslender da Noite", "Treeslender Ancestral"],
    'Trent': ["Trent Protetor", "Trent Ancião"],
    'Tubarão': ["Tubarão Branco", "Tubarão Zumbi"],
    'Tuiuiú': ["Tuiuiú Guardião", "Tuiuiú Sagrado"],
    'Tuiuiú Guardião': ["Tuiuiú Sagrado", "Tuiuiú Celestial"],
    'Urso': ["Urso Blindado", "Urso Ancião"],
    'Verme da Areia': ["Verme Voraz", "Verme Titã"],
    'Verme de Areia': ["Verme Voraz", "Verme Titã"],
    'Wendigo': ["Wendigo Gélido", "Wendigo Voraz"],
    'Yeti': ["Yeti Atirador", "Yeti Ancião"],
    'Yeti Atirador': ["Yeti Rei", "Yeti Colossal"],
    'Yurei': ["Yurei Vingativa", "Yurei Ancestral"],
    'Zumbi': ["Zumbi Feroz", "Zumbi Ancião"],
    'Zumbi Ancião': ["Lorde Zumbi", "Lorde Supremo Zumbi"],
};

const BEASTS = {
    LAND: [
        { e: '🐭', name: 'Rato', hp: 20, atk: 5, mp: 5, range: 1, abilities: [], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/giant rat.png', tags: ['STALKER', 'SILVESTRE'], fav: ['PLAINS'] },
        { e: '🐦', name: 'Pássaro', hp: 30, atk: 9, mp: 5, range: 1, abilities: [], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos Aquarela/crow.png', tags: ['WING', 'SILVESTRE'], fav: ['FOREST'] },
        { e: '🐦', name: 'Bem-te-vi', hp: 28, atk: 10, mp: 6, range: 2, abilities: ['swift'], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos Aquarela/bemtevi.png', tags: ['WING', 'SILVESTRE'], fav: ['FOREST', 'PLAINS'] },
        { e: '🦅', name: 'Corvo', hp: 32, atk: 11, mp: 5, range: 2, abilities: ['camouflage'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/crow.png', tags: ['UMBRAL', 'WING'], fav: ['FOREST'] },
        { e: '🐢', name: 'Tartaruga', hp: 70, atk: 6, mp: 2, range: 1, abilities: [], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/turtle.png', tags: ['PRIMAL', 'ROCK'], fav: ['WATER', 'PLAINS'] },
        { e: '🐇', name: 'Coelho', hp: 25, atk: 4, mp: 6, range: 1, scale: 0.8, abilities: ['swift'], minLevel: 1, filter: 'none', tags: ['SILVESTRE'], fav: ['PLAINS'] },
        { e: '🐴', name: 'Cavalo', hp: 45, atk: 7, mp: 6, range: 1, abilities: ['hit_run'], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos Aquarela/horse.png', tags: ['ROCK'], fav: ['PLAINS'] },
        { e: '🐴', name: 'Pesadelo', hp: 55, atk: 12, mp: 6, range: 1, abilities: ['hit_run', 'lifesteal'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos Aquarela/horse-2-nightmare.png', tags: ['UMBRAL', 'STALKER'], fav: ['ASHES', 'PLAINS'] },
        { e: '🦄', name: 'Unicórnio', hp: 50, atk: 10, mp: 6, range: 1, abilities: ['dodge', 'swift'], minLevel: 3, filter: 'brightness(115%) drop-shadow(0 0 4px #fff)', sprite: 'img/sprites/Novos Aquarela/horse-2-unicorn.png', tags: ['CELESTIAL', 'MYSTIC'], fav: ['PLAINS', 'FOREST'] },
        { e: '🦇', name: 'Morcego', hp: 25, atk: 8, mp: 4, range: 1, abilities: ['lifesteal'], minLevel: 1, filter: 'none', tags: ['WING', 'UMBRAL'], fav: ['FOREST'] , evolutionLevel: 2},
        { e: '🐍', name: 'Cobra', hp: 25, atk: 10, mp: 3, range: 1, abilities: ['poison', 'camouflage'], minLevel: 1, filter: 'none', tags: ['VENOM', 'SAND'], fav: ['DESERT'] , evolutionLevel: 2},
        { e: '🦂', name: 'Escorpião', hp: 30, atk: 11, mp: 3, range: 1, abilities: ['poison'], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/scorpion.png', tags: ['VENOM', 'SAND', 'CARAPACE'], fav: ['DESERT'] , evolutionLevel: 2},
        { e: '🦂', name: 'Escorpião Ancião', hp: 60, atk: 17, mp: 4, range: 1, abilities: ['poison', 'carapace'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/scorpion-2.png', tags: ['VENOM', 'SAND', 'CARAPACE'], fav: ['DESERT'] },
        { e: '🐒', name: 'Macaco', hp: 35, atk: 10, mp: 4, range: 1, abilities: ['dodge'], minLevel: 1, filter: 'none', tags: ['SILVESTRE', 'PRIMAL'], fav: ['FOREST'] , evolutionLevel: 3},
        { e: '🦊', name: 'Raposa', hp: 25, atk: 12, mp: 5, range: 1, scale: 1.5, abilities: ['swift'], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-17.png', tags: ['SILVESTRE', 'MYSTIC'], fav: ['FOREST'] },
        { e: '🦊', name: 'Raposa de Fogo', hp: 35, atk: 15, mp: 5, range: 1, abilities: ['swift', 'burn'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--5.png', tags: ['FIRE', 'SILVESTRE'], fav: ['FOREST', 'ASHES'] },
        { e: '🐺', name: 'Lobo', hp: 35, atk: 12, mp: 4, range: 1, abilities: [], minLevel: 2, filter: 'none', tags: ['STALKER', 'ICE'], fav: ['SNOW'] },
        { e: '🐗', name: 'Javali', hp: 50, atk: 8, mp: 3, range: 1, abilities: [], minLevel: 2, filter: 'none', tags: ['STALKER', 'ROCK'], fav: ['PLAINS'] },
        { e: '🐻', name: 'Urso', hp: 65, atk: 15, mp: 3, range: 1, abilities: ['stun'], minLevel: 2, filter: 'none', tags: ['MYSTIC', 'SILVESTRE'], fav: ['FOREST'] , evolutionLevel: 2},
        { e: '🐘', name: 'Elefante', hp: 90, atk: 12, mp: 2, range: 1, abilities: [], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos Aquarela/forma-base-atual-2.png', tags: ['PRIMAL', 'SAND'], fav: ['DESERT'] },
        { e: '🦁', name: 'Leão Selvagem', hp: 80, atk: 18, mp: 4, range: 1, abilities: ['leadership'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-02T210914.694.png', tags: ['STALKER', 'SAND'], fav: ['DESERT'] , evolutionLevel: 3},
        { e: '🕷️', name: 'Aranha Gigante', hp: 40, atk: 14, mp: 4, range: 1, abilities: ['poison', 'camouflage'], minLevel: 2, filter: 'none', tags: ['VENOM', 'UMBRAL'], fav: ['FOREST'] },
        { e: '🐯', name: 'Tigre', hp: 55, atk: 16, mp: 5, range: 1, abilities: ['dodge'], minLevel: 3, filter: 'none', tags: ['STALKER', 'SILVESTRE'], fav: ['FOREST'] },
        { e: '🪨', name: 'Golem de Pedra', hp: 100, atk: 10, mp: 2, range: 1, abilities: ['pierce'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/rockrex-2.png', tags: ['ROCK', 'CARAPACE'], fav: ['MOUNTAIN'] },
        { e: '🦘', name: 'Canguru', hp: 45, mp: 4, atk: 12, range: 1, abilities: ['dodge'], filter: 'none', tags: ['SILVESTRE', 'SAND'], fav: ['DESERT', 'PLAINS'] },
        { e: '🦌', name: 'Cervo', sprite: 'img/sprites/Novos Aquarela/cervo.png', hp: 35, mp: 5, atk: 10, range: 1, abilities: ['swift'], filter: 'brightness(120%) drop-shadow(0 0 2px yellow)', tags: ['CELESTIAL', 'SILVESTRE'], fav: ['FOREST'] },
        { e: '🦎', name: 'Salamandra', hp: 40, mp: 3, atk: 14, range: 1, scale: 1.2, abilities: ['burn'], filter: 'hue-rotate(-50deg) saturate(200%)', tags: ['FIRE', 'CARAPACE'], fav: ['MOUNTAIN', 'DESERT'] },
        { e: '🐕‍🦺', name: 'Cão Infernal', hp: 50, mp: 4, atk: 16, range: 1, abilities: ['swift'], filter: 'none', sprite: 'img/sprites/Novos 8bits/units/hotweiler.png', tags: ['FIRE', 'UMBRAL'], fav: ['MOUNTAIN'] },
        { e: '🐕', name: 'Filhote de Hotweiler', hp: 35, mp: 4, atk: 11, range: 1, abilities: ['swift'], filter: 'none', sprite: 'img/sprites/Novos 8bits/baby/baby-hotweiler.png', tags: ['FIRE', 'PRIMAL'], fav: ['MOUNTAIN', 'PLAINS'] },
        { e: '🐕', name: 'Hotweiler Ancião', hp: 75, mp: 4, atk: 20, range: 1, abilities: ['swift', 'burn'], filter: 'none', sprite: 'img/units/hotweiler_anciao.png', tags: ['FIRE', 'UMBRAL'], fav: ['MOUNTAIN'] },
        { e: '🦉', name: 'Coruja', hp: 30, mp: 5, atk: 12, range: 2, abilities: ['flying', 'pierce'], filter: 'none', sprite: 'img/sprites/Novos 8bits/units/moon-owl.png', tags: ['UMBRAL', 'WING'], fav: ['FOREST'] },
        { e: '🦅', name: 'Pássaro Trovão', hp: 45, mp: 6, atk: 18, range: 2, scale: 1.2, abilities: ['flying', 'electric'], filter: 'none', sprite: 'img/sprites/Novos 8bits/units/thunderbird.png', tags: ['WING', 'ELECTRIC'], fav: ['MOUNTAIN'] },
        { e: '✨', name: 'Qilin', hp: 80, mp: 5, atk: 18, range: 1, abilities: ['swift', 'crystal_skin'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/cervo-2-peryton.png', tags: ['CELESTIAL', 'MYSTIC'], fav: ['MOUNTAIN', 'PLAINS'] },
        { e: '🐗', name: 'Aravata', hp: 85, mp: 4, atk: 17, range: 1, abilities: ['carapace', 'counter'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-14.png', tags: ['PRIMAL', 'ROCK'], fav: ['FOREST', 'MOUNTAIN'] },

        // ---- Novas criaturas: artes que existiam em img/ mas não eram usadas ----
        { e: '🌪️', name: 'Saci-Pererê', hp: 45, atk: 14, mp: 6, range: 1, abilities: ['swift', 'dodge'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/perere.png', tags: ['SILVESTRE', 'STALKER'], fav: ['FOREST'] },
        { e: '🧌', name: 'Goblin Saqueador', hp: 30, atk: 11, mp: 5, range: 1, abilities: ['hit_run'], minLevel: 1, filter: 'none', sprite: 'img/sprites/goblin.png', tags: ['STALKER', 'SILVESTRE'], fav: ['FOREST'] },
        { e: '🦌', name: 'Jackalope', hp: 35, atk: 13, mp: 6, range: 1, abilities: ['swift'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/jackalope.png', tags: ['SILVESTRE', 'MYSTIC'], fav: ['PLAINS', 'FOREST'] },
        { e: '🦎', name: 'Lagarto Escarlate', hp: 40, atk: 14, mp: 4, range: 1, abilities: ['poison'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-lagarto-guerreiro--no-background--realist-.png', tags: ['VENOM', 'FIRE'], fav: ['DESERT', 'SWAMP'] , evolutionLevel: 2},
        { e: '🦎', name: 'Lagarto de Gola', hp: 42, atk: 13, mp: 5, range: 1, abilities: ['swift', 'dodge'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-downgrade-baby-9.png', tags: ['SILVESTRE', 'SAND'], fav: ['DESERT', 'PLAINS'] },
        { e: '💀', name: 'Esqueleto Guerreiro', hp: 45, atk: 12, mp: 3, range: 1, abilities: ['counter'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-tudo--pose-de-ataque--souless--no-background--realist--1.png', tags: ['UMBRAL'], fav: ['SWAMP', 'ASHES'] },
        { e: '🧟', name: 'Zumbi Ancião', hp: 60, atk: 15, mp: 2, range: 1, abilities: ['counter', 'lifesteal'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-20.png', tags: ['UMBRAL'], fav: ['SWAMP', 'ASHES'] , evolutionLevel: 2},
        { e: '🦊', name: 'Raposa de Quatro Caudas', hp: 40, atk: 16, mp: 6, range: 1, scale: 1.2, abilities: ['swift', 'dodge'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos Aquarela/forma-base-atual.png', tags: ['MYSTIC', 'SILVESTRE'], fav: ['FOREST'] },
        { e: '🧛', name: 'Vampiro Errante', hp: 55, atk: 17, mp: 5, range: 1, abilities: ['lifesteal', 'dodge'], minLevel: 3, filter: 'none', sprite: 'img/units/vampiro.png', tags: ['UMBRAL', 'STALKER'], fav: ['FOREST', 'SWAMP'] },
        { e: '🧛', name: 'Vampiro Ancião', hp: 75, atk: 22, mp: 5, range: 1, abilities: ['lifesteal', 'swift'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite (2).png', tags: ['UMBRAL', 'STALKER'], fav: ['FOREST', 'SWAMP'] },
        { e: '🗡️', name: 'Assassino Sombrio', hp: 45, atk: 17, mp: 5, range: 1, abilities: ['dodge', 'camouflage'], minLevel: 3, filter: 'none', sprite: 'img/sprites/assassin.png', tags: ['STALKER', 'UMBRAL'], fav: ['FOREST', 'MOUNTAIN'] },
        { e: '👹', name: 'Ogro Azul', hp: 75, atk: 15, mp: 3, range: 1, abilities: ['stun'], minLevel: 3, filter: 'none', sprite: 'img/sprites/blue_ogre.png', tags: ['PRIMAL', 'ABYSSAL'], fav: ['WATER', 'SWAMP'] },
        { e: '🦅', name: 'Águia Real', hp: 45, atk: 15, mp: 5, range: 2, abilities: ['flying', 'pierce'], minLevel: 3, filter: 'none', sprite: 'img/units/aguia.png', tags: ['WING', 'SILVESTRE'], fav: ['MOUNTAIN'] },
        { e: '🦉', name: 'Coruja Umbral', hp: 40, atk: 14, mp: 4, range: 2, abilities: ['flying', 'camouflage'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/coruja-umbral.png', tags: ['UMBRAL', 'WING'], fav: ['FOREST'] },
        { e: '🦕', name: 'Dino Blindado', hp: 85, atk: 13, mp: 2, range: 1, abilities: ['carapace'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--7.png', tags: ['PRIMAL', 'CARAPACE'], fav: ['SWAMP'] },
        { e: '🌋', name: 'Golem de Lava', hp: 95, atk: 16, mp: 2, range: 1, abilities: ['burn', 'carapace'], minLevel: 4, filter: 'none', sprite: 'img/sprites/lava_golem.png', tags: ['FIRE', 'ROCK'], fav: ['MOUNTAIN', 'ASHES'] },
        { e: '🦕', name: 'Sauropode Ancião', hp: 110, atk: 12, mp: 2, range: 1, scale: 1.4, abilities: ['pierce'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-14.png', tags: ['PRIMAL', 'SILVESTRE'], fav: ['FOREST'] },
        { e: '🦁', name: 'Leão do Céu', hp: 60, atk: 19, mp: 5, range: 1, abilities: ['flying', 'leadership'], minLevel: 5, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega - 2026-12-02T210912.495.png', tags: ['WING', 'CELESTIAL'], fav: ['MOUNTAIN', 'PLAINS'] },
        { e: '😈', name: 'Demônio da Lâmina', hp: 70, atk: 22, mp: 4, range: 1, abilities: ['corte_amplo'], minLevel: 5, filter: 'none', sprite: 'img/sprites/blade-demon.png', tags: ['UMBRAL', 'FIRE'], fav: ['ASHES'] },
        { e: '🐕', name: 'Cerberus Sanguinário', hp: 80, atk: 20, mp: 4, range: 1, abilities: ['lifesteal', 'burn'], minLevel: 5, filter: 'none', sprite: 'img/sprites/Novos 8bits/boss/cerberus.png', tags: ['UMBRAL', 'FIRE'], fav: ['ASHES', 'SWAMP'] },
        { e: '👼', name: 'Anjo Vingador', hp: 65, atk: 21, mp: 5, range: 2, abilities: ['flying', 'electric'], minLevel: 5, filter: 'brightness(115%)', sprite: 'img/sprites/Novos Aquarela/archangel.png', tags: ['CELESTIAL', 'ELECTRIC'], fav: ['PLAINS'] },

        // ---- Criaturas do plano ajustar (importadas + fundo removido) ----
        { e: '👁️', name: 'Vigia Abissal', hp: 50, atk: 15, mp: 4, range: 2, abilities: ['bind'], minLevel: 3, filter: 'none', sprite: 'img/sprites/vigia_abissal.png', tags: ['ABYSSAL', 'MYSTIC'], fav: ['WATER'] },
        { e: '🛡️', name: 'Guardião das Areias', hp: 55, atk: 14, mp: 3, range: 1, abilities: ['carapace'], minLevel: 3, filter: 'none', sprite: 'img/sprites/guardiao_das_areias.png', tags: ['SAND', 'CARAPACE'], fav: ['DESERT'] },
        { e: '🐂', name: 'Bruto das Dunas', hp: 60, atk: 15, mp: 3, range: 1, abilities: ['stun'], minLevel: 3, filter: 'none', sprite: 'img/sprites/bruto_das_dunas.png', tags: ['SAND', 'PRIMAL'], fav: ['DESERT'] },
        { e: '🏹', name: 'Caçador Ocre', hp: 45, atk: 16, mp: 5, range: 1, abilities: ['swift', 'hit_run'], minLevel: 3, filter: 'none', sprite: 'img/sprites/cacador_ocre.png', tags: ['SAND', 'STALKER'], fav: ['DESERT', 'PLAINS'] },
        { e: '🦇', name: 'Espectro Violeta', hp: 45, atk: 17, mp: 5, range: 1, abilities: ['dodge', 'camouflage'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/frostghost-warrior-2.png', tags: ['UMBRAL', 'MYSTIC'], fav: ['FOREST', 'SWAMP'] },
        { e: '❄️', name: 'Sentinela Glacial', hp: 70, atk: 16, mp: 3, range: 1, abilities: ['freeze'], minLevel: 4, filter: 'none', sprite: 'img/sprites/sentinela_glacial.png', tags: ['ICE', 'ROCK'], fav: ['SNOW', 'MOUNTAIN'] },
        { e: '💨', name: 'Mistério de Cinzas', hp: 65, atk: 18, mp: 4, range: 1, abilities: ['camouflage', 'burn'], minLevel: 4, filter: 'none', sprite: 'img/sprites/misterio_de_cinzas.png', tags: ['SAND', 'UMBRAL'], fav: ['ASHES'] },
        { e: '🗿', name: 'Gárgula Cinzenta', hp: 60, atk: 17, mp: 4, range: 1, abilities: ['flying', 'counter'], minLevel: 4, filter: 'none', sprite: 'img/sprites/gargula_cinzenta.png', tags: ['ROCK', 'WING'], fav: ['MOUNTAIN'] },
        { e: '👻', name: 'Aparição Argêntea', hp: 50, atk: 19, mp: 6, range: 1, abilities: ['dodge'], minLevel: 4, filter: 'brightness(112%)', sprite: 'img/sprites/Novos Aquarela/frostghost-warrior-3.png', tags: ['CELESTIAL', 'UMBRAL'], fav: ['PLAINS', 'SNOW'] },
        { e: '⚡', name: 'Ser Tempestuoso', hp: 60, atk: 18, mp: 5, range: 2, abilities: ['electric', 'flying'], minLevel: 4, filter: 'none', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----uma-naga--no-background--realist-.png', tags: ['ELECTRIC', 'WING'], fav: ['PLAINS', 'MOUNTAIN'] },
        { e: '🩸', name: 'Abismo Carmesim', hp: 75, atk: 19, mp: 4, range: 1, abilities: ['lifesteal'], minLevel: 5, filter: 'none', sprite: 'img/sprites/Novos Aquarela/darkdragon-2.png', tags: ['UMBRAL', 'STALKER'], fav: ['SWAMP', 'ASHES'] },
        { e: '🌙', name: 'Cavaleiro Lunar', hp: 80, atk: 20, mp: 4, range: 1, abilities: ['flying', 'frost_armor'], minLevel: 5, filter: 'brightness(108%)', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-24.png', tags: ['ICE', 'CELESTIAL'], fav: ['SNOW'] },
        { e: '🌩️', name: 'Devorador das Sombras', hp: 95, atk: 21, mp: 3, range: 1, abilities: ['lifesteal', 'corte_amplo'], minLevel: 5, filter: 'none', sprite: 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-tudo--souless--no-background--realist-.png', tags: ['UMBRAL', 'PRIMAL'], fav: ['SWAMP', 'FOREST'] },
        { e: '👹', name: 'Colosso Umbral', hp: 110, atk: 22, mp: 2, range: 1, scale: 1.3, abilities: ['stun', 'corte_amplo'], minLevel: 5, filter: 'none', sprite: 'img/sprites/Novos Aquarela/darkdragon-3.png', tags: ['UMBRAL', 'PRIMAL'], fav: ['MOUNTAIN', 'ASHES'] },
        {"e": "🦔", "name": "Ouriço Elétrico", "hp": 35, "atk": 12, "mp": 4, "range": 1, "abilities": ["counter", "electric"], "minLevel": 1, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/eletric-hedgehog.png", "tags": ["CARAPACE", "ELECTRIC"], "fav": ["PLAINS"]},
        {"e": "🐱", "name": "Gatuno", "hp": 32, "atk": 14, "mp": 5, "range": 1, "abilities": ["hit_run", "dodge"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-rogue--no-background--realist- (1).png', "tags": ["STALKER", "SILVESTRE"], "fav": ["FOREST"]},
        {"e": "🦔", "name": "Tamanduá", "hp": 42, "atk": 13, "mp": 3, "range": 1, "abilities": ["carapace", "counter"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/tamandua.png", "tags": ["SILVESTRE", "CARAPACE"], "fav": ["FOREST", "PLAINS"]},
        {"e": "🦌", "name": "Sátiro", "hp": 44, "atk": 15, "mp": 5, "range": 1, "abilities": ["swift"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/satiro.png", "tags": ["SILVESTRE", "MYSTIC"], "fav": ["FOREST"]},
        {"e": "🌳", "name": "Trent", "hp": 85, "atk": 14, "mp": 2, "range": 1, "abilities": ["carapace", "bind"], "minLevel": 3, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/slendertree.png', "tags": ["SILVESTRE", "CARAPACE"], "fav": ["FOREST"]},
        {"e": "💀", "name": "Morto-Vivo de Eldorado", "hp": 50, "atk": 16, "mp": 3, "range": 1, "abilities": ["counter", "lifesteal"], "minLevel": 3, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-18.png', "tags": ["UMBRAL", "SAND"], "fav": ["DESERT"]},
        {"e": "🦉", "name": "Coruja Lunar", "hp": 38, "atk": 16, "mp": 5, "range": 2, "abilities": ["flying", "frost_armor"], "minLevel": 3, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/moon-owl.png", "tags": ["ICE", "WING", "CELESTIAL"], "fav": ["FOREST", "SNOW"]},
        {"e": "🦇", "name": "Dragão-Morcego", "hp": 52, "atk": 17, "mp": 5, "range": 1, "abilities": ["flying", "lifesteal"], "minLevel": 3, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--6.png', "tags": ["WING", "UMBRAL"], "fav": ["MOUNTAIN", "ASHES"]},
        {"e": "🧌", "name": "Bigfoot", "hp": 80, "atk": 18, "mp": 3, "range": 1, "abilities": ["stun"], "minLevel": 3, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/bigfoot.png", "tags": ["PRIMAL", "SILVESTRE"], "fav": ["FOREST", "MOUNTAIN"]},
        {"e": "🦇", "name": "Morcego Sanguinário", "hp": 36, "atk": 15, "mp": 5, "range": 1, "abilities": ["flying", "lifesteal"], "minLevel": 2, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-12.png', "tags": ["WING", "UMBRAL"], "fav": ["FOREST", "ASHES"]},
        {"e": "🐉", "name": "Dragão Sombrio", "hp": 110, "atk": 24, "mp": 4, "range": 2, "abilities": ["flying", "lifesteal"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/darkdragon.png', "tags": ["UMBRAL", "WING"], "fav": ["ASHES", "MOUNTAIN"]},
        {"e": "🐉", "name": "Dragão da Terra", "hp": 120, "atk": 22, "mp": 3, "range": 1, "abilities": ["carapace", "pierce"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T232637.079.png', "tags": ["ROCK", "PRIMAL"], "fav": ["MOUNTAIN"]},
        {"e": "🐉", "name": "Dragão de Fogo", "hp": 105, "atk": 25, "mp": 4, "range": 2, "abilities": ["flying", "burn"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite-7.png', "tags": ["FIRE", "WING"], "fav": ["ASHES", "MOUNTAIN"]},
        {"e": "🐉", "name": "Dragão da Luz", "hp": 100, "atk": 23, "mp": 5, "range": 2, "abilities": ["flying", "electric"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite-5.png', "tags": ["CELESTIAL", "WING"], "fav": ["PLAINS"]},
        {"e": "🐉", "name": "Dragão Esqueleto", "hp": 95, "atk": 22, "mp": 4, "range": 1, "abilities": ["flying", "counter"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite-12.png', "tags": ["UMBRAL", "WING"], "fav": ["ASHES", "SWAMP"]},
        {"e": "🦕", "name": "Brontossauro", "hp": 130, "atk": 18, "mp": 2, "range": 1, "abilities": ["carapace", "stun"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/mokele-mbembe.png", "tags": ["PRIMAL", "ROCK"], "fav": ["FOREST", "SWAMP"]},
        {"e": "🐯", "name": "Tigre Dente-de-Sabre", "hp": 75, "atk": 22, "mp": 5, "range": 1, "abilities": ["swift", "dodge"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pr--evolu--o--downgrade---beb-- (4).png', "tags": ["STALKER", "PRIMAL"], "fav": ["MOUNTAIN", "SNOW"]},
        {"e": "🦁", "name": "Manticora", "hp": 85, "atk": 21, "mp": 4, "range": 2, "abilities": ["flying", "poison"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (5).png', "tags": ["VENOM", "WING", "SAND"], "fav": ["DESERT", "MOUNTAIN"]},
        {"e": "🦘", "name": "Canguru Rochoso", "hp": 70, "atk": 19, "mp": 5, "range": 1, "abilities": ["dodge", "counter"], "minLevel": 3, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/rock-canguru.png", "tags": ["ROCK", "SAND"], "fav": ["MOUNTAIN", "DESERT"]},
        {"e": "👻", "name": "Treeslender", "hp": 90, "atk": 20, "mp": 4, "range": 2, "abilities": ["bind", "camouflage"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/slendertree.png', "tags": ["UMBRAL", "SILVESTRE"], "fav": ["FOREST"]},
        {"e": "🐻", "name": "Urso-Coruja", "hp": 85, "atk": 20, "mp": 3, "range": 1, "abilities": ["pierce", "counter"], "minLevel": 3, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/urso-coruja.png", "tags": ["PRIMAL", "SILVESTRE"], "fav": ["FOREST"]},
        {"e": "👑", "name": "Rei dos Ratos", "hp": 80, "atk": 18, "mp": 5, "range": 1, "abilities": ["leadership", "poison"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/ratking.png", "tags": ["STALKER", "VENOM"], "fav": ["SWAMP", "PLAINS"]},
        {"e": "🪨", "name": "Golem Rochoso Zumbi", "hp": 110, "atk": 19, "mp": 2, "range": 1, "abilities": ["carapace", "lifesteal"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/rockrex-2.png', "tags": ["ROCK", "UMBRAL"], "fav": ["MOUNTAIN", "ASHES"]},
        {"e": "🦧", "name": "Capelobo", "hp": 85, "atk": 22, "mp": 4, "range": 1, "abilities": ["stun", "lifesteal"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/capelobo.png", "tags": ["UMBRAL", "PRIMAL"], "fav": ["FOREST"]},
        {"e": "🦧", "name": "Mapinguari", "hp": 120, "atk": 24, "mp": 2, "range": 1, "abilities": ["carapace", "stun"], "minLevel": 5, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/mapinguari.png", "tags": ["PRIMAL", "SILVESTRE"], "fav": ["FOREST"]},
        {"e": "🐍", "name": "Apófis", "hp": 140, "atk": 26, "mp": 4, "range": 2, "abilities": ["poison", "bind"], "minLevel": 5, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pr--evolu--o--downgrade---beb-- (3).png', "tags": ["SAND", "VENOM", "UMBRAL"], "fav": ["DESERT"]},
        {"e": "🪱", "name": "Verme da Areia", "hp": 100, "atk": 24, "mp": 3, "range": 1, "abilities": ["camouflage", "stun"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/sand-worm.png", "tags": ["SAND", "STALKER"], "fav": ["DESERT"]},
        {"e": "🔥", "name": "Lagarto de Fogo", "hp": 65, "atk": 18, "mp": 4, "range": 1, "abilities": ["burn"], "minLevel": 3, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite-20.png', "tags": ["FIRE", "CARAPACE"], "fav": ["ASHES", "MOUNTAIN"]},
        {"e": "🦅", "name": "Fenghuang", "hp": 80, "atk": 22, "mp": 5, "range": 2, "abilities": ["flying", "electric", "burn"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/plaguedoctor-3-fire.png', "tags": ["CELESTIAL", "FIRE", "WING"], "fav": ["PLAINS", "MOUNTAIN"]},
        {"e": "🦅", "name": "Grifo-Coruja", "hp": 75, "atk": 20, "mp": 5, "range": 1, "abilities": ["flying", "dodge"], "minLevel": 3, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/grifo-coruja.png", "tags": ["WING", "SILVESTRE"], "fav": ["MOUNTAIN", "FOREST"]},
        {"e": "🐂", "name": "Minotauro", "hp": 95, "atk": 23, "mp": 3, "range": 1, "abilities": ["corte_amplo"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/minotauro.png", "tags": ["PRIMAL", "ROCK"], "fav": ["MOUNTAIN", "PLAINS"]},
        {"e": "👻", "name": "Yurei", "hp": 70, "atk": 21, "mp": 5, "range": 2, "abilities": ["dodge", "bind"], "minLevel": 4, "filter:": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-19.png', "tags": ["UMBRAL", "MYSTIC"], "fav": ["SWAMP", "FOREST"]},
        {"e": "🐣", "name": "Filhote Aquático", "hp": 20, "atk": 7, "mp": 4, "range": 1, "abilities": ["dive"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite-8.png', "tags": ["ABYSSAL"], "fav": ["WATER"]},
        {"e": "🐣", "name": "Filhote Terrestre", "hp": 25, "atk": 6, "mp": 4, "range": 1, "abilities": ["counter"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-base-sprite-21.png', "tags": ["ROCK"], "fav": ["PLAINS"]},
        {"e": "🐣", "name": "Filhote Alado", "hp": 20, "atk": 8, "mp": 5, "range": 1, "abilities": ["flying"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-downgrade-baby (51).png', "tags": ["WING"], "fav": ["FOREST"]},
        {"e": "🐣", "name": "Filhote Silvestre", "hp": 22, "atk": 7, "mp": 4, "range": 1, "abilities": ["dodge"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/frostghost-warrior.png', "tags": ["SILVESTRE"], "fav": ["FOREST"]},
        {"e": "🐣", "name": "Filhote Elétrico", "hp": 20, "atk": 8, "mp": 5, "range": 1, "abilities": ["electric"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-downgrade-baby-3.png', "tags": ["ELECTRIC"], "fav": ["MOUNTAIN"]},
        {"e": "🐣", "name": "Filhote Gélido", "hp": 24, "atk": 7, "mp": 4, "range": 1, "abilities": ["freeze"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-downgrade-baby-5.png', "tags": ["ICE"], "fav": ["SNOW"]},
        {"e": "🐣", "name": "Filhote Sombrio", "hp": 22, "atk": 8, "mp": 4, "range": 1, "abilities": ["lifesteal"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-downgrade-baby-1.png', "tags": ["UMBRAL"], "fav": ["SWAMP"]},
        {"e": "🐣", "name": "Filhote Sagrado", "hp": 24, "atk": 7, "mp": 4, "range": 1, "abilities": ["crystal_skin"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-downgrade-baby (50).png', "tags": ["CELESTIAL"], "fav": ["PLAINS"]},
        {"e": "👻", "name": "Filhote de Banshee", "hp": 22, "atk": 9, "mp": 4, "range": 1, "abilities": ["dodge"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-1.png', "tags": ["UMBRAL", "MYSTIC"], "fav": ["SWAMP"]},
        {"e": "🪲", "name": "Filhote de Centopeia", "hp": 30, "atk": 8, "mp": 3, "range": 1, "abilities": ["carapace"], "minLevel": 1, "filter": "none", "sprite": "img/sprites/Novos 8bits/baby/baby-centopeia-metalica.png", "tags": ["CARAPACE", "VENOM"], "fav": ["PLAINS"]},
        {"e": "🌳", "name": "Filhote de Trent", "hp": 35, "atk": 7, "mp": 2, "range": 1, "abilities": ["carapace"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/slendertree.png', "tags": ["SILVESTRE", "CARAPACE"], "fav": ["FOREST"]},
        {"e": "🦅", "name": "Filhote de Tuiuiú", "hp": 25, "atk": 8, "mp": 5, "range": 1, "abilities": ["flying"], "minLevel": 1, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png', "tags": ["WING", "SILVESTRE"], "fav": ["SWAMP"]},
        {"e": "🐢", "name": "Filhote de Tartaruga", "hp": 35, "atk": 5, "mp": 2, "range": 1, "abilities": ["carapace"], "minLevel": 1, "filter": "none", "sprite": "img/sprites/Novos 8bits/baby/baby-turtle.png", "tags": ["ROCK", "PRIMAL"], "fav": ["WATER", "PLAINS"]},
        {"e": "🐋", "name": "Filhote de Baleia", "hp": 40, "atk": 7, "mp": 3, "range": 1, "abilities": ["dive"], "minLevel": 1, "filter": "none", "sprite": "img/sprites/Novos 8bits/baby/baby-whale.png", "tags": ["ABYSSAL", "PRIMAL"], "fav": ["WATER"]},
        {"e": "🐉", "name": "Filhote de Leviatã", "hp": 45, "atk": 10, "mp": 3, "range": 1, "abilities": ["dive"], "minLevel": 1, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/baby-leviatan.png", "tags": ["ABYSSAL", "MYSTIC"], "fav": ["WATER"]},
        {"e": "☀️", "name": "Mega Besta Solar", "hp": 90, "atk": 22, "mp": 5, "range": 1, "abilities": ["burn", "swift"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/pokemon-upgrade-mega (4).png", "tags": ["FIRE", "CELESTIAL"], "fav": ["PLAINS", "ASHES"]},
        {"e": "🌙", "name": "Mega Besta Lunar", "hp": 85, "atk": 20, "mp": 5, "range": 2, "abilities": ["frost_armor", "lifesteal"], "minLevel": 4, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-2.png', "tags": ["ICE", "UMBRAL"], "fav": ["SNOW", "FOREST"]},
        {"e": "⛰️", "name": "Mega Besta Terrestre", "hp": 110, "atk": 20, "mp": 3, "range": 1, "abilities": ["carapace", "counter"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/pokemon-upgrade-mega (9).png", "tags": ["ROCK", "CARAPACE"], "fav": ["MOUNTAIN"]},
        {"e": "🌌", "name": "Mega Besta Cósmica", "hp": 100, "atk": 24, "mp": 5, "range": 2, "abilities": ["crystal_skin", "electric"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/pokemon-upgrade-mega (42).png", "tags": ["CELESTIAL", "MYSTIC"], "fav": ["PLAINS"]},
        {"e": "🗿", "name": "Entidade Ancestral I", "hp": 130, "atk": 25, "mp": 3, "range": 1, "abilities": ["pierce", "carapace"], "minLevel": 5, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0017.png", "tags": ["PRIMAL", "ROCK"], "fav": ["MOUNTAIN"]},
        {"e": "🗿", "name": "Entidade Ancestral II", "hp": 125, "atk": 26, "mp": 4, "range": 1, "abilities": ["counter", "burn"], "minLevel": 5, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0019.png", "tags": ["FIRE", "PRIMAL"], "fav": ["ASHES"]},
        {"e": "🗿", "name": "Entidade Ancestral III", "hp": 120, "atk": 27, "mp": 4, "range": 2, "abilities": ["flying", "electric"], "minLevel": 5, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0020.png", "tags": ["ELECTRIC", "WING"], "fav": ["PLAINS"]},
        {"e": "🗿", "name": "Entidade Ancestral IV", "hp": 140, "atk": 28, "mp": 3, "range": 1, "abilities": ["lifesteal", "bind"], "minLevel": 5, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0021.png", "tags": ["UMBRAL", "MYSTIC"], "fav": ["SWAMP"]}
    ],
    WATER: [
        { e: '🐊', name: 'Crocodilo', hp: 55, atk: 14, mp: 3, range: 1, abilities: ['dive'], minLevel: 2, filter: 'none', tags: ['PRIMAL', 'ABYSSAL'], fav: ['WATER'] },
        { e: '🦈', name: 'Tubarão', hp: 45, atk: 18, mp: 4, range: 1, abilities: ['lifesteal', 'dive'], minLevel: 2, filter: 'none', tags: ['STALKER', 'ABYSSAL'], fav: ['WATER'] , evolutionLevel: 2},
        { e: '🦑', name: 'Kraken', hp: 75, atk: 12, mp: 2, range: 1, abilities: ['bind', 'dive'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos Aquarela/cthulhu-2.png', tags: ['MYSTIC', 'ABYSSAL'], fav: ['WATER'] },
        { e: '🦀', name: 'Caranguejo Blindado', hp: 65, atk: 12, mp: 2, range: 1, abilities: ['counter'], minLevel: 2, filter: 'none', sprite: 'img/units/caranguejo.png', tags: ['CARAPACE', 'ABYSSAL'], fav: ['WATER'] },
        { e: '🐍', name: 'Enguia Elétrica', hp: 35, atk: 15, mp: 4, range: 1, abilities: ['electric', 'dive'], minLevel: 3, filter: 'hue-rotate(200deg)', tags: ['ELECTRIC', 'ABYSSAL'], fav: ['WATER'] },
        { e: '🐸', name: 'Sapo', hp: 25, atk: 9, mp: 3, range: 1, abilities: ['poison'], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/frog.png', tags: ['VENOM', 'ABYSSAL'], fav: ['WATER'] , evolutionLevel: 2},
        { e: '🦭', name: 'Morsa', hp: 60, mp: 2, atk: 14, range: 1, abilities: ['crystal_skin', 'dive'], filter: 'none', tags: ['ICE', 'ABYSSAL'], fav: ['WATER', 'SNOW'] },
        { e: '🐴', name: 'Hipocampo', hp: 50, mp: 5, atk: 13, range: 1, abilities: ['dive', 'swift'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/hipocampo.png', tags: ['ABYSSAL', 'MYSTIC'], fav: ['WATER'] },
        { e: '🐋', name: 'Baleia', hp: 95, mp: 3, atk: 16, range: 1, abilities: ['dive', 'carapace'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos 8bits/units/whale.png', tags: ['ABYSSAL', 'PRIMAL'], fav: ['WATER'] },
        {"e": "🐬", "name": "Boto", "hp": 50, "atk": 15, "mp": 5, "range": 1, "abilities": ["dive", "swift"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/boto-dia.png", "tags": ["ABYSSAL", "MYSTIC"], "fav": ["WATER"]},
        {"e": "🐸", "name": "Sapo de Fogo", "hp": 40, "atk": 14, "mp": 4, "range": 1, "abilities": ["burn", "dive"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/fire-frog.png", "tags": ["FIRE", "ABYSSAL"], "fav": ["WATER", "ASHES"]},
        {"e": "🐸", "name": "Sapo Fantasma", "hp": 38, "atk": 13, "mp": 4, "range": 1, "abilities": ["dodge", "dive"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/ghost-frog.png", "tags": ["UMBRAL", "ABYSSAL"], "fav": ["WATER", "SWAMP"]},
        {"e": "🐸", "name": "Sapo Guerreiro", "hp": 55, "atk": 16, "mp": 4, "range": 1, "abilities": ["counter", "dive"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/frog-warrior.png", "tags": ["ABYSSAL", "PRIMAL"], "fav": ["WATER"]},
        {"e": "🧜‍♂️", "name": "Tritão", "hp": 60, "atk": 17, "mp": 4, "range": 1, "abilities": ["dive", "pierce"], "minLevel": 2, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/tritao.png", "tags": ["ABYSSAL", "SILVESTRE"], "fav": ["WATER"]},
        {"e": "🦕", "name": "Mosassauro", "hp": 115, "atk": 25, "mp": 4, "range": 1, "abilities": ["dive", "lifesteal"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/mosassauro.png", "tags": ["ABYSSAL", "PRIMAL"], "fav": ["WATER"]},
        {"e": "🦕", "name": "Nessie", "hp": 100, "atk": 22, "mp": 4, "range": 2, "abilities": ["dive", "bind"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/ness.png", "tags": ["ABYSSAL", "MYSTIC"], "fav": ["WATER"]},
        {"e": "🦈", "name": "Tubarão Zumbi", "hp": 65, "atk": 20, "mp": 4, "range": 1, "abilities": ["dive", "lifesteal"], "minLevel": 3, "filter": "none", "sprite": "img/sprites/Novos 8bits/units/zombie-shark.png", "tags": ["ABYSSAL", "UMBRAL"], "fav": ["WATER"]}],

    SNOW: [
        { e: '🐐', name: 'Bode da Neve', hp: 40, atk: 9, mp: 4, range: 2, abilities: [], minLevel: 1, filter: 'none', tags: ['ROCK', 'ICE'], fav: ['MOUNTAIN', 'SNOW'] },
        { e: '☃️', name: 'Yeti Atirador', hp: 45, atk: 11, mp: 2, range: 2, abilities: ['freeze'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos 8bits/boss/yeti.png', tags: ['MYSTIC', 'ICE'], fav: ['SNOW'] , evolutionLevel: 2},
        { e: '🐺', name: 'Lobo do Inverno', hp: 50, atk: 14, mp: 4, range: 1, abilities: ['freeze'], minLevel: 3, filter: 'brightness(200%) grayscale(100%)', sprite: 'img/units/lobo_alfa.png', tags: ['STALKER', 'ICE'], fav: ['SNOW'] },
        { e: '🐧', name: 'Pinguim', hp: 30, atk: 8, mp: 4, range: 1, scale: 0.8, abilities: [], minLevel: 1, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-9.png', tags: ['ABYSSAL', 'ICE'], fav: ['WATER', 'SNOW'] , evolutionLevel: 3},
        { e: '🐧', name: 'Pinguim Deslizante', hp: 45, atk: 11, mp: 5, range: 1, abilities: ['swift', 'dodge'], minLevel: 2, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-9.png', tags: ['ABYSSAL', 'ICE'], fav: ['WATER', 'SNOW'] },
        { e: '🐧', name: 'Pinguim Imperador', hp: 70, atk: 15, mp: 4, range: 1, abilities: ['leadership', 'freeze'], minLevel: 3, filter: 'none', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-8.png', tags: ['ABYSSAL', 'ICE'], fav: ['WATER', 'SNOW'] },
        {"e": "🦌", "name": "Cervo da Neve", "hp": 42, "atk": 12, "mp": 5, "range": 1, "abilities": ["swift", "frost_armor"], "minLevel": 2, "filter": "none", "sprite": 'img/sprites/Novos Aquarela/cervo-2-snow.png', "tags": ["ICE", "SILVESTRE"], "fav": ["SNOW"]},
        {"e": "🐉", "name": "Dragão do Gelo", "hp": 115, "atk": 24, "mp": 4, "range": 2, "abilities": ["flying", "freeze"], "minLevel": 4, "filter": "none", "sprite": "img/sprites/Novos 8bits/boss/ice-dragon.png", "tags": ["ICE", "WING"], "fav": ["SNOW", "MOUNTAIN"]}],

    BOSSES: [
        // LESTE (Deserto)
        { e: '🦁', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-02T210914.694.png', name: 'Rei Leão', hp: 200, atk: 25, mp: 4, range: 1, abilities: ['leadership', 'hit_run'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['PRIMAL', 'SAND'], fav: ['DESERT'], spawnRegion: 'EAST' },

        // SUDESTE (Fogo/Cinzas)
        { e: '🔥', sprite: 'img/sprites/Novos 8bits/units/lion.png', name: 'Fornalha', hp: 220, atk: 28, mp: 3, range: 2, abilities: ['burn', 'carapace'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['FIRE', 'ROCK'], fav: ['ASHES', 'MOUNTAIN'], spawnRegion: 'SE' },

        // SUL (Pântano Tóxico)
        { e: '🪲', sprite: 'img/sprites/Novos 8bits/boss/centopeia-metalica-3.png', name: 'Centopeia Metálica', hp: 210, atk: 30, mp: 5, range: 1, abilities: ['poison', 'carapace'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['VENOM', 'CARAPACE'], fav: ['SWAMP', 'PLAINS'], spawnRegion: 'SOUTH' , evolutionLevel: 3},

        // SUDOESTE (Costa Abissal)
        { e: '🐉', sprite: 'img/sprites/Novos 8bits/boss/centopeia-metalica-3.png', name: 'Hidra Venenosa', hp: 250, atk: 26, mp: 3, range: 2, abilities: ['poison', 'lifesteal'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['ABYSSAL', 'VENOM'], fav: ['WATER'], spawnRegion: 'SW' },

        // OESTE (Floresta)
        { e: '🌳', sprite: 'img/sprites/Novos Aquarela/slendertree2.png', name: 'Árvore Umbralina', hp: 280, atk: 22, mp: 2, range: 1, abilities: ['lifesteal', 'bind'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['SILVESTRE', 'UMBRAL'], fav: ['FOREST'], spawnRegion: 'WEST' },

        // NOROESTE (Montanha)
        { e: '🐲', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-5.png', name: 'Wyvern Ancião', hp: 230, atk: 32, mp: 5, range: 1, abilities: ['flying', 'pierce'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['ROCK', 'WING'], fav: ['MOUNTAIN'], spawnRegion: 'NW' },

        // NORTE (Neve)
        { e: '❄️', sprite: 'img/sprites/Novos Aquarela/wendigo.png', name: 'Wendigo', hp: 240, atk: 35, mp: 5, range: 1, abilities: ['freeze', 'lifesteal'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['ICE', 'UMBRAL'], fav: ['SNOW'], spawnRegion: 'NORTH' , evolutionLevel: 2},

        // NORDESTE (Planície / Tormenta)
        { e: '👼', sprite: 'img/sprites/Novos Aquarela/archangel-2.png', name: 'Arcanjo Caído', hp: 200, atk: 38, mp: 5, range: 2, abilities: ['flying', 'electric'], minLevel: 1, maxLevel: 99, filter: 'none', tags: ['CELESTIAL', 'ELECTRIC'], fav: ['PLAINS'], spawnRegion: 'NE' },

        // CENTRO (Chefe Final Supremo)
        { e: '🌌', sprite: 'img/sprites/Novos 8bits/leaders/angel.png', name: 'Leviatã Umbral', hp: 600, atk: 50, mp: 4, range: 3, abilities: ['corte_amplo', 'crystal_skin'], minLevel: 5, maxLevel: 99, filter: 'none', tags: ['ABYSSAL', 'UMBRAL', 'MYSTIC'], fav: ['WATER', 'ASHES'], spawnRegion: 'CENTER' , evolutionLevel: 3},

        // NOVOS BOSSES 8-BIT
        { e: '🐋', sprite: 'img/sprites/Novos 8bits/boss/leviatan-3.png', name: 'Bake-Kujira', hp: 450, atk: 42, mp: 4, range: 2, abilities: ['dive', 'lifesteal', 'bind'], minLevel: 4, maxLevel: 99, filter: 'none', tags: ['ABYSSAL', 'UMBRAL'], fav: ['WATER'], spawnRegion: 'SW' },
        { e: '🐋', sprite: 'img/boss/baleia_cosmica.png', name: 'Baleia Cósmica', hp: 500, atk: 40, mp: 5, range: 2, abilities: ['flying', 'crystal_skin'], minLevel: 4, maxLevel: 99, filter: 'none', tags: ['CELESTIAL', 'MYSTIC'], fav: ['PLAINS'], spawnRegion: 'NE' },
        { e: '👑', sprite: 'img/sprites/Novos Aquarela/eldking-2.png', name: 'Rei Lich de Eldorado', hp: 420, atk: 45, mp: 4, range: 2, abilities: ['lifesteal', 'bind', 'counter'], minLevel: 4, maxLevel: 99, filter: 'none', tags: ['UMBRAL', 'SAND'], fav: ['DESERT', 'ASHES'], spawnRegion: 'EAST' },
        { e: '🐍', sprite: 'img/boss/grootslang.png', name: 'Grootslang', hp: 480, atk: 38, mp: 4, range: 1, abilities: ['carapace', 'poison', 'corte_amplo'], minLevel: 4, maxLevel: 99, filter: 'none', tags: ['PRIMAL', 'VENOM'], fav: ['SWAMP', 'MOUNTAIN'], spawnRegion: 'SOUTH' },
        { e: '🐢', sprite: 'img/boss/rei_tartaruga_alado.png', name: 'Rei Tartaruga Alado', hp: 460, atk: 34, mp: 4, range: 1, abilities: ['flying', 'carapace', 'counter'], minLevel: 4, maxLevel: 99, filter: 'none', tags: ['WING', 'CARAPACE', 'ROCK'], fav: ['MOUNTAIN'], spawnRegion: 'NW' }
    ],
    ELITES: [
        // Fogo / Vulcânico
        { e: '🧞‍♂️', sprite: 'img/sprites/Novos Aquarela/plaguedoctor-2-fire.png', name: 'Ifrit', hp: 120, atk: 22, mp: 4, range: 2, abilities: ['burn', 'dodge'], minLevel: 2, filter: 'none', tags: ['FIRE', 'MYSTIC'], fav: ['ASHES'] },
        { e: '🦅', sprite: 'img/sprites/Novos Aquarela/bemtevi-2-fire.png', name: 'Fênix', hp: 90, atk: 18, mp: 5, range: 2, abilities: ['flying', 'burn'], minLevel: 2, filter: 'none', tags: ['FIRE', 'WING'], fav: ['ASHES'] },
        { e: '🔥', sprite: 'img/sprites/Novos Aquarela/horse-2-headlessmula.png', name: 'Mula sem Cabeça', hp: 130, atk: 20, mp: 6, range: 1, abilities: ['hit_run', 'burn'], minLevel: 2, filter: 'none', tags: ['FIRE', 'STALKER'], fav: ['ASHES', 'PLAINS'] },
        { e: '🐍', sprite: 'img/sprites/Novos 8bits/units/headless-mula.png', name: 'Boitatá', hp: 140, atk: 24, mp: 4, range: 1, abilities: ['burn', 'camouflage'], minLevel: 3, filter: 'none', tags: ['FIRE', 'VENOM'], fav: ['SWAMP', 'FOREST'] },
        { e: '🐕', sprite: 'img/sprites/Novos 8bits/boss/boitata.png', name: 'Cérbero', hp: 150, atk: 26, mp: 4, range: 1, abilities: ['lifesteal', 'burn'], minLevel: 2, filter: 'none', tags: ['FIRE', 'UMBRAL'], fav: ['ASHES', 'SWAMP'] , evolutionLevel: 2},
        { e: '🦣', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-14.png', name: 'Mamute Colossal', hp: 200, atk: 24, mp: 3, range: 1, abilities: ['carapace', 'stun'], minLevel: 2, filter: 'none', tags: ['ICE', 'PRIMAL'], fav: ['SNOW'] , evolutionLevel: 2},

        // Neve
        { e: '🐻‍❄️', sprite: 'img/sprites/Novos 8bits/units/mamute.png', name: 'Urso de Guerra', hp: 160, atk: 25, mp: 3, range: 1, abilities: ['carapace', 'stun'], minLevel: 2, filter: 'none', tags: ['ICE', 'PRIMAL'], fav: ['SNOW'] },
        { e: '🦍', sprite: 'img/sprites/Novos 8bits/boss/urso-polar-guerra.png', name: 'Yeti', hp: 180, atk: 22, mp: 3, range: 1, abilities: ['freeze', 'corte_amplo'], minLevel: 2, filter: 'none', tags: ['ICE', 'ROCK'], fav: ['SNOW'] , evolutionLevel: 2},
        { e: '🐺', sprite: 'img/sprites/Novos 8bits/boss/yeti.png', name: 'Lobisomem', hp: 110, atk: 28, mp: 5, range: 1, abilities: ['lifesteal', 'swift'], minLevel: 2, filter: 'none', tags: ['ICE', 'STALKER'], fav: ['SNOW', 'FOREST'] , evolutionLevel: 2},

        // Floresta / Pântano
        { e: '🐊', sprite: 'img/sprites/Novos Aquarela/forma-base--mude-a-pose.png', name: 'Cuca', hp: 110, atk: 15, mp: 3, range: 3, abilities: ['poison', 'bind'], minLevel: 2, filter: 'none', tags: ['VENOM', 'MYSTIC'], fav: ['SWAMP'] , evolutionLevel: 2},
        { e: '🦅', sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png', name: 'Tuiuiú Guardião', hp: 125, atk: 19, mp: 5, range: 2, abilities: ['flying', 'swift'], minLevel: 2, filter: 'none', tags: ['WING', 'SILVESTRE'], fav: ['SWAMP', 'PLAINS'] , evolutionLevel: 2},
        { e: '🦅', sprite: 'img/sprites/Novos 8bits/units/tuiuiu.png', name: 'Grifo', hp: 130, atk: 20, mp: 5, range: 1, abilities: ['flying', 'swift'], minLevel: 2, filter: 'none', tags: ['WING', 'SILVESTRE'], fav: ['FOREST', 'MOUNTAIN'] , evolutionLevel: 2},
        { e: '👻', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T232133.526.png', name: 'Banshee', hp: 95, atk: 18, mp: 4, range: 2, abilities: ['dodge', 'bind'], minLevel: 2, filter: 'none', tags: ['UMBRAL', 'MYSTIC'], fav: ['SWAMP'] , evolutionLevel: 2},

        // Deserto / Planície / Tempestade
        { e: '🪱', sprite: 'img/sprites/Novos 8bits/units/banshe.png', name: 'Verme de Areia', hp: 150, atk: 26, mp: 3, range: 1, abilities: ['camouflage', 'stun'], minLevel: 2, filter: 'none', tags: ['SAND', 'STALKER'], fav: ['DESERT'] , evolutionLevel: 2},
        { e: '🐎', sprite: 'img/sprites/Novos Aquarela/horse-2.png', name: 'Pégaso', hp: 100, atk: 16, mp: 6, range: 1, abilities: ['flying', 'hit_run'], minLevel: 2, filter: 'none', tags: ['WING', 'CELESTIAL'], fav: ['PLAINS'] },
        { e: '🦅', sprite: 'img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png', name: 'Ziz', hp: 140, atk: 22, mp: 5, range: 2, abilities: ['flying', 'electric'], minLevel: 3, filter: 'none', tags: ['WING', 'ELECTRIC'], fav: ['PLAINS', 'MOUNTAIN'] },
        { e: '🐂', sprite: 'img/boss/mino.png', name: 'Minotauro da Tormenta', hp: 170, atk: 28, mp: 4, range: 1, abilities: ['corte_amplo', 'electric'], minLevel: 3, filter: 'none', tags: ['PRIMAL', 'ELECTRIC'], fav: ['PLAINS'] , evolutionLevel: 2},

        // Abissal / Montanha / Umbral
        { e: '🦕', sprite: 'img/sprites/Novos 8bits/boss/minotauro.png', name: 'Plessiossauro', hp: 160, atk: 22, mp: 4, range: 1, abilities: ['dive', 'swift'], minLevel: 2, filter: 'none', tags: ['ABYSSAL', 'PRIMAL'], fav: ['WATER'] },
        { e: '🐉', sprite: 'img/sprites/Novos Aquarela/pokemon-base-sprite-14.png', name: 'Wyvern de Pedra', hp: 150, atk: 20, mp: 4, range: 1, abilities: ['flying', 'carapace'], minLevel: 2, filter: 'none', tags: ['ROCK', 'WING'], fav: ['MOUNTAIN'] },
        { e: '🎃', sprite: 'img/sprites/Novos Aquarela/pokemon-upgrade-mega-17.png', name: 'Cavaleiro Sem Cabeça', hp: 140, atk: 25, mp: 5, range: 1, abilities: ['hit_run', 'lifesteal'], minLevel: 3, filter: 'none', tags: ['UMBRAL', 'STALKER'], fav: ['DESERT', 'ASHES'] , evolutionLevel: 2}
    ]
};



const ALL_BEASTS = [...BEASTS.LAND, ...BEASTS.WATER, ...BEASTS.SNOW, ...BEASTS.BOSSES];

// ==========================================
// MAPA HARDCODED DE SPRITES DAS BESTAS PARA BESTIÁRIO
// Garante que cada besta tenha o caminho correto do sprite
// ==========================================
const BEAST_SPRITE_MAP = {
    "Abismo Carmesim": "img/sprites/Novos Aquarela/darkdragon-2.png",
    "Anjo": "img/sprites/Novos Aquarela/archangel.png",
    "Anjo Vingador": "img/sprites/Novos Aquarela/archangel.png",
    "Anubis": "img/sprites/Novos Aquarela/pokemon-base-sprite-6.png",
    "Aparição Argêntea": "img/sprites/Novos Aquarela/frostghost-warrior-3.png",
    "Apófis": "img/sprites/Novos Aquarela/pr--evolu--o--downgrade---beb-- (3).png",
    "Aranha Gigante": "img/sprites/Novos 8bits/boss/manticore.png",
    "Aravata": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-14.png",
    "Arcanjo Caído": "img/sprites/Novos Aquarela/archangel-2.png",
    "Arcanjo Celestial": "img/sprites/Novos Aquarela/archangel.png",
    "Arqueira": "img/sprites/Novos Aquarela/forestelf-archer.png",
    "Arqueira Elfa": "img/sprites/Novos 8bits/leaders/elf-archer-2.png",
    "Arquimago": "img/sprites/Novos Aquarela/mage.png",
    "Assassino Sombrio": "img/sprites/assassin.png",
    "Bake-Kujira": "img/sprites/Novos 8bits/boss/bake-kujira.png",
    "Baleia": "img/sprites/Novos 8bits/units/whale.png",
    "Baleia Cósmica": "img/boss/baleia_cosmica.png",
    "Banshee": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T232133.526.png",
    "Basilisco": "img/sprites/Novos 8bits/boss/basilisco.png",
    "Bem-te-vi": "img/sprites/Novos Aquarela/bemtevi.png",
    "Bigfoot": "img/sprites/Novos 8bits/units/bigfoot.png",
    "Bode da Neve": "img/units/bode_da_neve.png",
    "Boitatá": "img/sprites/Novos 8bits/boss/boitata.png",
    "Boto": "img/sprites/Novos 8bits/units/boto-dia.png",
    "Brontossauro": "img/sprites/Novos 8bits/boss/mokele-mbembe.png",
    "Bruto das Dunas": "img/sprites/bruto_das_dunas.png",
    "Bruxa": "img/sprites/Novos Aquarela/witch.png",
    "Canguru": "img/sprites/Novos 8bits/units/canguru.png",
    "Canguru Rochoso": "img/sprites/Novos 8bits/boss/rock-canguru.png",
    "Capelobo": "img/sprites/Novos 8bits/boss/capelobo.png",
    "Caranguejo Blindado": "img/units/caranguejo.png",
    "Cavaleiro Lunar": "img/sprites/Novos Aquarela/pokemon-base-sprite-24.png",
    "Cavaleiro Sem Cabeça": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-17.png",
    "Cavaleiro Templário": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-15.png",
    "Cavalo": "img/sprites/Novos Aquarela/horse.png",
    "Caçador": "img/sprites/Novos Aquarela/hunter.png",
    "Caçador Feroz": "img/sprites/Novos Aquarela/hunter.png",
    "Caçador Ocre": "img/sprites/cacador_ocre.png",
    "Centauro Espectral": "img/sprites/Novos 8bits/leaders/mystic-centaur.png",
    "Centopeia Metálica": "img/sprites/Novos 8bits/boss/centopeia-metalica-3.png",
    "Cerberus Sanguinário": "img/sprites/Novos 8bits/boss/cerberus.png",
    "Cervo": "img/sprites/Novos Aquarela/cervo.png",
    "Cervo da Neve": "img/sprites/Novos Aquarela/cervo-2-snow.png",
    "Chefe Orc": "img/sprites/Novos Aquarela/orclord.png",
    "Cobra": "img/sprites/Novos 8bits/units/snake.png",
    "Coelho": "img/units/coelho.png",
    "Colosso Umbral": "img/sprites/Novos Aquarela/darkdragon-3.png",
    "Coruja": "img/sprites/Novos 8bits/units/moon-owl.png",
    "Coruja Lunar": "img/sprites/Novos 8bits/units/moon-owl.png",
    "Coruja Maga": "img/sprites/Novos 8bits/boss/coruja-mage.png",
    "Coruja Umbral": "img/sprites/Novos 8bits/units/coruja-umbral.png",
    "Corvo": "img/sprites/Novos Aquarela/crow.png",
    "Crocodilo": "img/boss/spino.png",
    "Cthullu": "img/sprites/Novos Aquarela/cthulhu.png",
    "Cuca": "img/sprites/Novos Aquarela/forma-base--mude-a-pose.png",
    "Cão Infernal": "img/sprites/Novos 8bits/units/hotweiler.png",
    "Cérbero": "img/sprites/Novos 8bits/boss/cerberus.png",
    "Demônio da Lâmina": "img/sprites/blade-demon.png",
    "Devorador das Sombras": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-tudo--souless--no-background--realist-.png",
    "Dino Blindado": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--7.png",
    "Doutor da Praga": "img/sprites/Novos Aquarela/plaguedoctor.png",
    "Doutor da Praga Ígneo": "img/sprites/Novos 8bits/leaders/plague-doctor-fire.png",
    "Dragão Esqueleto": "img/sprites/Novos Aquarela/pokemon-base-sprite-12.png",
    "Dragão Sombrio": "img/sprites/Novos Aquarela/darkdragon.png",
    "Dragão da Luz": "img/sprites/Novos Aquarela/pokemon-base-sprite-5.png",
    "Dragão da Terra": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T232637.079.png",
    "Dragão de Fogo": "img/sprites/Novos Aquarela/pokemon-base-sprite-7.png",
    "Dragão do Gelo": "img/sprites/Novos 8bits/boss/ice-dragon.png",
    "Dragão-Morcego": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--6.png",
    "Elefante": "img/sprites/Novos Aquarela/forma-base-atual-2.png",
    "Elfo da Floresta": "img/sprites/Novos Aquarela/forestelf-archer.png",
    "Enguia Elétrica": "img/sprites/Novos 8bits/units/snake.png",
    "Entidade Ancestral I": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0017.png",
    "Entidade Ancestral II": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0019.png",
    "Entidade Ancestral III": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0020.png",
    "Entidade Ancestral IV": "img/sprites/Novos 8bits/boss/IMG-20261118-WA0021.png",
    "Escorpião": "img/sprites/Novos 8bits/units/scorpion.png",
    "Escorpião Ancião": "img/units/escorpiao_imperador.png",
    "Espectro Violeta": "img/sprites/Novos Aquarela/frostghost-warrior-2.png",
    "Esqueleto Guerreiro": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-tudo--pose-de-ataque--souless--no-background--realist--1.png",
    "Feiticeira": "img/sprites/Novos 8bits/leaders/feiticeira.png",
    "Feiticeira Elemental": "img/sprites/Novos Aquarela/forma-base--fa-a-um-personagem-parecido-com-esse--mas-mude-tudo.png",
    "Feiticeira Umbral": "img/sprites/Novos 8bits/leaders/feiticeira-umbral.png",
    "Feiticeira da Areia": "img/sprites/Novos 8bits/leaders/feiticeira-sand.png",
    "Feiticeira da Luz": "img/sprites/Novos 8bits/leaders/feiticeira-luz.png",
    "Feiticeira da Tempestade": "img/sprites/Novos 8bits/leaders/feiticeira-tempestade.png",
    "Feiticeira das Plantas": "img/sprites/Novos 8bits/leaders/feiticeira-plant.png",
    "Feiticeira do Fogo": "img/sprites/Novos 8bits/leaders/feiticeira-fogo.png",
    "Feiticeira do Gelo": "img/sprites/Novos 8bits/leaders/feiticeira-gelo.png",
    "Feiticeira do Metal": "img/sprites/Novos 8bits/leaders/feiticeira-metal.png",
    "Feiticeira do Sangue": "img/sprites/Novos 8bits/leaders/feiticeira-sangue.png",
    "Fenghuang": "img/sprites/Novos Aquarela/plaguedoctor-3-fire.png",
    "Filhote Alado": "img/sprites/Novos Aquarela/pokemon-downgrade-baby (51).png",
    "Filhote Aquático": "img/sprites/Novos Aquarela/pokemon-base-sprite-8.png",
    "Filhote Elétrico": "img/sprites/Novos Aquarela/pokemon-downgrade-baby-3.png",
    "Filhote Gélido": "img/sprites/Novos Aquarela/pokemon-downgrade-baby-5.png",
    "Filhote Sagrado": "img/sprites/Novos Aquarela/pokemon-downgrade-baby (50).png",
    "Filhote Silvestre": "img/sprites/Novos Aquarela/frostghost-warrior.png",
    "Filhote Sombrio": "img/sprites/Novos Aquarela/pokemon-downgrade-baby-1.png",
    "Filhote Terrestre": "img/sprites/Novos Aquarela/pokemon-base-sprite-21.png",
    "Filhote de Baleia": "img/sprites/Novos 8bits/baby/baby-whale.png",
    "Filhote de Banshee": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-1.png",
    "Filhote de Centopeia": "img/sprites/Novos 8bits/baby/baby-centopeia-metalica.png",
    "Filhote de Hotweiler": "img/units/filhote_hotweiler.png",
    "Filhote de Leviatã": "img/sprites/Novos 8bits/boss/baby-leviatan.png",
    "Filhote de Tartaruga": "img/sprites/Novos 8bits/baby/baby-turtle.png",
    "Filhote de Trent": "img/sprites/Novos Aquarela/slendertree.png",
    "Filhote de Tuiuiú": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png",
    "Fornalha": "img/sprites/Novos 8bits/boss/ifrit.png",
    "Fênix": "img/sprites/Novos Aquarela/bemtevi-2-fire.png",
    "Gatuno": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-rogue--no-background--realist- (1).png",
    "Goblin Saqueador": "img/sprites/goblin.png",
    "Golem Rochoso Zumbi": "img/sprites/Novos Aquarela/rockrex-2.png",
    "Golem de Gelo": "img/sprites/Novos 8bits/boss/ice-golem.png",
    "Golem de Lava": "img/sprites/lava_golem.png",
    "Golem de Pedra": "img/sprites/Novos Aquarela/rockrex-2.png",
    "Grifo": "img/sprites/Novos 8bits/units/grifo.png",
    "Grifo-Coruja": "img/sprites/Novos 8bits/boss/grifo-coruja.png",
    "Grootslang": "img/sprites/Novos 8bits/boss/grootslang.png",
    "Guardião das Areias": "img/sprites/guardiao_das_areias.png",
    "Guerreiro Fantasma": "img/sprites/Novos Aquarela/frostghost-warrior.png",
    "Gárgula Anciã": "img/sprites/Novos 8bits/leaders/gargula.png",
    "Gárgula Cinzenta": "img/sprites/gargula_cinzenta.png",
    "Hidra Venenosa": "img/sprites/Novos 8bits/boss/grootslang.png",
    "Hipocampo": "img/sprites/Novos 8bits/units/hipocampo.png",
    "Hotweiler": "img/sprites/Novos 8bits/units/hotweiler.png",
    "Hotweiler Ancião": "img/units/hotweiler_anciao.png",
    "Ifrit": "img/sprites/Novos Aquarela/plaguedoctor-2-fire.png",
    "Jackalope": "img/sprites/Novos 8bits/units/jackalope.png",
    "Javali": "img/sprites/Novos 8bits/units/javali.png",
    "Kraken": "img/sprites/Novos Aquarela/cthulhu-2.png",
    "Lagarto": "img/sprites/Novos 8bits/units/lizard.png",
    "Lagarto Escarlate": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----um-lagarto-guerreiro--no-background--realist-.png",
    "Lagarto de Fogo": "img/sprites/Novos Aquarela/pokemon-base-sprite-20.png",
    "Lagarto de Gola": "img/sprites/Novos Aquarela/pokemon-downgrade-baby-9.png",
    "Leviatã": "img/boss/leviata.png",
    "Leviatã Alfa": "img/sprites/Novos 8bits/boss/leviata-formab.png",
    "Leviatã Umbral": "img/boss/leviata.png",
    "Leão": "img/sprites/Novos 8bits/units/lion.png",
    "Leão Selvagem": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-02T210914.694.png",
    "Leão do Céu": "img/sprites/Novos Aquarela/pokemon-upgrade-mega - 2026-12-02T210912.495.png",
    "Lobisomem": "img/units/lobo_alfa.png",
    "Lobo": "img/units/lobo.png",
    "Lobo do Inverno": "img/units/lobo_alfa.png",
    "Lord Vampiro": "img/sprites/Novos Aquarela/forma-base--diminua-o-overdesign-e-remova-as-asas.png",
    "Macaco": "img/sprites/Novos 8bits/units/monkey.png",
    "Mago da Morte": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--10.png",
    "Mamute Colossal": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-14.png",
    "Manticora": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (5).png",
    "Mapinguari": "img/sprites/Novos 8bits/boss/mapinguari.png",
    "Matriarca Harpia": "img/sprites/Novos 8bits/leaders/harpia.png",
    "Medusa": "img/sprites/Novos 8bits/leaders/medusa.png",
    "Medusa Górgona": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega- (4).png",
    "Mega Besta Cósmica": "img/sprites/Novos 8bits/units/pokemon-upgrade-mega (42).png",
    "Mega Besta Lunar": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-2.png",
    "Mega Besta Solar": "img/sprites/Novos 8bits/units/pokemon-upgrade-mega (4).png",
    "Mega Besta Terrestre": "img/sprites/Novos 8bits/units/pokemon-upgrade-mega (9).png",
    "Minotauro": "img/sprites/Novos 8bits/boss/minotauro.png",
    "Minotauro da Tormenta": "img/boss/mino.png",
    "Mistério de Cinzas": "img/sprites/misterio_de_cinzas.png",
    "Morcego": "img/sprites/Novos 8bits/units/bat.png",
    "Morcego Sanguinário": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-12.png",
    "Morsa": "img/units/morsa.png",
    "Morto-Vivo de Eldorado": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-18.png",
    "Mosassauro": "img/sprites/Novos 8bits/units/mosassauro.png",
    "Mula sem Cabeça": "img/sprites/Novos Aquarela/horse-2-headlessmula.png",
    "Necromante": "img/sprites/Novos Aquarela/necromante.png",
    "Nessie": "img/sprites/Novos 8bits/boss/ness.png",
    "Ogro Azul": "img/sprites/blue_ogre.png",
    "Ouriço Elétrico": "img/sprites/Novos 8bits/units/eletric-hedgehog.png",
    "Papabard": "img/sprites/Novos 8bits/units/papabard.png",
    "Pesadelo": "img/sprites/Novos 8bits/units/nightmare.png",
    "Pinguim": "img/sprites/Novos Aquarela/pokemon-base-sprite-9.png",
    "Pinguim Deslizante": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-9.png",
    "Pinguim Imperador": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-8.png",
    "Plessiossauro": "img/sprites/Novos 8bits/boss/plessio.png",
    "Porco-Espinho Elétrico": "img/sprites/Novos 8bits/units/eletric-hedgehog.png",
    "Príncipe Elfo Sombrio": "img/sprites/Novos 8bits/leaders/darkelf-prince.png",
    "Pássaro": "img/sprites/passaro.png",
    "Pássaro Trovão": "img/sprites/Novos 8bits/units/thunderbird.png",
    "Pégaso": "img/sprites/Novos Aquarela/horse-2.png",
    "Qilin": "img/sprites/Novos Aquarela/cervo-2-peryton.png",
    "Rainha do Gelo": "img/sprites/Novos Aquarela/pokemon-base-sprite (1).png",
    "Raposa": "img/sprites/Novos Aquarela/pokemon-base-sprite-17.png",
    "Raposa de Fogo": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--5.png",
    "Raposa de Quatro Caudas": "img/sprites/Novos Aquarela/forma-base-atual.png",
    "Rato": "img/sprites/Novos 8bits/units/giant rat.png",
    "Rei Bárbaro": "img/sprites/Novos 8bits/leaders/human-king-dia.png",
    "Rei Humano": "img/sprites/Novos 8bits/leaders/human-king-dia.png",
    "Rei Leão": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-02T210914.694.png",
    "Rei Lich de Eldorado": "img/sprites/Novos Aquarela/eldking-2.png",
    "Rei Tartaruga Alado": "img/sprites/Novos 8bits/units/winged-turtleking.png",
    "Rei dos Ratos": "img/sprites/Novos 8bits/boss/ratking.png",
    "Saci-Pererê": "img/sprites/Novos 8bits/units/perere.png",
    "Salamandra": "img/units/salamandra.png",
    "Sapo": "img/sprites/Novos 8bits/units/frog.png",
    "Sapo Fantasma": "img/sprites/Novos 8bits/units/ghost-frog.png",
    "Sapo Guerreiro": "img/sprites/Novos 8bits/units/frog-warrior.png",
    "Sapo de Fogo": "img/sprites/Novos 8bits/units/fire-frog.png",
    "Sauropode Ancião": "img/sprites/Novos Aquarela/pokemon-base-sprite-14.png",
    "Sentinela Glacial": "img/sprites/sentinela_glacial.png",
    "Ser Tempestuoso": "img/sprites/Novos Aquarela/forma-base--fa-a-uma-personagem-inspirado-nesse--mas-mude-algumas-coisas----uma-naga--no-background--realist-.png",
    "Sereia": "img/sprites/Novos Aquarela/forma-base--corrija-a-cauda-e-o-overdesign.png",
    "Sátiro": "img/sprites/Novos 8bits/units/satiro.png",
    "Súcubo": "img/sprites/Novos 8bits/leaders/succubus.png",
    "Súcubo Voraz": "img/sprites/Novos Aquarela/pokemon-base-sprite - 2026-12-03T231514.258.png",
    "T-Rex": "img/sprites/Novos Aquarela/rockrex.png",
    "Tamanduá": "img/sprites/Novos 8bits/units/tamandua.png",
    "Tartaruga": "img/sprites/Novos 8bits/units/turtle.png",
    "Templário": "img/sprites/Novos 8bits/leaders/templar-3.png",
    "Tigre": "img/sprites/Novos 8bits/units/tiger.png",
    "Tigre Dente-de-Sabre": "img/sprites/Novos Aquarela/pr--evolu--o--downgrade---beb-- (4).png",
    "Treeslender": "img/sprites/Novos Aquarela/slendertree.png",
    "Trent": "img/sprites/Novos Aquarela/slendertree.png",
    "Tritão": "img/sprites/Novos 8bits/units/tritao.png",
    "Tubarão": "img/sprites/Novos 8bits/units/shark.png",
    "Tubarão Zumbi": "img/sprites/Novos 8bits/units/zombie-shark.png",
    "Tuiuiú": "img/sprites/Novos 8bits/units/tuiuiu.png",
    "Tuiuiú Guardião": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png",
    "Unicórnio": "img/sprites/Novos 8bits/units/unicorn.png",
    "Urso": "img/sprites/Novos 8bits/units/bear.png",
    "Urso de Guerra": "img/sprites/Novos 8bits/boss/urso-polar-guerra.png",
    "Urso-Coruja": "img/sprites/Novos 8bits/boss/urso-coruja.png",
    "Vampiro Ancião": "img/sprites/Novos Aquarela/pokemon-base-sprite (2).png",
    "Vampiro Errante": "img/units/vampiro.png",
    "Verme da Areia": "img/sprites/Novos 8bits/boss/sand-worm.png",
    "Verme de Areia": "img/sprites/Novos 8bits/boss/sand-worm.png",
    "Vigia Abissal": "img/sprites/vigia_abissal.png",
    "Wendigo": "img/sprites/Novos Aquarela/wendigo.png",
    "Wyvern Ancião": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-5.png",
    "Wyvern de Pedra": "img/sprites/Novos Aquarela/pokemon-base-sprite-14.png",
    "Yeti": "img/sprites/Novos 8bits/boss/yeti.png",
    "Yeti Atirador": "img/sprites/Novos 8bits/boss/yeti.png",
    "Yurei": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-19.png",
    "Ziz": "img/sprites/Novos Aquarela/evolu--o-superior--upgrade---mega--3.png",
    "Zumbi": "img/sprites/Novos 8bits/units/zombie.png",
    "Zumbi Ancião": "img/sprites/Novos Aquarela/pokemon-upgrade-mega-20.png",
    "Águia Real": "img/units/aguia.png",
    "Árvore Umbralina": "img/sprites/Novos Aquarela/slendertree2.png",
};

const ARTIFACTS = [
    { id: 'art_hp', sprite: 'img/sprites/Novos 8bits/units/headless-mula.png', name: 'Cálice Vital', icon: null, desc: '+15 HP Máx (Tropas).', cost: 15, rarity: 'rare', color: 'var(--rarity-rare)' },
    { id: 'art_atk', sprite: 'img/sprites/itens/sword.png', name: 'Lâmina de Sangue', icon: null, desc: '+8 Ataque (Tropas).', cost: 20, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_move', sprite: 'img/sprites/itens/boots.png', name: 'Botas de Hermes', icon: null, desc: '+1 Movimento pro Herói.', cost: 15, rarity: 'rare', color: 'var(--rarity-rare)' },
    { id: 'art_tame', sprite: 'img/sprites/itens/amuleto_olho.png', name: 'Anel do Domador', icon: null, desc: '+20% chance de Domar.', cost: 18, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_gold', sprite: 'img/sprites/itens/coin.png', name: 'Moeda Real', icon: null, desc: 'Saquear Vilas = ouro em dobro.', cost: 18, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_shield', sprite: 'img/sprites/itens/shield.png', name: 'Escudo de Aegis', icon: null, desc: 'Reduz dano recebido em 15%.', cost: 18, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_crown', sprite: 'img/sprites/itens/crown_lion.png', name: 'Coroa da Liderança', icon: null, desc: 'Limite do exército +1.', cost: 22, rarity: 'legendary', color: 'var(--rarity-legendary)' },
    { id: 'art_hourglass', sprite: 'img/sprites/hourglass.png', name: 'Ampulheta', icon: null, desc: 'Herói cura 5 HP/turno.', cost: 20, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_wind', sprite: 'img/sprites/itens/wings_icarus.png', name: 'Capa do Vento', icon: null, desc: '+25% Esquiva (Tropas).', cost: 20, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_armor', sprite: 'img/sprites/itens/carapace_shield.png', name: 'Manopla de Aço', icon: null, desc: '+15% Defesa Base (Tropas).', cost: 18, rarity: 'rare', color: 'var(--rarity-rare)' },
    { id: 'art_crystal', sprite: 'img/sprites/itens/magic.png', name: 'Cristal de Mana', icon: null, desc: 'Herói ganha +1 Alcance e +5 ATK.', cost: 25, rarity: 'legendary', color: 'var(--rarity-legendary)' },
    { id: 'art_blood', sprite: 'img/sprites/itens/vampiric_fangs.png', name: 'Colar Vampírico', icon: null, desc: 'Tropas ganham +20% Roubo de Vida.', cost: 22, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_umbral_seal', sprite: 'img/sprites/itens/espelho.png', name: 'Selo do Umbral', icon: null, desc: 'Todas as suas feras ganham a tag Umbral.', cost: 22, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_celestial_seal', sprite: 'img/sprites/itens/espelho_quebrado.png', name: 'Selo Celestial', icon: null, desc: 'Todas as suas feras ganham a tag Celestial.', cost: 22, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_omega', sprite: 'img/sprites/itens/reliquia_antiga.png', name: 'Coração do Infinito', icon: null, desc: '+20 HP, +5 ATK e +1 Limite de Exército.', cost: 999, rarity: 'legendary', color: '#ff00ff' },
    { id: 'art_predator_lasso', sprite: 'img/sprites/itens/hunter_bow.png', name: 'O Laço do Predador', icon: null, desc: '+30% chance de Domar. Falha: O alvo revida com DANO DUPLO e fica imune à doma no turno.', cost: 30, rarity: 'epic', color: 'var(--rarity-epic)' },
    { id: 'art_bandit_badge', sprite: 'img/sprites/itens/coin.png', name: 'Insígnia do Bandido', icon: null, desc: 'Recebe +2 de Ouro ao abater unidades inimigas.', cost: 20, rarity: 'rare', color: 'var(--rarity-rare)' },

    // ==========================================
    // ARTEFATOS ÔMEGA (Drop Exclusivo de Chefes de Região)
    // ==========================================
    { id: 'art_omega_east', sprite: 'img/sprites/itens/reliquia_antiga.png', name: 'Coroa do Sol Escaldante', icon: null, desc: 'Relíquia do Rei Leão. Suas feras ganham Bater e Correr e +2 de Movimento. Se o terreno for Areia, atacam duas vezes.', tier: 'omega', region: 'EAST' },

    { id: 'art_omega_se', sprite: 'img/sprites/itens/flame_sword.png', name: 'Núcleo Derretido', icon: null, desc: 'Relíquia da Fornalha. Aliados ficam imunes a Fogo. O chão sob os inimigos sempre conta como Floresta em Chamas (dano por turno).', tier: 'omega', region: 'SE' },

    { id: 'art_omega_south', sprite: 'img/sprites/itens/venom_dagger.png', name: 'Mandíbula Ferrugínea', icon: null, desc: 'Relíquia da Centopeia. Seus ataques ignoram a defesa do terreno inimigo e aplicam Veneno e Choque simultaneamente.', tier: 'omega', region: 'SOUTH' },

    { id: 'art_omega_sw', sprite: 'img/sprites/itens/potion.png', name: 'Pérola das Profundezas', icon: null, desc: 'Relíquia da Hidra Venenosa. Suas unidades ganham Mergulho. Atacar a partir da água cura o atacante em 50% do dano causado.', tier: 'omega', region: 'SW' },

    { id: 'art_omega_west', sprite: 'img/sprites/itens/calice_carmesim.png', name: 'Raiz do Mundo Sombrio', icon: null, desc: 'Relíquia da Árvore Umbralina. No final do turno, seu exército cura 25% do HP Máximo (50% se estiverem em Floresta/Pântano).', tier: 'omega', region: 'WEST' },

    { id: 'art_omega_nw', sprite: 'img/sprites/itens/carapace_shield.png', name: 'Placa Tectônica', icon: null, desc: 'Relíquia do Wyvern Ancião. Suas unidades terrestres ganham +40% de Defesa Permanente e imunidade a empurrões.', tier: 'omega', region: 'NW' },

    { id: 'art_omega_north', sprite: 'img/sprites/itens/frost_armor.png', name: 'Presa do Zero Absoluto', icon: null, desc: 'Relíquia do Wendigo. Qualquer inimigo que causar dano às suas unidades sofrerá Congelamento instantâneo.', tier: 'omega', region: 'NORTH' },

    { id: 'art_omega_ne', sprite: 'img/sprites/itens/thunder_amulet.png', name: 'Auréola da Tormenta', icon: null, desc: 'Relíquia do Arcanjo Caído. Todo seu exército ganha Voo. Seus ataques à distância disparam raios em inimigos adjacentes.', tier: 'omega', region: 'NE' }
];

// ==========================================
// SISTEMA DE CRAFTING E INFUSÃO
// ==========================================

const RECIPES = {
    'CARAPACE_SHIELD': { sprite: 'img/sprites/itens/carapace_shield.png',
        name: 'Escudo de Carapaça', icon: null,
        cost: { stone: 4, ferro: 5, gold: 20 },
        resultItem: 'CARAPACE_SHIELD',
        desc: 'Concede +15 HP e +2 ATK.'
    },
    'HUNTER_BOW': { sprite: 'img/sprites/itens/hunter_bow.png',
        name: 'Arco do Predador', icon: null,
        cost: { wood: 5, garras: 3, gold: 15 },
        resultItem: 'HUNTER_BOW',
        desc: 'Concede +1 Alcance e +5 ATK.'
    },
    'VAMPIRIC_FANGS': { sprite: 'img/sprites/itens/vampiric_fangs.png',
        name: 'Presas Vampíricas', icon: null,
        cost: { garras: 5, po_magico: 4, gold: 35 },
        resultItem: 'VAMPIRIC_FANGS',
        desc: 'Concede +8 ATK e roubo de vida de 30% do dano causado.',
        isLocked: true // Começa bloqueada! Precisa achar o pergaminho.
    },
    'THUNDER_AMULET': { sprite: 'img/sprites/itens/thunder_amulet.png',
        name: 'Amuleto da Tormenta', icon: null,
        cost: { ferro: 3, po_magico: 6, gold: 40 },
        resultItem: 'THUNDER_AMULET',
        desc: 'Concede +10% de acerto crítico e aplica Choque (reduz MP do alvo para 0).',
        isLocked: true
    },
    'FROST_ARMOR': { sprite: 'img/sprites/itens/frost_armor.png',
        name: 'Manto do Zero Absoluto', icon: null,
        cost: { ferro: 6, ervas: 4, gold: 50 },
        resultItem: 'FROST_ARMOR',
        desc: 'Concede +30 HP e congela/desacelera inimigos adjacentes no início do turno.',
        isLocked: true
    },
    'recipe_winged_boots': {
        name: 'Planta: Botas Aladas',
        icon: null,
        resultItem: 'WINGED_BOOTS',
        isLocked: true,
        cost: { gold: 50, asas: 1, boots: 1 } // Exige ouro, o recurso 'asas' coletado e a bota base
    },
    'recipe_spiked_shield': {
        name: 'Planta: Escudo Espinhoso',
        icon: null,
        resultItem: 'SPIKED_SHIELD',
        isLocked: true,
        cost: { gold: 60, veneno: 2, wooden_shield: 1 }
    }
};

// Mapa de "Polimerização" (Item Base + Catalisador = Novo Item)
const INFUSIONS = {
    'SWORD_brasa': 'FLAME_SWORD',
    'SWORD_veneno': 'VENOM_DAGGER',
    'HUNTER_BOW_brasa': 'HELLFIRE_BOW',     // Arco + Brasa = Arco do Inferno
    'CARAPACE_SHIELD_asas': 'WINGED_SHIELD', // Escudo + Asa = Escudo Alado (Ganha esquiva)
    'BOOTS_asas': 'WINGED_BOOTS'
};

const ITEMS = {
    'SWORD': { sprite: 'img/sprites/itens/sword.png', icon: null, name: 'Espada', desc: '+3 ATK (Multiplica por Nível).', equipSlot: 'weapon', type: 'equip', onEquip: (u, lvl) => { u.atk += 3 * lvl; }, onUnequip: (u, lvl) => { u.atk -= 3 * lvl; } },
    'SHIELD': { sprite: 'img/sprites/itens/shield.png', icon: null, name: 'Escudo', desc: '+15 HP Máx (Multiplica por Nível).', type: 'equip', equipSlot: 'shield', onEquip: (u, lvl) => { u.maxHp += 15 * lvl; u.hp += 15 * lvl; }, onUnequip: (u, lvl) => { u.maxHp -= 15 * lvl; u.hp = Math.min(u.hp, u.maxHp); } },
    'BOW': { sprite: 'img/sprites/itens/bow.png', icon: null, name: 'Arco Longo', desc: '+1 de Alcance.', equipSlot: 'weapon', type: 'equip', onEquip: (u, lvl) => { u.range += 1; }, onUnequip: (u, lvl) => { u.range -= 1; } },
    'BOOTS': { sprite: 'img/sprites/itens/boots.png', icon: null, name: 'Bota comum', desc: '+1 de Movimento.', type: 'equip', equipSlot: 'boots', onEquip: (u, lvl) => { u.maxMp += 1; u.mp += 1; }, onUnequip: (u, lvl) => { u.maxMp -= 1; u.mp = Math.min(u.mp, u.maxMp); } }, 'APPLE': { sprite: 'img/sprites/itens/apple.png', icon: null, name: 'Maçã Divina', desc: '+10 HP Máx.', type: 'equip', onEquip: (u, lvl) => { u.maxHp += 10 * lvl; u.hp += 10 * lvl; }, onUnequip: (u, lvl) => { u.maxHp -= 10 * lvl; u.hp = Math.min(u.hp, u.maxHp); } },
    'CROWN_LION': { sprite: 'img/sprites/itens/crown_lion.png', icon: null, name: 'Juba', desc: 'Liderança.', type: 'equip', equipSlot: 'accessory', onEquip: (u, lvl) => { if (!u.abilities.includes('leadership')) u.abilities.push('leadership'); }, onUnequip: (u, lvl) => { u.abilities = u.abilities.filter(a => a !== 'leadership'); } },
    'EEL_SPARK': { sprite: 'img/sprites/itens/eel_spark.png', icon: null, name: 'Centelha', desc: 'Eletricidade.', type: 'equip', equipSlot: 'accessory', onEquip: (u, lvl) => { if (!u.abilities.includes('electric')) u.abilities.push('electric'); }, onUnequip: (u, lvl) => { u.abilities = u.abilities.filter(a => a !== 'electric'); } },
    'HORSESHOE': { sprite: 'img/sprites/itens/horseshoe.png', icon: null, name: 'Ferradura', desc: 'Bater e Correr.', type: 'equip', equipSlot: 'accessory', onEquip: (u, lvl) => { if (!u.abilities.includes('hit_run')) u.abilities.push('hit_run'); }, onUnequip: (u, lvl) => { u.abilities = u.abilities.filter(a => a !== 'hit_run'); } },
    'CARROT': { sprite: 'img/sprites/itens/carrot.png', icon: null, name: 'Cenoura Dourada', desc: 'Ataque Rápido.',  equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { if (!u.abilities.includes('swift')) u.abilities.push('swift'); }, onUnequip: (u, lvl) => { u.abilities = u.abilities.filter(a => a !== 'swift'); } },
    'RUSTY_SWORD': { sprite: 'img/sprites/itens/rusty_sword.png', icon: null, name: 'Espada Enferrujada', desc: '+1 ATK.', equipSlot: 'weapon', type: 'equip', onEquip: (u, lvl) => { u.atk += 1 * lvl; }, onUnequip: (u, lvl) => { u.atk -= 1 * lvl; } },
    'WOODEN_SHIELD': { sprite: 'img/sprites/itens/wooden_shield.png', icon: null, name: 'Escudo de Madeira', desc: '+5 HP Máx.', equipSlot: 'shield', type: 'equip', onEquip: (u, lvl) => { u.maxHp += 5 * lvl; u.hp += 5 * lvl; }, onUnequip: (u, lvl) => { u.maxHp -= 5 * lvl; u.hp = Math.min(u.hp, u.maxHp); } },
    'BANDAGE': { sprite: 'img/sprites/itens/bandage.png', icon: null, name: 'Bandagem', desc: 'Cura 15 HP.', type: 'instant', f: async (u, g) => { u.hp = Math.min(u.maxHp, u.hp + 15); return true; } },
    'MEAT': { sprite: 'img/sprites/itens/meat.png', icon: null, name: 'Isca', desc: 'Ajuda a atrair inimigos', type: 'instant', f: async (u, g) => { u.hp = Math.min(u.maxHp, u.hp + 25); return true; } },
    'MAGIC': { sprite: 'img/sprites/itens/magic.png', icon: null, name: 'Pedra Mágica', desc: 'Aprende habilidade aleatória.', type: 'instant', f: async (u, g) => { let k = Object.keys(ABILITY_DESCRIPTIONS); let res = await window.learnAbility(u, k[Math.floor(Math.random() * k.length)]); return res; } },
    'SCROLL': { sprite: 'img/sprites/itens/scroll.png', icon: null, name: 'Pergaminho', desc: 'Causa 25 de dano ao alvo.', type: 'instant', f: async (u, g) => { u.addXp(100); return true; } },
    'COIN': { sprite: 'img/sprites/itens/coin.png', icon: null, name: 'Moedas', desc: 'Você encontrou 2 de Ouro!', type: 'instant', f: async (u, g) => { if (u.faction === 1) { g.gold += 2; return true; } return false; } },
    'GEM': { sprite: 'img/sprites/itens/gem.png', icon: null, name: 'Gema', desc: 'Você encontrou 8 de Ouro!', type: 'instant', f: async (u, g) => { if (u.faction === 1) { g.gold += 8; return true; } return false; } },
    'KEY': { sprite: 'img/sprites/itens/key.png', icon: null, name: 'Chave', desc: 'Abre Baús.', type: 'instant', f: async (u, g) => { if (u.faction === 1) { g.hasKey = true; return true; } return false; } },
    'CHEST': { sprite: 'img/sprites/itens/chest.png', icon: null, name: 'Baú', desc: 'Encontrou +15 Ouro.', type: 'instant', f: async (u, g) => { if (u.faction === 1 && g.hasKey) { g.hasKey = false; g.gold += 15; return true; } return false; } },
    'EGG': { sprite: 'img/sprites/itens/egg.png', icon: null, name: 'Ovo', desc: 'Ovo de Monstro.', type: 'instant', f: async (u, g) => { if (u.faction === 1) { g.hasEgg = true; return true; } return false; } },
    'POTION': { sprite: 'img/sprites/itens/potion.png', icon: null, name: 'Poção Menor', desc: 'Cura 30 HP.', type: 'instant', f: async (u, g) => { u.hp = Math.min(u.maxHp, u.hp + 30); return true; } },
    'WINGS_ICARUS': { sprite: 'img/sprites/itens/wings_icarus.png', icon: null, name: 'Asas de Ícaro', desc: 'Ganha atributo Voador, mas recebe 5 de dano puro todo turno.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { if (!u.abilities.includes('flying')) u.abilities.push('flying'); }, onUnequip: (u, lvl) => { u.abilities = u.abilities.filter(a => a !== 'flying'); } },
    'CARAPACE_SHIELD': { id: 'CARAPACE_SHIELD', name: 'Escudo de Carapaça', equipSlot: 'shield', icon: null, desc: '+15 HP, +2 ATK.', onEquip: (u, lvl) => { u.maxHp += 15 * lvl; u.hp += 15 * lvl; u.atk += 2 * lvl; }, onUnequip: (u, lvl) => { u.maxHp -= 15 * lvl; u.hp = Math.min(u.hp, u.maxHp); u.atk -= 2 * lvl; } },
    'HUNTER_BOW': { id: 'HUNTER_BOW', name: 'Arco do Predador', icon: null, desc: '+1 Alcance, +5 ATK.', equipSlot: 'weapon', onEquip: (u, lvl) => { u.range = (u.range || 1) + 1; u.atk += 5 * lvl; }, onUnequip: (u, lvl) => { u.range -= 1; u.atk -= 5 * lvl; } }, 'FLAME_SWORD': { sprite: 'img/sprites/itens/flame_sword.png', id: 'FLAME_SWORD', name: 'Espada de Fogo', icon: null, desc: '+10 ATK. Aplica Queimadura.', onEquip: (u, lvl) => { u.atk += 10 * lvl; if (!u.abilities.includes('burn')) u.abilities.push('burn'); }, onUnequip: (u, lvl) => { u.atk -= 10 * lvl; let idx = u.abilities.indexOf('burn'); if (idx > -1) u.abilities.splice(idx, 1); } },
    'VENOM_DAGGER': { sprite: 'img/sprites/itens/venom_dagger.png', id: 'VENOM_DAGGER', name: 'Adaga Tóxica', icon: null, desc: '+6 ATK. Aplica Veneno.', equipSlot: 'weapon', onEquip: (u, lvl) => { u.atk += 6 * lvl; if (!u.abilities.includes('poison')) u.abilities.push('poison'); }, onUnequip: (u, lvl) => { u.atk -= 6 * lvl; let idx = u.abilities.indexOf('poison'); if (idx > -1) u.abilities.splice(idx, 1); } },
    'CATALYST': { sprite: 'img/sprites/itens/catalyst.png', icon: null, name: 'Catalisador', desc: 'Desperta uma habilidade extra baseada na tag da fera.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { let tagMap = { 'FIRE': 'burn', 'ICE': 'freeze', 'VENOM': 'poison', 'ROCK': 'counter', 'SAND': 'dodge', 'CARAPACE': 'counter', 'WING': 'swift', 'SILVESTRE': 'swift', 'UMBRAL': 'lifesteal', 'CELESTIAL': 'leadership', 'PRIMAL': 'corte_amplo', 'STALKER': 'hit_run', 'ABYSSAL': 'dodge' }; let t = u.tags && u.tags[0]; let ab = t ? tagMap[t] : 'dodge'; if (ab && !u.abilities.includes(ab)) u.abilities.push(ab); u._catalystAb = ab; }, onUnequip: (u, lvl) => { if (u._catalystAb) u.abilities = u.abilities.filter(a => a !== u._catalystAb); } },
    'VAMPIRIC_FANGS': { id: 'VAMPIRIC_FANGS', name: 'Presas Vampíricas', icon: null, desc: '+8 ATK, 30% Lifesteal.', equipSlot: 'accessory', onEquip: (u, lvl) => { u.atk += 8 * lvl; if (!u.abilities.includes('lifesteal')) u.abilities.push('lifesteal'); }, onUnequip: (u, lvl) => { u.atk -= 8 * lvl; let idx = u.abilities.indexOf('lifesteal'); if (idx > -1) u.abilities.splice(idx, 1); } },
    'THUNDER_AMULET': { id: 'THUNDER_AMULET', name: 'Amuleto da Tormenta', icon: null, desc: '+10% Crítico. Ataques zeram MP inimigo.', equipSlot: 'accessory', onEquip: (u, lvl) => { u.critChance = (u.critChance || 0) + 0.10; if (!u.abilities.includes('shock')) u.abilities.push('shock'); }, onUnequip: (u, lvl) => { u.critChance -= 0.10; let idx = u.abilities.indexOf('shock'); if (idx > -1) u.abilities.splice(idx, 1); } },
    'FROST_ARMOR': { id: 'FROST_ARMOR', name: 'Manto do Zero Absoluto', icon: null, desc: '+30 HP. Aura Congelante.', equipSlot: 'armour', onEquip: (u, lvl) => { u.maxHp += 30 * lvl; u.hp += 30 * lvl; if (!u.abilities.includes('frost_aura')) u.abilities.push('frost_aura'); }, onUnequip: (u, lvl) => { u.maxHp -= 30 * lvl; u.hp = Math.min(u.hp, u.maxHp); let idx = u.abilities.indexOf('frost_aura'); if (idx > -1) u.abilities.splice(idx, 1); } },
    'HELLFIRE_BOW': { sprite: 'img/sprites/itens/hellfire_bow.png', id: 'HELLFIRE_BOW', name: 'Arco do Inferno', icon: null, desc: '+1 Alcance, +12 ATK. Incendeia alvos.', equipSlot: 'weapon', onEquip: (u, lvl) => { u.range = (u.range || 1) + 1; u.atk += 12 * lvl; if (!u.abilities.includes('burn')) u.abilities.push('burn'); }, onUnequip: (u, lvl) => { u.range -= 1; u.atk -= 12 * lvl; let idx = u.abilities.indexOf('burn'); if (idx > -1) u.abilities.splice(idx, 1); } },
    'WINGED_SHIELD': { sprite: 'img/sprites/itens/winged_shield.png', id: 'WINGED_SHIELD', name: 'Escudo Alado', icon: null, desc: '+15 HP, +25% Esquiva.',  equipSlot: 'shield', onEquip: (u, lvl) => { u.maxHp += 15 * lvl; u.hp += 15 * lvl; if (!u.abilities.includes('dodge')) u.abilities.push('dodge'); }, onUnequip: (u, lvl) => { u.maxHp -= 15 * lvl; u.hp = Math.min(u.hp, u.maxHp); } },
    'WINGED_BOOTS': {
        name: 'Botas Aladas',
        icon: null,
        desc: '+2 Movimento estável e concede a habilidade de voar (ignora penalidade de terrenos).',
        equipSlot: 'boots',
        onEquip: (unit, lvl) => {
            if (!unit.abilities.includes('flying')) unit.abilities.push('flying');
            unit.maxMp += (1 + lvl);
        },
        onUnequip: (unit, lvl) => {
            unit.abilities = unit.abilities.filter(a => a !== 'flying');
            unit.maxMp -= (1 + lvl);
        }
    },
    'FLAME_SWORD': {
        name: 'Espada Infernun',
        icon: null,
        desc: '+12 ATK. Ataques aplicam o status Queimadura no alvo.',
        equipSlot: 'weapon',
        onEquip: (unit, lvl) => {
            unit.atk += (12 + lvl * 3);
            if (!unit.abilities.includes('burn')) unit.abilities.push('burn');
        },
        onUnequip: (unit, lvl) => {
            unit.atk -= (12 + lvl * 3);
            unit.abilities = unit.abilities.filter(a => a !== 'burn');
        }
    },
    'SPIKED_SHIELD': {
        name: 'Escudo Espinhoso',
        icon: null,
        desc: '+20% Defesa. Devolve 15% do dano físico recebido como contra-ataque peçonhento.',
        equipSlot: 'shield',
        onEquip: (unit, lvl) => {
            if (!unit.abilities.includes('counter')) unit.abilities.push('counter');
            if (!unit.tags.includes('VENOM')) unit.tags.push('VENOM');
        },
        onUnequip: (unit, lvl) => {
            unit.abilities = unit.abilities.filter(a => a !== 'counter');
            unit.tags = unit.tags.filter(t => t !== 'VENOM');
        }
    },

    // ==========================================
    // NOVOS ITENS (spritesheet 2)
    // ==========================================
    'CALICE_CARMESIM': { sprite: 'img/sprites/itens/calice_carmesim.png', name: 'Cálice Carmesim', desc: '+20 HP Máx. Cura 10 HP por turno.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u.maxHp += 20 * lvl; u.hp += 20 * lvl; u._chaliceHeal = 10; }, onUnequip: (u, lvl) => { u.maxHp -= 20 * lvl; u.hp = Math.min(u.hp, u.maxHp); u._chaliceHeal = 0; } },
    'CAJADO_CARMESIM': { sprite: 'img/sprites/itens/cajado_carmesim.png', name: 'Cajado Carmesim', desc: '+8 ATK. +1 Alcance de magia.', equipSlot: 'weapon', type: 'equip', onEquip: (u, lvl) => { u.atk += 8 * lvl; u.range += 1; }, onUnequip: (u, lvl) => { u.atk -= 8 * lvl; u.range -= 1; } },
    'CALICE_ESMERALDA': { sprite: 'img/sprites/itens/calice_esmeralda.png', name: 'Cálice Esmeralda', desc: '+15 HP Máx. +15% Defesa base.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u.maxHp += 15 * lvl; u.hp += 15 * lvl; }, onUnequip: (u, lvl) => { u.maxHp -= 15 * lvl; u.hp = Math.min(u.hp, u.maxHp); } },
    'AMULETO_OLHO': { sprite: 'img/sprites/itens/amuleto_olho.png', name: 'Amuleto do Olho', desc: '+2 Alcance de visão. Revela unidades ocultas próximas.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u._eyeAmulet = true; }, onUnequip: (u, lvl) => { u._eyeAmulet = false; } },
    'ESPELHO': { sprite: 'img/sprites/itens/espelho.png', name: 'Espelho Arcano', desc: 'Reflete 20% do dano recebido de volta ao atacante.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u._mirrorReflect = 0.20; }, onUnequip: (u, lvl) => { u._mirrorReflect = 0; } },
    'ESPELHO_QUEBRADO': { sprite: 'img/sprites/itens/espelho_quebrado.png', name: 'Espelho Quebrado', desc: 'Amaldiçoado: -10 HP Máx, mas +15 ATK.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u.maxHp -= 10; u.hp = Math.min(u.hp, u.maxHp); u.atk += 15 * lvl; }, onUnequip: (u, lvl) => { u.maxHp += 10; u.atk -= 15 * lvl; } },
    'RELIQUIA_QUEBRADA': { sprite: 'img/sprites/itens/reliquia_quebrada.png', name: 'Relíquia Quebrada', desc: 'Fragmento de poder antigo. +5 ATK, +5 HP.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u.atk += 5 * lvl; u.maxHp += 5 * lvl; u.hp += 5 * lvl; }, onUnequip: (u, lvl) => { u.atk -= 5 * lvl; u.maxHp -= 5 * lvl; u.hp = Math.min(u.hp, u.maxHp); } },
    'RELIQUIA_ANTIGA': { sprite: 'img/sprites/itens/reliquia_antiga.png', name: 'Relíquia Antiga', desc: 'Artefato lendário. +10 ATK, +20 HP, +1 Mov.', equipSlot: 'accessory', type: 'equip', onEquip: (u, lvl) => { u.atk += 10 * lvl; u.maxHp += 20 * lvl; u.hp += 20 * lvl; u.maxMp += 1; u.mp += 1; }, onUnequip: (u, lvl) => { u.atk -= 10 * lvl; u.maxHp -= 20 * lvl; u.hp = Math.min(u.hp, u.maxHp); u.maxMp -= 1; u.mp = Math.min(u.mp, u.maxMp); } },
    'RODA_COBRE': { sprite: 'img/sprites/itens/roda_cobre.png', name: 'Roda de Cobre', desc: 'Mecanismo antigo. +2 Movimento, -5 HP Máx.', equipSlot: 'boots', type: 'equip', onEquip: (u, lvl) => { u.maxMp += 2; u.mp += 2; u.maxHp -= 5; u.hp = Math.min(u.hp, u.maxHp); }, onUnequip: (u, lvl) => { u.maxMp -= 2; u.mp = Math.min(u.mp, u.maxMp); u.maxHp += 5; } },
    'MOEDA_PRATA': { sprite: 'img/sprites/itens/moeda_prata.png', name: 'Moeda de Prata', desc: 'Moeda valiosa. Vendável por 5 de Ouro.', type: 'instant', f: async (u, g) => { if (u.faction === 1) { g.gold += 5; return true; } return false; } },
};

const NODE_TYPES = {
    BATTLE: { icon: null, name: 'Batalha', color: '#4a9edd' },
    ELITE: { icon: null, name: 'Elite', color: '#e74c3c' },
    EVENT: { icon: null, name: 'Evento', color: '#9b59b6' },
    TREASURE: { icon: null, name: 'Tesouro', color: '#f1c40f' },
    SHOP: { icon: null, name: 'Mercador', color: '#2ecc71' },
    BOSS: { icon: null, name: 'Chefe', color: '#c9a227' },
    LAB: { icon: null, name: 'Laboratório', color: '#1abc9c' }
};

const EVENTS = [
    { title: 'A Forja Sombria', icon: null, desc: 'Uma forja que queima com chamas azuis e gélidas. "O metal exige sacrifício."', choices: [{ text: 'Oferenda de Sangue', desc: 'Líder perde 15% HP Máx. Ganhe item Épico.', req: () => true, action: async () => { let l = deployedRoster.find(u => u.isLeader); if (l) { l.maxHp = Math.max(1, Math.floor(l.maxHp * 0.85)); l.hp = Math.min(l.hp, l.maxHp); } await window.giveRandomArtifact('epic'); } }, { text: 'O Teste do Fogo', desc: 'Time inicia com -25% de HP. Ganhe item Raro.', req: () => true, action: async () => { deployedRoster.forEach(u => u.hp = Math.max(1, Math.floor(u.maxHp * 0.75))); await window.giveRandomArtifact('rare'); } }, { text: 'Ignorar a Forja', desc: 'Siga em frente.', req: () => true, action: async () => { } }] },
    { title: 'A Anomalia no Tabuleiro', icon: null, desc: 'O terreno está distorcido. Atravessar essa zona altera as unidades.', choices: [{ text: 'Estudar Anomalia (50 Ouro)', desc: 'Uma unidade ganha +2 Movimento.', req: () => game.gold >= 50, action: async () => { game.gold -= 50; let u = await window.promptSelectUnit("Quem ganhará +2 Mov?", deployedRoster); if (u) { u.maxMp += 2; u.mp += 2; } } }, { text: 'Absorver a Energia', desc: 'Ganhe +5 ATK e perca 1 Mov.', req: () => true, action: async () => { let u = await window.promptSelectUnit("Quem absorverá a energia?", deployedRoster); if (u) { u.atk += 5; u.maxMp = Math.max(1, u.maxMp - 1); u.mp = u.maxMp; } } }, { text: 'Mapear um Desvio', desc: 'O próximo mapa não terá Vilas.', req: () => true, action: async () => { game.eventFlags.noVillages = true; } }] },
    { title: 'O Mercenário Veterano', icon: null, desc: 'Um guerreiro veterano afia a espada.', choices: [{ text: 'Comprar Herança (40 Ouro)', desc: 'Compre um Artefato Lendário.', req: () => game.gold >= 40, action: async () => { game.gold -= 40; await window.giveRandomArtifact('legendary'); } }, { text: 'Treinamento (20 Ouro)', desc: 'Uma unidade ganha 200 XP.', req: () => game.gold >= 20, action: async () => { game.gold -= 20; let u = await window.promptSelectUnit("Quem vai treinar?", deployedRoster); if (u) u.addXp(200); } }, { text: 'Tentar Roubar', desc: 'Inicia uma batalha de Chefe.', req: () => true, action: async () => { game.eventFlags.veteranBoss = true; } }, { text: 'Ignorar', desc: 'Siga em frente.', req: () => true, action: async () => { } }] },
    { title: 'O Ninho das Serpes', icon: null, desc: 'Um ninho cheio de ovos...', choices: [{ text: 'Roubar um Ovo', desc: 'Ganha 1 Cobra e Artefato Raro. A Mãe VAI te emboscar!', req: () => true, action: async () => { let b = BEASTS.LAND.find(x => x.name === 'Cobra'); rosterMemory.push(new Unit({ ...b, q: 0, r: 0, faction: 1, isNew: true })); await window.giveRandomArtifact('rare'); game.eventFlags.serpentAmbush = true; } }, { text: 'Mineração Rápida', desc: 'Ganhe 50 Ouro, duas unidades perdem HP.', req: () => true, action: async () => { game.gold += 50; let u1 = await window.promptSelectUnit("Selecione a 1ª para receber dano:", deployedRoster); let u2 = await window.promptSelectUnit("Selecione a 2ª para receber dano:", deployedRoster.filter(x => x !== u1)); if (u1) u1.hp = Math.max(1, Math.floor(u1.maxHp * 0.7)); if (u2) u2.hp = Math.max(1, Math.floor(u2.maxHp * 0.7)); } }, { text: 'Retirada Silenciosa', desc: 'Esquadrão ganha +30 XP.', req: () => true, action: async () => { deployedRoster.forEach(u => u.addXp(30)); } }] },
    { title: 'Campo Assombrado', icon: null, desc: 'Espíritos repetem suas táticas de combate.', choices: [{ text: 'Estudo Macabro (-15% HP)', desc: 'Aprende Corte Amplo.', req: () => deployedRoster.some(u => u.range === 1), action: async () => { let u = await window.promptSelectUnit("Quem aprenderá Corte Amplo?", deployedRoster.filter(x => x.range === 1)); if (u) u.abilities.push('corte_amplo'); deployedRoster.forEach(x => x.hp = Math.max(1, Math.floor(x.maxHp * 0.85))); } }, { text: 'Purificar Terreno (15 Ouro)', desc: 'Receba 2 itens Épicos. Inimigos fracos.', req: () => game.gold >= 15, action: async () => { game.gold -= 15; await window.giveRandomArtifact('epic'); await window.giveRandomArtifact('epic'); game.eventFlags.hauntedCurse = true; } }, { text: 'Marchar às Cegas', desc: 'No próximo combate, suas unidades iniciam espalhadas.', req: () => true, action: async () => { game.eventFlags.scatterUnits = true; } }] },
];

// ==========================================
// ESTRUTURAS DO REINO
// ==========================================
const BUILDINGS = {
    CASTLE: { id: 'CASTLE', name: 'Castelo Real', icon: null, cost: {}, desc: 'O coração do seu Reino. Não pode ser destruído.', terrains: ['PLAINS', 'FOREST', 'MOUNTAIN', 'WATER', 'SNOW', 'DESERT'] },
    STABLE: { id: 'STABLE', name: 'Estábulo', icon: null, cost: { wood: 0, stone: 0 }, desc: 'O Mercador sempre venderá um Cavalo extra.', terrains: ['PLAINS', 'DESERT', 'SNOW'] },
    CHURCH: { id: 'CHURCH', name: 'Igreja', icon: null, cost: { stone: 0, sand: 0, wood: 0 }, desc: 'Recebe uma pomba Celestial imediatamente.', terrains: ['PLAINS', 'MOUNTAIN', 'SNOW'] },
    MINE: { id: 'MINE', name: 'Mina', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Gera +3 Pedra (Nv1), +2 Ferro (Nv2) e +5 Ouro (Nv3) ao vencer.', terrains: ['MOUNTAIN'] },
    FORGE: { id: 'FORGE', name: 'Forja de Monstros', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Forje equipamentos especiais usando partes caçadas de feras.', terrains: ['MOUNTAIN', 'PLAINS'] },
    BLACKSMITH: { id: 'BLACKSMITH', name: 'Ferreiro', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Forje armas e armaduras comuns usando Ouro.', terrains: ['PLAINS', 'MOUNTAIN'] },
    BIOTERIUM: { id: 'BIOTERIUM', name: 'Biotério', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Descansa as feras da Box. Elas curam todo HP e adquirem afinidade de terreno com o local onde o Biotério está construído!', terrains: ['PLAINS', 'FOREST', 'MOUNTAIN', 'WATER', 'SNOW', 'DESERT'] },
    APOTHECARY: { id: 'APOTHECARY', name: 'Botica', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Produza itens de campo (Poções, Bandagens) usando Ervas e Venenos.', terrains: ['FOREST', 'PLAINS'] }, 
    LUMBERMILL: { id: 'LUMBERMILL', name: 'Madeireira', icon: null, cost: { stone: 0, wood: 0 }, desc: 'Gera +3 Madeira ao vencer batalhas.', terrains: ['FOREST'] },
    FISHINGCAMP: { id: 'FISHINGCAMP', name: 'Campo de Pesca', icon: null, cost: { wood: 0 }, desc: 'Gera +3 Escamas ao vencer batalhas.', terrains: ['WATER'] },
    SANDPIT: { id: 'SANDPIT', name: 'Extrator de Areia', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Gera +3 Areia ao vencer batalhas.', terrains: ['DESERT'] },
    PARK: { id: 'PARK', name: 'Parque', icon: null, cost: { stone: 0, sand: 0 }, desc: 'Grande chance de domar feras Nv1 com HP cheio.', terrains: ['PLAINS', 'FOREST', 'DESERT', 'SNOW'] },
    FARM: { id: 'FARM', name: 'Fazenda', icon: null, cost: { wood: 5 }, desc: 'Todas as feras ganham +10 HP Máx.', terrains: ['PLAINS'] },
    VILLAGE: { id: 'VILLAGE', name: 'Vila', icon: null, desc: 'Aumenta o limite máximo de Exército em 1.', terrains: [], cost: {} }, BESTIARY: { id: 'BESTIARY', name: 'Bestiário', icon: null, cost: { wood: 0, scales: 0 }, desc: 'Aumenta a chance global de domar feras.', terrains: ['PLAINS', 'FOREST', 'SNOW'] },
    MARKET: { id: 'MARKET', name: 'Mercado', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Permite a troca de recursos básicos por ouro e vice-versa.', terrains: ['PLAINS', 'DESERT', 'SNOW'] },
    CRYSTAL_TOWER: { id: 'CRYSTAL_TOWER', name: 'Torre de Cristal', icon: null, cost: { stone: 0, sand: 0 }, desc: 'O líder inicia o 1º turno do combate com +1 de Mana.', terrains: ['MOUNTAIN', 'SNOW'] },
    SHADOW_ALTAR: { id: 'SHADOW_ALTAR', name: 'Altar das Sombras', icon: null, cost: { stone: 0, scales: 0 }, desc: 'Sacrifica feras por recursos (Apenas Líderes Umbrais).', terrains: ['MOUNTAIN', 'DESERT', 'FOREST'] },
    BARRACKS: { id: 'BARRACKS', name: 'Quartel', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Recrute feras que compartilham a afinidade do seu Líder.', terrains: ['PLAINS', 'DESERT'] },
    LIBRARY: { id: 'LIBRARY', name: 'Biblioteca', icon: null, desc: 'Gera 1 DNA 🧬 ao final de cada combate vencido.', terrains: ['PLAINS', 'SNOW'], cost: { wood: 0, stone: 0 } },
    PORT: { id: 'PORT', name: 'Porto', icon: null, cost: { wood: 0, stone: 0 }, desc: 'Gera +5 Ouro ao vencer batalhas.', terrains: ['WATER'] },
    TRAP_MAKER: { id: 'TRAP_MAKER', name: 'Armadilheiro', icon: null, desc: 'Produz Iscas e Redes por batalha.', terrains: ['FOREST', 'PLAINS'], cost: { wood: 0, stone: 0 } },
    RESIDENCE: { id: 'RESIDENCE', name: 'Residência', icon: null, desc: 'Recupera 10% do HP perdido das feras a cada fase. Duas juntas formam uma Vila.', terrains: ['PLAINS', 'FOREST', 'SNOW', 'DESERT'], cost: { wood: 0, stone: 0 } },
};

const LORE_FACTIONS = {
    'SILVESTRE': { id: 'SILVESTRE', name: 'O Círculo Silvestre', startNode: 'WEST' },
    'ORDEM': { id: 'ORDEM', name: 'A Ordem Áurea', startNode: 'NORTH' },
    'SOMBRAS': { id: 'SOMBRAS', name: 'A Corte Sombria', startNode: 'SOUTH' },
    'FORASTEIROS': { id: 'FORASTEIROS', name: 'Os Forasteiros', startNode: 'EAST' },
    'PRIMORDIAL': { id: 'PRIMORDIAL', name: 'Os Primordiais', startNode: 'NW' },
    'DESERTO': { id: 'DESERTO', name: 'Guardiões das Areias', startNode: 'SE' },
    'ABISSAL': { id: 'ABISSAL', name: 'Terrores das Profundezas', startNode: 'SW' },
    'TEMPESTADE': { id: 'TEMPESTADE', name: 'Senhores da Tormenta', startNode: 'NE' }
};

const LORE_DIALOGUES = {
    'SILVESTRE': {
        intro: "A nascente sussurra em agonia. O equilíbrio foi quebrado.",
        rivalIntro: "Equilíbrio? Eu vou queimar cada folha dessa sua floresta patética!",
        stages: [
            "O cheiro de enxofre fica mais forte. Estamos no caminho certo.",
            "Eles estão armando acampamentos... Estão drenando o poder da terra.",
            "O Leviatã Umbral desperta. Preparem as garras, a verdadeira caçada começa agora!"
        ],
        rivalTaunts: [
            "Suas ferinhas de estimação não vão sobreviver a isso!",
            "Tolo! Vocês estão marchando direto para a própria cova."
        ]
    },
    'ORDEM': {
        intro: "A escuridão avança, mas nossa luz não vacilará. Pela Ordem Áurea!",
        rivalIntro: "A luz de vocês nos cega há séculos. Hoje, ela será apagada.",
        stages: [
            "Mantenham a formação. O centro do continente cheira a caos.",
            "Eles tentam nos dividir. Não permitam que as trevas entrem em suas mentes.",
            "A grande besta os guia. Se o Leviatã cair, a rebelião acaba."
        ],
        rivalTaunts: [
            "Sua armadura brilhante só serve para nos mostrar onde golpear!",
            "A Ordem não tem jurisdição aqui!"
        ]
    },
   'SOMBRAS': {
        intro: "As sombras me contaram segredos. Há poder no caos, e eu o tomarei.",
        rivalIntro: "Vocês rastejam na sujeira. Nós vamos trazer a luz para purificá-los!",
        stages: [
            "O medo deles é palpável. Cada passo nosso drena a esperança deste continente.",
            "As feras selvagens sentem a morte se aproximar. Continuem a marcha.",
            "O Leviatã acha que domina as sombras? Nós somos a própria escuridão!"
        ],
        rivalTaunts: [
            "Voltem para os seus buracos! Este reino nos pertence.",
            "Sua arrogância será o seu fim, senhor das sombras."
        ]
    },
    'FORASTEIROS': {
        intro: "Este continente está quebrado. Nós não pedimos essa guerra, mas vamos terminá-la.",
        rivalIntro: "Vocês não pertencem a este lugar, invasores! Serão expulsos hoje.",
        stages: [
            "O clima aqui é hostil. Precisamos adaptar nossas táticas rápido.",
            "Esses nativos são teimosos, mas nossa tecnologia e magias não falharão.",
            "Esse tal de Leviatã é a anomalia principal. Foco total, derrubem o monstro!"
        ],
        rivalTaunts: [
            "Sua presença aqui é um insulto à nossa história!",
            "Estratégia vazia! Vocês não conhecem os segredos desta terra."
        ]
    },
    'PRIMORDIAL': {
        intro: "A terra treme! As velhas leis da natureza comandam que o mais forte sobreviva.",
        rivalIntro: "Animais ignorantes! A evolução passou reto por vocês.",
        stages: [
            "Sangue. Muito sangue foi derramado aqui. O bando precisa avançar.",
            "Esmaguem as construções deles! Tragam o mundo de volta às suas raízes.",
            "Uma besta colossal nos desafia... O Leviatã. Mostrem quem é o Alfa!"
        ],
        rivalTaunts: [
            "Força bruta sem intelecto não ganha guerras.",
            "Suas feras primitivas vão virar casacos de pele!"
        ]
    }
};

// ==========================================
// REMOÇÃO DE FUNDO PARA IMAGENS HTML (IMG tags)
// O engine.js já faz flood-fill no canvas para sprites desenhados em
// batalha, mas imagens como <img src> nas telas de UI (seleção de
// líder, retrato lateral, combat forecast, diálogos) não passam por
// esse cache. Esta função aplica o mesmo algoritmo de flood-fill a
// partir das bordas para remover fundo branco/sólido e retorna um
// data URL com fundo transparente.
// ==========================================
window.stripBgCache = {};
window.stripBgPromises = {};

window.stripBg = async function (src) {
    if (window.stripBgCache[src]) return window.stripBgCache[src];
    if (window.stripBgPromises[src]) return window.stripBgPromises[src];

    const p = (async () => {
        const img = new Image();
        await new Promise((resolve) => {
            img.onload = resolve;
            img.onerror = resolve;
            img.src = src;
        });
        if (!img.naturalWidth) return src;
        try {
            // Limita o trabalho a 512px (as artes são 1024px; na UI elas
            // aparecem com no máximo ~200px, então não há perda visível e
            // o flood-fill fica ~4x mais rápido no celular).
            const MAX = 512;
            const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imgData.data;

            // Verifica se já tem alfa suficiente — amostra SOMENTE o canal
            // alfa (byte 3 de cada pixel). O passo antigo (397 bytes)
            // amostrar R/G/B e marcava como "transparente" qualquer imagem
            // com pixels escuros, então o flood-fill nunca rodava e o fundo
            // branco ficava (bug que afetava todas as aquarelas).
            let transparentCount = 0;
            let sampleSteps = 0;
            for (let i = 3; i < data.length; i += 4 * 397) {
                sampleSteps++;
                if (data[i] < 240) transparentCount++;
            }
            const hasAlpha = (transparentCount / sampleSteps) > 0.02;

            if (!hasAlpha) {
                // Flood-fill a partir das bordas (mesma lógica do engine.js)
                const w = canvas.width;
                const h = canvas.height;
                const bgR = data[0], bgG = data[1], bgB = data[2];
                const tol = 30;
                const visited = new Uint8Array(w * h);
                const queue = [];

                for (let x = 0; x < w; x++) {
                    queue.push(x, 0);
                    queue.push(x, h - 1);
                }
                for (let y = 1; y < h - 1; y++) {
                    queue.push(0, y);
                    queue.push(w - 1, y);
                }

                while (queue.length > 0) {
                    const cy = queue.pop();
                    const cx = queue.pop();
                    const idx = cy * w + cx;
                    if (visited[idx]) continue;
                    visited[idx] = 1;

                    const pIdx = idx * 4;
                    const r = data[pIdx], g = data[pIdx + 1], b = data[pIdx + 2];
                    if (Math.abs(r - bgR) <= tol && Math.abs(g - bgG) <= tol && Math.abs(b - bgB) <= tol) {
                        data[pIdx + 3] = 0;
                        if (cx > 0 && !visited[idx - 1]) queue.push(cx - 1, cy);
                        if (cx < w - 1 && !visited[idx + 1]) queue.push(cx + 1, cy);
                        if (cy > 0 && !visited[idx - w]) queue.push(cx, cy - 1);
                        if (cy < h - 1 && !visited[idx + w]) queue.push(cx, cy + 1);
                    }
                }
                ctx.putImageData(imgData, 0, 0);
            }

            const dataUrl = canvas.toDataURL('image/png');
            window.stripBgCache[src] = dataUrl;
            return dataUrl;
        } catch (e) {
            console.warn('stripBg falhou para', src, e);
            return src;
        }
    })();
    window.stripBgPromises[src] = p;
    return p;
};

// ==========================================
// AUTO-STRIP: toda <img> de aquarela que entra na página tem o fundo
// removido sozinha (loja, lista de unidades, bestiário, retratos...).
// Antes essas telas usavam o PNG cru com fundo branco, porque só a
// batalha (engine.js) e 5 pontos da UI chamavam stripBg.
// A imagem fica escondida até o fundo sair, para não piscar o quadrado
// branco; se a remoção falhar, ela reaparece como antes.
// ==========================================
(function () {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.documentElement) return;
    const MARK = 'Novos Aquarela';
    function isAquarela(img) {
        try {
            const s = img.currentSrc || img.src || '';
            return decodeURIComponent(s).indexOf(MARK) !== -1;
        } catch (e) { return false; }
    }
    function process(img) {
        if (!img || !img.style || img.dataset.stripBgDone) return;
        if (!isAquarela(img)) return;
        img.dataset.stripBgDone = '1';
        const origSrc = img.currentSrc || img.src;
        const prevVisibility = img.style.visibility;
        img.style.visibility = 'hidden';
        window.stripBg(origSrc).then((fixed) => {
            if (fixed && fixed !== origSrc) img.src = fixed;
            img.style.visibility = prevVisibility || '';
        }).catch(() => {
            img.style.visibility = prevVisibility || '';
        });
    }
    function scan(root) {
        if (!root || !root.querySelectorAll) return;
        const imgs = root.querySelectorAll('img');
        for (let i = 0; i < imgs.length; i++) process(imgs[i]);
        if (root.tagName === 'IMG') process(root);
    }
    scan(document);
    const obs = new MutationObserver((mutations) => {
        for (const m of mutations) {
            if (m.type === 'childList') {
                m.addedNodes.forEach((n) => {
                    if (n && n.nodeType === 1) scan(n);
                });
            } else if (m.type === 'attributes' && m.target && m.target.tagName === 'IMG') {
                process(m.target);
            }
        }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
})();

// ==========================================
// MAPAS CUSTOMIZADOS (Vindos de arquivos externos)
// ==========================================
window.CUSTOM_MAPS = window.CUSTOM_MAPS || {};