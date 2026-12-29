// ==========================================
// INICIALIZAÇÃO E EVENTOS DE INPUT
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    loadMeta();
    game = new Game();
    renderer = new Renderer($('gameCanvas'), game);
    // Inicia o loop atmosférico (canvas overlay, ~30fps, não redesenha o mapa)
    renderer.startAmbientLoop();
    // O loop de animação de tiles é iniciado automaticamente dentro de draw()
    // quando há terrenos animados no mapa atual.
    let isDragging = false, startX, startY, initOffX, initOffY;
    let initialPinchDist = null, initialHexSize = null, isPinching = false;
    let lastForecastTarget = null;
    let lastForecastAttacker = null;
    window.pendingAttackTarget = null; // Guarda o alvo do primeiro clique

    // ==========================================
    // BOTÃO DE LIMPEZA DE CACHE (GITHUB PAGES)
    // ==========================================
    const menuContainer = document.querySelector('#main-menu .menu-box');
    if (menuContainer) {
        const updateBtn = document.createElement('button');
        updateBtn.className = 'mm-btn';
        updateBtn.innerHTML = `<svg class="mm-ico" viewBox="0 0 24 24" style="width:14px;height:14px;" aria-hidden="true"><path d="M21 4v5h-5"/><path d="M18.5 14a7 7 0 1 1-1.6-7.2L21 8.6"/></svg><span>Verificar Atualizações</span>`;
        updateBtn.style.cssText = "font-size:11px;letter-spacing:1.5px;padding:10px 12px;margin-top:8px;";

        updateBtn.onclick = async () => {
            updateBtn.innerText = "Atualizando...";
            updateBtn.disabled = true;

            try {
                // 1. UNREGISTER todos os Service Workers (o SW velho não pode
                //    continuar controlando a página — é ele que serve o cache velho)
                if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    for (const reg of regs) {
                        await reg.unregister();
                    }
                }

                // 2. LIMPA todos os Cache Storage
                if ('caches' in window) {
                    const cacheNames = await caches.keys();
                    await Promise.all(cacheNames.map(name => caches.delete(name)));
                }

                // 3. RELOAD com querystring anti-cache
                window.location.href = window.location.pathname + '?v=' + Date.now();
            } catch (e) {
                console.error("Erro na atualização:", e);
                // fallback: reload simples
                window.location.reload(true);
            }
        };

        // INDICADOR DE VERSÃO no rodapé (pra saber se pegou a atualização)
        const versionTag = document.createElement('span');
        versionTag.style.cssText = 'position:fixed;bottom:2px;right:6px;font-size:9px;color:rgba(200,180,120,.45);pointer-events:none;z-index:9999;font-family:monospace;';
        versionTag.textContent = 'v53';
        document.body.appendChild(versionTag);

        // ==========================================
        // MODO DESENVOLVEDOR — toggle no canto do menu
        // ==========================================
        const devBtn = document.createElement('button');
        devBtn.id = 'btn-dev-mode';
        devBtn.style.cssText = 'position:fixed;bottom:8px;left:8px;z-index:9999;width:36px;height:36px;border-radius:8px;border:2px solid rgba(201,162,39,.3);background:rgba(5,5,10,.85);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:border-color .2s,box-shadow .2s;';
        devBtn.innerHTML = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;stroke:rgba(201,162,39,.4);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;"><path d="M8 6l-5 6 5 6M16 6l5 6-5 6"/></svg>';
        devBtn.title = 'Modo Desenvolvedor';
        document.body.appendChild(devBtn);

        function updateDevBtn() {
            const on = localStorage.getItem('ht_dev_mode') === 'true';
            if (on) {
                devBtn.style.borderColor = '#e74c3c';
                devBtn.style.boxShadow = '0 0 12px rgba(231,76,60,.5)';
                devBtn.innerHTML = '<span style="color:#e74c3c;font:900 10px Cinzel,serif;">DEV</span>';
            } else {
                devBtn.style.borderColor = 'rgba(201,162,39,.3)';
                devBtn.style.boxShadow = 'none';
                devBtn.innerHTML = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;stroke:rgba(201,162,39,.4);fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;"><path d="M8 6l-5 6 5 6M16 6l5 6-5 6"/></svg>';
            }
            window.DEV_MODE = on;
        }

        devBtn.onclick = () => {
            const cur = localStorage.getItem('ht_dev_mode') === 'true';
            localStorage.setItem('ht_dev_mode', cur ? 'false' : 'true');
            updateDevBtn();
            if (!cur && game) {
                // ativou: dá recursos infinitos
                game.gold = 999999;
                game.dna = 999;
                if (!game.resources) game.resources = {};
                game.resources.wood = 9999; game.resources.stone = 9999;
                game.resources.scales = 9999; game.resources.sand = 9999;
                game.resources.garras = 9999; game.resources.asas = 9999;
                game.resources.ervas = 9999; game.resources.ferro = 9999;
                game.resources.veneno = 9999; game.resources.po_magico = 9999;
                game.resources.brasa = 9999;
                if (typeof updateUI === 'function') updateUI();
                if (typeof showMessage === 'function') showMessage('DEV MODE ATIVADO', '#e74c3c');
            }
        };
        updateDevBtn();

        // ==========================================
        // DEV: botão direito no mapa de batalha = criar/deletar feras
        // ==========================================
        document.addEventListener('contextmenu', (e) => {
            if (!window.DEV_MODE) return;
            if (!game || !renderer || game.gameOver) return;
            if (document.getElementById('game-container').classList.contains('hidden')) return;
            e.preventDefault();

            // localiza o hex clicado
            const rect = $('gameCanvas').getBoundingClientRect();
            const cx = e.clientX - rect.left - renderer.offsetX;
            const cy = e.clientY - rect.top - renderer.offsetY;

            // converte px → q,r (inverso do getPos)
            const size = renderer.hexSize;
            const q = Math.round((cx * Math.sqrt(3) / 3 - cy / 3) / size);
            const r = Math.round(2 * cy / (3 * size) - cx / (Math.sqrt(3) * size));

            const hex = game.map.get(`${q},${r}`);
            if (!hex) return;

            const existingUnit = game.getUnitAt(q, r);

            // cria menu de contexto
            const menu = document.createElement('div');
            menu.id = 'dev-context-menu';
            menu.style.cssText = `position:fixed;left:${e.clientX}px;top:${e.clientY}px;z-index:10000;background:rgba(8,8,15,.97);border:1px solid rgba(201,162,39,.5);border-radius:8px;padding:8px;max-height:300px;overflow-y:auto;box-shadow:0 8px 30px rgba(0,0,0,.9);min-width:200px;`;

            if (existingUnit) {
                // DELETAR unidade existente
                menu.innerHTML = `<div style="font-family:Cinzel,serif;font-size:11px;color:#e8c84a;margin-bottom:6px;">${existingUnit.name} (HP: ${existingUnit.hp})</div>`;
                const delBtn = document.createElement('button');
                delBtn.textContent = 'Remover unidade';
                delBtn.style.cssText = 'width:100%;padding:6px;margin-bottom:4px;background:rgba(231,76,60,.15);border:1px solid #e74c3c;color:#ff8f8f;border-radius:4px;cursor:pointer;font-size:11px;';
                delBtn.onclick = () => {
                    game.units = game.units.filter(u => u !== existingUnit);
                    menu.remove();
                    renderer.draw();
                    if (typeof updateUI === 'function') updateUI();
                };
                menu.appendChild(delBtn);
                const healBtn = document.createElement('button');
                healBtn.textContent = 'Curar HP total';
                healBtn.style.cssText = 'width:100%;padding:6px;margin-bottom:4px;background:rgba(46,204,113,.15);border:1px solid #2ecc71;color:#7dffb0;border-radius:4px;cursor:pointer;font-size:11px;';
                healBtn.onclick = () => {
                    existingUnit.hp = existingUnit.maxHp;
                    existingUnit.mp = existingUnit.maxMp;
                    existingUnit.status = null;
                    menu.remove();
                    renderer.draw();
                };
                menu.appendChild(healBtn);
            } else {
                // CRIAR nova fera
                menu.innerHTML = '<div style="font-family:Cinzel,serif;font-size:11px;color:#e8c84a;margin-bottom:6px;">Spawnar fera:</div>';
                // lista todas as feras do BEASTS
                const factionSel = document.createElement('select');
                factionSel.style.cssText = 'width:100%;margin-bottom:6px;background:rgba(0,0,0,.5);border:1px solid rgba(201,162,39,.3);color:#e8dcc0;font-size:10px;padding:4px;border-radius:4px;';
                factionSel.innerHTML = '<option value="1">Aliada (Jogador)</option><option value="2">Inimiga</option><option value="0">Selvagem</option>';
                menu.appendChild(factionSel);

                const beastList = document.createElement('div');
                Object.keys(BEASTS).forEach(cat => {
                    BEASTS[cat].forEach(b => {
                        const btn = document.createElement('button');
                        btn.style.cssText = 'width:100%;padding:4px 6px;margin:1px 0;background:rgba(10,10,20,.8);border:1px solid rgba(201,162,39,.15);border-radius:3px;cursor:pointer;font-size:10px;color:#c4bda8;text-align:left;display:flex;gap:4px;align-items:center;';
                        btn.innerHTML = (b.sprite ? `<img src="${b.sprite}" style="width:18px;height:18px;object-fit:contain;">` : `<span style="width:18px;text-align:center;">${b.e}</span>`) + `<span>${b.name}</span><span style="margin-left:auto;color:#666;">HP:${b.hp} ATK:${b.atk}</span>`;
                        btn.onclick = () => {
                            const faction = parseInt(factionSel.value);
                            const nu = new Unit({ ...b, q, r, vq: q, vr: r, faction, isNew: false, level: 1, xp: 0 });
                            game.units.push(nu);
                            menu.remove();
                            renderer.centerOn(q, r);
                            if (typeof updateUI === 'function') updateUI();
                        };
                        beastList.appendChild(btn);
                    });
                });
                menu.appendChild(beastList);
            }

            const closeBtn = document.createElement('button');
            closeBtn.textContent = 'Fechar';
            closeBtn.style.cssText = 'width:100%;padding:4px;margin-top:6px;background:rgba(201,162,39,.1);border:1px solid rgba(201,162,39,.3);color:#a89c7e;border-radius:4px;cursor:pointer;font-size:10px;';
            closeBtn.onclick = () => menu.remove();
            menu.appendChild(closeBtn);

            document.body.appendChild(menu);

            // fecha ao clicar fora
            const closeHandler = (ev) => {
                if (!menu.contains(ev.target)) { menu.remove(); document.removeEventListener('mousedown', closeHandler); }
            };
            setTimeout(() => document.addEventListener('mousedown', closeHandler), 50);
        });
        menuContainer.appendChild(updateBtn);
    }

    // DADOS FUNDACIONAIS DO TABULEIRO DE HEXIS COM 9 NÓS
window.CONTINENT_REGIONS = {
    'WEST': { id: 'WEST', name: 'Floresta Ancestral', icon: '🌲', biome: 'FOREST', x: 15, y: 50, adj: ['NW', 'SW', 'CENTER'] },
    'NORTH': { id: 'NORTH', name: 'Picos Gélidos', icon: '🏔️', biome: 'SNOW', x: 50, y: 15, adj: ['NW', 'NE', 'CENTER'] },
    'EAST': { id: 'EAST', name: 'Ermos Desolados', icon: '🏜️', biome: 'DESERT', x: 85, y: 50, adj: ['NE', 'SE', 'CENTER'] },
    'SOUTH': { id: 'SOUTH', name: 'Pântano Tóxico', icon: '☠️', biome: 'SWAMP', x: 50, y: 85, adj: ['SW', 'SE', 'CENTER'] },
    'NW': { id: 'NW', name: 'Cordilheira Primal', icon: '⛰️', biome: 'MOUNTAIN', x: 32.5, y: 32.5, adj: ['WEST', 'NORTH'] },
    'NE': { id: 'NE', name: 'Rota da Tempestade', icon: '⚡', biome: 'PLAINS', x: 67.5, y: 32.5, adj: ['NORTH', 'EAST'] },
    'SE': { id: 'SE', name: 'Fenda Vulcânica', icon: '🔥', biome: 'ASHES', x: 67.5, y: 67.5, adj: ['EAST', 'SOUTH'] },
    'SW': { id: 'SW', name: 'Costa Abissal', icon: '🌊', biome: 'WATER', x: 32.5, y: 67.5, adj: ['SOUTH', 'WEST'] },
    'CENTER': { id: 'CENTER', name: 'Fenda do Ômega', icon: '🌀', biome: 'ASHES', x: 50, y: 50, adj: ['WEST', 'NORTH', 'EAST', 'SOUTH'] }
};

// Ícones desenhados dos biomas de Hexis (SVG linha, sem emoji)
window.MACRO_ICONS = {
    FOREST: '<path d="M12 3 8 9h3l-4 6h10l-4-6h3Z M12 15v5"/>',
    SNOW: '<path d="M3 19 9 8l3 5 3-4 6 10Z"/>',
    DESERT: '<path d="M3 16c3-4 6-4 9 0s6 4 9 0 M4 11c2-3 4-3 6 0"/>',
    SWAMP: '<path d="M12 4c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10Z"/>',
    MOUNTAIN: '<path d="M3 19 8 9l3 5 2-3 8 8Z"/>',
    PLAINS: '<path d="M5 20c0-5 1-8 3-10 M10 20c0-6 1-9 4-12 M15 20c0-5 1-8 3-10"/>',
    ASHES: '<path d="M12 3c2 3 6 5 6 10a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 0-3-1-4 0-6Z"/>',
    WATER: '<path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0 M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
    CENTER: '<path d="M12 12m-1.5 0a1.5 1.5 0 1 1 3 0 3 3 0 1 1-6 0 5 5 0 1 1 10 0"/>'
};

window.openContinentMap = function() {
    hide('mode-screen');
    hide('result-screen');
    hide('game-container');
    hide('route-map-screen');
    hide('kingdom-screen');
    hide('main-menu');
    show('continent-map-screen');

    const container = $('macro-map-container');
    container.innerHTML = '';

    $('macro-info-panel').style.opacity = '0';
    $('macro-info-panel').style.pointerEvents = 'none';

    if (!game.conqueredRegions) game.conqueredRegions = [];

    // Blindagem: esta tela exige líder; garante um fallback em qualquer fluxo
    if (!game.leaderData) {
        game.leaderData = typeof LEADERS !== 'undefined' ? LEADERS[0] : {};
    }

    // A MÁGICA DA LORE: O Líder sempre começa no nó base de sua Facção!
    let facId = game.leaderData.loreFaction || 'SILVESTRE';
    let startNode = typeof LORE_FACTIONS !== 'undefined' && LORE_FACTIONS[facId] ? LORE_FACTIONS[facId].startNode : 'WEST';

    // 1) Estados por região (mesma regra de sempre)
    const _devOn = localStorage.getItem('ht_dev_mode') === 'true';
    const states = {};
    Object.values(CONTINENT_REGIONS).forEach(reg => {
        let isConquered = game.conqueredRegions.includes(reg.id);
        let isReachable = false;
        if (_devOn) {
            isReachable = true;
        } else if (game.conqueredRegions.length === 0) {
            if (reg.id === startNode) isReachable = true;
        } else {
            isReachable = reg.adj.some(adjId => game.conqueredRegions.includes(adjId));
        }
        let isLocked = false;
        if (reg.id === 'CENTER' && !_devOn) {
            isLocked = game.conqueredRegions.length < 5;
        }
        states[reg.id] = {
            conquered: isConquered,
            attack: isReachable && !isConquered && !isLocked,
            locked: isLocked
        };
        // DEV: todas as regiões não-conquistadas são atacáveis
        if (_devOn && !isConquered) states[reg.id].attack = true;
    });

    // 2) Rotas de adjacência (cores por estado)
    let svg = `<svg class="macro-edges" viewBox="0 0 100 100" preserveAspectRatio="none">`;
    let drawn = new Set();
    Object.values(CONTINENT_REGIONS).forEach(r1 => {
        r1.adj.forEach(adjId => {
            let r2 = CONTINENT_REGIONS[adjId];
            if (r2) {
                let key = [r1.id, r2.id].sort().join('-');
                if (!drawn.has(key)) {
                    drawn.add(key);
                    let cls = 'me-dim';
                    if (states[r1.id].conquered && states[r2.id].conquered) cls = 'me-gold';
                    else if ((states[r1.id].conquered && states[r2.id].attack) || (states[r2.id].conquered && states[r1.id].attack)) cls = 'me-front';
                    svg += `<line class="${cls}" x1="${r1.x}" y1="${r1.y}" x2="${r2.x}" y2="${r2.y}"/>`;
                }
            }
        });
    });
    svg += `</svg>`;
    container.innerHTML += svg;

    // 3) Marcadores hexagonais com rótulos
    Object.values(CONTINENT_REGIONS).forEach(reg => {
        const st = states[reg.id];
        const canAttack = st.attack;

        let pin = document.createElement('div');
        pin.className = 'macro-pin ' + (st.conquered ? 'state-conquered' : (canAttack ? 'state-attack' : 'state-locked'));
        let isInter = ['NW', 'NE', 'SE', 'SW'].includes(reg.id);
        pin.style.setProperty('--pin-size', isInter ? '46px' : '58px');
        pin.style.left = reg.x + '%';
        pin.style.top = reg.y + '%';

        pin.innerHTML = `
            <div class="macro-pin-shape">
                <div class="macro-pin-face">
                    <svg viewBox="0 0 24 24">${window.MACRO_ICONS[reg.biome] || ''}</svg>
                </div>
            </div>
            <div class="macro-pin-label">${reg.name}</div>`;

        if (canAttack || st.conquered) {
            pin.onclick = () => {
                $('macro-region-name').innerText = reg.name;
                $('macro-region-icon').innerHTML = `<svg viewBox="0 0 24 24">${window.MACRO_ICONS[reg.biome] || ''}</svg>`;
                $('macro-region-biome').innerText = reg.biome === 'FOREST' ? 'Florestas densas e antigas' :
                                                    reg.biome === 'SNOW' ? 'Montanhas gélidas' :
                                                    reg.biome === 'WATER' ? 'Pântanos e lagos perigosos' :
                                                    reg.biome === 'MOUNTAIN' ? 'Penhascos e pedreiras' :
                                                    reg.biome === 'PLAINS' ? 'Planícies varridas por ventos' :
                                                    reg.biome === 'ASHES' ? 'Cinzas e magia instável' : 'Desertos e terras áridas';

                let btnStart = $('btn-start-incursion');
                if (st.conquered) {
                    $('macro-region-status').innerHTML = '<span class="macro-dot" style="background:var(--player-color); color:var(--player-color);"></span>Purificado (Seu Território)';
                    $('macro-region-threat').innerHTML = 'Ameaça Rival: <span style="color:#aaa">Nenhuma. Região segura.</span>';
                    btnStart.innerText = 'ÁREA PURIFICADA';
                    btnStart.className = 'btn-primary';
                    btnStart.disabled = true;
                } else {
                    $('macro-region-status').innerHTML = '<span class="macro-dot" style="background:var(--enemy-color); color:var(--enemy-color);"></span>Dominado pelo Rival';
                    let bossHint = reg.id === 'CENTER' ? 'Ameaça Suprema: O Leviatã Umbral aguarda.' : 'Ameaça Rival: Forças inimigas controlam este setor.';
                    $('macro-region-threat').innerHTML = bossHint;

                    btnStart.innerText = game.conqueredRegions.length === 0 ? 'RETOMAR CAPITAL' : 'INICIAR INCURSÃO';
                    btnStart.className = 'btn-success';
                    btnStart.disabled = false;

                    btnStart.onclick = () => {
                        game.currentRegionId = reg.id;
                        game.currentLevel = game.conqueredRegions.length + 1;

                        if (!game.eventFlags) game.eventFlags = {};
                        if (reg.biome === 'SNOW') game.eventFlags.forceSnow = true;

                        generateRouteMap();
                        renderRouteMap();
                    };
                }

                $('macro-info-panel').style.opacity = '1';
                $('macro-info-panel').style.pointerEvents = 'auto';
            };
        }

        container.appendChild(pin);
    });

    // 4) Pintura procedural dos fragmentos (canvas abaixo dos marcadores)
    if (window.MacroMap) {
        window.MacroMap.mount(container, CONTINENT_REGIONS, {
            conquered: [...game.conqueredRegions],
            attackable: Object.keys(states).filter(id => states[id].attack),
            centerLocked: states.CENTER.locked
        });
    }
};

    // ==========================================
    // SISTEMA AVANÇADO DE ELEMENTOS E FURTIVIDADE
    // ==========================================

    if (typeof TERRAINS !== 'undefined') {
        if (TERRAINS.WATER) TERRAINS.ELECTRIC_WATER = { ...TERRAINS.WATER, id: 'ELECTRIC_WATER', name: 'Água Eletrizada' };
        if (TERRAINS.FOREST) TERRAINS.BURNING_FOREST = { ...TERRAINS.FOREST, id: 'BURNING_FOREST', name: 'Floresta em Chamas', col: '#d35400' };
        let baseLand = TERRAINS.LAND || TERRAINS.PLAINS || Object.values(TERRAINS)[0];
        if (!TERRAINS.ASHES) TERRAINS.ASHES = { ...baseLand, id: 'ASHES', name: 'Cinzas', col: '#555555' };
    }

    // 1. Ocultar unidades do Clique do Jogador
    const originalGetUnitAt = Game.prototype.getUnitAt;
    Game.prototype.getUnitAt = function (q, r) {
        let u = originalGetUnitAt.call(this, q, r);
        if (u && u.isHidden && u.faction !== 1) return null;
        return u;
    };

    // 2. MÁGICA DO PATHFINDER: Remove fisicamente as unidades do array por 1 milissegundo!
    const originalCalcReachable = Game.prototype.calculateReachable;
    Game.prototype.calculateReachable = function (unit) {
        let allUnitsBackup = [...this.units]; // Salva todas as unidades originais
        // Filtra as ocultas para fora da existência!
        this.units = this.units.filter(u => !(u.isHidden && u.faction !== 1));

        originalCalcReachable.call(this, unit); // O motor calcula a rota no mapa vazio

        this.units = allUnitsBackup; // Traz as tropas de volta da dimensão fantasma!
    };

    // 3. Bônus de Dano da Marca do Caçador
    const originalCalcDmg = Game.prototype.calcDmg;
    Game.prototype.calcDmg = function (attacker, defender) {
        let dmg = originalCalcDmg.call(this, attacker, defender);
        if (defender.status === 'marked' && attacker.tags && attacker.tags.includes('STALKER')) dmg = Math.floor(dmg * 2);
        return dmg;
    };

    // 4. Virada de Turno: Camuflagem Passiva e Espalhamento de Fogo
    const originalStartNextTurn = Game.prototype.startNextTurn;
    Game.prototype.startNextTurn = function () {
        let restedUnits = this.units.filter(u => u.mp === u.maxMp);
        originalStartNextTurn.call(this);

        this.units.forEach(u => {
            if (u.hp <= 0 || !u.abilities) return;
            let hex = this.map.get(`${u.q},${u.r}`);
            if (!hex) return;

            let isDive = u.abilities.includes('dive') && hex.terrain.id === 'WATER';
            let isCamo = u.abilities.includes('camouflage') && hex.terrain.id === 'FOREST';

            let enemiesAdj = false;
            Hex.getNeighbors(u.q, u.r).forEach(n => {
                let tU = this.units.find(x => x.q === n.q && x.r === n.r && x.hp > 0 && !x.isHidden);
                if (tU && tU.faction !== u.faction) enemiesAdj = true;
            });

            if (!enemiesAdj) {
                if (isDive || (isCamo && restedUnits.includes(u))) {
                    u.isHidden = true;
                    if (u.faction === 1) u.filter = 'opacity(0.5) sepia(100%)';
                }
            } else if (u.status !== 'digging') {
                u.isHidden = false; u.filter = 'none';
            }
        });

        let newFires = [];
        this.map.forEach(h => {
            if (h.terrain && h.terrain.id === 'BURNING_FOREST') {
                Hex.getNeighbors(h.q, h.r).forEach(n => {
                    let nH = this.map.get(`${n.q},${n.r}`);
                    if (nH && nH.terrain && nH.terrain.id === 'FOREST' && Math.random() < 0.3) newFires.push(nH);
                });
            }
        });
        newFires.forEach(nH => { nH.terrain = TERRAINS.BURNING_FOREST; nH.timer = 4; });
    };

    // 5. MÁGICA DA RENDERIZAÇÃO: Remove o desenho absoluto!
    const originalDraw = Renderer.prototype.draw;
    Renderer.prototype.draw = function () {
        if (!game || !game.units) return originalDraw.call(this);

        if (game.turnCount <= 1 && !game._stealthInit) {
            game._stealthInit = true;
            game.units.forEach(u => {
                if (!u.abilities) return;
                let hex = game.map.get(`${u.q},${u.r}`);
                if ((u.abilities.includes('dive') && hex?.terrain.id === 'WATER') || (u.abilities.includes('camouflage') && hex?.terrain.id === 'FOREST')) {
                    u.isHidden = true;
                    if (u.faction === 1) u.filter = 'opacity(0.5) sepia(100%)';
                }
            });
        }

        // Tira fisicamente as unidades inimigas do array ANTES de desenhar
        let allUnitsBackup = [...game.units];
        game.units = game.units.filter(u => !(u.isHidden && u.faction !== 1));

        originalDraw.call(this); // A tela é pintada com perfeição

        game.units = allUnitsBackup; // Retorna as unidades após a pintura

        this.ctx.textAlign = 'center'; this.ctx.textBaseline = 'middle';
        game.map.forEach(h => {
            const pos = this.getPos(h.q, h.r);
            if (h.terrain.id === 'ELECTRIC_WATER') { this.ctx.font = `${this.hexSize * 0.9}px Arial`;  }
            else if (h.terrain.id === 'BURNING_FOREST') { this.ctx.font = `${this.hexSize * 0.9}px Arial`; }
            else if (h.terrain.id === 'ASHES') { this.ctx.font = `${this.hexSize * 0.7}px Arial`; }
        });
    };

    // 6. Armadilhas e Emboscadas Perfeitas (Com registro no LOG!)
    const originalMoveUnit = Game.prototype.moveUnit;
    Game.prototype.moveUnit = async function (unit, targetQ, targetR) {
        let isFlying = unit.abilities && unit.abilities.includes('flying');
        let finalQ = targetQ; let finalR = targetR;

        if (!isFlying && this.reachableHexes && this.reachableHexes.has(`${targetQ},${targetR}`)) {
            let path = []; let curr = `${targetQ},${targetR}`; let start = `${unit.q},${unit.r}`; let maxIter = 0;
            while (curr !== start && maxIter < 100) {
                path.unshift(curr);
                let [cq, cr] = curr.split(',').map(Number);
                let neighbors = typeof Hex !== 'undefined' && Hex.getNeighbors ? Hex.getNeighbors(cq, cr) : [{ q: cq + 1, r: cr }, { q: cq + 1, r: cr - 1 }, { q: cq, r: cr - 1 }, { q: cq - 1, r: cr }, { q: cq - 1, r: cr + 1 }, { q: cq, r: cr + 1 }];
                let bestN = null; let minCost = Infinity;
                for (let n of neighbors) {
                    let nKey = `${n.q},${n.r}`;
                    if (nKey === start) { bestN = nKey; minCost = -1; break; }
                    if (this.reachableHexes.has(nKey)) {
                        let cost = this.reachableHexes.get(nKey);
                        if (cost < minCost) { minCost = cost; bestN = nKey; }
                    }
                }
                if (!bestN) break; curr = bestN; maxIter++;
            }

            for (let step of path) {
                let [sq, sr] = step.split(',').map(Number);

                let ambusher = this.units.find(u => u.isHidden && u.faction !== unit.faction && Hex.distance({ q: sq, r: sr }, u) <= 1 && u.status !== 'digging');
                if (ambusher) {
                    if (sq === ambusher.q && sr === ambusher.r) {
                        if (step === path[0]) { finalQ = unit.q; finalR = unit.r; }
                        else { let [pq, pr] = path[path.indexOf(step) - 1].split(',').map(Number); finalQ = pq; finalR = pr; }
                    } else {
                        finalQ = sq; finalR = sr;
                    }

                    ambusher.isHidden = false; ambusher.filter = 'none';
                    if (typeof showPopup === 'function') showPopup("Emboscada!", ambusher, '#e74c3c');

                    let dmg = Math.floor(this.calcDmg(ambusher, unit) * 1.5);
                    unit.hp -= dmg;
                    // Para o movimento (consome o MP restante deste turno)
                    // mas NÃO aplica stun — no próximo turno a unidade está livre
                    unit.mp = 0;
                    if (typeof showPopup === 'function') showPopup(`-${dmg}`, unit, '#e74c3c');

                    // --- REGISTRO DE COMBATE NO LOG ---
                    let log = document.getElementById('combat-log');
                    if (log) {
                        let entry = document.createElement('div');
                        entry.style.marginBottom = '4px';
                        entry.innerHTML = `<span style="color:#e74c3c;font-weight:bold;">[EMBOSCADA]</span> ${ambusher.emoji} ${ambusher.name} surpreendeu ${unit.emoji} ${unit.name} causando ${dmg} de dano!`;
                        log.appendChild(entry);
                        log.scrollTop = log.scrollHeight;
                    }

                    if (unit.hp <= 0) this.handleDeath(unit, ambusher);
                    break;
                }

                let h = this.map.get(step);
                if (h && h.terrain.id === 'ELECTRIC_WATER') { finalQ = sq; finalR = sr; break; }
            }
        }

        await originalMoveUnit.call(this, unit, finalQ, finalR);

        let destHex = this.map.get(`${finalQ},${finalR}`);
        if (unit.isHidden && unit.status !== 'digging') {
            if (!(unit.abilities && unit.abilities.includes('dive') && destHex && destHex.terrain.id === 'WATER')) {
                unit.isHidden = false; unit.filter = 'none';
            }
        } else if (!unit.isHidden && unit.abilities && unit.abilities.includes('dive') && destHex && destHex.terrain.id === 'WATER') {
            let enemiesAdj = false;
            Hex.getNeighbors(finalQ, finalR).forEach(n => {
                let tU = this.units.find(x => x.q === n.q && x.r === n.r && x.hp > 0 && !x.isHidden);
                if (tU && tU.faction !== unit.faction) enemiesAdj = true;
            });
            if (!enemiesAdj) { unit.isHidden = true; if (unit.faction === 1) unit.filter = 'opacity(0.5) sepia(100%)'; }
        }

        if (destHex && unit.hp > 0) {
            if (destHex.terrain.id === 'ELECTRIC_WATER' && !isFlying) { unit.status = 'stun'; unit.mp = 0; if (typeof showPopup === 'function') showPopup("Zzz", unit, '#f1c40f'); }
            else if (destHex.terrain.id === 'BURNING_FOREST') { unit.hp -= 15; if (typeof showPopup === 'function') showPopup("-15", unit, '#e74c3c'); if (unit.hp <= 0) this.handleDeath(unit, { name: 'As Chamas', faction: -1 }); }
        }
    };

    // 7. MUNIDADE: Oculta quem está cavando sem causar Game Over!
    const origRunAITurn = Game.prototype.runAITurn; // Corrigido para acessar a Classe Game!
    Game.prototype.runAITurn = async function () {
        let diggingUnits = this.units.filter(u => u.status === 'digging');

        // Remove a unidade do tabuleiro fisicamente durante o turno da IA
        diggingUnits.forEach(u => {
            u._realQ = u.q; u._realR = u.r;
            u.q = -9999; u.r = -9999;
        });

        if (origRunAITurn) await origRunAITurn.call(this);

        // Devolve ela exatamente para o buraco após a IA terminar de agir
        diggingUnits.forEach(u => {
            if (u._realQ !== undefined) {
                u.q = u._realQ; u.r = u._realR;
                delete u._realQ; delete u._realR;
            }
        });
    };

    // Ícones da prévia (SVG linha, sem emoji)
    const FC_ICO = {
        sword: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>',
        shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        wind: '<path d="M4 8h8a2.5 2.5 0 1 0-2.5-2.5"/><path d="M4 12h12a2.5 2.5 0 1 1-2.5 2.5"/><path d="M4 16h6"/>',
        gem: '<path d="M12 3l7 5-2.5 8h-9L5 8Z"/><path d="M5 8h14M12 3v13"/>'
    };
    const fcIco = (p, col) => `<svg class="fc-row-ico" viewBox="0 0 24 24" style="color:${col}" aria-hidden="true">${p}</svg>`;
    const fcPortrait = (u, w = 52, h = 56) => u.sprite
        ? `<img class="fc-portrait" src="${u.sprite}" alt="${u.name}" style="width:${w}px;height:${h}px;filter:${u.filter || 'none'};">`
        : `<span class="fc-portrait fc-portrait-emoji">${u.emoji}</span>`;
    const fcHpBar = (u, col) => `
        <div class="fc-hp">
            <span>HP ${u.hp}<em>/${u.maxHp}</em></span>
            <div class="fc-hpbar"><i style="width:${Math.max(0, Math.min(100, 100 * u.hp / u.maxHp))}%;background:${col};box-shadow:0 0 6px ${col};"></i></div>
        </div>`;

    function handleCombatForecast(clientX, clientY, isTouch = false, isPinned = false) {
        const fc = $('combat-forecast');
        if (!fc) return;
        // Se já tem um alvo travado pelo clique e essa chamada foi apenas um hover/mouse, ignora.
        if (window.pendingAttackTarget && !isPinned) return;

        if (!game || !game.selectedUnit || game.selectedUnit.faction !== 1 || game.isAnimating || isDragging) {
            fc.style.display = 'none'; lastForecastTarget = null; window.pendingAttackTarget = null; return;
        }

        const rect = $('gameCanvas').getBoundingClientRect();
        let x = clientX - rect.left, y = clientY - rect.top;

        let hoveredHex = null, mD = 999;
        game.map.forEach(h => {
            const p = renderer.getPos(h.q, h.r);
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < mD && d < renderer.hexSize) { mD = d; hoveredHex = h; }
        });

        if (hoveredHex) {
            let target = game.getUnitAt(hoveredHex.q, hoveredHex.r);
            let dist = Hex.distance(game.selectedUnit, hoveredHex);

            if (target && target.faction !== 1 && dist <= game.selectedUnit.getEffectiveRange(game) && !game.selectedUnit.hasAttacked) {

                // --- PREVISÃO DE CAPTURA (DOMA) ---
                if (game.tameMode && target.faction === 0) {
                    // Consulta a matemática real e exata do motor do jogo
                    let chance = game.calculateTameChance(game.selectedUnit, target) * 100;

                    fc.innerHTML = `
                        <div class="fc-side fc-tame">
                            <div class="fc-head">${fcIco(FC_ICO.gem, '#1abc9c')}Domar</div>
                            ${fcPortrait(target, 60, 64)}
                            <div class="fc-name">${target.name}</div>
                            <div class="fc-chance" style="color:#1abc9c;text-shadow:0 0 12px rgba(26,188,156,.55);">${Math.min(100, Math.floor(chance))}%</div>
                            <div class="fc-caption">chance de captura</div>
                        </div>
                    `;
                    (async function () {
                        fc.querySelectorAll('img').forEach(async function (imgEl) {
                            imgEl.src = await window.stripBg(imgEl.src);
                        });
                    })();
                    fc.style.display = 'flex';
                }
                // --- PREVISÃO DE COMBATE ---
                else {
                    if (target !== lastForecastTarget || game.selectedUnit !== lastForecastAttacker) {
                        const su = game.selectedUnit;
                        let dmgDealt = game.calcDmg(su, target);
                        let dmgTaken = 0;
                        if (target.getEffectiveRange(game) >= dist) {
                            dmgTaken = Math.floor(game.calcDmg(target, su) * 0.6);
                            if (target.abilities.includes('counter')) dmgTaken = Math.floor(dmgTaken * 1.2);
                        }
                        let dodgeC = target.abilities.includes('dodge') ? 30 : 0;
                        if (target.abilities.includes('flying')) dodgeC += 25;

                        fc.innerHTML = `
                            <div class="fc-side">
                                ${fcPortrait(su)}
                                <div class="fc-name">${su.name}</div>
                                ${fcHpBar(su, '#4a9edd')}
                                <div class="fc-row">${fcIco(FC_ICO.sword, '#e8c84a')}<b style="color:#f5e6a0;">${dmgDealt}</b><span>dano</span></div>
                            </div>
                            <div class="fc-vs">${fcIco(FC_ICO.sword, 'var(--gold-light)')}<span>VS</span></div>
                            <div class="fc-side">
                                ${fcPortrait(target)}
                                <div class="fc-name">${target.name}</div>
                                ${fcHpBar(target, '#c0392b')}
                                <div class="fc-row">${fcIco(FC_ICO.shield, '#f39c12')}<b style="color:#f5b041;">${dmgTaken}</b><span>contra</span></div>
                                <div class="fc-row">${fcIco(FC_ICO.wind, '#00c8ff')}<b style="color:#7fd8ff;">${dodgeC}%</b><span>esquiva</span></div>
                            </div>
                        `;
                        (async function () {
                            fc.querySelectorAll('img').forEach(async function (imgEl) {
                                imgEl.src = await window.stripBg(imgEl.src);
                            });
                        })();
                        lastForecastTarget = target;
                        lastForecastAttacker = su;
                    }
                }

                fc.style.display = 'flex';
                // ANCORADO NO ALVO (não no cursor): o cartão flutua ACIMA
                // do hex, sem cobrir as unidades em duelos; vira para
                // baixo quando não há espaço, e nunca sai da tela
                const hexP = renderer.getPos(hoveredHex.q, hoveredHex.r);
                const fcW = fc.offsetWidth || 290;
                const fcH = fc.offsetHeight || 200;
                let px = rect.left + hexP.x - fcW / 2;
                px = Math.max(8, Math.min(window.innerWidth - fcW - 8, px));
                let py = rect.top + hexP.y - renderer.hexSize - fcH - 14;
                if (py < 56) py = rect.top + hexP.y + renderer.hexSize + 14;
                fc.style.left = px + 'px';
                fc.style.top = py + 'px';
            }
        } else {
            if (!window.pendingAttackTarget) { fc.style.display = 'none'; lastForecastTarget = null; }
        }
    }

    window.useFieldItem = function (type) {
        if (game.fieldItems[type] <= 0) return;

        // Trava o modo item
        game.activeItem = type;
        game.activeSpell = null;

        // Define o alcance baseado no item
        const ranges = { isca: 2, picanha: 2, rede: 3, feromonio: 3, potion: 2, bandage: 2, scroll: 4, sphere: 3, adrenalina: 2, apito: 2, trap_stun: 2, trap_teleport: 2, silence: 3 }; game.itemRange = ranges[type];

        // Seleciona o Líder automaticamente
        const leader = game.units.find(u => u.isLeader && u.faction === 1);
        if (leader) {
            game.selectedUnit = leader;
            game.calculateReachable(leader);
        }

        showMessage(`Selecione o alvo para: ${type.toUpperCase()}`, "#3498db");

        updateUI();
        renderer.draw();

        // BLINDAGEM: Esconde a bandeja de itens na hora, sem interrupções!
        setTimeout(() => {
            const menu = $('field-item-menu');
            if (menu) menu.classList.add('hidden');
        }, 50);
    };
    // EVENTOS DE MOUSE (PC)
    $('gameCanvas').addEventListener('mousedown', e => {
        if (game.currentTurn !== FACTIONS.PLAYER.id || game.gameOver || game.isAnimating) return;
        isDragging = false; startX = e.clientX; startY = e.clientY;
        initOffX = renderer.offsetX; initOffY = renderer.offsetY;
    });

    window.addEventListener('mousemove', e => {
        if (startX !== undefined) {
            const dx = e.clientX - startX, dy = e.clientY - startY;
            if (Math.abs(dx) > 10 || Math.abs(dy) > 10) isDragging = true;
            if (isDragging) { renderer.offsetX = initOffX + dx; renderer.offsetY = initOffY + dy; renderer.draw(); }
            if (!window.pendingAttackTarget) $('combat-forecast').style.display = 'none';
            return;
        }
        handleCombatForecast(e.clientX, e.clientY, false, false);
    });

    // Bloqueia o menu chato do navegador ao clicar com o botão direito no Editor
    $('gameCanvas').addEventListener('contextmenu', e => {
        if (game.isEditorMode) e.preventDefault();
    });

    window.addEventListener('mouseup', e => {
        if (startX === undefined) return;
        let wasDragging = isDragging;
        isDragging = false; startX = undefined;
        if (wasDragging) return;
        // Agora nós passamos o 'e.button' (0 é o Esquerdo, 2 é o Direito)
        processHexClick(e.clientX, e.clientY, false, e.button);
    });

    $('gameCanvas').addEventListener('wheel', e => {
        if (game.currentTurn !== FACTIONS.PLAYER.id || game.gameOver || game.isAnimating) return;
        e.preventDefault();
        renderer.hexSize = Math.max(20, Math.min(renderer.hexSize + (e.deltaY > 0 ? -5 : 5), 220));
        renderer.draw();
    }, { passive: false });

    // EVENTOS DE TOQUE (MOBILE)
    $('gameCanvas').addEventListener('touchstart', e => {
        if (game.currentTurn !== FACTIONS.PLAYER.id || game.gameOver || game.isAnimating) return;
        if (e.touches.length === 2) {
            isPinching = true;
            isDragging = false;
            startX = undefined;
            startY = undefined;
            initialPinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            initialHexSize = renderer.hexSize;
        } else if (e.touches.length === 1 && !isPinching) {
            isDragging = false; startX = e.touches[0].clientX; startY = e.touches[0].clientY;
            initOffX = renderer.offsetX; initOffY = renderer.offsetY;
        }
    }, { passive: false });

    $('gameCanvas').addEventListener('touchmove', e => {
        if (e.touches.length === 2 && initialPinchDist) {
            e.preventDefault();
            const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
            renderer.hexSize = Math.max(20, Math.min(initialHexSize * (dist / initialPinchDist), 220));
            renderer.draw();
        } else if (!isPinching && e.touches.length === 1 && startX !== undefined) {
            const dx = e.touches[0].clientX - startX, dy = e.touches[0].clientY - startY;
            if (Math.abs(dx) > 15 || Math.abs(dy) > 15) isDragging = true;
            if (isDragging) {
                e.preventDefault();
                renderer.offsetX = initOffX + dx; renderer.offsetY = initOffY + dy; renderer.draw();
                if (!window.pendingAttackTarget) $('combat-forecast').style.display = 'none';
            }
        }
        // Removemos o gatilho de hover no Touchmove para o celular ficar livre de bugs
    }, { passive: false });

    $('gameCanvas').addEventListener('touchend', e => {
        if (e.touches.length === 0) {
            initialPinchDist = null;
            if (isPinching) {
                isPinching = false;
                isDragging = false;
                startX = undefined;
                startY = undefined;
                return;
            }
        }
        if (isPinching) return;

        if (startX === undefined) return;
        let wasDragging = isDragging;
        isDragging = false; startX = undefined;

        if (!wasDragging && e.changedTouches.length === 1) {
            e.preventDefault();
            processHexClick(e.changedTouches[0].clientX, e.changedTouches[0].clientY, true);
        }
    });

    async function processHexClick(clientX, clientY, isTouch = false, button = 0) {
        if (game.isAnimating) return;
        const rect = $('gameCanvas').getBoundingClientRect();
        let x = clientX - rect.left, y = clientY - rect.top;

        let cH = null, mD = 999;

        // 1. PRIMEIRO o jogo calcula onde você clicou
        game.map.forEach(h => {
            const p = renderer.getPos(h.q, h.r);
            const d = Math.hypot(p.x - x, p.y - y);
            if (d < mD && d < renderer.hexSize) { mD = d; cH = h; }
        });

        // 2. SE clicou fora do mapa (no escuro), cancela tudo (Magias, Itens, Seleções)
        if (!cH) {
            game.selectedHex = null;
            game.selectedUnit = null;
            game.activeSpell = null;
            game.activeItem = null;
            updateUI(); renderer.draw();
            return;
        }

        // ==========================================
        // MÁGICA DO EDITOR: MODO PINTURA
        // ==========================================
        if (game.isEditorMode) {
            // Salva a tela na memória antes de pintar (Para o Ctrl+Z)
            if (typeof saveEditorState === 'function') saveEditorState();

            if (button === 2) {
                // CLIQUE DIREITO: Borracha (Volta para Planície pura)
                cH.terrain = TERRAINS['PLAINS'];
                cH.customVar = undefined;
            } else {
                // CLIQUE ESQUERDO: Pintar
                let brushId = window.currentEditorBrush;

                // Se clicou no mesmo terreno e ele tem variações gráficas
                if (cH.terrain.id === brushId && cH.terrain.variations) {
                    let maxVars = cH.terrain.variations.length;
                    // Avança para a próxima variação
                    let currentVar = cH.customVar !== undefined ? cH.customVar : (Math.abs((cH.q * 101) + (cH.r * 37)) % maxVars);
                    cH.customVar = (currentVar + 1) % maxVars;
                } else {
                    // Pinta o novo terreno
                    cH.terrain = TERRAINS[brushId];
                    cH.customVar = undefined;
                }
            }
            renderer.draw();
            return;
        }
        // ==========================================

        // 3. SE clicou em um hexágono válido, continua o jogo normalmente
        game.selectedHex = cH;
        const u = game.getUnitAt(cH.q, cH.r);
        const su = game.selectedUnit;

        if (cH) {
            game.selectedHex = cH;
            const u = game.getUnitAt(cH.q, cH.r);
            const su = game.selectedUnit;

            // --- USO DE ITENS DE CAMPO EXPANDIDO ---
            if (game.activeItem && game.currentTurn === FACTIONS.PLAYER.id) {
                // Força o líder a ser o usuário do item, independente de quem você clicou
                if (!su || !su.isLeader) {
                    su = game.units.find(x => x.faction === 1 && x.isLeader);
                    game.selectedUnit = su;
                }
                if (!su) { showMessage("Líder não encontrado para usar o item!", "#e74c3c"); return; }

                let dist = Hex.distance(su, cH);
                let itemUsed = false;

                if (game.activeItem === 'isca') {
                    if (u) { showMessage("Selecione um chão vazio!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Muito longe para jogar a isca!", "#e74c3c"); return; }
                    cH.hasLure = true;
                    game.fieldItems.isca--;
                    showMessage("Isca posicionada!", "#e67e22");
                    itemUsed = true;

                } else if (game.activeItem === 'rede') {
                    if (!u || u.faction === FACTIONS.PLAYER.id) { showMessage("Selecione uma fera inimiga!", "#e74c3c"); return; }
                    if (dist > 3) { showMessage("Fora do alcance da rede!", "#e74c3c"); return; }
                    u.status = 'bind';
                    game.fieldItems.rede--;
                    if (typeof showPopup === 'function') showPopup("Preso na Rede!", u, '#9b59b6');
                    itemUsed = true;

                } else if (game.activeItem === 'potion') {
                    if (!u || u.faction !== FACTIONS.PLAYER.id) { showMessage("Selecione uma unidade aliada!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Muito longe para usar a poção!", "#e74c3c"); return; }
                    u.hp = Math.min(u.maxHp, u.hp + 30); // Cura fixa de 30 HP
                    game.fieldItems.potion--;
                    if (typeof showPopup === 'function') showPopup("+30 HP 🧪", u, '#2ecc71');
                    itemUsed = true;

                } else if (game.activeItem === 'bandage') {
                    if (!u || u.faction !== FACTIONS.PLAYER.id) { showMessage("Selecione uma unidade aliada!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Muito longe para usar a atadura!", "#e74c3c"); return; }
                    u.hp = Math.min(u.maxHp, u.hp + 15);
                    if (u.status === 'poison') u.status = null; // Remove veneno
                    game.fieldItems.bandage--;
                    if (typeof showPopup === 'function') showPopup("+15 HP 🩹", u, '#2ecc71');
                    itemUsed = true;

                } else if (game.activeItem === 'scroll') {
                    if (!u || u.faction === FACTIONS.PLAYER.id) { showMessage("Selecione um inimigo!", "#e74c3c"); return; }
                    if (dist > 4) { showMessage("Fora de alcance!", "#e74c3c"); return; }
                    u.hp -= 25; // Dano fixo puro mágico de 25
                    game.fieldItems.scroll--;
                    if (typeof showPopup === 'function') showPopup("-25 HP", u, '#9b59b6');
                    if (u.hp <= 0) game.handleDeath(u, su);
                    itemUsed = true;

                } else if (game.activeItem === 'sphere') {
                    if (!u || u.faction === FACTIONS.PLAYER.id) { showMessage("Selecione um inimigo!", "#e74c3c"); return; }
                    if (dist > 3) { showMessage("Fora de alcance!", "#e74c3c"); return; }
                    // Sorteia um efeito negativo para debilitar o alvo
                    const statusPool = ['stun', 'bind', 'chilled', 'poison'];
                    u.status = statusPool[Math.floor(Math.random() * statusPool.length)];
                    game.fieldItems.sphere--;
                    if (typeof showPopup === 'function') showPopup("Caos Elemental!", u, '#00ffff');
                    itemUsed = true;
                } else if (game.activeItem === 'picanha') {
                    if (u) { showMessage("Selecione um chão vazio!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Muito longe para jogar a picanha!", "#e74c3c"); return; }
                    cH.hasPremiumLure = true;
                    game.fieldItems.picanha--;
                    showMessage("Picanha posicionada!", "#e74c3c");
                    itemUsed = true;

                } else if (game.activeItem === 'feromonio') {
                    if (!u || u.faction === FACTIONS.PLAYER.id) { showMessage("Selecione uma fera inimiga!", "#e74c3c"); return; }
                    if (dist > 3) { showMessage("Fora do alcance!", "#e74c3c"); return; }
                    u.status = 'bind'; u.pheromone = true;
                    game.fieldItems.feromonio--;
                    if (typeof showPopup === 'function') showPopup("Preso e Encantado!", u, '#ff69b4');
                    itemUsed = true;

                } else if (game.activeItem === 'adrenalina') {
                    if (!u || u.faction !== FACTIONS.PLAYER.id) { showMessage("Selecione uma unidade aliada!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Fora do alcance!", "#e74c3c"); return; }
                    u.hasAttacked = false; u.mp = u.maxMp;
                    game.fieldItems.adrenalina--;
                    if (typeof showPopup === 'function') showPopup("Turno Extra!", u, '#f1c40f');
                    itemUsed = true;

                } else if (game.activeItem === 'apito') {
                    if (!u || u.faction === FACTIONS.PLAYER.id) { showMessage("Selecione uma fera inimiga!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Fora de alcance!", "#e74c3c"); return; }
                    if (su.hasUsedApitoThisTurn) { showMessage("Apito já usado neste turno!", "#e74c3c"); return; }

                    game.fieldItems.apito--; itemUsed = true;
                    su.hasUsedApitoThisTurn = true;

                    // Guarda o estado original para o Apito não gastar a ação do líder
                    let originalHasAttacked = su.hasAttacked;
                    let originalMp = su.mp;

                    let success = await game.attemptTame(su, u);

                    su.hasAttacked = originalHasAttacked;
                    su.mp = originalMp;

                    if (!success && u.hp > 0) {
                        let dmg = game.calcDmg(u, su);
                        su.hp -= dmg;
                        if (typeof showPopup === 'function') showPopup(`Revide do Apito: -${dmg}!`, su, '#e74c3c');
                        if (su.hp <= 0) game.handleDeath(su, u);
                    }

                } else if (game.activeItem === 'trap_stun') {
                    if (u) { showMessage("Selecione um chão vazio!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Muito longe!", "#e74c3c"); return; }
                    cH.hasStunTrap = true; game.fieldItems.trap_stun--;
                    showMessage("Armadilha Atordoante armada!", "#f1c40f"); itemUsed = true;

                } else if (game.activeItem === 'trap_teleport') {
                    if (u) { showMessage("Selecione um chão vazio!", "#e74c3c"); return; }
                    if (dist > 2) { showMessage("Muito longe!", "#e74c3c"); return; }
                    cH.hasTeleportTrap = true; game.fieldItems.trap_teleport--;
                    showMessage("Armadilha de Teleporte armada!", "#9b59b6"); itemUsed = true;

                } else if (game.activeItem === 'silence') {
                    if (!u) { showMessage("Selecione uma unidade!", "#e74c3c"); return; }
                    if (dist > 3) { showMessage("Muito longe!", "#e74c3c"); return; }
                    u.status = 'silenced'; game.fieldItems.silence--;
                    if (typeof showPopup === 'function') showPopup("Silenciado!", u, '#7f8c8d');
                    itemUsed = true;
                }

                if (itemUsed) {
                    let usedType = game.activeItem; // Salva qual foi o item usado
                    game.activeItem = null;

                    // Rede e Isca agora são Ações Livres! Não gastam o ataque.
                    if (usedType !== 'rede' && usedType !== 'isca') {
                        su.hasAttacked = true;
                    } else {
                        if (typeof showMessage === 'function') showMessage("Ação Rápida (Turno não consumido)!", "#2ecc71");
                    }

                    if (typeof renderFieldItemMenu === 'function') renderFieldItemMenu(); // Atualiza a mochila na hora
                    updateUI(); renderer.draw();
                }
                return;
            }

            // Cancela a previsão pendente se clicou em outro lugar
            if (window.pendingAttackTarget && window.pendingAttackTarget !== u) {
                window.pendingAttackTarget = null;
                $('combat-forecast').style.display = 'none';
            }

            if (game.activeSpell && su && game.currentTurn === FACTIONS.PLAYER.id) {
                if (su.status === 'silenced') { showMessage("Você está silenciado e não pode lançar magias!", "#e74c3c"); return; }
                const spell = SPELLS.find(s => s.id === game.activeSpell);
                if (spell) {
                    let spRange = spell.range !== undefined ? spell.range : 99;
                    let dist = Hex.distance(su, cH);
                    let isGlobal = ['sl_regen', 'sl_shadow_step', 'sl_primal_rage', 'sl_sandstorm', 'sl_inferno', 'sl_blizzard', 'sl_mass_venom', 'sl_storm_wing', 'sl_meteor', 'sl_tidal_wave', 'sl_apocalypse', 'sl_world_freeze', 'sl_soul_harvest', 'sl_phoenix_rebirth'].includes(spell.id);

                    if (!isGlobal) {
                        if (spRange === 0 && u !== su) { showMessage("Clique no próprio Conjurador!", "#e74c3c"); return; }
                        if (spRange > 0 && spRange < 99 && dist > spRange) { showMessage("Fora de alcance!", "#e74c3c"); return; }

                        if (spell.type === 'atk' && spRange > 0) {
                            // SE A MAGIA PODE MIRAR NO CHÃO:
                            if (spell.targetTerrain) {
                                if (u && u.faction === FACTIONS.PLAYER.id) { showMessage("Mire no inimigo ou chão vazio!", "#e74c3c"); return; }
                            } else {
                                // MAGIAS COMUNS (Obrigam a mirar num inimigo):
                                if (!u || u.faction === FACTIONS.PLAYER.id) { showMessage("Selecione um inimigo!", "#e74c3c"); return; }
                            }
                        } else if (spell.type === 'def' && spRange > 0) {
                            if (spell.tags.includes('MYSTIC') && spRange === 1) {
                                if (u) { showMessage("Selecione um espaço vazio!", "#e74c3c"); return; }
                                if (Hex.distance(su, cH) > 1) { showMessage("Muito longe!", "#e74c3c"); return; }
                            } else if (spell.id === 'sl_resurrection' || spell.id === 'sl_erguer_esq') {
                                if (u) { showMessage("Escolha um espaço vazio!", "#e74c3c"); return; }
                            }

                            else {
                                if (!u || u.faction !== FACTIONS.PLAYER.id) { showMessage("Selecione um aliado!", "#e74c3c"); return; }
                            }
                        }
                    }

                    if (game.spellCooldowns[spell.id] > 0) {
                        showMessage(`Em recarga (${game.spellCooldowns[spell.id]} turnos)`, '#f39c12');
                        game.activeSpell = null; renderSpellBar(); return;
                    }

                    let canCast = false;

                    // Lógica de Custo - Feras gastam 0!
                    if (!su.isLeader) {
                        canCast = true;
                    } else if (su.baseName === 'Rei Bárbaro') {
                        let totalMana = Object.values(spell.cost).reduce((a, b) => a + b, 0);
                        let hpCost = totalMana * 10;
                        if (su.hp > hpCost) { su.hp -= hpCost; if (typeof showPopup === 'function') showPopup(`-${hpCost} 🩸`, su, '#e74c3c'); canCast = true; }
                    } else { canCast = spendMana(spell.cost); }

                    if (canCast) {
                        game.isAnimating = true;
                        // FX: explosão na cor da mana primária da magia
                        if (window.battleFX) {
                            const firstTag = Object.keys(spell.cost || {})[0];
                            const manaCol = (typeof MANA_TYPES !== 'undefined' && MANA_TYPES[firstTag]) ? MANA_TYPES[firstTag].col : '#e8c84a';
                            battleFX.burst(u || cH, manaCol);
                            if (u) setTimeout(() => battleFX.burst(u, manaCol), 200);
                        }
                        try {
                            const ok = await spell.effect(game, su, u, cH);
                            if (ok) {
                                // --- CHAMA A REAÇÃO ELEMENTAL AUTOMÁTICA ---
                                if (spell.tags) await game.triggerElementalReaction(cH, spell.tags);
                                // Aplica a exaustão da ação
                                if (su.isLeader) {
                                    su.spellsCast = (su.spellsCast || 0) + 1;
                                } else {
                                    su.hasAttacked = true; // Consome o turno da fera
                                    su.mp = 0;
                                }
                                game.spellCooldowns[spell.id] = spell.level > 1 ? spell.level : 0;
                                lastState = null; const undoBtn = $('btn-undo'); if (undoBtn) undoBtn.disabled = true;
                                await sleep(800);
                            } else {
                                if (su.isLeader && su.baseName !== 'Rei Bárbaro') {
                                    Object.entries(spell.cost).forEach(([tag, amt]) => { game.spentMana[tag] = (game.spentMana[tag] || 0) - amt; if (game.spentMana[tag] < 0) game.spentMana[tag] = 0; });
                                }
                            }
                        } catch (err) {
                            console.error("Erro na magia:", err);
                            if (su.isLeader && su.baseName !== 'Rei Bárbaro') {
                                Object.entries(spell.cost).forEach(([tag, amt]) => { game.spentMana[tag] = (game.spentMana[tag] || 0) - amt; if (game.spentMana[tag] < 0) game.spentMana[tag] = 0; });
                            }
                        }
                        game.isAnimating = false; game.activeSpell = null;
                        if (su && su.mp > 0) game.calculateReachable(su);
                        updateUI(); renderer.draw(); return;
                    }
                }
                game.activeSpell = null; renderSpellBar(); return;
            }

            if (su && su.faction === FACTIONS.PLAYER.id && su.status !== 'stun' && su.status !== 'bind') {

                // --- MECÂNICA DE EMERGIR (ESCAVAR) ---
                if (su.status === 'digging') {
                    // BLINDAGEM: Verifica se ele está tentando sair no mesmo turno em que entrou!
                    if (su._digTurn === game.turnCount) {
                        if (typeof showMessage === 'function') showMessage("Você está cavando! Aguarde o próximo turno.", "#f39c12");
                        game.selectedUnit = null; game.reachableHexes.clear(); updateUI(); renderer.draw(); return;
                    }

                    if (Hex.distance(su, cH) <= (su.maxMp || 3)) {
                        su.status = null; su.isHidden = false; su.filter = 'none';
                        let targetU = game.units.find(x => x.q === cH.q && x.r === cH.r && x.hp > 0);

                        su.q = cH.q; su.r = cH.r;
                        su.vq = cH.q; su.vr = cH.r;

                        if (typeof showPopup === 'function') showPopup("Emergiu!", su, '#e67e22');

                        if (targetU && targetU !== su) {
                            let pushNeighbors = Hex.getNeighbors(cH.q, cH.r);
                            let emptyN = pushNeighbors.find(n => !game.units.find(x => x.q === n.q && x.r === n.r) && game.map.get(`${n.q},${n.r}`));
                            if (emptyN) {
                                targetU.q = emptyN.q; targetU.r = emptyN.r;
                                targetU.vq = emptyN.q; targetU.vr = emptyN.r;
                            }
                            targetU.status = 'stun';
                            targetU.hp -= 20;
                            if (typeof showPopup === 'function') showPopup("-20 💥", targetU, '#e74c3c');
                            if (targetU.hp <= 0) game.handleDeath(targetU, su);
                        }

                        su.hasAttacked = true; su.mp = 0; game.selectedUnit = null;
                        game.reachableHexes.clear(); updateUI(); renderer.draw(); return;
                    } else {
                        if (typeof showMessage === 'function') showMessage("Muito longe para emergir!", "#e74c3c"); return;
                    }
                }
                // -------------------------------------
                const dist = u ? Hex.distance(su, u) : 0;

                if (u && u.faction !== FACTIONS.PLAYER.id && dist <= su.getEffectiveRange(game) && !su.hasAttacked) {

                    // --- SISTEMA DE DUPLO CLIQUE (SOMENTE MOBILE) ---
                    if (isTouch && window.pendingAttackTarget !== u) {
                        window.pendingAttackTarget = u;
                        handleCombatForecast(clientX, clientY, true, true);
                        if (typeof showMessage === 'function') showMessage("Toque novamente para Atacar!", "#f1c40f");
                        return;
                    }

                    window.pendingAttackTarget = null;
                    $('combat-forecast').style.display = 'none';

                    game.isAnimating = true;
                    if (game.tameMode && u.faction === FACTIONS.WILD.id && dist === 1) {
                        if (!su.isLeader) { showMessage("Apenas o Herói pode domar!", "#e74c3c"); return; }
                        await game.attemptTame(su, u);
                    }
                    else if (!game.tameMode) await game.executeCombat(su, u);

                    game.selectedUnit = null; game.tameMode = false; game.isAnimating = false;
                    game.reachableHexes.clear(); // NOVO: Limpa a pintura após atacar!

                } else if (!u && game.reachableHexes.has(cH.getKey())) {
                    window.pendingAttackTarget = null; $('combat-forecast').style.display = 'none';
                    saveSnapshot(); su.mp -= game.reachableHexes.get(cH.getKey()); game.isAnimating = true; await game.moveUnit(su, cH.q, cH.r); game.isAnimating = false; game.calculateReachable(su);
                } else {
                    game.selectedUnit = u;
                    if (u) game.calculateReachable(u);
                    else game.reachableHexes.clear(); // NOVO: Limpa a pintura ao clicar no chão vazio!
                }
            } else {
                game.selectedUnit = u;
                if (u && u.faction === FACTIONS.PLAYER.id) game.calculateReachable(u);
                else game.reachableHexes.clear(); // NOVO: Limpa a pintura ao selecionar aliado diferente!
            }
        } else {
            game.selectedUnit = null; game.activeSpell = null;
            window.pendingAttackTarget = null; $('combat-forecast').style.display = 'none';
            game.reachableHexes.clear(); // NOVO: Limpa a pintura ao clicar na escuridão fora do mapa!
        }
        updateUI(); renderer.draw();
    }

    // === BOTÕES DA INTERFACE ===

    // Dropdown de Recursos
    $('resources-trigger')?.addEventListener('click', (e) => {
        e.stopPropagation();
        $('resources-dropdown-list')?.classList.toggle('hidden');
        $('mana-dropdown-list')?.classList.add('hidden'); // Fecha a mana se estiver aberta
        $('creature-res-dropdown')?.classList.add('hidden');
    });

    // Dropdown de Recursos de Criaturas (drops de feras)
    $('creature-res-trigger')?.addEventListener('click', (e) => {
        e.stopPropagation();
        $('creature-res-dropdown')?.classList.toggle('hidden');
        $('resources-dropdown-list')?.classList.add('hidden');
        $('mana-dropdown-list')?.classList.add('hidden');
    });

    // Botão da Mochila de Itens de Campo
    $('btn-field-items')?.addEventListener('click', () => {
        let menu = $('field-item-menu');

        // Se a div do menu não existir na tela, cria-a imediatamente
        if (!menu) {
            menu = document.createElement('div');
            menu.id = 'field-item-menu';
            menu.className = 'hidden';
            $('game-container').appendChild(menu);
        }

        // Alterna entre abrir e fechar
        menu.classList.toggle('hidden');

        // Se abriu, preenche com os itens da mochila
        if (!menu.classList.contains('hidden') && typeof renderFieldItemMenu === 'function') {
            renderFieldItemMenu();
        }
    });

    $('toggle-log-text')?.addEventListener('click', () => {
        const log = $('combat-log');
        const txt = $('toggle-log-text');
        if (!log || !txt) return;

        if (log.classList.contains('hidden')) {
            log.classList.remove('hidden');
            txt.innerHTML = '▼ Ocultar Log';
        } else {
            log.classList.add('hidden');
            txt.innerHTML = '▲ Mostrar Log';
        }
    });

    $('unit-portrait')?.addEventListener('click', () => {
        if (game && game.selectedUnit) { let u = game.selectedUnit; let template = ALL_BEASTS.find(x => x.name === u.baseName || x.name === u.name); if (!template && u.isLeader) { template = LEADERS.find(x => x.name === u.name); if (!template) { template = { name: u.name, emoji: u.emoji, hp: u.maxHp, mp: u.maxMp, atk: u.atk, range: u.range, filter: u.filter, fav: u.fav, isBoss: true }; } } if (template) { showBeastDetails(template, true); } }
    });

    $('btn-undo')?.addEventListener('click', () => {
        if (!lastState || game.isAnimating || game.currentTurn !== FACTIONS.PLAYER.id) return;
        game.units = lastState.u.map(u => new Unit({ ...u, isNew: false })); game.items = new Map(lastState.i); game.gold = lastState.g; game.hasKey = lastState.hk; game.hasEgg = lastState.he; game.manaPool = JSON.parse(JSON.stringify(lastState.mana)); game.spentMana = {};
        lastState.m.forEach(([k, o]) => game.map.get(k).owner = o);
        lastState = null; const btn = $('btn-undo'); if (btn) btn.disabled = true; game.selectedUnit = null; game.activeSpell = null; updateUI(); renderer.draw();
    });

    $('btn-next-unit')?.addEventListener('click', () => {
        if (game.isAnimating || game.currentTurn !== FACTIONS.PLAYER.id) return;
        const vU = game.units.filter(u => u.faction === FACTIONS.PLAYER.id && (u.mp > 0 || !u.hasAttacked) && u.status !== 'stun' && u.status !== 'bind');
        if (vU.length === 0) return;
        let idx = vU.indexOf(game.selectedUnit); let nU = vU[(idx + 1) % vU.length];
        game.selectedUnit = nU; game.calculateReachable(nU); renderer.centerOn(nU.vq, nU.vr); updateUI(); renderer.draw();
    });

    $('btn-end-turn')?.addEventListener('click', () => {
        if (!game.isAnimating) {
            if (typeof autoSave === 'function') autoSave();
            game.startNextTurn();
        }
    });

    $('btn-tame')?.addEventListener('click', () => { game.tameMode = !game.tameMode; updateUI(); renderer.draw(); });

    // Botões de Pausa e Popups
    $('btn-pause')?.addEventListener('click', () => { showPauseMenu(); });
    $('btn-resume')?.addEventListener('click', () => { hidePauseMenu(); });
    $('btn-close-details')?.addEventListener('click', () => { $('unit-details-modal').classList.add('hidden'); });
    $('btn-open-help')?.addEventListener('click', () => { $('help-screen').classList.remove('hidden'); });
    $('btn-help-pause')?.addEventListener('click', () => { $('pause-menu').classList.add('hidden'); $('help-screen').classList.remove('hidden'); });
    $('btn-close-help')?.addEventListener('click', () => { $('help-screen').classList.add('hidden'); if (!$('game-container').classList.contains('hidden')) $('pause-menu').classList.remove('hidden'); });

    $('btn-go-shop')?.addEventListener('click', openShop);
    $('btn-leave-shop')?.addEventListener('click', () => { openManagement(); });

    // X no canto: mesmo comportamento dos botões de fechar, sem rolar
    $('x-leave-shop')?.addEventListener('click', () => { openManagement(); });
    $('x-close-bestiary')?.addEventListener('click', () => { $('btn-close-bestiary')?.click(); });
    $('x-close-reliquary')?.addEventListener('click', () => { $('btn-close-reliquary')?.click(); });
    $('x-close-grimoire')?.addEventListener('click', () => { $('btn-close-grimoire')?.click(); });
    $('x-close-event')?.addEventListener('click', () => { hide('event-screen'); });

    // === EDITOR DE UNIDADES ===
    $('btn-open-unit-editor')?.addEventListener('click', () => {
        if (window.UnitEditor) UnitEditor.open();
    });
    $('x-close-unit-editor')?.addEventListener('click', () => {
        $('unit-editor-screen')?.classList.add('hidden');
        if (!$('game-container').classList.contains('hidden')) $('pause-menu')?.classList.remove('hidden');
    });
    $('btn-ue-export')?.addEventListener('click', () => { if (window.UnitEditor) UnitEditor.exportJSON(); });
    $('btn-ue-import')?.addEventListener('click', () => { if (window.UnitEditor) UnitEditor.importJSON(); });
    $('btn-ue-reset')?.addEventListener('click', () => { if (window.UnitEditor) UnitEditor.resetAll(); });

    // === HUB DO EDITOR (menu principal: botão "Editor") ===
    $('btn-map-editor')?.addEventListener('click', () => {
        show('editor-hub');
    });
    $('hub-btn-close')?.addEventListener('click', () => { hide('editor-hub'); });
    $('hub-btn-map')?.addEventListener('click', () => { hide('editor-hub'); if (typeof initMapEditorUI === 'function') initMapEditorUI(); });
    $('hub-btn-units')?.addEventListener('click', () => {
        hide('editor-hub');
        if (window.UnitEditor) UnitEditor.open();
    });
    $('hub-btn-spells')?.addEventListener('click', () => {
        hide('editor-hub');
        if (window.SpellEditor) SpellEditor.open();
    });
    $('x-close-spell-editor')?.addEventListener('click', () => {
        $('spell-editor-screen')?.classList.add('hidden');
        show('editor-hub');
    });
    // quando fechar o editor de unidades, volta pro hub (se veio de lá)
    $('x-close-unit-editor')?.addEventListener('click', () => {
        $('unit-editor-screen')?.classList.add('hidden');
        if (!$('game-container').classList.contains('hidden')) $('pause-menu')?.classList.remove('hidden');
        else show('editor-hub');
    });

    // === CÓDIGO SEGURO DOS BOTÕES DO GERENCIAMENTO E PAUSA ===
    const btnStart = $('btn-start-stage');
    if (btnStart) {
        btnStart.onclick = () => { advanceCampaign(); };
    }

    if ($('btn-team-pause')) {
        $('btn-team-pause').addEventListener('click', openTeamView);
    }

    // -->OUVINTE DO BOTÃO NA TELA:
    if ($('btn-ingame-team')) {
        $('btn-ingame-team').addEventListener('click', openTeamView);
    }

    // (btn-close-team é ligado no openTeamView com rastreio de origem:
    //  voltar pra pausa só quando veio da pausa)

    // Botão de verificar exército de dentro do Mapa de Rotas
    if ($('btn-map-manage')) {
        $('btn-map-manage').addEventListener('click', () => {
            hide('route-map-screen');
            openManagement();
            // Modifica o botão Avançar Combate temporariamente para voltar ao Mapa
            const b = $('btn-start-stage');
            b.innerText = "← Voltar ao Mapa";
            b.onclick = () => {
                b.innerText = "Avançar Combate →";
                b.onclick = () => { advanceCampaign(); }; // Retorna ao original
                hide('management-screen');
                show('route-map-screen');
            };
        });
    }

    // Abandonar Partida: pede confirmação antes do reload (um clique
    // descuidado não pode destruir a run)
    $('btn-quit').addEventListener('click', () => {
        const qb = $('pause-quit-confirm');
        if (qb) qb.classList.remove('hidden');
    });
    $('btn-quit-yes')?.addEventListener('click', () => { location.reload(); });
    $('btn-quit-cancel')?.addEventListener('click', () => {
        const qb = $('pause-quit-confirm');
        if (qb) qb.classList.add('hidden');
    });
    $('btn-menu-from-lose').addEventListener('click', () => { location.reload(); });
    $('btn-play').addEventListener('click', () => { $('main-menu').classList.add('hidden'); $('mode-screen').classList.remove('hidden'); });
    $('btn-close-mode').addEventListener('click', () => { $('mode-screen').classList.add('hidden'); $('main-menu').classList.remove('hidden'); });
    // btn-map-editor agora abre o HUB do editor (mapa/unidades/magias) — handler no bloco acima
    // ==========================================
    // FLUXO DOS MODOS: card -> (se houver save) seletor de save -> líder
    // ==========================================
    const SAVE_CHOOSER_MODES = {
        camp: { name: 'Campanha', key: 'ht_save_camp', isRogue: false, isDuel: false },
        rogue: { name: 'Roguelite', key: 'ht_save_rogue', isRogue: true, isDuel: false },
        duel: { name: 'Duelo', key: 'ht_save_duel', isRogue: false, isDuel: true }
    };
    let pendingMode = null;

    function chooseMode(modeId) {
        const mode = SAVE_CHOOSER_MODES[modeId];
        if (localStorage.getItem(mode.key)) {
            pendingMode = mode;
            $('sc-mode-name').textContent = mode.name;
            $('save-chooser').classList.remove('hidden');
        } else {
            openLeaderSelection(mode.isRogue, mode.isDuel);
        }
    }

    $('btn-campaign').addEventListener('click', () => chooseMode('camp'));
    $('btn-roguelite').addEventListener('click', () => chooseMode('rogue'));
    $('btn-duel').addEventListener('click', () => chooseMode('duel'));

    $('btn-continue-save')?.addEventListener('click', () => {
        $('save-chooser').classList.add('hidden');
        if (pendingMode) startGame(true, pendingMode.isRogue, null, pendingMode.isDuel);
        pendingMode = null;
    });

    $('btn-new-game')?.addEventListener('click', () => {
        $('save-chooser').classList.add('hidden');
        if (pendingMode) openLeaderSelection(pendingMode.isRogue, pendingMode.isDuel);
        pendingMode = null;
    });

    $('btn-cancel-save-choice')?.addEventListener('click', () => {
        $('save-chooser').classList.add('hidden');
        pendingMode = null;
    });

    const btnDuelHistory =
        $('btn-duel-history'); if (btnDuelHistory) { btnDuelHistory.addEventListener('click', openDuelHistory); }

    $('btn-toggle-build').addEventListener('click', () => {
        const menu = $('building-menu');
        if (menu.classList.contains('hidden')) {
            menu.classList.remove('hidden');
            renderBuildingMenu();
        } else {
            menu.classList.add('hidden');
        }
    });

    $('btn-leave-kingdom').addEventListener('click', () => {
        hide('kingdom-screen');
        renderRouteMap(); // Sai do reino e volta para escolher a próxima rota
    });

    $('btn-retry').addEventListener('click', () => {
        if (game.isRoguelite) {
            if (confirm("Iniciar Nova Run? Seu Ouro e Exército serão perdidos!")) { localStorage.removeItem('ht_save_rogue'); openLeaderSelection(true); }
        } else {
            $('result-screen').classList.add('hidden');
            $('game-container').classList.remove('hidden');
            const tb = $('turn-blocker'); if (tb) tb.style.display = 'none';

            // CORREÇÃO: Força o HP e o MP a encherem para a unidade não nascer com 0 de vida!
            const r = deployedRoster.map(m => new Unit({ ...m, hp: m.maxHp || m.hp, mp: m.maxMp || m.mp, q: 0, r: 0, hasAttacked: false, status: null, isNew: false }));
            game.generateCampaignMap(r);
            renderer.initCamera(true);
            updateUI();
        }
    });

    // LÓGICA NOVA: Escolher um novo Líder
    $('btn-change-leader')?.addEventListener('click', () => {
        $('result-screen').classList.add('hidden');

        let modal = document.createElement('div');
        modal.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.95); z-index:10000; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:20px;';

        let title = document.createElement('h2');
        title.style.cssText = 'color: var(--gold); font-family: "Cinzel", serif; margin-bottom: 20px; text-align: center;';
        title.innerText = 'Reforços Chegaram: Escolha um Novo Líder';
        modal.appendChild(title);

        let grid = document.createElement('div');
        grid.style.cssText = 'display:flex; flex-wrap:wrap; gap:10px; justify-content:center; max-width:600px; max-height: 60vh; overflow-y:auto;';

        LEADERS.forEach(l => {
            let btn = document.createElement('button');
            btn.className = 'btn-primary';
            btn.style.cssText = 'padding: 15px; font-size: 14px; width: 140px; display: flex; flex-direction: column; align-items: center; gap: 10px;';

            if (l.sprite) {
                btn.innerHTML = `<img src="${l.sprite}" style="width:50px; height:50px; object-fit:contain;"><span>${l.name}</span>`;
            } else {
                btn.innerHTML = `<span style="font-size:30px;">${l.emoji}</span><span>${l.name}</span>`;
            }

            btn.onclick = () => {
                game.leaderData = l;
                // Remove o líder morto e coloca o novo com HP e MP máximos declarados!
                deployedRoster = deployedRoster.filter(u => !u.isLeader);
                deployedRoster.unshift(new Unit({ ...l, maxHp: l.hp, maxMp: l.mp, isLeader: true, faction: 1, isNew: true }));

                document.body.removeChild(modal);

                $('game-container').classList.remove('hidden');
                const tb = $('turn-blocker'); if (tb) tb.style.display = 'none';
                const r = deployedRoster.map(m => new Unit({ ...m, hp: m.maxHp || m.hp, mp: m.maxMp || m.mp, q: 0, r: 0, hasAttacked: false, status: null, isNew: false }));
                game.generateCampaignMap(r);
                renderer.initCamera(true);
                updateUI();
            };
            grid.appendChild(btn);
        });
        modal.appendChild(grid);

        let cancel = document.createElement('button');
        cancel.className = 'btn-danger'; cancel.style.cssText = 'margin-top: 30px; padding: 12px 30px;'; cancel.innerText = 'Cancelar e Voltar';
        cancel.onclick = () => { document.body.removeChild(modal); $('result-screen').classList.remove('hidden'); };
        modal.appendChild(cancel);

        document.body.appendChild(modal);
    });

    $('btn-save').addEventListener('click', () => {
        if (game.currentTurn !== FACTIONS.PLAYER.id || game.isAnimating) { showMessage("Salve no seu turno livre!", '#f39c12'); return; }
        autoSave(); $('pause-menu').classList.add('hidden'); loadMeta(); showMessage("Progresso Salvo!", '#c9a227'); setTimeout(() => location.reload(), 1500);
    });
    // --- BOTÕES FINAIS PROTEGIDOS COM OPTIONAL CHAINING (?.) ---
    $('btn-open-bestiary')?.addEventListener('click', openBestiary);
    $('btn-open-bestiary-pause')?.addEventListener('click', () => { $('pause-menu').classList.add('hidden'); openBestiary(); });
    $('btn-close-bestiary')?.addEventListener('click', () => { $('bestiary-screen').classList.add('hidden'); if (!$('game-container').classList.contains('hidden')) $('pause-menu').classList.remove('hidden'); else $('main-menu').classList.remove('hidden'); });
    $('btn-close-evo')?.addEventListener('click', () => $('evo-modal').classList.add('hidden'));
    $('btn-close-beast-details')?.addEventListener('click', () => { $('beast-details-modal').classList.add('hidden'); });
    $('btn-open-reliquary')?.addEventListener('click', () => openReliquary(false));
    $('btn-open-reliquary-pause')?.addEventListener('click', () => { $('pause-menu').classList.add('hidden'); openReliquary(true); });
    $('btn-close-reliquary')?.addEventListener('click', () => { $('reliquary-screen').classList.add('hidden'); if (!$('game-container').classList.contains('hidden')) $('pause-menu').classList.remove('hidden'); else $('main-menu').classList.remove('hidden'); });
    $('btn-toggle-reliquary')?.addEventListener('click', () => { reliquaryViewMode = reliquaryViewMode === 'camp' ? 'rogue' : 'camp'; openReliquary(false); });
    $('btn-refresh-shop')?.addEventListener('click', () => { if (game.gold >= 2) { game.gold -= 2; $('shop-gold-display').innerText = game.gold; generateShopItems(); renderShop(); } else { alert("Ouro insuficiente!"); } });
    $('btn-grimoire')?.addEventListener('click', () => { openGrimoire(); });
    $('btn-close-grimoire')?.addEventListener('click', () => { $('grimoire-screen').classList.add('hidden'); });
    // Detalhes do Objetivo: expande DENTRO do menu (o resumo do objetivo
    // já fica sempre visível no cabeçalho de situação)
    $('btn-check-objective')?.addEventListener('click', () => {
        const det = $('pause-objective-detail');
        if (!det) return;
        det.classList.toggle('hidden');
        const btn = $('btn-check-objective');
        if (btn) btn.classList.toggle('active', !det.classList.contains('hidden'));
    });
    // (btn-duel agora é tratado apenas no fluxo chooseMode, acima)
    // (btn-toggle-spells foi removido: os slots de magia ficam sempre
    //  abertos na action bar inferior, estilo League of Legends)

    $('btn-duel-history')?.addEventListener('click', openDuelHistory);
    $('btn-hall-fame')?.addEventListener('click', openHallOfFame);
    $('btn-cancel-action')?.addEventListener('click', () => {
        if (game) {
            game.selectedUnit = null;
            game.activeSpell = null;
            game.activeItem = null;
            game.reachableHexes.clear();
            window.pendingAttackTarget = null;

            const fc = $('combat-forecast');
            if (fc) fc.style.display = 'none';

            updateUI();
            if (renderer) renderer.draw();
        }
    });
});

// Abrir o Histórico Completo de Combate
$('btn-full-log')?.addEventListener('click', () => {
    const content = $('full-log-content');
    if (!content) return;
    content.innerHTML = '';

    if (!window.fullCombatHistory || window.fullCombatHistory.length === 0) {
        content.innerHTML = '<div style="color:#aaa; text-align:center; padding: 20px;">A batalha está silenciosa... Nenhum evento registrado ainda.</div>';
    } else {
        // Desenha todas as mensagens salvas (com ícones SVG no lugar dos emojis)
        window.fullCombatHistory.forEach(log => {
            let div = document.createElement('div');
            div.style.borderLeft = `3px solid ${log.color}`;
            div.style.paddingLeft = '8px';
            div.style.marginBottom = '6px';
            div.style.color = '#ddd';
            div.style.lineHeight = '1.4';
            div.innerHTML = replaceEffectIcons(log.text, log.color);
            content.appendChild(div);
        });
    }

    $('full-log-modal').classList.remove('hidden');
    // Desce a barra de rolagem automaticamente para a última mensagem
    content.scrollTop = content.scrollHeight;
});

// ==========================================
// SISTEMA DE DROPS DE MATERIAIS (LOOT COM POPUP)
// ==========================================
const origHandleDeath = Game.prototype.handleDeath;
Game.prototype.handleDeath = function(deadUnit, killerUnit) {
    if (deadUnit && deadUnit.faction !== 1) { // Se um inimigo morrer
        if (!this.resources) this.resources = {};
        
        let tags = deadUnit.tags || [];
        let dropMsg = []; // Guarda o que caiu para mostrar na tela
        
        tags.forEach(t => {
            if (t === 'PRIMAL' || t === 'STALKER') { this.resources.garras = (this.resources.garras || 0) + 1; dropMsg.push("🐾 Garra"); }
            if (t === 'WING') { this.resources.asas = (this.resources.asas || 0) + 1; dropMsg.push("🪽 Asa"); }
            if (t === 'SILVESTRE') { this.resources.ervas = (this.resources.ervas || 0) + 1; dropMsg.push("🌿 Erva"); }
            if (t === 'ROCK' || t === 'CARAPACE') { this.resources.ferro = (this.resources.ferro || 0) + 1; dropMsg.push("🪨 Ferro"); }
            if (t === 'VENOM') { this.resources.veneno = (this.resources.veneno || 0) + 1; dropMsg.push("☠️ Veneno"); }
            if (t === 'MYSTIC' || t === 'UMBRAL' || t === 'CELESTIAL') { this.resources.po_magico = (this.resources.po_magico || 0) + 1; dropMsg.push("✨ Pó Mágico"); }
            if (t === 'FIRE') { this.resources.brasa = (this.resources.brasa || 0) + 1; dropMsg.push("🔥 Brasa"); }
        });
        
        // Exibe o popup na cabeça do bicho morto com um pequeno atraso para não misturar com o dano!
        if (dropMsg.length > 0 && typeof showPopup === 'function') {
            setTimeout(() => showPopup(dropMsg.join(" + "), deadUnit, '#f1c40f'), 500); 
        }
    }
    
    // Continua a morte normal
    if (origHandleDeath) origHandleDeath.call(this, deadUnit, killerUnit);
};  
// Inicializa log de combate e listeners
if (typeof initCombatLog === 'function') initCombatLog();
if (typeof setupLogListeners === 'function') setupLogListeners();

// Layout responsivo da batalha: posiciona Pronto/Domar/Cancelar conforme
// a orientação e liga a alça de recolher do painel contextual
if (typeof initBattleResponsiveLayout === 'function') initBattleResponsiveLayout();

// Tenta entrar em tela cheia real no mobile ao primeiro toque do usuário
if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
    const _tryFs = () => {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            document.documentElement.requestFullscreen().catch(() => {});
        }
    };
    window.addEventListener('pointerdown', _tryFs, { once: true, passive: true });
}

// Crônica flutuante (retrato): abre/fecha o histórico deslizante
$('btn-log-fab')?.addEventListener('click', () => {
    const modal = $('full-log-modal');
    if (modal && !modal.classList.contains('hidden')) {
        modal.classList.add('hidden');
    } else if (typeof openFullLogModal === 'function') {
        openFullLogModal();
    }
});
