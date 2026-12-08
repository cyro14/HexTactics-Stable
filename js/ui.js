// ==========================================
// 1. FUNÇÕES ÚTEIS E SISTEMA DE LOGS
// ==========================================
let selectedInventoryIndex = null;

window.checkAdjacency = function (id1, id2) {
    if (!game || !game.kingdomMap) return false;
    let found = false;
    game.kingdomMap.forEach(h1 => {
        if (h1.building === id1 || h1.building === id2) {
            let neighbors = Hex.getNeighbors(h1.q, h1.r);
            neighbors.forEach(n => {
                let h2 = game.kingdomMap.get(`${n.q},${n.r}`);
                if (h2 && ((h1.building === id1 && h2.building === id2) || (h1.building === id2 && h2.building === id1))) {
                    found = true;
                }
            });
        }
    });
    return found;
};

window.countKingdomBuildings = function (buildingId) {
    if (!game || !game.kingdomMap) return 0;
    let count = 0;
    game.kingdomMap.forEach(h => { if (h.building === buildingId) count += (h.bLevel || 1); });
    return count;
};

window.getMaxBoxLimit = function () {
    if (!game || !game.leaderData) return 6;
    let base = game.leaderData.limit || 6;
    if (typeof getActiveArtifacts === 'function' && getActiveArtifacts().includes('art_crown')) base += 1;
    base += window.countKingdomBuildings('VILLAGE'); // Bônus da Vila
    return base;
};

function saveSnapshot() {
    lastState = {
        u: game.units.map(u => new Unit({ ...u })),
        i: new Map(game.items),
        g: game.gold,
        hk: game.hasKey,
        he: game.hasEgg,
        m: Array.from(game.map.entries()).map(([k, v]) => [k, v.owner]),
        mana: JSON.parse(JSON.stringify(game.manaPool))
    };
    const undoBtn = $('btn-undo');
    if (undoBtn) undoBtn.disabled = false;
}

function showZeldaPopup(icon, title, desc, showCancel = false) {
    return new Promise(r => {
        let popupEl = $('item-popup');
        if (popupEl) popupEl.style.zIndex = '15000';
        $('item-popup-icon').innerText = icon;
        $('item-popup-title').innerText = title;
        $('item-popup-desc').innerText = desc;

        let oldCancel = $('btn-cancel-item-popup');
        if (oldCancel) oldCancel.remove();

        if (showCancel) {
            let btn = document.createElement('button');
            btn.id = 'btn-cancel-item-popup';
            btn.className = 'btn-danger';
            btn.style.width = '100%';
            btn.style.marginTop = '10px';
            btn.innerText = 'Deixar no chão';
            btn.onclick = () => { hide('item-popup'); r(false); };
            $('item-popup').querySelector('.modal-card').appendChild(btn);
        }

        show('item-popup');
        $('btn-close-item-popup').onclick = () => { hide('item-popup'); r(true); };
    });
}

// Tela especial de desbloqueio de desafiante (estilo Smash Bros)
function showChallengerUnlock(challenger) {
    return new Promise(r => {
        // Cria overlay dramático
        const overlay = document.createElement('div');
        overlay.id = 'challenger-unlock-overlay';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: radial-gradient(ellipse at center, rgba(30,20,40,0.95) 0%, rgba(0,0,0,0.98) 70%);
            z-index: 16000; display: flex; align-items: flex-start; justify-content: center;
            opacity: 0; transition: opacity 0.5s ease-out;
            overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 20px 10px;
        `;

        // Busca o sprite do líder
        const leaderData = typeof LEADERS !== 'undefined' ? LEADERS.find(l => l.id === challenger._challengerLeaderId) : null;
        const spriteSrc = leaderData?.sprite || challenger.sprite;
        const emoji = leaderData?.emoji || challenger.emoji;
        const tags = leaderData?.tags || challenger.tags || [];
        const fav = leaderData?.fav || challenger.fav || [];
        const knownSpells = challenger.knownSpells || [];

        overlay.innerHTML = `
            <div id="challenger-unlock-content" style="
                max-width: 95vw; width: 100%; text-align: center;
                animation: unlockReveal 0.8s cubic-bezier(0.1, 0.8, 0.2, 1) forwards;
                perspective: 800px;
                padding: 20px 10px 40px;
            ">
                <!-- Partículas de fundo -->
                <canvas id="unlock-particles" style="position:fixed; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:-1;"></canvas>

                <!-- Sprite/Retrato grande -->
                <div style="margin-bottom: 16px; position: relative;">
                    ${spriteSrc ? `
                        <img src="${spriteSrc}" alt="${challenger.name}" style="
                            max-width: 280px; max-height: 280px; width: 80vw; height: auto;
                            filter: drop-shadow(0 0 20px #4da6ff) drop-shadow(0 0 40px #4da6ff);
                            image-rendering: pixelated; image-rendering: crisp-edges;
                            animation: spriteFloat 3s ease-in-out infinite;
                        ">
                    ` : `
                        <div style="
                            width: 200px; height: 200px; max-width: 70vw; margin: 0 auto; border-radius: 50%;
                            background: radial-gradient(circle, #4da6ff33 0%, rgba(0,0,0,0.8) 70%);
                            border: 3px solid #4da6ff; display: flex; align-items: center; justify-content: center;
                            font-size: 80px; text-shadow: 0 0 20px #4da6ff;
                            animation: spriteFloat 3s ease-in-out infinite;
                        ">${emoji}</div>
                    `}
                    <!-- Coroa de desafiante animada -->
                    <div style="
                        position: absolute; top: -35px; left: 50%; transform: translateX(-50%);
                        width: 100px; height: 50px; pointer-events: none;
                    ">
                        <svg viewBox="0 0 120 60" style="width:100%; height:100%; filter: drop-shadow(0 0 10px #4da6ff);">
                            <path d="M10 45 L25 10 L40 35 L60 5 L80 35 L95 10 L110 45 Z" fill="rgba(77,166,255,0.9)" stroke="#fff" stroke-width="2"/>
                            <circle cx="60" cy="5" r="5" fill="#fff" style="animation: crownStar 1s ease-in-out infinite;"/>
                        </svg>
                    </div>
                </div>

                <!-- Título -->
                <h1 style="
                    font-family: 'Cinzel', serif; font-size: 2.5rem; font-weight: bold;
                    color: #fff; text-shadow: 0 0 20px #4da6ff, 0 0 40px #4da6ff;
                    margin: 0 0 8px 0; letter-spacing: 4px; text-transform: uppercase;
                    animation: titleGlow 2s ease-in-out infinite;
                ">⚔ NOVO HERÓI RECRUTADO! ⚔</h1>

                <!-- Nome do herói -->
                <h2 style="
                    font-family: 'Cinzel', serif; font-size: 2rem; color: #4da6ff;
                    text-shadow: 0 0 15px #4da6ff; margin: 0 0 16px 0; letter-spacing: 2px;
                ">${challenger.name}</h2>

                <!-- Tags/Info -->
                <div style="display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; margin-bottom: 20px;">
                    ${tags.map(t => `<span style="
                        background: rgba(77,166,255,0.2); border: 1px solid #4da6ff;
                        color: #4da6ff; padding: 6px 14px; border-radius: 20px;
                        font-family: 'Cinzel', serif; font-size: 0.85rem; letter-spacing: 1px;
                    ">${t}</span>`).join('')}
                    ${fav.length > 0 ? fav.map(f => `<span style="
                        background: rgba(232,200,74,0.2); border: 1px solid #e8c84a;
                        color: #e8c84a; padding: 6px 14px; border-radius: 20px;
                        font-family: 'Cinzel', serif; font-size: 0.85rem; letter-spacing: 1px;
                    ">Fav: ${f}</span>`).join('') : ''}
                </div>

                <!-- Magias conhecidas -->
                ${knownSpells.length > 0 ? `
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(77,166,255,0.1); border: 1px solid rgba(77,166,255,0.3); border-radius: 12px;">
                    <div style="font-family: 'Cinzel', serif; font-size: 0.9rem; color: #4da6ff; margin-bottom: 8px; letter-spacing: 1px;">MAGIAS INICIAIS</div>
                    <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                        ${knownSpells.map(spellId => {
                            const spell = typeof SPELLS !== 'undefined' ? SPELLS.find(s => s.id === spellId) : null;
                            return spell ? `<span style="
                                background: rgba(232,200,74,0.15); border: 1px solid rgba(232,200,74,0.4);
                                color: #e8c84a; padding: 4px 10px; border-radius: 8px;
                                font-size: 0.8rem; font-family: 'Cinzel', serif;
                            ">${spell.name}</span>` : '';
                        }).join('')}
                    </div>
                </div>
                ` : ''}

                <!-- Botão continuar -->
                <button id="btn-unlock-continue" class="btn-success" style="
                    font-family: 'Cinzel', serif; font-size: 1.1rem; letter-spacing: 2px;
                    padding: 14px 48px; background: linear-gradient(135deg, #4da6ff, #2d8aff);
                    border: 2px solid #fff; box-shadow: 0 0 20px rgba(77,166,255,0.5);
                    transition: all 0.2s;
                ">CONTINUAR</button>

                <style>
                    @keyframes unlockReveal {
                        0% { opacity: 0; transform: scale(0.8) translateY(30px) rotateX(15deg); filter: blur(10px); }
                        20% { opacity: 1; transform: scale(1.02) translateY(-5px) rotateX(0deg); filter: blur(0); }
                        100% { opacity: 1; transform: scale(1) translateY(0) rotateX(0deg); filter: blur(0); }
                    }
                    @keyframes spriteFloat {
                        0%, 100% { transform: translateY(0); }
                        50% { transform: translateY(-8px); }
                    }
                    @keyframes titleGlow {
                        0%, 100% { text-shadow: 0 0 20px #4da6ff, 0 0 40px #4da6ff; }
                        50% { text-shadow: 0 0 30px #4da6ff, 0 0 60px #4da6ff, 0 0 80px #4da6ff; }
                    }
                    @keyframes crownStar {
                        0%, 100% { opacity: 1; transform: scale(1); }
                        50% { opacity: 0.6; transform: scale(1.3); }
                    }
                    #btn-unlock-continue:hover {
                        background: linear-gradient(135deg, #2d8aff, #4da6ff) !important;
                        transform: scale(1.05);
                        box-shadow: 0 0 30px rgba(77,166,255,0.8) !important;
                    }
                    /* Mobile portrait - compact layout */
                    @media (max-width: 480px) and (orientation: portrait) {
                        #challenger-unlock-content { padding: 10px 5px 30px; }
                        h1 { font-size: 1.6rem !important; letter-spacing: 2px !important; margin-bottom: 4px !important; }
                        h2 { font-size: 1.3rem !important; margin-bottom: 12px !important; }
                        p { font-size: 0.9rem !important; margin-bottom: 12px !important; }
                        button { font-size: 0.95rem !important; padding: 12px 32px !important; }
                        div[style*="display: flex"][style*="gap: 12px"] > span { font-size: 0.7rem !important; padding: 4px 10px !important; }
                        div[style*="background: rgba(77,166,255,0.1)"] { padding: 10px !important; }
                        div[style*="font-size: 0.8rem"] { font-size: 0.7rem !important; padding: 3px 8px !important; }
                        div[style*="font-size: 0.85rem"] { font-size: 0.75rem !important; }
                        svg[width="60"] { width: 48px !important; height: 48px !important; }
                    }
                </style>
            </div>
        `;

        document.body.appendChild(overlay);

        // Anima entrada
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });

        // Partículas no canvas
        const particleCanvas = overlay.querySelector('#unlock-particles');
        if (particleCanvas) {
            particleCanvas.width = overlay.clientWidth;
            particleCanvas.height = overlay.clientHeight;
            const pctx = particleCanvas.getContext('2d');
            const particles = Array.from({ length: 30 }, () => ({
                x: Math.random() * particleCanvas.width,
                y: Math.random() * particleCanvas.height,
                vx: (Math.random() - 0.5) * 0.5,
                vy: -0.3 - Math.random() * 0.5,
                size: 2 + Math.random() * 3,
                alpha: 0.3 + Math.random() * 0.5,
                hue: 200 + Math.random() * 40,
                life: 1
            }));
            let pAnim = null;
            const drawParticles = () => {
                pctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
                particles.forEach(p => {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.life -= 0.003;
                    if (p.life <= 0) {
                        p.x = Math.random() * particleCanvas.width;
                        p.y = particleCanvas.height + 20;
                        p.life = 1;
                    }
                    pctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${p.alpha * p.life})`;
                    pctx.beginPath();
                    pctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
                    pctx.fill();
                });
                pAnim = requestAnimationFrame(drawParticles);
            };
            drawParticles();

            // Cleanup
            overlay._particleAnim = pAnim;
        }

        // Botão fechar
        overlay.querySelector('#btn-unlock-continue').onclick = () => {
            overlay.style.opacity = '0';
            if (overlay._particleAnim) cancelAnimationFrame(overlay._particleAnim);
            setTimeout(() => {
                overlay.remove();
                r(true);
            }, 500);
        };
    });
}

// Tela especial de captura de CHEFE/ELITE (estilo Smash Bros)
function showBossTameUnlock(boss) {
    return new Promise(r => {
        // Cria overlay dramático
        const overlay = document.createElement('div');
        overlay.id = 'boss-tame-unlock-overlay';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: radial-gradient(ellipse at center, rgba(40,20,40,0.95) 0%, rgba(0,0,0,0.98) 70%);
            z-index: 16000; display: flex; align-items: flex-start; justify-content: center;
            opacity: 0; transition: opacity 0.5s ease-out;
            overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 20px 10px;
        `;

        const isElite = boss.isElite && !boss.isBoss;
        const titleText = isElite ? 'ELITE DOMADA!' : 'GUARDIÃO DOMADO!';
        const subtitleText = isElite ? 'Uma ameaça elite agora serve a você!' : 'O Senhor do Domínio curvou-se!';
        const glowColor = isElite ? '#e74c3c' : '#e8c84a';
        const particleHue = isElite ? 0 : 50;

        // Busca info extra se for boss de região
        let bossInfo = null;
        if (typeof BEASTS !== 'undefined') {
            if (BEASTS.BOSSES) bossInfo = BEASTS.BOSSES.find(b => b.name === boss.name);
            if (!bossInfo && BEASTS.ELITES) bossInfo = BEASTS.ELITES.find(b => b.name === boss.name);
        }

        overlay.innerHTML = `
            <div id="boss-tame-content" style="
                max-width: 95vw; width: 100%; text-align: center;
                animation: unlockReveal 0.8s cubic-bezier(0.1, 0.8, 0.2, 1) forwards;
                perspective: 800px;
                padding: 20px 10px 40px;
            ">
                <!-- Partículas de fundo -->
                <canvas id="unlock-particles" style="position:fixed; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:-1;"></canvas>

                <!-- Sprite/Retrato grande -->
                <div style="margin-bottom: 16px; position: relative;">
                    ${boss.sprite ? `
                        <img src="${boss.sprite}" alt="${boss.name}" style="
                            max-width: 280px; max-height: 280px; width: 80vw; height: auto;
                            filter: drop-shadow(0 0 20px ${glowColor}) drop-shadow(0 0 40px ${glowColor});
                            image-rendering: pixelated; image-rendering: crisp-edges;
                            animation: spriteFloat 3s ease-in-out infinite;
                        ">
                    ` : `
                        <div style="
                            width: 200px; height: 200px; max-width: 70vw; margin: 0 auto; border-radius: 50%;
                            background: radial-gradient(circle, ${glowColor}33 0%, rgba(0,0,0,0.8) 70%);
                            border: 3px solid ${glowColor}; display: flex; align-items: center; justify-content: center;
                            font-size: 80px; text-shadow: 0 0 20px ${glowColor};
                            animation: spriteFloat 3s ease-in-out infinite;
                        ">${boss.emoji}</div>
                    `}
                    <!-- Coroa de Chefe/Elite animada -->
                    <div style="
                        position: absolute; top: -50px; left: 50%; transform: translateX(-50%);
                        width: 160px; height: 80px; pointer-events: none;
                    ">
                        <svg viewBox="0 0 160 80" style="width:100%; height:100%; filter: drop-shadow(0 0 15px ${glowColor});">
                            <path d="M10 60 L30 10 L55 45 L80 0 L105 45 L130 10 L150 60 Z" fill="${glowColor}CC" stroke="#fff" stroke-width="3"/>
                            <circle cx="80" cy="0" r="6" fill="#fff" style="animation: crownStar 1s ease-in-out infinite;"/>
                            ${!isElite ? '<circle cx="30" cy="10" r="4" fill="#fff" style="animation: crownStar 1.2s ease-in-out infinite 0.2s;"/><circle cx="130" cy="10" r="4" fill="#fff" style="animation: crownStar 1.2s ease-in-out infinite 0.4s;"/>' : ''}
                        </svg>
                    </div>
                </div>

                <!-- Ícone de captura pacífica -->
                <div style="margin-bottom: 12px; animation: handshakePulse 1.5s ease-in-out infinite;">
                    <svg width="60" height="60" viewBox="0 0 60 60" style="filter: drop-shadow(0 0 10px ${glowColor});">
                        <circle cx="30" cy="30" r="28" fill="none" stroke="${glowColor}" stroke-width="3" stroke-dasharray="8 4" style="animation: dashRotate 2s linear infinite;"/>
                        <path d="M18 30 L27 39 L42 21" fill="none" stroke="${glowColor}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </div>

                <!-- Título -->
                <h1 style="
                    font-family: 'Cinzel', serif; font-size: 2.5rem; font-weight: bold;
                    color: #fff; text-shadow: 0 0 20px ${glowColor}, 0 0 40px ${glowColor};
                    margin: 0 0 8px 0; letter-spacing: 4px; text-transform: uppercase;
                    animation: titleGlow 2s ease-in-out infinite;
                ">⚔ ${titleText} ⚔</h1>

                <!-- Subtítulo -->
                <p style="
                    font-family: 'Cinzel', serif; font-size: 1.1rem; color: ${glowColor};
                    text-shadow: 0 0 10px ${glowColor}; margin: 0 0 16px 0; letter-spacing: 2px;
                    opacity: 0.9;
                ">${subtitleText}</p>

                <!-- Nome do chefe -->
                <h2 style="
                    font-family: 'Cinzel', serif; font-size: 2.2rem; color: #fff;
                    text-shadow: 0 0 15px ${glowColor}; margin: 0 0 20px 0; letter-spacing: 2px;
                ">${boss.name}</h2>

                <!-- Stats principais -->
                <div style="display: flex; justify-content: center; gap: 24px; flex-wrap: wrap; margin-bottom: 20px; font-family: 'Cinzel', serif;">
                    <div style="background: rgba(232,200,74,0.1); border: 1px solid #e8c84a; padding: 12px 20px; border-radius: 12px; min-width: 100px;">
                        <div style="color: #e8c84a; font-size: 0.75rem; letter-spacing: 1px;">HP</div>
                        <div style="color: #fff; font-size: 1.5rem; font-weight: bold;">${boss.maxHp}</div>
                    </div>
                    <div style="background: rgba(231,76,60,0.1); border: 1px solid #e74c3c; padding: 12px 20px; border-radius: 12px; min-width: 100px;">
                        <div style="color: #e74c3c; font-size: 0.75rem; letter-spacing: 1px;">ATK</div>
                        <div style="color: #fff; font-size: 1.5rem; font-weight: bold;">${boss.atk}</div>
                    </div>
                    <div style="background: rgba(52,152,219,0.1); border: 1px solid #3498db; padding: 12px 20px; border-radius: 12px; min-width: 100px;">
                        <div style="color: #3498db; font-size: 0.75rem; letter-spacing: 1px;">ALCANCE</div>
                        <div style="color: #fff; font-size: 1.5rem; font-weight: bold;">${boss.range}</div>
                    </div>
                    ${boss.mp > 0 ? `
                    <div style="background: rgba(155,89,182,0.1); border: 1px solid #9b59b6; padding: 12px 20px; border-radius: 12px; min-width: 100px;">
                        <div style="color: #9b59b6; font-size: 0.75rem; letter-spacing: 1px;">MANA</div>
                        <div style="color: #fff; font-size: 1.5rem; font-weight: bold;">${boss.maxMp}</div>
                    </div>
                    ` : ''}
                </div>

                <!-- Tags/Atributos -->
                <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; margin-bottom: 16px;">
                    ${(boss.tags || []).map(t => `<span style="
                        background: rgba(232,200,74,0.15); border: 1px solid #e8c84a;
                        color: #e8c84a; padding: 6px 14px; border-radius: 20px;
                        font-family: 'Cinzel', serif; font-size: 0.8rem; letter-spacing: 1px;
                    ">${t}</span>`).join('')}
                    ${(boss.fav || []).length > 0 ? (boss.fav || []).map(f => `<span style="
                        background: rgba(46,204,113,0.15); border: 1px solid #2ecc71;
                        color: #2ecc71; padding: 6px 14px; border-radius: 20px;
                        font-family: 'Cinzel', serif; font-size: 0.8rem; letter-spacing: 1px;
                    ">Fav: ${f}</span>`).join('') : ''}
                </div>

                <!-- Habilidades -->
                ${(boss.abilities || []).length > 0 ? `
                <div style="margin-bottom: 20px; padding: 16px; background: rgba(232,200,74,0.1); border: 1px solid rgba(232,200,74,0.3); border-radius: 12px;">
                    <div style="font-family: 'Cinzel', serif; font-size: 0.9rem; color: #e8c84a; margin-bottom: 10px; letter-spacing: 1px;">HABILIDADES INERENTES</div>
                    <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                        ${(boss.abilities || []).map(a => `<span style="
                            background: rgba(231,76,60,0.15); border: 1px solid rgba(231,76,60,0.4);
                            color: #e74c3c; padding: 4px 12px; border-radius: 8px;
                            font-size: 0.8rem; font-family: 'Cinzel', serif;
                        ">${a.replace(/_/g, ' ').toUpperCase()}</span>`).join('')}
                    </div>
                </div>
                ` : ''}

                <!-- Magias conhecidas (se tiver) -->
                ${(boss.knownSpells || []).length > 0 ? `
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(155,89,182,0.1); border: 1px solid rgba(155,89,182,0.3); border-radius: 12px;">
                    <div style="font-family: 'Cinzel', serif; font-size: 0.9rem; color: #9b59b6; margin-bottom: 10px; letter-spacing: 1px;">MAGIAS CONHECIDAS</div>
                    <div style="display: flex; justify-content: center; gap: 10px; flex-wrap: wrap;">
                        ${(boss.knownSpells || []).map(spellId => {
                            const spell = typeof SPELLS !== 'undefined' ? SPELLS.find(s => s.id === spellId) : null;
                            return spell ? `<span style="
                                background: rgba(155,89,182,0.15); border: 1px solid rgba(155,89,182,0.4);
                                color: #9b59b6; padding: 4px 10px; border-radius: 8px;
                                font-size: 0.8rem; font-family: 'Cinzel', serif;
                            ">${spell.name}</span>` : '';
                        }).join('')}
                    </div>
                </div>
                ` : ''}

                <!-- Info de lore se tiver -->
                ${bossInfo && bossInfo.desc ? `
                <div style="margin-bottom: 24px; padding: 16px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; font-style: italic; color: #bbb; line-height: 1.5; font-size: 0.95rem;">
                    "${bossInfo.desc}"
                </div>
                ` : ''}

                <!-- Botão continuar -->
                <button id="btn-boss-tame-continue" class="btn-success" style="
                    font-family: 'Cinzel', serif; font-size: 1.1rem; letter-spacing: 2px;
                    padding: 14px 48px; background: linear-gradient(135deg, ${glowColor}, ${isElite ? '#c0392b' : '#c9a227'});
                    border: 2px solid #fff; box-shadow: 0 0 20px ${glowColor}80;
                    transition: all 0.2s;
                ">RECEBER NO EXÉRCITO</button>

                <style>
                    @keyframes unlockReveal {
                        0% { opacity: 0; transform: scale(0.8) translateY(30px) rotateX(15deg); filter: blur(10px); }
                        20% { opacity: 1; transform: scale(1.02) translateY(-5px) rotateX(0deg); filter: blur(0); }
                        100% { opacity: 1; transform: scale(1) translateY(0) rotateX(0deg); filter: blur(0); }
                    }
                    @keyframes spriteFloat {
                        0%, 100% { transform: translateY(0); }
                        50% { transform: translateY(-10px); }
                    }
                    @keyframes titleGlow {
                        0%, 100% { text-shadow: 0 0 20px ${glowColor}, 0 0 40px ${glowColor}; }
                        50% { text-shadow: 0 0 30px ${glowColor}, 0 0 60px ${glowColor}, 0 0 80px ${glowColor}; }
                    }
                    @keyframes crownStar {
                        0%, 100% { opacity: 1; transform: scale(1); }
                        50% { opacity: 0.5; transform: scale(1.4); }
                    }
                    @keyframes handshakePulse {
                        0%, 100% { transform: scale(1); }
                        50% { transform: scale(1.1); }
                    }
                    @keyframes dashRotate {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                    #btn-boss-tame-continue:hover {
                        background: linear-gradient(135deg, ${isElite ? '#c0392b' : '#c9a227'}, ${glowColor}) !important;
                        transform: scale(1.05);
                        box-shadow: 0 0 30px ${glowColor}CC !important;
                    }
                    /* Mobile portrait - compact layout */
                    @media (max-width: 480px) and (orientation: portrait) {
                        #boss-tame-content { padding: 10px 5px 30px; }
                        h1 { font-size: 1.6rem !important; letter-spacing: 2px !important; margin-bottom: 4px !important; }
                        p { font-size: 0.9rem !important; margin-bottom: 12px !important; }
                        h2 { font-size: 1.5rem !important; margin-bottom: 12px !important; }
                        .resource-card { padding: 8px 12px !important; min-width: 70px !important; }
                        .rc-icon { font-size: 1.4rem !important; }
                        .rc-amt { font-size: 1.2rem !important; }
                        .rc-label { font-size: 0.6rem !important; }
                        button { font-size: 0.95rem !important; padding: 12px 32px !important; }
                        svg[width="60"] { width: 48px !important; height: 48px !important; }
                        .unit-card { min-width: 110px !important; padding: 10px !important; }
                        .unit-name { font-size: 0.75rem !important; }
                        .unit-stats { font-size: 0.65rem !important; gap: 6px !important; }
                        div[style*="font-size: 0.9rem"] { font-size: 0.75rem !important; }
                        div[style*="padding: 16px"] { padding: 10px !important; }
                        div[style*="font-size: 0.8rem"] { font-size: 0.7rem !important; padding: 3px 8px !important; }
                        div[style*="font-size: 0.75rem"] { font-size: 0.65rem !important; }
                    }
                </style>
            </div>
        `;

        document.body.appendChild(overlay);

        // Anima entrada
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });

        // Partículas no canvas
        const particleCanvas = overlay.querySelector('#unlock-particles');
        if (particleCanvas) {
            particleCanvas.width = overlay.clientWidth;
            particleCanvas.height = overlay.clientHeight;
            const pctx = particleCanvas.getContext('2d');
            const particles = Array.from({ length: 40 }, () => ({
                x: Math.random() * particleCanvas.width,
                y: Math.random() * particleCanvas.height,
                vx: (Math.random() - 0.5) * 0.8,
                vy: -0.5 - Math.random() * 0.8,
                size: 3 + Math.random() * 4,
                alpha: 0.4 + Math.random() * 0.4,
                hue: particleHue + Math.random() * 30,
                life: 1
            }));
            let pAnim = null;
            const drawParticles = () => {
                pctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
                particles.forEach(p => {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.life -= 0.002;
                    if (p.life <= 0) {
                        p.x = Math.random() * particleCanvas.width;
                        p.y = particleCanvas.height + 30;
                        p.life = 1;
                    }
                    pctx.fillStyle = `hsla(${p.hue}, 80%, 65%, ${p.alpha * p.life})`;
                    pctx.beginPath();
                    pctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
                    pctx.fill();
                });
                pAnim = requestAnimationFrame(drawParticles);
            };
            drawParticles();

            // Cleanup
            overlay._particleAnim = pAnim;
        }

        // Botão fechar
        overlay.querySelector('#btn-boss-tame-continue').onclick = () => {
            overlay.style.opacity = '0';
            if (overlay._particleAnim) cancelAnimationFrame(overlay._particleAnim);
            setTimeout(() => {
                overlay.remove();
                r(true);
            }, 500);
        };
    });
}

// ============================================================
// TELA ÉPICA DE VITÓRIA (Estilo Smash Bros)
// Mostra: Recursos ganhos, Unidades perdidas, Unidades ganhas, Sobreviventes
// ============================================================
function showVictoryScreen() {
    return new Promise(r => {
        // Coleta dados da batalha
        const survivors = game.units.filter(u => u.faction === 1 && u.hp > 0);
        // Usa o roster salvo no início da batalha (não o deployedRoster que é do battle anterior)
        const initialRoster = (game.battleStartRoster || []).map(u => new Unit({ 
            name: u.name, baseName: u.baseName, level: u.level, isLeader: u.isLeader 
        }));
        
        // Unidades que morreram (estavam no roster inicial mas não sobreviveram)
        const lostUnits = initialRoster.filter(u => {
            const survived = survivors.find(s => s.name === u.name && s.baseName === u.baseName && s.level === u.level);
            return !survived;
        });
        
        // Unidades ganhas (sobreviventes que não estavam no roster inicial)
        // Inclui: domadas, chocadas de ovo, invocadas, etc.
        const gainedUnits = survivors.filter(u => {
            if (u.isLeader) return false;
            const wasInitial = initialRoster.find(i => i.name === u.name && i.baseName === u.baseName && i.level === u.level);
            return !wasInitial;
        });
        
        // Recursos ganhos (comparar com estado antes da batalha se disponível)
        // Por ora, mostra recursos atuais e bônus conhecidos
        const resources = game.resources || {};
        const goldGained = game.gold || 0;
        const dnaGained = game.dna || 0;
        
        // Calcula bônus do reino se disponível
        let kingdomBonus = { wood: 0, stone: 0, scales: 0, sand: 0, ferro: 0, gold: 0, dna: 0, traps: 0 };
        if (typeof countKingdomBuildings === 'function' && game.kingdomMap) {
            kingdomBonus.wood = window.countKingdomBuildings('LUMBERMILL') * 3;
            game.kingdomMap.forEach(h => {
                if (h.building === 'MINE') {
                    let lvl = h.bLevel || 1;
                    kingdomBonus.stone += 3;
                    if (lvl >= 2) kingdomBonus.ferro += 2;
                    if (lvl >= 3) kingdomBonus.gold += 5;
                }
            });
            kingdomBonus.scales = window.countKingdomBuildings('FISHINGCAMP') * 3;
            kingdomBonus.sand = window.countKingdomBuildings('SANDPIT') * 3;
            kingdomBonus.gold += (window.countKingdomBuildings('MINE') * 10) + (window.countKingdomBuildings('PORT') * 5);
            kingdomBonus.dna = window.countKingdomBuildings('LIBRARY') * 1;
            kingdomBonus.traps = window.countKingdomBuildings('TRAP_MAKER') * 1;
        }
        
        // Itens dropados na batalha (baús, chaves, etc)
        const battleItems = [];
        if (game.pendingDrop) battleItems.push({ name: 'Baú de Recompensa', icon: '📦', rarity: 'epic' });
        
        // Cria overlay dramático
        const overlay = document.createElement('div');
        overlay.id = 'victory-screen-overlay';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: radial-gradient(ellipse at center, rgba(20,40,20,0.97) 0%, rgba(0,20,0,0.99) 70%);
            z-index: 16000; display: flex; align-items: flex-start; justify-content: center;
            opacity: 0; transition: opacity 0.5s ease-out;
            overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 20px 10px;
        `;

        const isBossNode = game.isBossStage || game.currentRouteType === 'BOSS';
        const isEliteNode = game.currentRouteType === 'ELITE';
        const titleText = isBossNode ? 'GUARDIÃO DERROTADO!' : (isEliteNode ? 'AMEAÇA ELITE ELIMINADA!' : 'VITÓRIA TRIUNFANTE!');
        const subtitleText = isBossNode ? 'O domínio foi purificado!' : (isEliteNode ? 'A elite caiu diante de sua estratégia!' : 'Seu exército prevaleceu!');
        const glowColor = isBossNode ? '#e8c84a' : (isEliteNode ? '#e74c3c' : '#2ecc71');
        const particleHue = isBossNode ? 50 : (isEliteNode ? 0 : 120);

        overlay.innerHTML = `
            <div id="victory-content" style="
                max-width: 95vw; width: 100%; text-align: center; padding: 20px 10px 40px;
                animation: victoryReveal 1s cubic-bezier(0.1, 0.8, 0.2, 1) forwards;
                perspective: 800px;
            ">
                <!-- Partículas de fundo -->
                <canvas id="victory-particles" style="position:fixed; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:-1;"></canvas>

                <!-- Bandeira de vitória animada -->
                <div style="margin-bottom: 16px; animation: flagWave 2s ease-in-out infinite;">
                    <svg width="100" height="60" viewBox="0 0 100 60" style="filter: drop-shadow(0 0 15px ${glowColor});">
                        <path d="M10 50 L10 10 Q50 5 50 10 Q50 15 10 15 Z" fill="${glowColor}CC" stroke="#fff" stroke-width="2" style="animation: flagRipple 1.5s ease-in-out infinite; transform-origin: 10px 30px;"/>
                        <circle cx="10" cy="5" r="3" fill="#fff"/>
                    </svg>
                </div>

                <!-- Título principal -->
                <h1 style="
                    font-family: 'Cinzel', serif; font-size: 2.8rem; font-weight: bold;
                    color: #fff; text-shadow: 0 0 25px ${glowColor}, 0 0 50px ${glowColor};
                    margin: 0 0 6px 0; letter-spacing: 5px; text-transform: uppercase;
                    animation: titlePulse 2s ease-in-out infinite;
                ">⚔ ${titleText} ⚔</h1>

                <!-- Subtítulo -->
                <p style="
                    font-family: 'Cinzel', serif; font-size: 1.2rem; color: ${glowColor};
                    text-shadow: 0 0 15px ${glowColor}; margin: 0 0 20px 0; letter-spacing: 2px;
                    opacity: 0.95;
                ">${subtitleText}</p>

                <!-- Info do nó -->
                <div style="
                    font-family: 'Cinzel', serif; font-size: 1rem; color: #aaa;
                    margin-bottom: 24px; letter-spacing: 1px;
                ">ATO ${toRoman(game.currentLevel)} • NÓ ${game.currentFloor + 1} ${game.currentRegionId ? '• ' + game.currentRegionId : ''}</div>

                <!-- ===== RECURSOS GANHOS ===== -->
                <div style="margin-bottom: 28px;">
                    <h3 style="
                        font-family: 'Cinzel', serif; font-size: 1.3rem; color: ${glowColor};
                        margin: 0 0 16px 0; letter-spacing: 2px; text-transform: uppercase;
                        display: flex; align-items: center; justify-content: center; gap: 12px;
                    ">
                        <span style="font-size: 1.5rem;">💰</span> RECURSOS OBTIDOS <span style="font-size: 1.5rem;">💰</span>
                    </h3>
                    <div style="display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
                        ${goldGained > 0 ? `<div class="resource-card" style="--clr:#f1c40f"><div class="rc-icon">💰</div><div class="rc-amt">+${goldGained}</div><div class="rc-label">OURO</div></div>` : ''}
                        ${dnaGained > 0 ? `<div class="resource-card" style="--clr:#1abc9c"><div class="rc-icon">🧬</div><div class="rc-amt">+${dnaGained}</div><div class="rc-label">DNA</div></div>` : ''}
                        ${kingdomBonus.wood > 0 ? `<div class="resource-card" style="--clr:#8fbc8f"><div class="rc-icon">🌲</div><div class="rc-amt">+${kingdomBonus.wood}</div><div class="rc-label">MADEIRA</div></div>` : ''}
                        ${kingdomBonus.stone > 0 ? `<div class="resource-card" style="--clr:#95a5a6"><div class="rc-icon">⛰️</div><div class="rc-amt">+${kingdomBonus.stone}</div><div class="rc-label">PEDRA</div></div>` : ''}
                        ${kingdomBonus.ferro > 0 ? `<div class="resource-card" style="--clr:#bdc3c7"><div class="rc-icon">🛡️</div><div class="rc-amt">+${kingdomBonus.ferro}</div><div class="rc-label">FERRO</div></div>` : ''}
                        ${kingdomBonus.scales > 0 ? `<div class="resource-card" style="--clr:#3498db"><div class="rc-icon">🐟</div><div class="rc-amt">+${kingdomBonus.scales}</div><div class="rc-label">ESCALAS</div></div>` : ''}
                        ${kingdomBonus.sand > 0 ? `<div class="resource-card" style="--clr:#f39c12"><div class="rc-icon">⏳</div><div class="rc-amt">+${kingdomBonus.sand}</div><div class="rc-label">AREIA</div></div>` : ''}
                        ${kingdomBonus.dna > 0 ? `<div class="resource-card" style="--clr:#9b59b6"><div class="rc-icon">🧬</div><div class="rc-amt">+${kingdomBonus.dna}</div><div class="rc-label">DNA (Biblio)</div></div>` : ''}
                        ${kingdomBonus.traps > 0 ? `<div class="resource-card" style="--clr:#e74c3c"><div class="rc-icon">🍖/🕸️</div><div class="rc-amt">+${kingdomBonus.traps}</div><div class="rc-label">ISCAS/REDES</div></div>` : ''}
                    </div>
                    <style>
                        .resource-card {
                            background: rgba(0,0,0,0.6); border: 2px solid var(--clr);
                            border-radius: 14px; padding: 14px 20px; min-width: 90px;
                            text-align: center; box-shadow: 0 0 15px var(--clr)40;
                            transition: transform 0.2s, box-shadow 0.2s;
                            animation: cardPopIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
                        }
                        .resource-card:nth-child(1) { animation-delay: 0.1s; }
                        .resource-card:nth-child(2) { animation-delay: 0.15s; }
                        .resource-card:nth-child(3) { animation-delay: 0.2s; }
                        .resource-card:nth-child(4) { animation-delay: 0.25s; }
                        .resource-card:nth-child(5) { animation-delay: 0.3s; }
                        .resource-card:nth-child(6) { animation-delay: 0.35s; }
                        .resource-card:nth-child(7) { animation-delay: 0.4s; }
                        .resource-card:nth-child(8) { animation-delay: 0.45s; }
                        .resource-card:nth-child(9) { animation-delay: 0.5s; }
                        .resource-card:hover { transform: scale(1.1) translateY(-4px); box-shadow: 0 0 25px var(--clr)80; }
                        .rc-icon { font-size: 1.8rem; margin-bottom: 4px; filter: drop-shadow(0 0 8px var(--clr)); }
                        .rc-amt { font-family: 'Cinzel', serif; font-size: 1.6rem; font-weight: bold; color: var(--clr); text-shadow: 0 0 10px var(--clr); }
                        .rc-label { font-family: 'Cinzel', serif; font-size: 0.7rem; color: #ccc; letter-spacing: 1px; text-transform: uppercase; margin-top: 4px; }
                    </style>
                </div>

                <!-- ===== UNIDADES GANHAS ===== -->
                ${gainedUnits.length > 0 ? `
                <div style="margin-bottom: 28px;">
                    <h3 style="
                        font-family: 'Cinzel', serif; font-size: 1.3rem; color: #2ecc71;
                        margin: 0 0 16px 0; letter-spacing: 2px; text-transform: uppercase;
                        display: flex; align-items: center; justify-content: center; gap: 12px;
                    ">
                        <span>✨</span> NOVAS UNIDADES RECRUTADAS <span>✨</span>
                    </h3>
                    <div style="display: flex; justify-content: center; gap: 16px; flex-wrap: wrap;">
                        ${gainedUnits.map((u, i) => `
                        <div class="unit-card gained" style="--delay:${i * 0.1}s">
                            ${u.sprite ? `<img src="${u.sprite}" alt="${u.name}" style="max-width:100px; max-height:100px; filter: drop-shadow(0 0 15px #2ecc71); image-rendering: pixelated;">` : `<div style="width:80px;height:80px;border-radius:50%;background:radial-gradient(circle,#2ecc7144 0%,#000 70%);border:3px solid #2ecc71;display:flex;align-items:center;justify-content:center;font-size:40px;text-shadow:0 0 10px #2ecc71;">${u.emoji}</div>`}
                            <div class="unit-name" style="font-family:'Cinzel',serif;font-size:0.9rem;color:#2ecc71;margin-top:8px;text-shadow:0 0 8px #2ecc71;">${u.name}</div>
                            <div class="unit-stats" style="font-size:0.75rem;color:#aaa;margin-top:4px;display:flex;justify-content:center;gap:10px;">
                                <span>❤️ ${u.maxHp}</span> <span>⚔ ${u.atk}</span> <span>👟 ${u.range}</span>
                            </div>
                            <div class="unit-tags" style="margin-top:6px;display:flex;justify-content:center;gap:4px;flex-wrap:wrap;">
                                ${(u.tags||[]).map(t=>`<span style="font-size:0.6rem;padding:2px 6px;background:#2ecc7122;border:1px solid #2ecc71;color:#2ecc71;border-radius:8px;">${t}</span>`).join('')}
                            </div>
                        </div>
                        `).join('')}
                    </div>
                    <style>
                        .unit-card.gained {
                            background: rgba(46,204,113,0.08); border: 2px solid #2ecc71;
                            border-radius: 16px; padding: 16px; min-width: 130px; max-width: 160px;
                            box-shadow: 0 0 20px #2ecc7133; animation: unitSlideUp 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
                            animation-delay: var(--delay);
                        }
                    </style>
                </div>
                ` : ''}

                <!-- ===== SOBREVIVENTES (EXÉRCITO) ===== -->
                <div style="margin-bottom: 28px;">
                    <h3 style="
                        font-family: 'Cinzel', serif; font-size: 1.3rem; color: #4a9edd;
                        margin: 0 0 16px 0; letter-spacing: 2px; text-transform: uppercase;
                        display: flex; align-items: center; justify-content: center; gap: 12px;
                    ">
                        <span>🛡️</span> EXÉRCITO VICTORIOSO (${survivors.filter(u=>!u.isLeader).length}) <span>🛡️</span>
                    </h3>
                    <div style="display: flex; justify-content: center; gap: 12px; flex-wrap: wrap;">
                        ${survivors.filter(u=>!u.isLeader).map((u, i) => `
                        <div class="unit-card survived" style="--delay:${i * 0.05}s">
                            ${u.sprite ? `<img src="${u.sprite}" alt="${u.name}" style="max-width:90px; max-height:90px; filter: drop-shadow(0 0 10px #4a9edd); image-rendering: pixelated;">` : `<div style="width:70px;height:70px;border-radius:50%;background:radial-gradient(circle,#4a9edd44 0%,#000 70%);border:2px solid #4a9edd;display:flex;align-items:center;justify-content:center;font-size:35px;text-shadow:0 0 8px #4a9edd;">${u.emoji}</div>`}
                            <div class="unit-name" style="font-family:'Cinzel',serif;font-size:0.85rem;color:#4a9edd;margin-top:6px;text-shadow:0 0 6px #4a9edd;">${u.name}</div>
                            <div class="unit-stats" style="font-size:0.7rem;color:#888;margin-top:3px;display:flex;justify-content:center;gap:8px;">
                                <span>Lv${u.level} ⭐${u.starLevel||1}</span> <span>❤️ ${u.hp}/${u.maxHp}</span>
                            </div>
                        </div>
                        `).join('')}
                    </div>
                    <style>
                        .unit-card.survived {
                            background: rgba(74,158,221,0.06); border: 2px solid #4a9edd;
                            border-radius: 14px; padding: 12px; min-width: 110px; max-width: 140px;
                            box-shadow: 0 0 15px #4a9edd22; animation: unitSlideUp 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) backwards;
                            animation-delay: var(--delay);
                        }
                    </style>
                </div>

                <!-- ===== UNIDADES PERDIDAS ===== -->
                ${lostUnits.length > 0 ? `
                <div style="margin-bottom: 28px;">
                    <h3 style="
                        font-family: 'Cinzel', serif; font-size: 1.3rem; color: #e74c3c;
                        margin: 0 0 16px 0; letter-spacing: 2px; text-transform: uppercase;
                        display: flex; align-items: center; justify-content: center; gap: 12px;
                    ">
                        <span>💀</span> HEROIS CAÍDOS (${lostUnits.length}) <span>💀</span>
                    </h3>
                    <div style="display: flex; justify-content: center; gap: 16px; flex-wrap: wrap;">
                        ${lostUnits.map((u, i) => `
                        <div class="unit-card lost" style="--delay:${i * 0.1}s">
                            ${u.sprite ? `<img src="${u.sprite}" alt="${u.name}" style="max-width:100px; max-height:100px; filter: grayscale(100%) sepia(50%) drop-shadow(0 0 10px #e74c3c); image-rendering: pixelated; opacity:0.7;">` : `<div style="width:80px;height:80px;border-radius:50%;background:radial-gradient(circle,#e74c3c33 0%,#000 70%);border:3px dashed #e74c3c;display:flex;align-items:center;justify-content:center;font-size:40px;opacity:0.6;">${u.emoji}</div>`}
                            <div class="unit-name" style="font-family:'Cinzel',serif;font-size:0.9rem;color:#e74c3c;margin-top:8px;text-shadow:0 0 8px #e74c3c;opacity:0.8;">${u.name}</div>
                            <div class="unit-stats" style="font-size:0.75rem;color:#888;margin-top:4px;">Lutou bravamente até o fim</div>
                        </div>
                        `).join('')}
                    </div>
                    <style>
                        .unit-card.lost {
                            background: rgba(231,76,60,0.08); border: 2px dashed #e74c3c;
                            border-radius: 16px; padding: 16px; min-width: 130px; max-width: 160px;
                            box-shadow: 0 0 20px #e74c3c33; animation: unitFadeIn 0.8s ease-out backwards;
                            animation-delay: var(--delay);
                        }
                    </style>
                </div>
                ` : ''}

                <!-- Botão continuar -->
                <button id="btn-victory-continue" class="btn-success" style="
                    font-family: 'Cinzel', serif; font-size: 1.2rem; letter-spacing: 3px;
                    padding: 16px 56px; background: linear-gradient(135deg, ${glowColor}, ${isBossNode ? '#c9a227' : (isEliteNode ? '#c0392b' : '#27ae60')});
                    border: 3px solid #fff; box-shadow: 0 0 30px ${glowColor}80;
                    transition: all 0.2s; margin-top: 10px;
                ">PROSSEGUIR PARA O ACAMPAMENTO</button>

                <style>
                    @keyframes victoryReveal {
                        0% { opacity: 0; transform: scale(0.7) translateY(40px) rotateX(20deg); filter: blur(15px); }
                        15% { opacity: 1; transform: scale(1.03) translateY(-8px) rotateX(0deg); filter: blur(0); }
                        100% { opacity: 1; transform: scale(1) translateY(0) rotateX(0deg); filter: blur(0); }
                    }
                    @keyframes titlePulse {
                        0%, 100% { text-shadow: 0 0 25px ${glowColor}, 0 0 50px ${glowColor}; }
                        50% { text-shadow: 0 0 40px ${glowColor}, 0 0 80px ${glowColor}, 0 0 120px ${glowColor}; }
                    }
                    @keyframes flagWave {
                        0%, 100% { transform: rotate(-3deg) scaleX(1); }
                        50% { transform: rotate(3deg) scaleX(1.05); }
                    }
                    @keyframes flagRipple {
                        0%, 100% { transform: scaleY(1); }
                        50% { transform: scaleY(1.1); }
                    }
                    @keyframes cardPopIn {
                        0% { opacity: 0; transform: scale(0.5) translateY(30px) rotateX(30deg); }
                        100% { opacity: 1; transform: scale(1) translateY(0) rotateX(0deg); }
                    }
                    @keyframes unitSlideUp {
                        0% { opacity: 0; transform: translateY(40px) scale(0.8); }
                        100% { opacity: 1; transform: translateY(0) scale(1); }
                    }
                    @keyframes unitFadeIn {
                        0% { opacity: 0; transform: scale(0.9); filter: blur(5px); }
                        100% { opacity: 1; transform: scale(1); filter: blur(0); }
                    }
                    #btn-victory-continue:hover {
                        transform: scale(1.08) !important;
                        box-shadow: 0 0 40px ${glowColor}CC !important;
                        background: linear-gradient(135deg, ${isBossNode ? '#c9a227' : (isEliteNode ? '#c0392b' : '#27ae60')}, ${glowColor}) !important;
                    }
                    /* Mobile portrait - compact layout */
                    @media (max-width: 480px) and (orientation: portrait) {
                        #victory-content { padding: 10px 5px 30px; }
                        h1 { font-size: 1.8rem !important; letter-spacing: 3px !important; margin-bottom: 4px !important; }
                        p { font-size: 0.95rem !important; margin-bottom: 12px !important; }
                        div[style*="font-size: 1rem"] { font-size: 0.85rem !important; }
                        h3 { font-size: 1.1rem !important; margin-bottom: 10px !important; }
                        .resource-card { padding: 8px 12px !important; min-width: 70px !important; }
                        .rc-icon { font-size: 1.4rem !important; }
                        .rc-amt { font-size: 1.2rem !important; }
                        .rc-label { font-size: 0.6rem !important; }
                        button { font-size: 1rem !important; padding: 12px 36px !important; }
                        svg[width="100"] { width: 80px !important; height: 48px !important; }
                        .unit-card { min-width: 110px !important; padding: 10px !important; }
                        .unit-name { font-size: 0.75rem !important; }
                        .unit-stats { font-size: 0.65rem !important; gap: 6px !important; }
                        div[style*="font-size: 1.3rem"] { font-size: 1rem !important; }
                        div[style*="padding: 16px"] { padding: 10px !important; }
                        div[style*="font-size: 0.9rem"] { font-size: 0.75rem !important; }
                        div[style*="font-size: 0.8rem"] { font-size: 0.7rem !important; padding: 3px 8px !important; }
                        div[style*="font-size: 0.75rem"] { font-size: 0.65rem !important; }
                        div[style*="font-size: 0.85rem"] { font-size: 0.75rem !important; }
                    }
                </style>
            </div>
        `;

        document.body.appendChild(overlay);

        // Anima entrada
        requestAnimationFrame(() => {
            overlay.style.opacity = '1';
        });

        // Partículas no canvas
        const particleCanvas = overlay.querySelector('#victory-particles');
        if (particleCanvas) {
            particleCanvas.width = overlay.clientWidth;
            particleCanvas.height = overlay.clientHeight;
            const pctx = particleCanvas.getContext('2d');
            const particles = Array.from({ length: 50 }, () => ({
                x: Math.random() * particleCanvas.width,
                y: Math.random() * particleCanvas.height,
                vx: (Math.random() - 0.5) * 0.6,
                vy: -0.4 - Math.random() * 0.7,
                size: 3 + Math.random() * 5,
                alpha: 0.5 + Math.random() * 0.4,
                hue: particleHue + Math.random() * 40,
                life: 1
            }));
            let pAnim = null;
            const drawParticles = () => {
                pctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
                particles.forEach(p => {
                    p.x += p.vx;
                    p.y += p.vy;
                    p.life -= 0.0015;
                    if (p.life <= 0) {
                        p.x = Math.random() * particleCanvas.width;
                        p.y = particleCanvas.height + 30;
                        p.life = 1;
                    }
                    pctx.fillStyle = `hsla(${p.hue}, 80%, 70%, ${p.alpha * p.life})`;
                    pctx.beginPath();
                    pctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
                    pctx.fill();
                    // Brilho central
                    pctx.fillStyle = `hsla(${p.hue}, 100%, 85%, ${p.alpha * p.life * 0.5})`;
                    pctx.beginPath();
                    pctx.arc(p.x, p.y, p.size * p.life * 0.4, 0, Math.PI * 2);
                    pctx.fill();
                });
                pAnim = requestAnimationFrame(drawParticles);
            };
            drawParticles();
            overlay._particleAnim = pAnim;
        }

        // Botão fechar
        overlay.querySelector('#btn-victory-continue').onclick = () => {
            overlay.style.opacity = '0';
            if (overlay._particleAnim) cancelAnimationFrame(overlay._particleAnim);
            setTimeout(() => {
                overlay.remove();
                r(true);
            }, 500);
        };
    });
}

function autoSave() {
    if (game && !game.gameOver) {
        // CORREÇÃO: Chave única e isolada para cada modo de jogo
        const sk = game.isDuel ? 'ht_save_duel' : (game.isRoguelite ? 'ht_save_rogue' : 'ht_save_camp');
        const sv = {
            resources: game.resources,
            kingdomMap: Array.from(game.kingdomMap.entries()),
            level: game.currentLevel, cols: game.cols, rows: game.rows, gold: game.gold,
            dna: game.dna || 0,
            isRoguelite: game.isRoguelite,
            isDuel: game.isDuel, // Salva o estado do modo de jogo
            hasKey: game.hasKey, hasEgg: game.hasEgg,
            leaderId: game.leaderData.id,
            opponentId: game.opponentId || null,
            conqueredRegions: game.conqueredRegions || [],
            currentRegionId: game.currentRegionId || null,
            map: Array.from(game.map.values()).map(h => ({ q: h.q, r: h.r, tId: h.terrain.id, owner: h.owner, hasLure: h.hasLure })),
            items: Array.from(game.items.entries()),
            units: game.units.map(u => ({ ...u })),
            rosterMemory: rosterMemory.map(u => ({ ...u })),
            deployedRoster: deployedRoster.map(u => ({ ...u })),
            manaPool: game.manaPool, spentMana: game.spentMana, spellCooldowns: game.spellCooldowns,
            fieldItems: game.fieldItems,
            routeMap: game.routeMap, currentFloor: game.currentFloor, inventory: game.inventory,
            isBossStage: game.isBossStage || false,
            turnCount: game.turnCount,
            currentRouteType: game.currentRouteType || 'BATTLE',
            currentObjective: game.currentObjective,
            _objectiveStageId: game._objectiveStageId
        };
        //Salva os pergaminhos aprendidos
        if (typeof RECIPES !== 'undefined') {
            sv.unlockedRecipes = {};
            Object.keys(RECIPES).forEach(k => { sv.unlockedRecipes[k] = RECIPES[k].isLocked; });
        }
        localStorage.setItem(sk, JSON.stringify(sv));
    }
}

function unlockInBestiary(n) {
    if (!unlockedBeasts.includes(n)) {
        unlockedBeasts.push(n);
        localStorage.setItem('ht_bestiary', JSON.stringify(unlockedBeasts));
    }
}

function loadMeta() {
    try {
        const s = localStorage.getItem('ht_stats'); if (s) stats = JSON.parse(s) || stats;
        const b = localStorage.getItem('ht_bestiary'); if (b) unlockedBeasts = JSON.parse(b) || [];
        const ac = localStorage.getItem('ht_artifacts_camp'); if (ac) activeArtifactsCamp = JSON.parse(ac) || [];
        const ar = localStorage.getItem('ht_artifacts_rogue'); if (ar) activeArtifactsRogue = JSON.parse(ar) || [];
    } catch (e) { }
}

window.fullCombatHistory = []; // Memória global do log

function addLog(msg, col = '#9a8a6a') {
    // Trava de segurança: garante que a memória existe antes de tentar salvar
    if (!window.fullCombatHistory) window.fullCombatHistory = [];

    const e = document.createElement('div');
    e.className = 'log-entry';
    e.style.borderLeftColor = col;
    e.innerHTML = replaceEffectIcons(msg, col);

    window.fullCombatHistory.push({ text: msg, color: col });

    const combatLog = document.getElementById('combat-log');
    if (combatLog) {
        combatLog.appendChild(e);
        if (combatLog.childNodes.length > 5) combatLog.removeChild(combatLog.firstChild);
    }
}

// ==========================================
// EFEITOS DE BATALHA — mapa emoji → SVG (popups, crônica, toasts)
// Ícones de linha 24x24 que herdam a cor do efeito via currentColor.
// emojis não mapeados permanecem como texto (degradação graciosa).
// ==========================================
const EFFECT_ICONS = {
    '🚩': '<path d="M6 21V4"/><path d="M6 5h11l-2.5 3.5L17 12H6Z"/>',                                   // bandeira (vila)
    '💨': '<path d="M4 8h8a2.5 2.5 0 1 0-2.5-2.5"/><path d="M4 12h12a2.5 2.5 0 1 1-2.5 2.5"/><path d="M4 16h6"/>', // vento (esquiva)
    '🌲': '<path d="M12 3 7.5 9h3l-4 6h11l-4-6h3Z"/><path d="M12 15v5"/><path d="M9.5 20h5"/>',        // madeira
    '🌳': '<path d="M12 3 7.5 9h3l-4 6h11l-4-6h3Z"/><path d="M12 15v5"/><path d="M9.5 20h5"/>',
    '⛰': '<path d="M3 19 9 7l3.5 6L15.5 8 21 19H3Z"/>',                                                // pedra/montanha
    '🪨': '<path d="M3 19 9 7l3.5 6L15.5 8 21 19H3Z"/>',
    '🐟': '<path d="M3.5 12C6 8.5 9 7 12 7c4 0 7 2.2 8.5 5-1.5 2.8-4.5 5-8.5 5-3 0-6-1.5-8.5-5Z"/><path d="M17 12l4-3.5v7L17 12Z"/><path d="M14.5 10.5h.01"/>', // escamas
    '⏳': '<path d="M7 3h10M7 21h10M8 3v3c0 2 2 3.5 4 6 2-2.5 4-4 4-6V3M8 21v-3c0-2 2-3.5 4-6 2 2.5 4 4 4 6v3"/>', // areia
    '🧬': '<path d="M8 3c0 6 8 6 8 12M16 3c0 6-8 6-8 12"/><path d="M9 7.5h6M9 13.5h6"/>',                // DNA
    '💰': '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.8 10c0-1.2 1-2 2.2-2s2.2.8 2.2 2-1 1.8-2.2 1.8-2.2.7-2.2 1.9 1 2 2.2 2 2.2-.8 2.2-2"/>', // ouro
    '🔥': '<path d="M12 3c2 3 6 5 6 10a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 0-3-1-4 0-6Z"/>',          // fogo
    '❄': '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',                                        // gelo
    '🧊': '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
    '⚡': '<path d="M13 2 5 13h5l-2 9 9-12h-6l2-8Z"/>',                                                   // raio
    '💫': '<path d="M12 4a8 8 0 1 1-8 8"/><path d="M12 8a4 4 0 1 0 4 4"/>',                              // atordoado
    '⛓': '<path d="M9 15l6-6"/><rect x="3.5" y="10.5" width="7" height="7" rx="2"/><rect x="13.5" y="6.5" width="7" height="7" rx="2"/>', // preso
    '🛡': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',                                    // escudo
    '❤': '<path d="M12 21c-5.5-4.7-9.5-8-9.5-12A5.4 5.4 0 0 1 8 3.5c1.6 0 3.1.8 4 2.1.9-1.3 2.4-2.1 4-2.1a5.4 5.4 0 0 1 5.5 5.5c0 4-4 7.3-9.5 12Z"/>', // vida
    '💚': '<path d="M12 21c-5.5-4.7-9.5-8-9.5-12A5.4 5.4 0 0 1 8 3.5c1.6 0 3.1.8 4 2.1.9-1.3 2.4-2.1 4-2.1a5.4 5.4 0 0 1 5.5 5.5c0 4-4 7.3-9.5 12Z"/>',
    '💧': '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10Z"/>',                                 // gota (cura)
    '☠': '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="10.5" r="1.4"/><circle cx="14.7" cy="10.5" r="1.4"/><path d="M10.8 21l1.2-2 1.2 2"/>', // veneno/morte
    '💀': '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="10.5" r="1.4"/><circle cx="14.7" cy="10.5" r="1.4"/>',
    '✨': '<path d="M12 3c.5 3.5 1.9 5 6 6.5-4.1 1.5-5.5 3-6 6.5-.5-3.5-1.9-5-6-6.5 4.1-1.5 5.5-3 6-6.5Z"/><path d="M18.5 14.5l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6Z"/>', // faísca
    '🔮': '<circle cx="12" cy="13" r="6.5"/><path d="M12 6.5V3M7 8.5 5 6.5M17 8.5 19 6.5M5.5 20h13"/>', // orbe (mana)
    '🎯': '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/>',                            // alvo
    '↩': '<path d="M4 10h9a5 5 0 0 1 0 10h-3"/><path d="M8 6l-4 4 4 4"/>',                              // revidar
    '⚔': '<path d="M5 5l14 14M19 5L5 19"/><path d="M5 5h2.5M5 5v2.5M19 5h-2.5M19 5v2.5M5 19l2 2M19 19l-2 2"/>', // espadas
    '🗡': '<path d="M5 5l14 14M19 5L5 19"/><path d="M5 5h2.5M5 5v2.5M19 5h-2.5M19 5v2.5M5 19l2 2M19 19l-2 2"/>',
    '📦': '<rect x="4" y="8" width="16" height="12" rx="1"/><path d="M4 8l2-4h12l2 4M12 8v12M4 13h16"/>', // box
    '🪄': '<path d="M5 19 15 9"/><path d="M15.5 3.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z"/>', // domar
    '🧛': '<path d="M12 12c-1.5-3-4-4-8-4 2 3 3 6 8 6M12 12c1.5-3 4-4 8-4-2 3-3 6-8 6"/><path d="M10 14l1 2 1-2 1 2 1-2"/>', // vampiro
    '🍃': '<path d="M5 19C5 9 12 5 20 4c0 8-4 15-15 15Z"/><path d="M5 19c4-6 8-9 12-11"/>',              // erva
    '🦖': '<path d="M6 19c0-7 3-10 9-11"/><path d="M9.5 18c0-5 2-7 6-8M13 18c0-3 1-4 3-5"/>',            // fúria (garras)
    '🐾': '<circle cx="8" cy="8" r="1.7"/><circle cx="14" cy="7" r="1.7"/><circle cx="18" cy="11" r="1.7"/><path d="M12 21c-2.8 0-4.8-1.4-4.8-3.3C7.2 15.6 9.4 14.5 12 14.5s4.8 1.1 4.8 3.2c0 1.9-2 3.3-4.8 3.3Z"/>', // garra
    '🪽': '<path d="M20.5 3.5c-9 0-15 5-16 16 6-1 10-3 12-6"/><path d="M4.5 19.5c2-6 6-10 12-12"/>',   // asa
    '🌿': '<path d="M12 21v-7"/><path d="M12 14c0-4 3-7 7-7 0 4-3 7-7 7Z"/><path d="M12 14c0-4-3-7-7-7 0 4 3 7 7 7Z"/>', // silvestre
    '⬆': '<path d="M12 20V6M6 12l6-6 6 6"/>',                                                           // subir de nível
    '🐎': '<path d="M4 12h11"/><path d="M11 6l6 6-6 6"/>',                                                // golpe e corrida
    '💥': '<path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M19 19l-2.8-2.8M19 5l-2.8 2.8M5 19l2.8-2.8"/><circle cx="12" cy="12" r="2.5"/>', // explosão
    '🌊': '<path d="M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',              // mergulho
};
const EFFECT_ICON_KEYS = Object.keys(EFFECT_ICONS);

// Troca emojis conhecidos por SVG inline (estilo linha, cor herdada).
// Escapa < > antes, preservando o restante do texto.
function replaceEffectIcons(txt, col) {
    if (!txt) return '';
    let s = String(txt).replace(/\uFE0F/g, '');   // remove variation selectors (🛡️ vira 🛡)
    // escape mínimo de HTML para podermos usar innerHTML com segurança
    s = s.split('&').join('&' + 'amp;');
    s = s.split('<').join('&' + 'lt;');
    s = s.split('>').join('&' + 'gt;');
    let found = false;
    for (const k of EFFECT_ICON_KEYS) { if (s.indexOf(k) >= 0) { found = true; break; } }
    if (!found) return s;
    const colorStyle = col ? ` style="color:${col}"` : '';
    const svg = (paths) =>
        `<svg class="fx-ico" viewBox="0 0 24 24"${colorStyle} aria-hidden="true">${paths}</svg>`;
    for (const k of EFFECT_ICON_KEYS) {
        if (s.indexOf(k) >= 0) s = s.split(k).join(svg(EFFECT_ICONS[k]));
    }
    return s;
}

function showPopup(txt, target, col) {
    if (!renderer) return;
    // NÉVOA NOTURNA: não mostra popup de unidades fora da visão
    if (game && game.visibleHexes && game.visibleHexes.size > 0) {
        const key = `${target.vq || target.q},${target.vr || target.r}`;
        if (!game.visibleHexes.has(key)) return;
    }
    const p = renderer.getPos(target.vq || target.q, target.vr || target.r);

    // CASCATA: rajadas (ex.: ganho de recursos) empilham verticalmente
    const live = document.querySelectorAll('#popup-layer .dmg-popup').length;
    const stack = (live % 5) * 26;

    const el = document.createElement('div');
    el.className = 'dmg-popup';
    el.style.color = col;
    el.innerHTML = replaceEffectIcons(txt, col);

    const randomOffsetX = (Math.random() - 0.5) * 30;
    el.style.left = (p.x + randomOffsetX) + 'px';
    el.style.top = (p.y - 25 - stack) + 'px';
    el.style.opacity = '1';

    const layer = $('popup-layer');
    if (!layer) return;
    layer.appendChild(el);

    // 1) pop-in rápido (scale) via keyframe UMA vez
    el.animate(
        [{ transform: 'translateX(-50%) scale(.6)', opacity: '0' },
         { transform: 'translateX(-50%) scale(1)', opacity: '1' }],
        { duration: 180, easing: 'cubic-bezier(.2,.8,.25,1)', fill: 'forwards' }
    );

    // 2) começa a subida rápida
    setTimeout(() => { el.style.top = (p.y - 75 - stack) + 'px'; }, 50);

    // 3) fade rápido (1.1s) e remoção (1.5s) para não poluir a tela
    setTimeout(() => { el.style.opacity = '0'; }, 1100);

    // 4) remove aos 1.5 segundos
    setTimeout(() => { el.remove(); }, 1500);
}

function showMessage(txt, col) {
    const msgEl = $('messages');
    if (msgEl) {
        // Limpa timeout anterior (evita mensagens piscando)
        if (msgEl._hideTimeout) clearTimeout(msgEl._hideTimeout);
        msgEl.innerHTML = replaceEffectIcons(txt, col);
        msgEl.style.color = col || '#f5e6a0';
        msgEl.style.borderColor = col ? col + '99' : 'rgba(201, 162, 39, .6)';
        msgEl.classList.remove('hidden-msg');
        msgEl.classList.add('visible');
        // Esconde após 2.5s com fade suave
        msgEl._hideTimeout = setTimeout(() => {
            msgEl.classList.remove('visible');
            msgEl.classList.add('hidden-msg');
        }, 2500);
    }
}

window.giveRandomArtifact = function (rarity) {
    return new Promise(async (resolve) => {
        let pool = ARTIFACTS.filter(a => a.rarity === rarity && !getActiveArtifacts().includes(a.id) && a.id !== 'art_omega');
        if (pool.length === 0) pool = ARTIFACTS.filter(a => !getActiveArtifacts().includes(a.id) && a.id !== 'art_omega');
        if (pool.length > 0) {
            let art = pool[Math.floor(Math.random() * pool.length)];
            let myA = getActiveArtifacts(); myA.push(art.id);
            localStorage.setItem(game.isRoguelite ? 'ht_artifacts_rogue' : 'ht_artifacts_camp', JSON.stringify(myA));
            if (art.id === 'art_hp') { rosterMemory.forEach(u => { u.maxHp += 15; u.hp += 15; }); deployedRoster.forEach(u => { u.maxHp += 15; u.hp += 15; }); }
            if (art.id === 'art_atk') { rosterMemory.forEach(u => u.atk += 8); deployedRoster.forEach(u => u.atk += 8); }
            if (art.id === 'art_move') { let l = deployedRoster.find(u => u.isLeader); if (l) { l.maxMp++; l.mp++; } }
            if (art.id === 'art_crystal') { let l = deployedRoster.find(u => u.isLeader); if (l) { l.range++; l.atk += 5; } }
            if (art.id === 'art_umbral_seal') { deployedRoster.forEach(u => { if (!u.tags.includes('UMBRAL')) u.tags.push('UMBRAL'); }); }
            if (art.id === 'art_celestial_seal') { deployedRoster.forEach(u => { if (!u.tags.includes('CELESTIAL')) u.tags.push('CELESTIAL'); }); }
            await showZeldaPopup(art.icon, `Novo Artefato!`, `${art.name}: ${art.desc}`);
        }
        resolve();
    });
};

// ==========================================
// 2. MANA, MAGIAS E GRIMÓRIO
// ==========================================
function computeManaIncome() {
    let counts = {};
    const all = [...deployedRoster, ...(game ? game.units.filter(u => u.faction === 1) : [])];
    const seen = new Set();
    all.forEach(u => {
        if (seen.has(u.name + u.q + u.r)) return;
        seen.add(u.name + u.q + u.r);
        (u.tags || []).forEach(t => { counts[t] = (counts[t] || 0) + 1; });
    });
    return counts;
}

function collectMana() {
    if (!game) return;
    let income = computeManaIncome();
    Object.entries(income).forEach(([tag, count]) => {
        // Agora gera 1 inteiro por tag!
        if (MANA_TYPES[tag]) { game.manaPool[tag] = (game.manaPool[tag] || 0) + count; }
    });
    updateManaUI();
}

function spendMana(cost) {
    for (let [tag, amt] of Object.entries(cost)) {
        let avail = Math.floor((game.manaPool[tag] || 0) - (game.spentMana[tag] || 0));
        if (avail < amt) return false;
    }
    for (let [tag, amt] of Object.entries(cost)) {
        game.spentMana[tag] = (game.spentMana[tag] || 0) + amt;
    }
    updateManaUI(); return true;
}

function canAffordSpell(spell, leader) {
    if (!game) return false;
    let maxS = (leader && leader.name === 'Arquimago') ? 2 : 1;
    if (leader && (leader.spellsCast || 0) >= maxS) return false;
    for (let [tag, amt] of Object.entries(spell.cost)) {
        let avail = Math.floor((game.manaPool[tag] || 0) - (game.spentMana[tag] || 0));
        if (avail < amt) return false;
    }
    return true;
}

function resetSpentMana() { game.spentMana = {}; updateManaUI(); }

function updateManaUI() {
    if (!game) return;
    const container = $('mana-bar-container');
    if (!container) return;

    let totalAvailable = 0;
    let listHtml = '';
    let hasMana = false;

    // Varre a pool de mana calculando os saldos reais disponíveis
    Object.entries(game.manaPool).forEach(([tag, total]) => {
        if (total <= 0) return;
        const mt = MANA_TYPES[tag]; if (!mt) return;
        const spent = game.spentMana[tag] || 0;
        let available = Math.floor(total - spent);
        if (available <= 0 && Math.floor(total) <= 0) return;

        hasMana = true;
        if (available > 0) totalAvailable += available;

        // Monta as linhas da lista (1 coluna com as manas existentes)
        listHtml += `
            <div style="display:flex; align-items:center; gap:8px; padding:6px 12px; border-bottom:1px solid rgba(255,255,255,0.05); color:${mt.col}; font-size:11px; font-weight:bold; white-space:nowrap;">
                <span style="display:flex; color:${mt.col};">${svgIcon(TAG_ICONS[tag], 13)}</span>
                <span style="flex:1; text-align:left; color:#ddd; font-family:sans-serif; font-weight:normal;">${mt.name}</span>
                <span style="color:#fff; background:rgba(255,255,255,0.1); padding:1px 5px; border-radius:3px;">${available}</span>
            </div>`;
    });

    // Injeta o gatilho compacto e a caixinha absoluta oculta
    container.innerHTML = `
        <div id="mana-trigger" style="display:flex; align-items:center; gap:5px; cursor:pointer; font-size:12px; font-weight:bold; color:var(--gold-light); padding:2px 4px; user-select:none;">
            <svg class="mm-art" style="width:16px;height:16px;" viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="g-mana" cx=".35" cy=".3" r=".95"><stop offset="0" stop-color="#e2d1ff"/><stop offset=".55" stop-color="#9b59b6"/><stop offset="1" stop-color="#4a2060"/></radialGradient></defs><circle cx="12" cy="13.5" r="6.2" fill="url(#g-mana)" stroke="#d9c2ff" stroke-width=".9"/><path d="M8.8 11.2c.5-1.7 1.9-3 3.7-3.2" stroke="#e9dcff" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M12 1.6l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8Z" fill="#c9a8ff"/></svg> <span class="mana-label">Mana:</span> <span class="mana-num">${totalAvailable}</span> <small style="font-size:8px; opacity:0.5; transform:scale(0.8);">▼</small>
        </div>
        <div id="mana-dropdown-list" class="hidden" style="position:absolute; top:calc(100% + 6px); left:0; background:rgba(10,10,15,0.98); border:1px solid var(--gold-dark); border-radius:6px; box-shadow:0 4px 20px rgba(0,0,0,0.9); z-index:2500; min-width:150px; display:flex; flex-direction:column; backdrop-filter:blur(10px);">
            ${hasMana ? listHtml : '<div style="color:#666; padding:10px; font-size:11px; font-style:italic; text-align:center;">Sem Mana</div>'}
        </div>
    `;

    // Gerencia a abertura/fechamento do painel ao clicar
    $('mana-trigger')?.addEventListener('click', (e) => {
        e.stopPropagation();
        $('mana-dropdown-list')?.classList.toggle('hidden');
    });

    // Garante que o menu feche se o jogador clicar em qualquer outro ponto do mapa
    window.addEventListener('click', () => {
        $('mana-dropdown-list')?.classList.add('hidden');
    });

    renderSpellBar();
}

function renderSpellBar() {
    const bar = $('spell-bar');
    if (!bar) return;
    bar.innerHTML = '';

    // Slots horizontais estilo LoL: só aparecem com um conjurador do
    // jogador selecionado que conheça magias (a action bar fica visível
    // mesmo sem magias — utilitários sempre acessíveis)
    if (!game || game.currentTurn !== 1) { bar.classList.add('hidden'); return; }

    let caster = game.selectedUnit;
    if (!caster || caster.faction !== 1) { bar.classList.add('hidden'); return; }
    if (!caster.knownSpells || caster.knownSpells.length === 0) { bar.classList.add('hidden'); return; }

    bar.classList.remove('hidden');

    caster.knownSpells.forEach(sid => {
        const spell = typeof SPELLS !== 'undefined' ? SPELLS.find(s => s.id === sid) : null;
        if (!spell) return;
        const cd = game.spellCooldowns[sid] || 0;

        let can = false;
        if (caster.isLeader) {
            can = canAffordSpell(spell, caster) && !game.isAnimating && cd === 0;
        } else {
            // Feras não gastam mana
            can = !caster.hasAttacked && !game.isAnimating && cd === 0;
        }

        const isActive = game.activeSpell === sid;

        // Custo compacto no canto do slot (ícone de mana + quantidade)
        let costHtml = caster.isLeader ? Object.entries(spell.cost).map(([tag, amt]) => {
            const mt = MANA_TYPES[tag]; if (!mt) return '';
            return `<b style="color:${mt.col}">${svgIcon(TAG_ICONS[tag], 9)}${amt}</b>`;
        }).join('') : `<b style="color:#2ecc71">0</b>`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `spell-slot-lol ${isActive ? 'spell-active' : ''} ${!can ? 'spell-disabled' : ''}`;
        btn.innerHTML = `
            <span class="sl-icon" aria-hidden="true">${spellIconHtml(spell, 21)}</span>
            <span class="sl-cost">${costHtml}</span>
            ${cd > 0 ? `<span class="sl-cd" aria-hidden="true">${cd}</span>` : ''}`;
        btn.title = `${spell.name} (Nv${spell.level}) — ${spell.desc}${caster.isLeader ? '' : ' · Custo: ação da fera'}`;
        btn.setAttribute('aria-label', `Magia ${spell.name}`);

        if (can) {
            btn.addEventListener('click', () => {
                if (game.isAnimating) return;

                if (game.activeSpell === sid) {
                    game.activeSpell = null;
                } else {
                    game.activeSpell = sid;
                    game.selectedUnit = caster;
                    game.calculateReachable(caster);
                    updateUI();
                    if (typeof renderer !== 'undefined') renderer.draw();
                    showMessage(`✨ ${spell.name}: ${spell.desc}`, '#e8c84a');
                }
                renderSpellBar();
            });
        }
        bar.appendChild(btn);
    });
}

// ==========================================
// 5. BATTLE UI HELPERS — Turn Banner, Time of Day, Log Toggle
// ==========================================

// ==========================================
// GAME FEEL — efeitos procedurais de combate (partículas DOM)
// Anéis de impacto, faíscas em losango, clarões e tremor de tela.
// Tudo em CSS animado (GPU): custo zero no canvas do jogo.
// ==========================================
window.battleFX = (function () {
    function layer() {
        let el = document.getElementById('fx-layer');
        if (!el) {
            el = document.createElement('div');
            el.id = 'fx-layer';
            el.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;overflow:hidden;z-index:150;';
            document.body.appendChild(el);
        }
        return el;
    }
    function pos(unit) {
        if (!renderer || !unit) return null;
        // NÉVOA: FX não aparecem na escuridão
        if (game && game.visibleHexes && game.visibleHexes.size > 0) {
            const key = `${unit.vq || unit.q},${unit.vr || unit.r}`;
            if (!game.visibleHexes.has(key)) return null;
        }
        return renderer.getPos(unit.vq || unit.q, unit.vr || unit.r);
    }
    function div(css, life) {
        const el = document.createElement('div');
        el.style.cssText = css;
        layer().appendChild(el);
        setTimeout(() => el.remove(), life);
        return el;
    }
    // anel expansivo
    function ring(x, y, col, big) {
        const s = big ? 90 : 54;
        div(`position:fixed;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;`
            + `border:3px solid ${col};border-radius:50%;box-shadow:0 0 14px ${col}, inset 0 0 8px ${col};`
            + `animation:fxRing .55s cubic-bezier(.1,.8,.3,1) forwards;`, 600);
    }
    // faíscas em losango voando pra fora
    function sparks(x, y, col, n) {
        for (let i = 0; i < (n || 10); i++) {
            const a = (Math.PI * 2 * i) / (n || 10) + Math.random() * .5;
            const d = 26 + Math.random() * 46;
            const size = 4 + Math.random() * 5;
            div(`position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${size}px;`
                + `background:${col};box-shadow:0 0 8px ${col};`
                + `--fx-dx:${Math.cos(a) * d}px;--fx-dy:${Math.sin(a) * d}px;`
                + `animation:fxSpark .5s cubic-bezier(.1,.8,.3,1) forwards;`, 550);
        }
    }
    // clarão radial rápido
    function flash(x, y, col) {
        const s = 110;
        div(`position:fixed;left:${x - s / 2}px;top:${y - s / 2}px;width:${s}px;height:${s}px;`
            + `background:radial-gradient(circle, ${col} 0%, transparent 70%);`
            + `animation:fxFlash .3s ease-out forwards;`, 350);
    }
    // tremor curto do canvas
    function shake(ms) {
        const cv = document.getElementById('gameCanvas');
        if (!cv) return;
        cv.classList.add('shake-active');
        setTimeout(() => cv.classList.remove('shake-active'), ms || 220);
    }
    // brilhos subindo (coleta)
    function glints(x, y, col, n) {
        for (let i = 0; i < (n || 5); i++) {
            const ox = (Math.random() - .5) * 44;
            const size = 3 + Math.random() * 4;
            div(`position:fixed;left:${x + ox}px;top:${y + (Math.random() - .5) * 20}px;width:${size}px;height:${size}px;`
                + `background:${col};box-shadow:0 0 10px ${col};transform:rotate(45deg);`
                + `animation:fxGlint .8s ease-out ${i * 70}ms forwards;`, 900 + i * 70);
        }
    }

    return {
        // impacto de dano: ESCALA com o dano — quase nada se baixo,
        // explosão + tremor se alto
        hit(unit, col, dmg) {
            const p = pos(unit); if (!p) return;
            const d = dmg || 10; // default se não passado
            const intensity = Math.min(1, d / 35); // 0=a fraco, 1=35+ dano

            // anel: tamanho e brilho escalam
            const ringSize = 40 + intensity * 80;
            div(`position:fixed;left:${p.x - ringSize / 2}px;top:${p.y - ringSize / 2}px;width:${ringSize}px;height:${ringSize}px;`
                + `border:${1.5 + intensity * 2.5}px solid ${col || '#f5e6a0'};border-radius:50%;`
                + `box-shadow:0 0 ${intensity * 15}px ${col || '#f5e6a0'}, inset 0 0 ${intensity * 8}px ${col || '#f5e6a0'};`
                + `animation:fxRing ${0.4 + intensity * 0.3}s cubic-bezier(.1,.8,.3,1) forwards;`, 800);

            // faíscas: quantidade escalam (4 no mínimo, 20 no máximo)
            const sparkCount = Math.floor(4 + intensity * 16);
            for (let i = 0; i < sparkCount; i++) {
                const a = (Math.PI * 2 * i) / sparkCount + Math.random() * .5;
                const dist = 15 + intensity * 50 + Math.random() * 25;
                const size = 2 + intensity * 4 + Math.random() * 2;
                div(`position:fixed;left:${p.x}px;top:${p.y}px;width:${size}px;height:${size}px;`
                    + `background:${col || '#f5e6a0'};box-shadow:0 0 ${3 + intensity * 5}px ${col || '#f5e6a0'};`
                    + `--fx-dx:${Math.cos(a) * dist}px;--fx-dy:${Math.sin(a) * dist}px;`
                    + `animation:fxSpark ${0.35 + intensity * 0.25}s cubic-bezier(.1,.8,.3,1) forwards;`, 700);
            }

            // clarão: só em dano alto (intensity > 0.3)
            if (intensity > 0.3) {
                const fs = 60 + intensity * 100;
                div(`position:fixed;left:${p.x - fs / 2}px;top:${p.y - fs / 2}px;width:${fs}px;height:${fs}px;`
                    + `background:radial-gradient(circle, ${col || 'rgba(255,240,200,.85)'} 0%, transparent 70%);`
                    + `animation:fxFlash ${0.2 + intensity * 0.2}s ease-out forwards;`, 500);
            }

            // tremor: quase nada se fraco, forte se alto
            const shakeMs = Math.floor(50 + intensity * 300);
            const shakeMag = Math.max(1, Math.floor(intensity * 8));
            const cv = document.getElementById('gameCanvas');
            if (cv) {
                // aplica tremor via CSS custom property
                cv.style.setProperty('--shake-mag', shakeMag + 'px');
                cv.classList.add('shake-active');
                setTimeout(() => cv.classList.remove('shake-active'), shakeMs);
            }
        },
        // esquiva: fantasmas em anel + faíscas de vento
        dodge(unit) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, 'rgba(160,220,255,.9)');
            setTimeout(() => ring(p.x, p.y - 8, 'rgba(160,220,255,.5)'), 120);
            sparks(p.x, p.y, '#bde4ff', 8);
        },
        // coleta de item: ouro em glints + anel
        item(unit) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, 'rgba(232,200,74,.95)');
            glints(p.x, p.y, '#f5e07a', 6);
            sparks(p.x, p.y, '#f5e07a', 8);
        },
        // conquista de vila: anel grande na cor da facção + faíscas
        village(unit, col) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, col || '#4a9edd', true);
            sparks(p.x, p.y, col || '#4a9edd', 14);
            flash(p.x, p.y, 'rgba(255,255,255,.5)');
        },
        // doma bem-sucedida: violeta + anéis em cadeia
        tame(unit) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, 'rgba(168,108,232,.95)');
            setTimeout(() => ring(p.x, p.y - 10, 'rgba(168,108,232,.55)'), 140);
            glints(p.x, p.y, '#c9a8ff', 5);
        },
        // subir de nível: explosão dourada
        level(unit) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, 'rgba(232,200,74,.95)', true);
            sparks(p.x, p.y, '#f5e07a', 16);
            glints(p.x, p.y - 10, '#ffe9a3', 4);
        },
        // magia/efeito genérico colorido
        burst(unit, col) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, col);
            sparks(p.x, p.y, col, 10);
        },
        aoeBurst(unit, col) {
            const p = pos(unit); if (!p) return;
            ring(p.x, p.y, col, true);
            sparks(p.x, p.y, col, 16);
            flash(p.x, p.y, col);
            shake(250);
        }
    };
})();

// ==========================================
// FILA DE BANNERS DE BATALHA — ordem garantida, sem sobreposição.
// Ao iniciar uma batalha: [CHEFE?] → OBJETIVO → TURNO, um por vez.
// ==========================================
window.battleBanners = {
    q: [], playing: false, _resolve: null,
    reset() { this.q = []; this.playing = false; this._resolve = null; },
    push(fn, dur) { this.q.push([fn, dur]); if (!this.playing) this._run(); },
    async _run() {
        this.playing = true;
        while (this.q.length) {
            const [fn, dur] = this.q.shift();
            await new Promise(res => { try { fn(); } catch (e) { } setTimeout(res, dur); });
        }
        this.playing = false;
        if (this._resolve) { this._resolve(); this._resolve = null; }
    },
    drain() { return this.playing ? new Promise(r => this._resolve = r) : Promise.resolve(); }
};

// Texto do objetivo atual
function objectiveText() {
    let text = "DERROTE O LÍDER INIMIGO!";
    if (game.currentObjective === 'SURVIVE') text = "SOBREVIVA POR 10 TURNOS!";
    else if (game.currentObjective === 'DOMINATE') text = "CAPTURE TODAS AS VILAS!";
    else if (game.currentObjective === 'BOSS') text = "ELIMINE OU CAPTURE O CHEFE!";
    return text;
}

// Exibe o banner de objetivo (através da fila, nunca direto)
function showObjectiveBannerText(text) {
    let banner = document.getElementById('objective-banner');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'objective-banner';
        document.body.appendChild(banner);
    }
    // cor de destaque por tipo de objetivo (o texto pulsa nela)
    const obj = (typeof game !== 'undefined' && game) ? game.currentObjective : null;
    const ACC = {
        DEFEAT_LEADER: '#e05648',   // vermelho sangue
        SURVIVE: '#4aa3e8',          // azul resiliência
        DOMINATE: '#e8c84a',         // ouro conquista
        BOSS: '#e67e22'              // laranja caçada
    };
    const col = ACC[obj] || ACC.DEFEAT_LEADER;
    const ICO = {
        DEFEAT_LEADER: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>',
        SURVIVE: '<circle cx="12" cy="12" r="7"/><path d="M12 7v5l3.5 2"/>',
        DOMINATE: '<path d="M6 21V4"/><path d="M6 5h11l-2.5 3.5L17 12H6"/>',
        BOSS: '<path d="M4 18h16 M4 18 2.5 8l5.5 4 4-6.5 4 6.5 5.5-4L20 18"/>'
    };
    const ico = ICO[obj] || ICO.DEFEAT_LEADER;
    banner.style.setProperty('--obj-col', col);
    banner.innerHTML = `
        <span class="obj-corner tl"></span><span class="obj-corner tr"></span>
        <span class="obj-corner bl"></span><span class="obj-corner br"></span>
        <div class="obj-top"><svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ico}</svg>NOVO OBJETIVO<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ico}</svg></div>
        <h2>&#10022; Miss&atilde;o &#10022;</h2>
        <div class="obj-rule"><i></i><b></b><i></i></div>
        <div class="obj-text">${text}</div>`;
    banner.classList.remove('banner-animate');
    void banner.offsetWidth;
    banner.classList.add('banner-animate');
}

// Cinemática do chefe (usada pela fila; limpa a si mesma no fim do slot)
function playBossIntroCine(epicUnit) {
    if (!epicUnit || !renderer) return;
    renderer.centerOn(epicUnit.q, epicUnit.r);

    if (!document.getElementById('cinematic-styles')) {
        let style = document.createElement('style');
        style.id = 'cinematic-styles';
        style.innerHTML = `
            @keyframes cineFade {
                0% { opacity: 0; transform: scale(0.8) translateY(-20px) rotateX(20deg); filter: blur(10px); }
                18% { opacity: 1; transform: scale(1) translateY(0) rotateX(0deg); filter: blur(0px); }
                80% { opacity: 1; transform: scale(1.05) translateY(0); filter: blur(0px); }
                100% { opacity: 0; transform: scale(1.1) translateY(30px); filter: blur(10px); }
            }
            @keyframes screenShake {
                0%, 100% { transform: translate(0, 0); }
                10%, 50%, 90% { transform: translate(-3px, 2px); }
                30%, 70% { transform: translate(3px, -2px); }
            }
            .shake-active { animation: screenShake 0.4s ease-in-out infinite; }
        `;
        document.head.appendChild(style);
    }

    const overlay = document.createElement('div');
    overlay.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:radial-gradient(circle, transparent 20%, rgba(0,0,0,0.8) 80%); z-index:9998; opacity:0; transition: opacity 0.4s; pointer-events:none;`;
    document.body.appendChild(overlay);
    setTimeout(() => overlay.style.opacity = '1', 30);

    let titleType, titleColor, nameColor, glowColor;
    if (epicUnit.isChallenger) {
        titleType = "⚔ DESAFIANTE ⚔";
        titleColor = "#4da6ff";
        nameColor = "#4da6ff";
        glowColor = "rgba(77,166,255,0.8)";
    } else if (epicUnit.isBoss) {
        titleType = "GUARDIÃO DO DOMÍNIO";
        titleColor = "var(--gold)";
        nameColor = "var(--gold)";
        glowColor = "rgba(232,200,74,0.8)";
    } else {
        titleType = "AMEAÇA ELITE";
        titleColor = "#e74c3c";
        nameColor = "#e74c3c";
        glowColor = "rgba(231,76,60,0.8)";
    }

    const cine = document.createElement('div');
    cine.style.cssText = `position:fixed; top:35%; left:0; width:100%; text-align:center; z-index:9999; pointer-events:none; animation: cineFade 2.4s cubic-bezier(0.1, 0.8, 0.2, 1) forwards; perspective: 500px;`;
    cine.innerHTML = `
        <div style="font-family: 'Cinzel', serif; font-size: 16px; letter-spacing: 10px; color: ${titleColor}; text-shadow: 0 0 15px ${glowColor}, 0 0 30px ${glowColor}; margin-bottom: -10px; opacity:0.9;">${titleType}</div>
        <div style="font-family: 'Cinzel', serif; font-size: 70px; font-weight: bold; color: #fff; text-shadow: 0px 5px 30px ${nameColor}, 0 0 50px #000; letter-spacing: 3px; text-transform: uppercase;">${epicUnit.name}</div>
        ${epicUnit.isChallenger ? `<div style="font-family: 'Cinzel', serif; font-size: 14px; letter-spacing: 6px; color: ${titleColor}; text-shadow: 0 0 10px ${glowColor}; margin-top: 8px; opacity:0.8;">Derrote-o para recrutar!</div>` : ''}
    `;
    document.body.appendChild(cine);

    const canvas = $('gameCanvas');
    if (canvas) {
        canvas.classList.add('shake-active');
        setTimeout(() => canvas.classList.remove('shake-active'), 600);
    }

    // saída suave antes do próximo banner da fila
    setTimeout(() => { overlay.style.opacity = '0'; }, 1900);
    setTimeout(() => { overlay.remove(); cine.remove(); }, 2400);

    // volta a câmera pro herói quando o slot termina
    setTimeout(() => {
        const pL = game.units.find(u => u.isLeader && u.faction === 1);
        if (pL && renderer) renderer.centerOn(pL.q, pL.r);
    }, 2400);
}

// Banner de turno flutuante: REMOVIDO por pedido — o indicador oficial
// agora é o campo fixo ao lado da mana (#turn-badge). Mantida como
// no-op para não quebrar chamadas antigas.
function showTurnBanner(title, subText, faction = 1) {
    return;
}

// Atualiza a UI do turno (badge + banner)
function updateTurnUI() {
    if (!game) return;

    const isPlayerTurn = game.currentTurn === 1;
    const turnNum = game.turnCount || 1;

    // Turn Badge (campo fixo ao lado da mana: icone + quem joga + contador)
    const badge = $('turn-badge');
    const badgeText = $('turn-badge-text');
    if (badge && badgeText) {
        const facCol = isPlayerTurn ? '#4a9edd' : '#c0392b';
        badge.style.setProperty('--turn-col', facCol);
        badgeText.textContent = isPlayerTurn ? 'Seu Turno' : 'Turno Inimigo';
        const bCount = $('turn-badge-count');
        if (bCount) bCount.textContent = `T${turnNum}`;
    }

    // Turn Banner: removido — o campo fixo #turn-badge é o indicador oficial
    if (!isPlayerTurn) {
        game._turnBannerShown = false;
    }
}

// Atualiza indicador de fase do dia
function updateTimeOfDayUI() {
    if (!game) return;

    const todEl = $('tod-indicator');
    if (!todEl) return;

    const cycle = game.turnCount % 10;
    let tod = 'day';
    let label = 'Dia';

    if (cycle === 0 || cycle === 9) { tod = 'deepnight'; label = 'Noite Profunda'; }
    else if (cycle >= 6 && cycle <= 8) { tod = 'night'; label = 'Noite'; }
    else if (cycle === 5) { tod = 'dusk'; label = 'Crepúsculo'; }
    else if (cycle === 1) { tod = 'dawn'; label = 'Alvorada'; }
    else { tod = 'day'; label = 'Dia'; }

    todEl.dataset.tod = tod;
    const labelEl = todEl.querySelector('.tod-label');
    if (labelEl) labelEl.textContent = label;
}

// Alterna visibilidade do log de combate
function toggleCombatLog() {
    const log = $('combat-log-container');
    if (!log) return;
    log.classList.toggle('collapsed');

    // Persiste preferência
    localStorage.setItem('ht_log_collapsed', log.classList.contains('collapsed'));
}

// Inicializa estado do log (no mobile começa recolhida para não
// roubar tela do mapa — a preferência salva do jogador prevalece)
function initCombatLog() {
    const log = $('combat-log-container');
    if (!log) return;
    const saved = localStorage.getItem('ht_log_collapsed');
    if (saved === 'true') {
        log.classList.add('collapsed');
    } else if (saved === null && window.innerWidth <= 760) {
        log.classList.add('collapsed'); // padrão mobile: só a fita do cabeçalho
    }
}

// Configura listeners do log
function setupLogListeners() {
    const toggleBtn = $('btn-toggle-log');
    const fullLogBtn = $('btn-full-log');

    if (toggleBtn) {
        toggleBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleCombatLog();
        });
    }

    if (fullLogBtn) {
        fullLogBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openFullLogModal();
        });
    }
}

// Abre modal de histórico completo
function openFullLogModal() {
    const modal = $('full-log-modal');
    const content = $('full-log-content');
    if (!modal || !content) return;

    content.innerHTML = '';
    if (window.fullCombatHistory && window.fullCombatHistory.length > 0) {
        window.fullCombatHistory.forEach(entry => {
            const div = document.createElement('div');
            div.className = 'log-entry';
            div.style.borderLeftColor = entry.color;
            div.innerHTML = replaceEffectIcons(entry.text, entry.color);
            content.appendChild(div);
        });
    } else {
        content.innerHTML = '<div style="color:#666; font-style:italic; text-align:center; padding:20px;">Nenhum registro ainda.</div>';
    }
    modal.classList.remove('hidden');
}

// ==========================================
// LAYOUT RESPONSIVO DA BATALHA (retrato/mobile)
// - Move Pronto/Domar/Cancelar entre o painel lateral (desktop e
//   paisagem) e o grupo à direita da barra inferior (retrato).
// - Alça de recolher/expandir do painel contextual de criatura.
// Os IDs são preservados, então os listeners acompanham os elementos.
// Espelha o CSS: @media (orientation: portrait) and (max-width: 920px)
// ==========================================
const BATTLE_PORTRAIT_MQ = window.matchMedia('(orientation: portrait) and (max-width: 920px)');

// Altura REAL da barra de ações -> variável CSS usada pelo painel
// contextual (bottom). Medir (e não chutar 68px) mantém o painel e a
// faixa recolhida acima dos botões mesmo com fonte escalada no sistema.
function updateActionBarHeightVar() {
    const abar = $('action-bar');
    if (!abar) return;
    const h = Math.round(abar.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--battle-ab-h', h + 'px');
}

function applyBattleLayoutMode() {
    const endBtn = $('btn-end-turn');
    const tameBtn = $('btn-tame');
    const cancelBtn = $('btn-cancel-action');
    const abGroup = $('ab-end-group');
    const sideActions = document.querySelector('#side-panel .side-actions-section');
    if (!endBtn || !abGroup || !sideActions) return;

    if (BATTLE_PORTRAIT_MQ.matches) {
        // Retrato: Domar · Cancelar Ação na barra; PRONTO vira FAB fixo em #ui-layer
        if (tameBtn) abGroup.appendChild(tameBtn);
        if (cancelBtn) abGroup.appendChild(cancelBtn);
        const uiLayer = $('ui-layer') || document.body;
        if (endBtn.parentElement !== uiLayer) uiLayer.appendChild(endBtn);
    } else {
        // Desktop/paisagem: ordem original do painel lateral
        if (tameBtn) sideActions.appendChild(tameBtn);
        sideActions.appendChild(endBtn);
        if (cancelBtn) sideActions.appendChild(cancelBtn);
    }
    updateActionBarHeightVar();
}

function initBattleResponsiveLayout() {
    applyBattleLayoutMode();

    const relayout = () => applyBattleLayoutMode();
    if (BATTLE_PORTRAIT_MQ.addEventListener) BATTLE_PORTRAIT_MQ.addEventListener('change', relayout);
    else if (BATTLE_PORTRAIT_MQ.addListener) BATTLE_PORTRAIT_MQ.addListener(relayout); // Safari antigo
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', relayout);
    // Reapós a estabilização do layout/fontes (a altura da barra pode mudar)
    window.addEventListener('load', updateActionBarHeightVar);
    setTimeout(updateActionBarHeightVar, 400);

    // Alça de recolher/expandir do painel contextual (retrato)
    const panel = $('side-panel');
    const toggle = $('side-panel-toggle');
    if (panel && toggle) {
        toggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const minimized = panel.classList.toggle('minimized');
            toggle.setAttribute('aria-expanded', String(!minimized));
            try { localStorage.setItem('ht_sidepanel_collapsed', minimized ? '1' : '0'); } catch (err) { /* storage opcional */ }
        });
        // Preferência persistida do jogador
        try {
            if (localStorage.getItem('ht_sidepanel_collapsed') === '1') {
                panel.classList.add('minimized');
                toggle.setAttribute('aria-expanded', 'false');
            }
        } catch (err) { /* storage opcional */ }
    }
}

// ==========================================
// MENU DE PAUSA — status da campanha e conexões
// ==========================================

// Info do objetivo atual (título curto + descrição + progresso)
function objectiveInfo() {
    if (!game) return null;
    if (game.currentObjective === 'SURVIVE') {
        return { title: 'Sobreviver', desc: 'Sobreviva ao ataque inimigo contínuo!', progress: `Turnos restantes: ${Math.max(0, 11 - game.turnCount)}` };
    }
    if (game.currentObjective === 'DOMINATE') {
        let totalV = 0, playerV = 0;
        game.map.forEach(h => { if (h.terrain && h.terrain.id === 'VILLAGE') { totalV++; if (h.owner === 1) playerV++; } });
        return { title: 'Dominar Vilas', desc: 'Capture todas as vilas do mapa!', progress: `Vilas capturadas: ${playerV} / ${totalV}` };
    }
    if (game.currentObjective === 'BOSS') {
        const boss = game.units.find(u => u.isObjectiveTarget);
        return { title: 'Ameaça Suprema', desc: 'Elimine ou capture a Ameaça Suprema!', progress: boss ? `Alvo: ${boss.name} (HP: ${boss.hp}/${boss.maxHp})` : 'Alvo abatido!' };
    }
    const enemyLeader = game.units.find(u => u.faction === 2 && u.isLeader);
    return { title: 'Derrotar o Líder', desc: 'Derrote o líder adversário para vencer a fase!', progress: enemyLeader ? `Alvo: ${enemyLeader.name} (HP: ${enemyLeader.hp}/${enemyLeader.maxHp})` : 'Avançar!' };
}

// Rótulo da fase do dia para um turno qualquer (mesmo ciclo do HUD)
function todLabelForCycle(turnCount) {
    const cycle = (turnCount || 0) % 10;
    if (cycle === 0 || cycle === 9) return 'Noite Profunda';
    if (cycle >= 6) return 'Noite';
    if (cycle === 5) return 'Crepúsculo';
    if (cycle === 1) return 'Alvorada';
    return 'Dia';
}

// Preenche o cabeçalho de situação do menu de pausa
function updatePauseStatus() {
    if (!game) return;
    const stageEl = $('pause-stage');
    if (stageEl) {
        if (game.isDuel) {
            stageEl.textContent = 'Duelo Tático';
        } else {
            const act = game.currentLevel || 1;
            const node = (typeof game.currentFloor === 'number' ? game.currentFloor : 0) + 1;
            stageEl.textContent = `Ato ${toRoman(act)} · Nó ${node}`;
        }
    }
    const turnEl = $('pause-turn');
    if (turnEl) turnEl.textContent = `Turno ${game.turnCount || 1}`;
    const dayEl = $('pause-day');
    if (dayEl) dayEl.textContent = todLabelForCycle(game.turnCount);

    const regChip = $('pause-region-chip');
    const regEl = $('pause-region');
    const reg = (typeof CONTINENT_REGIONS !== 'undefined' && game.currentRegionId && CONTINENT_REGIONS[game.currentRegionId]) ? CONTINENT_REGIONS[game.currentRegionId].name : '';
    if (regChip && regEl) {
        regChip.style.display = reg ? 'inline-flex' : 'none';
        regEl.textContent = reg;
    }

    const info = objectiveInfo();
    const objEl = $('pause-objective');
    if (objEl && info) objEl.textContent = info.title;
    const detEl = $('pause-objective-detail');
    if (detEl && info) detEl.innerHTML = `<b style="color:var(--gold-light);">${info.title}:</b> ${info.desc}<br><span style="color:#ffd98a;">${info.progress}</span>`;
}

// Abre o menu de pausa sempre com estado limpo e status fresco
function showPauseMenu() {
    const qb = $('pause-quit-confirm');
    if (qb) qb.classList.add('hidden');
    const det = $('pause-objective-detail');
    if (det) det.classList.add('hidden');
    const objBtn = $('btn-check-objective');
    if (objBtn) objBtn.classList.remove('active');
    updatePauseStatus();
    show('pause-menu');
}

function hidePauseMenu() {
    hide('pause-menu');
}

function openGrimoire() {
    const leader = game && game.units.find(u => u.isLeader && u.faction === 1);
    $('grimoire-subtitle').innerText = leader ? `${leader.emoji} ${leader.name} — Nível ${leader.level}` : 'Grimório';
    const manaDiv = $('grimoire-mana-display'); manaDiv.innerHTML = '';

    if (game) {
        let income = computeManaIncome();
        Object.entries(game.manaPool).forEach(([tag, total]) => {
            if (total <= 0) return;
            const mt = MANA_TYPES[tag]; if (!mt) return;
            const spent = game.spentMana[tag] || 0;
            const inc = income[tag] ? ` (+${income[tag]}/t)` : '';
            const el = document.createElement('span');
            el.style.cssText = `background:${mt.col}22;border:1px solid ${mt.col}66;border-radius:4px;padding:3px 8px;font-size:12px;color:${mt.col};`;
            el.innerText = `${mt.icon} ${mt.name}: ${Math.floor(total - spent)}/${Math.floor(total)}${inc}`;
            manaDiv.appendChild(el);
        });
    }

    const grid = $('grimoire-grid');
    grid.innerHTML = '';
    const grimTags = leader ? (leader.grimTags || []) : [];
    const known = leader ? (leader.knownSpells || []) : [];

    for (let lvl = 1; lvl <= 5; lvl++) {
        const spellsOfLevel = SPELLS.filter(s => { return s.tags.some(t => grimTags.includes(t)); }).filter(s => s.level === lvl);
        if (!spellsOfLevel.length) continue;
        const hdr = document.createElement('div');
        hdr.style.cssText = `grid-column:1/-1;font-family:Cinzel,serif;font-size:12px;color:var(--gold);border-bottom:1px solid var(--gold-dark);padding-bottom:4px;margin-top:8px;`;
        hdr.innerText = `── Nível ${lvl} ──`;
        grid.appendChild(hdr);
        spellsOfLevel.forEach(spell => {
            const isKnown = known.includes(spell.id); const mt = MANA_TYPES[Object.keys(spell.cost)[0]]; const borderCol = mt ? mt.col : '#888';
            const card = document.createElement('div'); card.className = `grimoire-card ${isKnown ? 'known' : ''}`; card.style.borderColor = isKnown ? borderCol : borderCol + '44'; card.style.opacity = isKnown ? '1' : '0.5';
            let costHtml = Object.entries(spell.cost).map(([tag, amt]) => {
                const mtt = MANA_TYPES[tag]; if (!mtt) return '';
                return `<span style="color:${mtt.col};font-size:10px;display:inline-flex;align-items:center;gap:1px;">${svgIcon(TAG_ICONS[tag], 9)}×${amt}</span>`;
            }).join(' ');
            card.innerHTML = `<span class="grimoire-level-badge" style="background:${borderCol}22;color:${borderCol};border-color:${borderCol}88;">Nível ${spell.level}</span>
                <div style="margin:6px 0;">${spellIconHtml(spell, 30)}</div>
                <div style="font-family:Cinzel,serif;font-size:13px;color:${isKnown ? 'var(--gold-light)' : '#888'};margin-bottom:6px;">${spell.name}</div>
                <div style="font-size:11px;color:#aaa;line-height:1.4;margin-bottom:8px;">${spell.desc}</div>
                <div style="display:flex;gap:4px;justify-content:center;flex-wrap:wrap;">${costHtml}</div>
                ${isKnown ? '<div style="font-size:9px;color:var(--success);margin-top:6px;">✔ Aprendida</div>' : '<div style="font-size:9px;color:#555;margin-top:6px;">Não aprendida ainda</div>'}`;
            grid.appendChild(card);
        });
    }
    hide('pause-menu'); show('grimoire-screen');
}

async function showSpellLearnModal(leader, level) {
    const grimTags = leader.grimTags || [];
    const alreadyKnown = leader.knownSpells || [];
    let candidates = SPELLS.filter(s => {
        if (s.level !== level) return false;
        if (alreadyKnown.includes(s.id)) return false;
        return s.tags.some(t => grimTags.includes(t));
    });
    if (!candidates.length) { candidates = SPELLS.filter(s => s.level === level && !alreadyKnown.includes(s.id)); }
    if (!candidates.length) return;
    candidates = candidates.sort(() => Math.random() - 0.5).slice(0, 3);
    return new Promise(resolve => {
        $('slm-subtitle').innerText = `${leader.emoji} ${leader.name} atingiu Nível ${level}! Grimório disponível:`;
        const container = $('slm-options');
        container.innerHTML = '';
        candidates.forEach(spell => {
            let costHtml = Object.entries(spell.cost).map(([tag, amt]) => {
                const mt = MANA_TYPES[tag]; if (!mt) return '';
                return `<span class="mana-pip available" style="background:${mt.col}44;color:${mt.col};border-color:${mt.col}88;width:auto;padding:0 5px;display:inline-flex;align-items:center;gap:2px;">${svgIcon(TAG_ICONS[tag], 9)} ×${amt}</span>`;
            }).join('');
            const card = document.createElement('div');
            card.className = 'spell-option-card';
            card.style.borderColor = Object.keys(spell.cost).map(t => MANA_TYPES[t]?.col || '#888')[0] || '#888';
            card.innerHTML = `<span class="spell-option-icon">${spellIconHtml(spell, 26)}</span>
                <div class="spell-option-name" style="color:var(--gold-light);">${spell.name}</div>
                <div class="spell-option-desc">${spell.desc}</div>
                <div class="spell-option-cost">${costHtml}</div>`;
            card.addEventListener('click', () => {
                leader.knownSpells.push(spell.id);
                addLog(`✨ ${leader.name} aprendeu ${spell.name}!`, '#c9a227');
                hide('spell-learn-modal');
                renderSpellBar();
                resolve(spell.id);
            });
            container.appendChild(card);
        });
        $('btn-slm-skip').onclick = () => { hide('spell-learn-modal'); resolve(null); };
        show('spell-learn-modal');
    });
}

// ==========================================
// EDITOR DE UNIDADES — edita stats/sprite de feras e líderes
// Mudanças salvas em localStorage (ht_unit_overrides) e aplicadas no load
// ==========================================
window.UnitEditor = (function () {
    const LS_KEY = 'ht_unit_overrides';

    function getOverrides() {
        try { return JSON.parse(localStorage.getItem(LS_KEY)) || { beasts: {}, leaders: {} }; }
        catch (e) { return { beasts: {}, leaders: {} }; }
    }
    function saveOverrides(o) {
        localStorage.setItem(LS_KEY, JSON.stringify(o));
    }

    // aplica overrides nos objetos vivos (BEASTS/LEADERS) — chamado no boot
    function applyOverrides() {
        const o = getOverrides();
        Object.keys(o.beasts || {}).forEach(key => {
            const parts = key.split(':');
            const cat = parts[0], idx = +parts[1];
            if (typeof BEASTS !== 'undefined' && BEASTS[cat] && BEASTS[cat][idx]) {
                Object.assign(BEASTS[cat][idx], o.beasts[key]);
            }
        });
        Object.keys(o.leaders || {}).forEach(idx => {
            if (typeof LEADERS !== 'undefined' && LEADERS[+idx]) {
                Object.assign(LEADERS[+idx], o.leaders[idx]);
            }
        });
    }

    // coleta todas as unidades (beasts + leaders) numa lista flat
    function collectAll() {
        const list = [];
        if (typeof BEASTS !== 'undefined') {
            Object.keys(BEASTS).forEach(cat => {
                BEASTS[cat].forEach((b, i) => {
                    list.push({ type: 'beast', cat, idx: i, data: b, key: cat + ':' + i });
                });
            });
        }
        if (typeof LEADERS !== 'undefined') {
            LEADERS.forEach((l, i) => {
                list.push({ type: 'leader', cat: null, idx: i, data: l, key: String(i) });
            });
        }
        return list;
    }

    let selected = null;

    function open() {
        hide('pause-menu');
        show('unit-editor-screen');
        buildList();
    }

    function buildList(filter) {
        const listEl = document.getElementById('ue-list');
        if (!listEl) return;
        listEl.innerHTML = '';
        const all = collectAll();
        const f = (filter || '').toLowerCase();
        all.forEach(u => {
            if (f && !u.data.name.toLowerCase().includes(f)) return;
            const btn = document.createElement('button');
            btn.className = 'ue-list-item' + (selected === u.key ? ' ue-active' : '');
            // se tem sprite, mostra <img> com FALLBACK: se a img falhar,
            // esconde ela e mostra o emoji (span .ue-fb) em vez de nada
            const icon = u.data.sprite
                ? '<span style="width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">'
                    + '<img src="' + u.data.sprite + '" style="width:28px;height:28px;object-fit:contain;filter:' + (u.data.filter || 'none') + ';" onerror="this.style.display=\'none\';this.parentNode.querySelector(\'.ue-fb\').style.display=\'block\'">'
                    + '<span class="ue-fb" style="font-size:22px;display:none;">' + (u.data.e || '?') + '</span>'
                + '</span>'
                : '<span style="font-size:22px;width:28px;text-align:center;flex-shrink:0;">' + (u.data.e || '?') + '</span>';
            btn.innerHTML = icon + '<span class="ue-list-name">' + u.data.name + '</span><span class="ue-list-type">' + (u.type === 'leader' ? 'Líder' : 'Fera') + '</span>';
            btn.onclick = () => { selected = u.key; buildList(); buildForm(u); };
            listEl.appendChild(btn);
        });
    }

    function ueField(label, type, value, id) {
        return '<div><label style="font-size:9px;color:#a89c7e;display:block;margin-bottom:2px;">' + label + '</label>' +
            '<input type="' + type + '" data-ue-field="' + id + '" value="' + String(value ?? '').replace(/"/g, '"') + '" ' +
            'style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(201,162,39,.3);border-radius:4px;color:#e8dcc0;font-size:12px;padding:5px;"></div>';
    }

    function buildForm(u) {
        const form = document.getElementById('ue-form');
        if (!form || !u) return;
        const d = u.data;
        const ov = getOverrides();
        const isModified = u.type === 'beast' ? !!((ov.beasts || {})[u.key]) : !!((ov.leaders || {})[u.idx]);

        const tagCheckboxes = Object.keys(typeof TAGS !== 'undefined' ? TAGS : {}).map(t =>
            '<label style="display:inline-flex;align-items:center;gap:3px;margin:2px;font-size:10px;color:' + (TAGS[t].col || '#888') + ';">' +
            '<input type="checkbox" data-ue-tags="' + t + '" ' + ((d.tags || []).includes(t) ? 'checked' : '') + '>' + (TAGS[t].name || t) + '</label>'
        ).join('');

        const abilityCheckboxes = Object.keys(typeof ABILITY_DESCRIPTIONS !== 'undefined' ? ABILITY_DESCRIPTIONS : {}).map(a =>
            '<label style="display:inline-flex;align-items:center;gap:3px;margin:2px;font-size:10px;color:#c4bda8;">' +
            '<input type="checkbox" data-ue-ab="' + a + '" ' + ((d.abilities || []).includes(a) ? 'checked' : '') + '>' + a + '</label>'
        ).join('');

        form.innerHTML =
            '<div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">' +
            (d.sprite
                ? '<span style="width:56px;height:56px;display:inline-flex;align-items:center;justify-content:center;">'
                    + '<img src="' + d.sprite + '" style="width:56px;height:56px;object-fit:contain;filter:' + (d.filter || 'none') + ';border:1px solid rgba(201,162,39,.4);border-radius:6px;padding:4px;" onerror="this.style.display=\'none\';this.parentNode.querySelector(\'.ue-fb\').style.display=\'block\'">'
                    + '<span class="ue-fb" style="font-size:42px;display:none;">' + (d.e || '?') + '</span>'
                + '</span>'
                : '<span style="font-size:42px;">' + (d.e || '?') + '</span>') +
            '<div><div style="font-family:Cinzel,serif;font-size:16px;color:var(--gold-light);">' + d.name + '</div>' +
            '<div style="font-size:10px;color:' + (isModified ? '#e74c3c' : '#a89c7e') + ';">' + (isModified ? 'MODIFICADO' : 'Original') + ' · ' + (u.type === 'leader' ? 'Líder' : 'Fera (' + u.cat + ')') + '</div></div></div>' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;">' +
            ueField('Nome', 'text', d.name, 'ue-f-name') +
            ueField('Emoji (ícone)', 'text', d.e || '', 'ue-f-e') +
            ueField('Sprite (caminho)', 'text', d.sprite || '', 'ue-f-sprite') +
            ueField('HP', 'number', d.hp || d.maxHp || 0, 'ue-f-hp') +
            ueField('ATK', 'number', d.atk || 0, 'ue-f-atk') +
            ueField('MP', 'number', d.mp || d.maxMp || 0, 'ue-f-mp') +
            ueField('Alcance', 'number', d.range || 1, 'ue-f-range') +
            ueField('Filtro CSS', 'text', d.filter || 'none', 'ue-f-filter') +
            ueField('Nível mínimo', 'number', d.minLevel || 1, 'ue-f-minlevel') +
            '</div>' +
            // COMPORTAMENTO: dropdown com os 5 perfis
            '<div style="margin-top:10px;"><div style="font-size:10px;color:#a89c7e;margin-bottom:4px;">Comportamento Selvagem:</div>' +
            '<select data-ue-field="behavior" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(201,162,39,.3);border-radius:4px;color:#e8dcc0;font-size:12px;padding:5px;">' +
            Object.keys(BEHAVIORS || {}).map(k =>
                '<option value="' + k + '"' + ((d.behavior || 'default') === k ? ' selected' : '') + '>' +
                BEHAVIORS[k].name + '</option>'
            ).join('') +
            '</select>' +
            '<div id="ue-bhv-desc" style="font-size:9px;color:#a89c7e;margin-top:3px;">' +
            ((BEHAVIORS && BEHAVIORS[d.behavior || 'default']) ? BEHAVIORS[d.behavior || 'default'].desc : '') +
            '</div></div>' +
            '<div style="margin-top:10px;"><div style="font-size:10px;color:#a89c7e;margin-bottom:4px;">Tags (geram mana):</div>' +
            '<div style="max-height:60px;overflow-y:auto;border:1px solid rgba(201,162,39,.2);border-radius:4px;padding:4px;">' + tagCheckboxes + '</div></div>' +
            '<div style="margin-top:8px;"><div style="font-size:10px;color:#a89c7e;margin-bottom:4px;">Habilidades:</div>' +
            '<div style="max-height:60px;overflow-y:auto;border:1px solid rgba(201,162,39,.2);border-radius:4px;padding:4px;">' + abilityCheckboxes + '</div></div>' +
            '<div style="margin-top:10px;"><div style="font-size:10px;color:#a89c7e;margin-bottom:4px;">Descrição:</div>' +
            '<textarea data-ue-field="desc" rows="2" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(201,162,39,.3);border-radius:4px;color:#e8dcc0;font-size:11px;padding:6px;font-family:sans-serif;">' + (d.desc || '') + '</textarea></div>' +
            '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">' +
            '<button id="btn-ue-save" class="mm-btn mm-btn-primary" style="flex:1;">Salvar Alterações</button>' +
            '<button id="btn-ue-revert" class="mm-btn" style="border-color:#e74c3c;color:#ff8f8f;flex:0 0 auto;">Reverter</button></div>';

        document.getElementById('btn-ue-save')?.addEventListener('click', () => save(u));
        document.getElementById('btn-ue-revert')?.addEventListener('click', () => revert(u));
    }

    function save(u) {
        const form = document.getElementById('ue-form');
        const get = function (id) { const el = form.querySelector('[data-ue-field="' + id + '"]'); return el ? el.value : ''; };
        const getNum = function (id) { return parseInt(get(id)) || 0; };
        const tags = Array.from(form.querySelectorAll('[data-ue-tags]:checked')).map(function (el) { return el.dataset.ueTags; });
        const abilities = Array.from(form.querySelectorAll('[data-ue-ab]:checked')).map(function (el) { return el.dataset.ueAb; });

        const patch = {
            name: get('ue-f-name') || u.data.name,
            e: get('ue-f-e') || u.data.e,
            sprite: get('ue-f-sprite') || undefined,
            hp: getNum('ue-f-hp'),
            atk: getNum('ue-f-atk'),
            mp: getNum('ue-f-mp'),
            range: getNum('ue-f-range') || 1,
            filter: get('ue-f-filter') || 'none',
            minLevel: getNum('ue-f-minlevel') || 1,
            behavior: (form.querySelector('[data-ue-field="behavior"]') || {}).value || 'default',
            tags: tags, abilities: abilities,
            desc: (form.querySelector('[data-ue-field="desc"]') || {}).value || u.data.desc
        };
        if (u.data.maxHp) patch.maxHp = patch.hp;
        if (u.data.maxMp) patch.maxMp = patch.mp;
        if (!patch.sprite) delete patch.sprite;

        const ov = getOverrides();
        if (u.type === 'beast') {
            if (!ov.beasts) ov.beasts = {};
            ov.beasts[u.key] = patch;
            Object.assign(u.data, patch);
        } else {
            if (!ov.leaders) ov.leaders = {};
            ov.leaders[u.idx] = patch;
            Object.assign(u.data, patch);
        }
        saveOverrides(ov);
        const st = document.getElementById('ue-status');
        if (st) { st.textContent = '"' + patch.name + '" salvo!'; st.style.color = '#2ecc71'; setTimeout(function () { st.textContent = ''; }, 2000); }
        buildList();
        buildForm(u);
    }

    function revert(u) {
        if (!confirm('Reverter esta unidade ao original?')) return;
        const ov = getOverrides();
        if (u.type === 'beast') delete (ov.beasts || {})[u.key];
        else delete (ov.leaders || {})[u.idx];
        saveOverrides(ov);
        location.reload();
    }

    function exportJSON() {
        const ov = getOverrides();
        const blob = new Blob([JSON.stringify(ov, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'hextactics_unit_overrides.json';
        a.click();
    }

    function importJSON() {
        const inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.json';
        inp.onchange = function () {
            const file = inp.files[0];
            if (!file) return;
            const rd = new FileReader();
            rd.onload = function () {
                try {
                    const data = JSON.parse(rd.result);
                    if (data.beasts || data.leaders) {
                        saveOverrides(data);
                        location.reload();
                    } else alert('Arquivo invalido');
                } catch (e) { alert('JSON invalido'); }
            };
            rd.readAsText(file);
        };
        inp.click();
    }

    function resetAll() {
        if (!confirm('Resetar TODAS as modificacoes de unidades?')) return;
        localStorage.removeItem(LS_KEY);
        location.reload();
    }

    return { open: open, applyOverrides: applyOverrides, exportJSON: exportJSON, importJSON: importJSON, resetAll: resetAll };
})();

// aplica overrides no boot (antes de qualquer batalha)
if (typeof BEASTS !== 'undefined' && typeof LEADERS !== 'undefined') {
    UnitEditor.applyOverrides();
}

// ==========================================
// HELPER: SP (Spell Power) — valores de cura/dano editáveis.
// Cada magia com dano/cura numérico usa SP(id, default) em vez de
// hardcode. O editor de magias sobrescreve via localStorage.
// ==========================================
window._spellPowers = null;
function _loadSpellPowers() {
    if (window._spellPowers) return window._spellPowers;
    try { window._spellPowers = JSON.parse(localStorage.getItem('ht_spell_powers')) || {}; }
    catch (e) { window._spellPowers = {}; }
    return window._spellPowers;
}
window.SP = function (spellId, defaultVal) {
    const p = _loadSpellPowers();
    if (p[spellId] !== undefined && p[spellId] !== null) return p[spellId];
    return defaultVal;
};
window.saveSpellPower = function (spellId, val) {
    const p = _loadSpellPowers();
    if (val === null || val === undefined) delete p[spellId];
    else p[spellId] = val;
    localStorage.setItem('ht_spell_powers', JSON.stringify(p));
};

// ==========================================
// EDITOR DE MAGIAS — edita dano/cura, alcance, custo, nome
// ==========================================
window.SpellEditor = (function () {
    let selected = null;

    function open() {
        hide('editor-hub');
        show('spell-editor-screen');
        buildList();
    }

    // potência padrão de cada magia (para exibir no editor)
    function defaultPower(spell) {
        const DP = {
            sl_ember: 10, sl_heal: 20, sl_tidal: 3, sl_venom_spit: 0, sl_gust: 2,
            sl_sand_throw: 3, sl_ice_shard: 6, sl_dark_touch: 6, sl_guiding_light: 10,
            sl_savage_cry: 5, sl_arcane_dart: 12, sl_tornado: 15, sl_thorn_armor: 30,
            sl_assassinate: 25, sl_quicksand: 10, sl_fireball: 25, sl_regen: 15,
            sl_freeze: 5, sl_shadow_step: 0, sl_primal_rage: 10, sl_light_beam: 15,
            sl_sandstorm: 12, sl_inferno: 20, sl_nature_shield: 30, sl_blizzard: 18,
            sl_void_drain: 12, sl_stone_rain: 15, sl_mass_venom: 10, sl_storm_wing: 20,
            sl_meteor: 25, sl_resurrection: 30, sl_mind_control: 20, sl_tidal_wave: 30,
            sl_apocalypse: 35, sl_phoenix_rebirth: 40, sl_world_freeze: 50, sl_soul_harvest: 25,
            sl_mordida_vamp: 20, sl_bencao_paladina: 15, sl_bombardeio: 25, sl_tiro_preciso: 30,
            sl_bola_fogo: 25, sl_grito_orc: 10, sl_erguer_esq: 20, sl_explosao_arcana: 35,
            sl_execucao: 30, sl_evocar_dragao: 20, sl_evocar_lobo: 15, sl_evocar_golem: 25,
            sl_cancao_sereia: 20, sl_turno_extra: 0, sl_caldeirao: 30, sl_barreira_gelo: 25,
            sl_vendaval: 20, sl_furia_tempestade: 25
        };
        return DP[spell.id] !== undefined ? DP[spell.id] : null;
    }

    function buildList() {
        const listEl = document.getElementById('se-list');
        if (!listEl) return;
        listEl.innerHTML = '';
        SPELLS.forEach(sp => {
            const btn = document.createElement('button');
            btn.className = 'ue-list-item' + (selected === sp.id ? ' ue-active' : '');
            const pw = window.SP(sp.id, defaultPower(sp));
            const pwLabel = pw !== null ? ` [${pw}]` : '';
            btn.innerHTML = `${spellIconHtml(sp, 24)}<span class="ue-list-name">${sp.name}${pwLabel}</span><span class="ue-list-type">Nv${sp.level}</span>`;
            btn.onclick = () => { selected = sp.id; buildList(); buildForm(sp); };
            listEl.appendChild(btn);
        });
    }

    function buildForm(sp) {
        const form = document.getElementById('se-form');
        if (!form || !sp) return;
        const pw = window.SP(sp.id, defaultPower(sp));
        const hasPower = pw !== null;
        const cost = Object.entries(sp.cost || {}).map(([tag, amt]) => `${tag}:${amt}`).join(', ');

        const costFields = Object.keys(MANA_TYPES || {}).map(tag => {
            const current = (sp.cost || {})[tag] || 0;
            return `<div><label style="font-size:9px;color:${MANA_TYPES[tag].col};display:block;margin-bottom:2px;">${MANA_TYPES[tag].name}</label>` +
                `<input type="number" data-se-cost="${tag}" value="${current}" min="0" max="10" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(155,89,182,.3);border-radius:4px;color:#e8dcc0;font-size:12px;padding:5px;"></div>`;
        }).join('');

        form.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
                ${spellIconHtml(sp, 48)}
                <div>
                    <div style="font-family:Cinzel,serif;font-size:16px;color:#c49ae8;">${sp.name}</div>
                    <div style="font-size:10px;color:#a89c7e;">Nível ${sp.level} · ${sp.type === 'atk' ? 'Ataque' : 'Suporte'}${hasPower ? ' · Power: ' + pw : ''}</div>
                </div>
            </div>
            <p style="font-size:11px;color:#c4bda8;margin:0 0 12px;font-family:sans-serif;">${sp.desc}</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;">
                <div><label style="font-size:9px;color:#a89c7e;display:block;margin-bottom:2px;">Nome</label>
                    <input type="text" data-se-field="name" value="${sp.name}" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(155,89,182,.3);border-radius:4px;color:#e8dcc0;font-size:12px;padding:5px;"></div>
                ${hasPower ? `<div><label style="font-size:9px;color:#e8c84a;display:block;margin-bottom:2px;">Power (dano/cura)</label>
                    <input type="number" data-se-field="power" value="${pw}" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(232,200,74,.4);border-radius:4px;color:#f5e6a0;font-size:14px;padding:5px;font-weight:bold;"></div>` : ''}
                <div><label style="font-size:9px;color:#a89c7e;display:block;margin-bottom:2px;">Alcance</label>
                    <input type="number" data-se-field="range" value="${sp.range || 1}" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(155,89,182,.3);border-radius:4px;color:#e8dcc0;font-size:12px;padding:5px;"></div>
                <div><label style="font-size:9px;color:#a89c7e;display:block;margin-bottom:2px;">Nível da magia</label>
                    <input type="number" data-se-field="level" value="${sp.level || 1}" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(155,89,182,.3);border-radius:4px;color:#e8dcc0;font-size:12px;padding:5px;"></div>
            </div>
            <div style="margin-top:10px;">
                <div style="font-size:10px;color:#a89c7e;margin-bottom:4px;">Custo de mana:</div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(80px,1fr));gap:6px;">${costFields}</div>
            </div>
            <div style="margin-top:10px;">
                <div style="font-size:10px;color:#a89c7e;margin-bottom:4px;">Descrição:</div>
                <textarea data-se-field="desc" rows="2" style="width:100%;box-sizing:border-box;background:rgba(0,0,0,.5);border:1px solid rgba(155,89,182,.3);border-radius:4px;color:#e8dcc0;font-size:11px;padding:6px;font-family:sans-serif;">${sp.desc}</textarea>
            </div>
            <div style="display:flex;gap:8px;margin-top:14px;">
                <button id="btn-se-save" class="mm-btn mm-btn-primary" style="flex:1;">Salvar</button>
                <button id="btn-se-revert" class="mm-btn" style="border-color:#e74c3c;color:#ff8f8f;flex:0 0 auto;">Reverter</button>
            </div>
        `;

        document.getElementById('btn-se-save')?.addEventListener('click', () => save(sp));
        document.getElementById('btn-se-revert')?.addEventListener('click', () => revert(sp));
    }

    function save(sp) {
        const form = document.getElementById('se-form');
        const get = (id) => { const el = form.querySelector(`[data-se-field="${id}"]`); return el ? el.value : ''; };
        const getNum = (id) => parseInt(get(id)) || 0;

        // power
        const pwEl = form.querySelector('[data-se-field="power"]');
        if (pwEl) window.saveSpellPower(sp.id, parseInt(pwEl.value) || 0);

        // custo de mana
        const costs = {};
        form.querySelectorAll('[data-se-cost]').forEach(el => {
            const v = parseInt(el.value) || 0;
            if (v > 0) costs[el.dataset.seCost] = v;
        });
        sp.cost = costs;

        // outros campos (aplicados ao vivo)
        sp.name = get('name') || sp.name;
        sp.range = getNum('range') || 1;
        sp.level = getNum('level') || 1;
        sp.desc = form.querySelector('[data-se-field="desc"]')?.value || sp.desc;

        // salva metadados no override de unidades? Não — magias têm seu próprio store
        // power já foi salvo. Custos são runtime-only (não persistem entre reloads
        // ainda — TODO: persistir no ht_spell_powers também)
        const st = document.getElementById('se-status');
        if (st) { st.textContent = `"${sp.name}" salva!`; st.style.color = '#2ecc71'; setTimeout(() => st.textContent = '', 2000); }
        buildList();
        buildForm(sp);
    }

    function revert(sp) {
        if (!confirm('Reverter o Power desta magia ao padrão?')) return;
        window.saveSpellPower(sp.id, null);
        location.reload();
    }

    return { open };
})();

// ==========================================
// helper: HTML do ícone de um item (usa sprite PNG, fallback para scroll)
function itemIconHtml(itemId, size) {
    const def = typeof ITEMS !== 'undefined' ? ITEMS[itemId] : null;
    if (!def) return `<span style="font-size:${size || 20}px;">?</span>`;
    const s = size || 24;
    if (def.sprite) {
        return `<img src="${def.sprite}" alt="${def.name}" style="width:${s}px;height:${s}px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5));">`;
    }
    if (def.icon) return `<span style="font-size:${s}px;">${def.icon}</span>`;
    // fallback: usa o scroll.png (ícone antigo do pergaminho)
    return `<img src="img/sprites/itens/scroll.png" alt="${def.name}" style="width:${s}px;height:${s}px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5));">`;
}

// 3. UNIDADES E INTERFACE DO JOGO
// ==========================================
// BIBLIOTECA DE ÍCONES — manas, habilidades e status (SVG linha 24x24).
// Herdam a cor do chip via currentColor; pontos de detalhe usam fill.
// ==========================================
window.TAG_ICONS = {
    FIRE: '<path d="M12 3c2 3 6 5 6 10a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 3 3 3 0-3-1-4 0-6Z"/>',
    SILVESTRE: '<path d="M5 19C5 9 12 5 20 4c0 8-4 15-15 15Z"/><path d="M5 19c4-6 8-9 12-11"/>',
    ABYSSAL: '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10Z"/>',
    ROCK: '<path d="M3 19 9 7l3.5 6L15.5 8 21 19H3Z"/>',
    SAND: '<path d="M3 8h13a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/>',
    ICE: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
    UMBRAL: '<path d="M15 3a9 9 0 1 0 6 15 7.5 7.5 0 0 1-6-15Z"/>',
    CELESTIAL: '<path d="M12 3c.6 4 2 5.6 6 6.5-4 1-5.4 2.5-6 6.5-.6-4-2-5.5-6-6.5 4-.9 5.4-2.5 6-6.5Z"/><path d="M19 16l.7 2.1 2.1.7-2.1.7-.7 2.1-.7-2.1-2.1-.7 2.1-.7Z"/>',
    PRIMAL: '<path d="M5 20c0-8 4-12 12-13"/><path d="M8 18c0-5 2-7 6-8"/><path d="M12 18c0-3 1-4 3-5"/>',
    WING: '<path d="M20 4c-8 0-13 5-15 14 7-1 12-6 15-14Z"/><path d="M4.5 19.5 14 10"/>',
    VENOM: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="10.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.7" cy="10.5" r="1.1" fill="currentColor" stroke="none"/>',
    STALKER: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
    CARAPACE: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 22V8"/>',
    MYSTIC: '<circle cx="12" cy="13" r="5.5"/><path d="M12 5v2M7.5 8.5 6 7M16.5 8.5 18 7M5 21h14"/>',
    ELECTRIC: '<path d="M13 2 5 13h5l-2 9 9-12h-6l2-8Z"/>'
};
window.ABILITY_SVG = {
    dodge: '<path d="M4 8h8a2.5 2.5 0 1 0-2.5-2.5"/><path d="M4 12h12a2.5 2.5 0 1 1-2.5 2.5"/><path d="M4 16h6"/>',
    lifesteal: '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10Z"/><path d="M12 10v6M9 13h6"/>',
    poison: '<path d="M9 3h6M10 3v5l-5 9a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-9V3"/><path d="M7.5 15h9"/>',
    stun: '<path d="M12 4a8 8 0 1 1-8 8"/><path d="M12 8a4 4 0 1 0 4 4"/>',
    bind: '<path d="M9 15l6-6"/><rect x="3.5" y="10.5" width="7" height="7" rx="2"/><rect x="13.5" y="6.5" width="7" height="7" rx="2"/>',
    burn: window.TAG_ICONS.FIRE,
    pierce: '<path d="M2 12h15"/><path d="M13 8l4 4-4 4"/><path d="M5 9l6 6"/>',
    counter: '<path d="M4 9h12"/><path d="M13 5l4 4-4 4"/><path d="M20 15H8"/><path d="M11 19l-4-4 4-4"/>',
    freeze: window.TAG_ICONS.ICE,
    leadership: '<path d="M4 18h16"/><path d="M4 18 2.5 8l5.5 4 4-6.5 4 6.5 5.5-4L20 18"/>',
    electric: window.TAG_ICONS.ELECTRIC,
    hit_run: '<path d="M6 3h6v8c0 1 .5 1.9 1.4 2.4l4.2 2.5c1.5.9 2.4 2.5 2.4 4.2V21H6z"/><path d="M6 18.5h14"/><path d="M15 4h6"/><path d="M18 1.5 21 4l-3 2.5"/>',
    swift: '<path d="M5 5l7 7-7 7"/><path d="M12 5l7 7-7 7"/>',
    crystal_skin: '<path d="M12 3l7 5-2.5 8h-9L5 8Z"/><path d="M5 8h14"/><path d="M12 3v13"/>',
    corte_amplo: '<path d="M5 19 14 10"/><path d="M13 4c3 0 5.5 2.5 5.5 5.5C15.5 9.5 13 7 13 4Z"/><path d="M14 10l5 5"/>',
    carapace: window.TAG_ICONS.CARAPACE,
    flying: window.TAG_ICONS.WING,
    frost_armor: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 7v6M9.4 8.6l5.2 4.8M14.6 8.6l-5.2 4.8"/>',
    camouflage: '<path d="M5 19C5 9 12 5 20 4c0 8-4 15-15 15Z"/><circle cx="14" cy="11" r="1.2" fill="currentColor" stroke="none"/>',
    dive: '<path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
    undying: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><path d="M19 16l.5 1.5L21 18l-1.5.5L19 20l-.5-1.5L17 18l1.5-.5Z"/>',
    regeneration: '<path d="M12 21c-5.5-4.7-9.5-8-9.5-12A5.4 5.4 0 0 1 8 3.5c1.6 0 3.1.8 4 2.1.9-1.3 2.4-2.1 4-2.1a5.4 5.4 0 0 1 5.5 5.5c0 4-4 7.3-9.5 12Z"/><path d="M12 9v6M9 12h6"/>',
    venomous: window.TAG_ICONS.VENOM,
    ambush: '<circle cx="12" cy="12" r="7.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/>',
    trample: '<circle cx="8" cy="8" r="1.7"/><circle cx="14" cy="7" r="1.7"/><circle cx="18" cy="11" r="1.7"/><path d="M12 21c-2.8 0-4.8-1.4-4.8-3.3C7.2 15.6 9.4 14.5 12 14.5s4.8 1.1 4.8 3.2c0 1.9-2 3.3-4.8 3.3Z"/>',
    aerial: window.TAG_ICONS.WING,
    aquatic: '<path d="M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
    burrower: '<path d="M4 13h16"/><path d="M8 13a4 4 0 0 1 8 0"/>',
    siege: '<path d="M5 21V8h14v13"/><path d="M5 12h14"/><path d="M9 8V4h2v2h2V4h2v4"/><path d="M10 21v-5h4v5"/>',
    alpha: '<path d="M4 18h16"/><path d="M4 18 2.5 8l5.5 4 4-6.5 4 6.5 5.5-4L20 18"/>'
};
window.STATUS_SVG = {
    poison: window.ABILITY_SVG.poison,
    stun: window.ABILITY_SVG.stun,
    bind: window.ABILITY_SVG.bind,
    silenced: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/><path d="M3 3l18 18"/>',
    chilled: window.TAG_ICONS.ICE,
    marked: window.ABILITY_SVG.ambush,
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5"/><path d="M12 17v.5"/>',
    fury: window.TAG_ICONS.FIRE,
    immortal: window.ABILITY_SVG.undying
};
// helper: SVG de ícone com tamanho opcional
const svgIcon = (paths, size) => paths
    ? `<svg class="trait-ico" viewBox="0 0 24 24"${size ? ` style="width:${size}px;height:${size}px;"` : ''} aria-hidden="true">${paths}</svg>`
    : '';

// ==========================================
// ÍCONES DAS MAGIAS — um por feitiço (SVG linha 24x24)
// ==========================================
window.SPELL_SVG = {
    // --- Magias base (Nv1) ---
    sl_ember: '<path d="M12 5c1.6 2.4 4 4 4 7a4 4 0 0 1-8 0c0-2 1-2.7 1.7-4.6.7 1.3 1.3 2 2.1 2 .2-1.8-.4-2.9.2-4.4Z"/><path d="M6 20l1.2-1.2M18 20l-1.2-1.2"/>',
    sl_heal: '<path d="M12 20c-4.4-3.8-7.5-6.4-7.5-9.5A4.3 4.3 0 0 1 9 6c1.3 0 2.4.6 3 1.6.6-1 1.7-1.6 3-1.6a4.3 4.3 0 0 1 4.5 4.5c0 3.1-3.1 5.7-7.5 9.5Z"/><path d="M12 8.5v5M9.5 11h5"/>',
    sl_tidal: '<path d="M3 13c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M3 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/><path d="M9 7l1.5 2L12 6l1.5 3L15 7"/>',
    sl_rock_wall: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M8 15.5 10.5 12l2 2.5 2-4 1.5 5"/>',
    sl_venom_spit: '<path d="M12 3c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10Z"/><path d="M9.5 9.5l1 3M14.5 9.5l-1 3M12 14v2"/>',
    sl_gust: '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 13h14a3 3 0 1 1-3 3"/><path d="M3 18h7"/><path d="M18 8l2.5 2.5"/>',
    sl_sand_throw: '<path d="M4 11c3-4 13-4 16 0-3 4-13 4-16 0Z"/><path d="M8 16l1 3M12 17v3M16 16l1 2.5"/>',
    sl_ice_shard: '<path d="M12 2 7 9l5 13 5-13Z"/><path d="M7 9h10"/><path d="M12 2v7"/>',
    sl_dark_touch: '<path d="M15 3a9 9 0 1 0 6 15 7.5 7.5 0 0 1-6-15Z"/><path d="M7 5l2 2M5 9l2.5 1"/>',
    sl_guiding_light: '<circle cx="12" cy="12" r="4"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6 7.7 7.7M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    sl_savage_cry: '<path d="M5 21c0-8 4-12 12-13"/><path d="M8 18c0-5 2-7 6-8"/><path d="M12 18c0-3 1-4 3-5"/><path d="M18 4a8 8 0 0 1 3 6"/><path d="M22 7a4 4 0 0 1 0 4"/>',
    sl_arcane_dart: '<circle cx="13.5" cy="10.5" r="6"/><path d="M3 21l6.5-6.5"/><path d="M3 21l1.2-4.2M3 21l4.2-1.2"/>',
    // --- Magias Nv2-5 ---
    sl_tornado: '<path d="M4 5h16M6 9h12M8 13h8M10 17h4M11.5 21h1"/>',
    sl_thorn_armor: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 3v4M7 6l2 3M17 6l-2 3M12 22v-5"/>',
    sl_assassinate: '<path d="M12 3v9"/><path d="M9 6l3-3 3 3"/><path d="M8 12h8"/><path d="M10.5 12 7 21h10l-3.5-9"/>',
    sl_quicksand: '<path d="M12 12m-2 0a2 2 0 1 1 4 0 4 4 0 1 1-8 0 6 6 0 1 1 12 0 8 8 0 1 1-16 0"/>',
    sl_fireball: '<circle cx="12" cy="12" r="6"/><path d="M12 6c-1-2 0-4 2-5-.3 2 .8 3 2.5 3.5"/><path d="M5.5 5.5 4 4M18.5 5.5 20 4"/>',
    sl_regen: '<path d="M12 21v-8"/><path d="M12 13c0-4 3-7 7-7 0 4-3 7-7 7Z"/><path d="M12 13c0-4-3-7-7-7 0 4 3 7 7 7Z"/><path d="M9.5 21h5"/>',
    sl_freeze: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/><circle cx="12" cy="12" r="2.2"/>',
    sl_shadow_step: '<path d="M7 21V9a5 5 0 0 1 10 0v12"/><path d="M5 5l2 2M19 5l-2 2M12 2v3"/><path d="M5 21h14"/>',
    sl_primal_rage: '<path d="M6 18a2.5 2.5 0 1 0-3.5 3.5A2.5 2.5 0 1 0 6 18Z"/><path d="M8 16 18 6"/><path d="M18 6a2.5 2.5 0 1 1 3.5-3.5A2.5 2.5 0 1 1 18 6Z"/>',
    sl_light_beam: '<path d="M8 3l1.5 9M12 3v10M16 3l-1.5 9"/><path d="M4 20h16"/><path d="M12 13v7"/>',
    sl_sandstorm: '<path d="M3 8h14a3 3 0 1 0-3-3"/><path d="M3 12h18a3 3 0 1 1-3 3"/><path d="M3 16h12"/><path d="M3 20h7"/><path d="M19 19l.5 1M21 16l1-.5"/>',
    sl_inferno: '<circle cx="8.5" cy="15.5" r="5"/><path d="M12 12 21 3"/><path d="M12.5 16.5 20 14"/><path d="M9 20.5l1 2.5"/>',
    sl_nature_shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M12 8c-3 2-4 4-4 6 2 0 4-1 4-2 0 1 2 2 4 2 0-2-1-4-4-6Z"/>',
    sl_blizzard: '<path d="M7 15a4 4 0 1 1 1-7.9A5 5 0 0 1 18 8a4 4 0 0 1-.5 7"/><path d="M12 11v8M9 13l6 4M15 13l-6 4"/>',
    sl_void_drain: '<path d="M12 12m-2 0a2 2 0 1 1 4 0 4 4 0 1 1-8 0 6 6 0 1 1 12 0"/><path d="M20 3l1.5 2M22 8l-2 .5"/>',
    sl_stone_rain: '<path d="M7 3l1.5 3L7 9 5.5 6Z"/><path d="M14 5l1.5 3L14 11l-1.5-3Z"/><path d="M18 2l1.5 3L18 8l-1.5-3Z"/><path d="M6 13l1.5 3L6 19l-1.5-3Z"/><path d="M16 13l1.5 3L16 19l-1.5-3Z"/><path d="M11 16l1 2-1 2-1-2Z"/>',
    sl_mass_venom: window.TAG_ICONS.VENOM + '<path d="M12 1.5v1.5M4 4l1 1M20 4l-1 1M2 12h1.5M20.5 12h1.5"/>',
    sl_storm_wing: '<path d="M20 4c-8 0-13 5-15 14 7-1 12-6 15-14Z"/><path d="M13 2 9 12h4l-2 9 7-12h-5l2-7Z"/>',
    sl_meteor: '<circle cx="17" cy="17" r="4"/><path d="M14 13.5 4 4"/><path d="M16 12c1.5-1.5 1-3.5-.5-4.5"/><path d="M12 18l-2 2"/>',
    sl_resurrection: '<path d="M12 2a4.5 4.5 0 0 1 4.5 4.5c0 3-2 4.5-4.5 6.5s-4.5-3.5-4.5-6.5A4.5 4.5 0 0 1 12 2Z"/><path d="M12 13v9"/><path d="M8 17h8"/>',
    sl_mind_control: '<path d="M9 4a4 4 0 0 0-4 4c-1.5 1-2 2.5-1.5 4-1.5 1-2 3-1 4.5C3 18.5 4.5 20 6 20h10c2 0 3.5-1 4-3 .5-2 0-3.5-1-4.5.5-2-.5-4-2-5 0-2-1.5-3.5-3.5-3.5-1 0-2 .5-2.5 1.5C10.5 4.5 10 4 9 4Z"/><path d="M12 6v14"/>',
    sl_tidal_wave: '<path d="M3 19c1-6 5-11 11-12-3 2-4 5-3.5 7C15 11 18 10 21 7c1 6-2 12-8 13.5"/><path d="M3 21h18"/>',
    sl_apocalypse: '<path d="M12 2l1.5 6L20 8l-5 4 2 6.5L12 15l-5 3.5L9 12 4 8l6.5 0Z"/><path d="M12 4V1M4 12H1M23 12h-3"/>',
    sl_phoenix_rebirth: '<path d="M12 3c2 3 6 4 7 8-2-1-4-1-5 0 2 1 3 3 3 6-3-2-4-2-5-1 0 2-1 4-2.5 5 .3-2-.2-3.5-1.5-5-1.7.5-3 1.5-4 3 0-3 1.5-5.5 4-7-2 .5-4 2-5 4C1.5 7 6 3 12 3Z"/>',
    sl_world_freeze: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.5 5.5 18.5 18.5M18.5 5.5 5.5 18.5"/>',
    sl_soul_harvest: '<path d="M20 6a10 10 0 0 0-15 3"/><path d="M8 8 4 21"/><path d="M19 10l2 3"/>',
    // --- Magias de líder ---
    sl_mordida_vamp: '<path d="M5 4h14M7 4c0 4 1 6.5 2.5 8.5L12 4l2.5 8.5C16 10.5 17 8 17 4"/><path d="M12 15c1.5 2 2.5 3 2.5 4.5a2.5 2.5 0 0 1-5 0C9.5 18 10.5 17 12 15Z"/>',
    sl_bencao_paladina: '<path d="M12 4v16M7 9h10"/><path d="M12 2v1M12 21v1M2 12h1M21 12h1M4.5 4.5l1 1M19.5 19.5l-1-1"/>',
    sl_bombardeio: '<circle cx="11" cy="14" r="7"/><path d="M14 8l3-4"/><path d="M16 3c1 1 3 1.5 4.5 1"/><path d="M6 12l2 2M8 10l2 2"/>',
    sl_tiro_preciso: '<path d="M5 4c4 8 8 12 15 16"/><path d="M20 4 4 20"/><path d="M4 14v6h6"/>',
    sl_bola_fogo: '<circle cx="12" cy="12" r="6.5"/><path d="M12 5.5c-1.5-2-.5-4 1.5-5-.2 2 1 3 2.8 3.3"/><path d="M4 4l1.5 1.5M20 4l-1.5 1.5"/>',
    sl_grito_orc: '<path d="M4 16c0-7 6-12 16-12-2 9-8 13-12 12Z"/><path d="M8 16l-4 4"/><circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none"/>',
    sl_erguer_esq: window.TAG_ICONS.VENOM + '<path d="M12 22v-3M10.5 20.5 12 22l1.5-1.5"/>',
    sl_explosao_arcana: '<path d="M12 3c.6 4 2 5.6 6 6.5-4 1-5.4 2.5-6 6.5-.6-4-2-5.5-6-6.5 4-.9 5.4-2.5 6-6.5Z"/><path d="M19 16l.6 1.9 1.9.6-1.9.6-.6 1.9-.6-1.9-1.9-.6 1.9-.6Z"/><path d="M5 16l.5 1.5L7 18l-1.5.5L5 20l-.5-1.5L3 18l1.5-.5Z"/>',
    sl_forma_urso: '<circle cx="8" cy="7" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/><circle cx="19" cy="10.5" r="1.8"/><path d="M12.5 21c-3 0-5.2-1.5-5.2-3.5 0-2 2.4-3.2 5.2-3.2s5.2 1.2 5.2 3.2c0 2-2.2 3.5-5.2 3.5Z"/><path d="M4 5l2 2"/>',
    sl_forma_falcao: '<path d="M5 9c4-4 10-5 14-2l-3 2 3 1c-1 5-6 9-11 8Z"/><path d="M16 7c1-1.5.8-3-.5-4"/><path d="M8 13c2-1 4-1 5.5.5"/>',
    sl_forma_dragao: '<path d="M3 12c3-6 9-8 15-6l3 2-4 1 4 2c-2 5-8 8-13 6Z"/><path d="M8 12c2-1.5 4-1.5 6 0"/><path d="M3 20l2.5-2.5"/>',
    sl_execucao: '<path d="M5 19 14 10"/><path d="M13 4c3 0 5.5 2.5 5.5 5.5C15.5 9.5 13 7 13 4Z"/><path d="M14 10l5 5"/><path d="M4 21l1-3 3 1Z"/>',
    sl_evocar_dragao: '<circle cx="12" cy="14" r="7.5"/><path d="M9 11c1.5-3 5-4 8-2l-2 1.5 2 .5c-.5 2.5-3 4-5.5 3.5Z"/>',
    sl_evocar_lobo: '<circle cx="12" cy="14" r="7.5"/><path d="M9 12.5l1.3-2.7 1.5 2.7h2.4l1.5-2.7 1.3 2.7c0 1.8-1.4 3.2-4 3.2s-4-1.4-4-3.2Z"/><path d="M10 15.5c1.5.8 2.5.8 4 0"/>',
    sl_evocar_golem: '<circle cx="12" cy="14" r="7.5"/><rect x="9.5" y="10.5" width="6" height="5" rx="1"/><path d="M7.5 12.5h2M14.5 12.5h2"/><path d="M11 12.5h2"/>',
    sl_cancao_sereia: '<path d="M9 18V5l10-2v12"/><circle cx="7" cy="18" r="2.5"/><circle cx="17" cy="15" r="2.5"/>',
    sl_turno_extra: '<circle cx="12" cy="13.5" r="7"/><path d="M12 10v4l3 2"/><path d="M12 2l.7 1.8 1.8.7-1.8.7L12 7l-.7-1.8-1.8-.7 1.8-.7Z"/>',
    sl_caldeirao: '<path d="M4 10h16c0 5-3 9-8 9s-8-4-8-9Z"/><path d="M8 10c0-3 1.5-5 4-5s4 2 4 5"/><path d="M7 5c1.5-2 3-3 5-3s3.5 1 5 3"/><path d="M10 2.5c.5-1 .8-1.5.5-2.5"/>',
    sl_barreira_gelo: '<path d="M12 2 20 7v10l-8 5-8-5V7Z"/><path d="M12 7v10M8 9.5l8 5M16 9.5l-8 5"/>',
    sl_vendaval: '<path d="M3 7h12a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 17h9"/><path d="M15 21l3-3 3 3"/>',
    sl_furia_tempestade: '<path d="M13 2 5 13h5l-2 9 9-12h-6l2-8Z"/><path d="M2 12a10 10 0 0 1 5-8.5"/><path d="M22 12a10 10 0 0 1-4 8"/>',
    // --- Spells especiais de líder (faltavam) ---
    sl_combustao: '<path d="M12 4c1.8 2.6 4.5 4.5 4.5 8a4.5 4.5 0 0 1-9 0c0-2.3 1.2-3 2-5.2.8 1.5 1.5 2.3 2.4 2.3.2-2.1-.5-3.3.1-5.1Z"/><path d="M8 5l1-2M17 4l-.5-2"/>',
    sl_curto_circuito: '<path d="M13 2 5 13h5l-2 9 9-12h-6l2-8Z"/><path d="M4 4l3 3M17 17l3 3"/><path d="M20 4l-3 3"/>',
    sl_escavar: '<path d="M12 3v9"/><path d="M9 6l3-3 3 3"/><path d="M7 12h10"/><path d="M12 12v8"/><path d="M9 20h6"/><path d="M8 16l4 2 4-2"/>',
    sl_marca_cacador: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
    sl_miasma_curativo: '<path d="M9 3h6M10 3v5l-5 9a3 3 0 0 0 3 4h8a3 3 0 0 0 3-4l-5-9V3"/><path d="M7.5 15h9"/><path d="M12 10v3M10.5 11.5h3"/>',
    sl_zero_absoluto: '<path d="M12 2v20M4 6l16 12M20 6L4 18"/><circle cx="12" cy="12" r="3"/><path d="M6 2l1.5 2M18 2l-1.5 2M6 22l1.5-2M18 22l-1.5-2"/>'
};
// cor do ícone da magia = cor da mana primária (fallback dourado)
function spellIconHtml(spell, size) {
    const svg = window.SPELL_SVG ? SPELL_SVG[spell.id] : null;
    const firstTag = Object.keys(spell.cost || {})[0];
    const col = (MANA_TYPES && MANA_TYPES[firstTag]) ? MANA_TYPES[firstTag].col : '#e8c84a';
    if (!svg) {
        // fallback: spark genérico (sem emoji — spell.icon pode ser null)
        const fallbackSpark = '<path d="M12 3c.5 3.5 1.9 5 6 6.5-4.1 1.5-5.5 3-6 6.5-.5-3.5-1.9-5-6-6.5 4.1-1.5 5.5-3 6-6.5Z"/>';
        return `<span style="display:inline-flex; color:${col};"><svg class="trait-ico" viewBox="0 0 24 24" style="width:${size || 20}px;height:${size || 20}px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;" aria-hidden="true">${fallbackSpark}</svg></span>`;
    }
    return `<span style="display:inline-flex; color:${col};">${svgIcon(svg, size || 20)}</span>`;
}

function getTagHTML(t) {
    let tDef = typeof TAGS !== 'undefined' ? TAGS[t] : null;
    let col = tDef ? tDef.col : '#888';
    let name = tDef ? tDef.name : t;
    let desc = tDef ? tDef.desc : 'Sem descrição.';
    // Envolve a tag na classe qol-tooltip (com o ícone da mana em SVG)
    return `<div class="qol-tooltip tag-badge" style="background:rgba(20,20,30,0.9); border:1px solid ${col}; color:${col}; font-size:9px; padding:2px 6px; border-radius:4px; box-shadow:0 0 5px ${col}40; text-shadow:0 0 2px ${col}80;">
                ${svgIcon(window.TAG_ICONS ? TAG_ICONS[t] : null)} ${name}
                <span class="qol-tooltiptext">${desc}</span>
            </div>`;
}

window.promptSelectUnit = function (title, unitsToSelectFrom) {
    return new Promise(resolve => {
        if (!unitsToSelectFrom || unitsToSelectFrom.length === 0) return resolve(null);
        $('usm-title').innerText = title;
        const grid = $('usm-grid');
        grid.innerHTML = '';

        unitsToSelectFrom.forEach(u => {
            const card = document.createElement('div');
            card.className = 'beast-card unlocked';
            let xpText = (!u.isBoss) ? `<div class="beast-stats" style="color:var(--success); margin-top:2px;">XP: ${u.xp}/${u.maxXp}</div>` : '';
            const iconHtml = u.sprite
                ? `<img class="beast-sprite-img" src="${u.sprite}" alt="${u.name}" style="width:44px;height:44px;object-fit:contain;filter:${u.filter || 'none'};">`
                : `<span class="beast-icon" style="filter:${u.filter}">${u.emoji}</span>`;
            card.innerHTML = `${iconHtml}
                              <div class="beast-name">${u.name} <span style="color:var(--gold);">Lv${u.level}</span></div>
                              <div class="beast-stats">HP: ${u.hp}/${u.maxHp} | ATK: ${u.atk}</div>
                              ${xpText}`;
            card.onclick = () => { hide('unit-select-modal'); resolve(u); };
            grid.appendChild(card);
        });

        // --- NOVO: BOTÃO DE CANCELAR ---
        let oldCancel = $('btn-cancel-usm');
        if (oldCancel) oldCancel.remove(); // Evita duplicar o botão se reabrir

        let cancelBtn = document.createElement('button');
        cancelBtn.id = 'btn-cancel-usm';
        cancelBtn.className = 'btn-danger';
        cancelBtn.style.width = '100%';
        cancelBtn.style.marginTop = '15px';
        cancelBtn.innerText = '✕ Cancelar / Voltar';
        cancelBtn.onclick = () => { hide('unit-select-modal'); resolve(null); };

        grid.parentElement.appendChild(cancelBtn);
        // -------------------------------

        show('unit-select-modal');
    });
};


window.learnAbility = async function (u, newA) {
    if (u.abilities.includes(newA)) { showMessage("Já possui essa habilidade!", "#f39c12"); return false; }
    if (u.abilities.length < 2) { u.abilities.push(newA); showPopup("Habilidade Aprendida!", u, "#2ecc71"); return true; }
    return new Promise(resolve => {
        $('arm-desc').innerText = `${u.name} quer aprender ${ABILITY_DESCRIPTIONS[newA].split(':')[0]}. Escolha uma para esquecer:`; $('arm-options').innerHTML = '';
        u.abilities.forEach((ab, idx) => { let btn = document.createElement('button'); btn.innerText = `Esquecer: ${ABILITY_DESCRIPTIONS[ab].split(':')[0]}`; btn.onclick = () => { u.abilities[idx] = newA; hide('ability-replace-modal'); showPopup("Substituída!", u, "#2ecc71"); resolve(true); }; $('arm-options').appendChild(btn); });
        $('btn-arm-cancel').onclick = () => { hide('ability-replace-modal'); resolve(false); }; show('ability-replace-modal');
    });
}

window.showAbility = function (id, e, n, f = 'none') {
    document.getElementById('unit-details-modal').classList.remove('hidden');
    document.getElementById('ud-icon').innerText = e; document.getElementById('ud-icon').style.filter = f;
    document.getElementById('ud-name').innerText = n;
    document.getElementById('ud-desc').innerText = ABILITY_DESCRIPTIONS[id] || 'Mistério.';
}

window.showBeastDetails = function (b, bypassUnlock = false) {
    const isUnlocked = bypassUnlock || unlockedBeasts.includes(b.name);
    if (!isUnlocked && !bypassUnlock) return;

    // ---- Bloco "Status Atual": só para instâncias vivas do tabuleiro
    // (templates do bestiário não têm os métodos de instância). No modo
    // retrato é aqui que ficam TODOS os stats — clicar na foto do card
    // abre este modal com barras, chips, terreno e traços. ----
    const statsBox = document.getElementById('bd-stats');
    if (statsBox) {
        if (typeof b.getEffectiveAtk === 'function' && typeof game !== 'undefined' && game) {
            const facCol = b.faction === 1 ? '#4a9edd' : b.faction === 2 ? '#c0392b' : '#27ae60';
            // USA MAPA HARDCODED DE SPRITES
        const spritePath = window.BEAST_SPRITE_MAP?.[b.name] || b.sprite;
        const portHtml = spritePath
            ? `<img src="${spritePath}" alt="${b.name}">`
            : `<span style="font-size:30px; line-height:1;">${b.emoji}</span>`;
            const terrainHtml = unitTerrainHtml(b);
            const traitsHtml = unitTraitsHtml(b);
            // subtítulo SEM duplicar o nome: se baseName == name, só o nível
            const bdsBase = (b.baseName && b.baseName !== b.name) ? `${b.baseName} · ` : '';
            statsBox.innerHTML = `
                <div class="bds-head">
                    <div class="bds-portrait" style="--fac-col:${facCol}">${portHtml}</div>
                    <div class="bds-tit">
                        <div class="bds-name">${b.name}</div>
                        <div class="bds-level-line">
                            ${bdsBase ? `<span class="bds-base">${bdsBase}</span>` : ''}
                            <span class="bds-lvl-badge">Nível ${b.level}</span>
                        </div>
                    </div>
                </div>
                <div class="side-stat-bars">${unitBarsHtml(b)}</div>
                <div class="side-combat-stats">${unitChipsHtml(b)}</div>
                ${terrainHtml ? `<div class="bds-terrain">${terrainHtml}</div>` : ''}
                ${traitsHtml ? `<div class="bds-traits">${traitsHtml}</div>` : ''}`;
            statsBox.classList.remove('hidden');
        } else {
            statsBox.classList.add('hidden');
            statsBox.innerHTML = '';
        }
    }

    let evArr = EVOS[b.name] || [b.name + ' Alfa', b.name + ' Supremo'];
    let e1 = b.e || b.emoji, n1 = b.name, f1 = b.filter || 'none';
    let e2 = e1, n2 = evArr[0], f2 = f1; let e3 = e1, n3 = evArr[1], f3 = f1;
    const evs2 = {
        '🐺': () => { if (f2 === 'none') f2 = 'saturate(200%) hue-rotate(330deg)'; },
        '🐗': () => e2 = '🦏',
        '🐻': () => e2 = '🐼',
        '🐭': () => e2 = '🐀',
        '🐢': () => { e2 = '🦕'; n2 = "Dinossauro Escudo"; },
        '🐴': () => { e2 = '🦄'; n2 = "Unicórnio Místico"; },
        '🐍': () => { e2 = '🐍'; n2 = "Basilisco"; },
        '🦂': () => { e2 = '🦂'; n2 = "Imperador do Deserto"; },
        '🐒': () => { e2 = '🦍'; n2 = "Gorila Rei"; },
        '🦊': () => { e2 = '🦊'; n2 = "Raposa de Nove Caudas"; },
        '🐸': () => { e2 = '🐸'; n2 = "Sapo-Boi Gigante"; },
        '🐦': () => { e2 = '🦅'; n2 = "Fênix"; }
    };
    if (evs2[e1]) evs2[e1]();

    let displayEvos = [{ name: n1, e: e1, f: f1 }, { name: n2, e: e2, f: f2 }, { name: n3, e: e3, f: f3 }];
    let evoHtml = '';
    displayEvos.forEach((ev, idx) => {
        const isBoss = b.maxLevel !== undefined || b.isBoss || b.desc !== undefined;
        if (isBoss && idx > 0) return;
        const isUnl = bypassUnlock || unlockedBeasts.includes(ev.name);
        let flt = isUnl ? ev.f : 'brightness(0) invert(0.15)';
        let cName = isUnl ? ev.name : '???';
        evoHtml += `<div style="text-align:center;position:relative;flex:1;"><div style="font-size:32px;filter:${flt};margin-bottom:5px;">${ev.e}</div><div style="font-size:10px;color:var(--gold-light);font-family:Cinzel,serif;">${idx === 0 ? 'Base' : `Nível ${idx + 1}`}</div><div style="font-size:10px;color:${isUnl ? '#fff' : '#888'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${cName}</div></div>`;
        if (idx < 2 && !isBoss) evoHtml += `<div style="color:var(--gold-dark);font-size:16px;align-self:center;">➔</div>`;
    });

    let tagsDisplayHtml = `<div style="display:flex; flex-wrap:wrap; justify-content:center; gap:4px; margin-bottom:15px;">${(b.tags || []).map(t => getTagHTML(t)).join('')}</div>`;
    $('bd-evos').innerHTML = `<div style="width:100%;">${tagsDisplayHtml}</div><div style="display:flex; width:100%;">${evoHtml}</div>`;

    let terHtml = '';
    Object.values(TERRAINS).forEach(t => {
        let defV = t.def; let costV = t.cost; let isFav = (b.fav || []).includes(t.id);
        if (isFav) { defV += 0.2; costV = 1; }

        // NOVO: Ajuste visual para o Almirante na Água (Custo 1)
        if ((b.name === 'Almirante' || b.baseName === 'Almirante') && t.id === 'WATER') {
            costV = 1;
        }

        // NOVO: Ajuste visual para criaturas Abissais na Água (+30% de Defesa)
        if ((b.tags && b.tags.includes('ABYSSAL')) && t.id === 'WATER') {
            defV += 0.30;
        }

        let defCol = defV > 0 ? 'var(--success)' : (defV < 0 ? 'var(--enemy-color)' : '#aaa');
        let costCol = costV === 1 ? 'var(--success)' : (costV >= 3 ? 'var(--enemy-color)' : '#aaa');
        terHtml += `<div style="background:rgba(20,20,30,0.8);border:1px solid var(--gold-dark);border-radius:4px;padding:6px;text-align:center;"><div style="font-size:16px;margin-bottom:2px;">${t.icon || '⬛'}</div><div style="font-size:9px;color:#ddd;margin-bottom:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.name}</div><div style="font-size:10px;"><span title="Defesa" style="color:${defCol}">🛡️ ${Math.round(defV * 100)}%</span><br><span title="Custo" style="color:${costCol}">🥾 ${costV}</span></div></div>`;
    });
    $('bd-terrains').innerHTML = terHtml; $('beast-details-modal').classList.remove('hidden');
}

function updateUI() {
    if (!$('combat-forecast')) {
        let fc = document.createElement('div');
        fc.id = 'combat-forecast';
        document.body.appendChild(fc);
    }

    // ==========================================
    // CONTROLE DO BOTÃO DE CANCELAR AÇÃO
    // ==========================================
    const btnCancel = $('btn-cancel-action');
    if (btnCancel) {
        if ((game && game.activeSpell) || (game && game.activeItem)) {
            btnCancel.classList.remove('hidden');
        } else {
            btnCancel.classList.add('hidden');
        }
    }

    // Atualiza recursos na top bar
    if (game) {
        if ($('ui-gold')) $('ui-gold').innerText = game.gold;
        if ($('ui-gold-trigger')) $('ui-gold-trigger').innerText = game.gold;
        if ($('ui-dna')) $('ui-dna').innerText = game.dna || 0;
        let res = game.resources || {};
        if ($('res-wood')) $('res-wood').innerText = res.wood || 0;
        if ($('res-stone')) $('res-stone').innerText = res.stone || 0;
        if ($('res-scales')) $('res-scales').innerText = res.scales || 0;
        if ($('res-sand')) $('res-sand').innerText = res.sand || 0;

        // Recursos de criaturas (drops de feras)
        const cresKeys = ['garras', 'asas', 'ervas', 'ferro', 'veneno', 'po_magico', 'brasa'];
        let cresTotal = 0;
        cresKeys.forEach(k => {
            const v = (res[k] !== undefined) ? res[k] : 0;
            cresTotal += v;
            const el = $('cres-' + k);
            if (el) el.innerText = v;
        });
        if ($('ui-creature-res-trigger')) $('ui-creature-res-trigger').innerText = cresTotal;
    }

    updateManaUI();
    updateTurnUI();
    updateTimeOfDayUI();

    if (game && game.selectedUnit) {
        $('side-panel').classList.remove('hidden');

        const u = game.selectedUnit;
        const facCol = u.faction === 1 ? '#4a9edd' : u.faction === 2 ? '#c0392b' : '#27ae60';

        // Retrato da unidade (grande)
        const portraitEl = $('unit-portrait');
        portraitEl.style.setProperty('--fac-col', facCol);
        portraitEl.classList.remove('is-terrain');

        if (u.sprite) {
            // o retrato aplica o MESMO filtro da unidade (coerência com o
            // canvas: Cão Infernal, Salamandra, Lobo de Mana etc. tingidos)
            const fStyle = u.filter && u.filter !== 'none' ? u.filter : 'none';
            portraitEl.innerHTML = `<img src="${u.sprite}" alt="${u.name}" style="width:100%;height:100%;object-fit:cover;object-position:center 8%;transform:scale(1.6);transform-origin:top center;filter:${fStyle};pointer-events:none;">`;
            (async function () {
                const imgEl = portraitEl.querySelector('img');
                if (imgEl) {
                    imgEl.src = await window.stripBg(imgEl.src);
                }
            })();
        } else {
            portraitEl.classList.add('is-terrain');
            portraitEl.innerHTML = u.emoji;
        }
        portraitEl.onclick = () => { window.showBeastDetails(u, true); };
        portraitEl.setAttribute('aria-label', `Ver detalhes de ${u.name}`);

        // Badge de rank/estrela
        const rankBadge = $('unit-rank-badge');
        if (u.starLevel && u.starLevel > 1) {
            const stars = ['', '🥉', '🥈', '🌟'];
            rankBadge.innerHTML = stars[Math.min(u.starLevel, 3)] || '★';
            rankBadge.style.display = 'flex';
        } else {
            rankBadge.style.display = 'none';
        }

        // Nome e Classe
        let starIcon = u.starLevel === 2 ? '🥉' : u.starLevel === 3 ? '🥈' : u.starLevel >= 4 ? '🌟' : '';
        $('unit-name').textContent = u.name;
        // subtítulo SEM duplicar: baseName só aparece se DIFERIR do nome
        const baseInfo = (u.baseName && u.baseName !== u.name) ? `${u.baseName} · ` : '';
        $('unit-class').textContent = `${baseInfo}Nv${u.level}${starIcon}`;

        // Barras SVG (HP, MP, XP) - novo formato lateral
        renderUnitStatBars(u);

        // Chips de combate (ATK, ALC, DEF, MOV)
        renderCombatChips(u);

        // Terreno atual
        renderTerrainInfo(u);

        // Tags e Habilidades
        renderUnitTagsAbilities(u);

        // Magias
        renderSpellBar();

        // Botão de Doma
        if (u.isLeader && u.faction === 1 && !u.hasAttacked && u.status !== 'stun' && u.status !== 'bind') {
            show('btn-tame');
            $('btn-tame').classList.toggle('active', game.tameMode);
        } else {
            hide('btn-tame');
        }

    } else if (game && game.selectedHex) {
        $('side-panel').classList.remove('hidden');
        const h = game.selectedHex, t = h.terrain;
        const portraitEl = $('unit-portrait');
        portraitEl.style.setProperty('--fac-col', '#555');
        portraitEl.classList.add('is-terrain');
        portraitEl.innerHTML = t.icon || '⬛';
        $('unit-rank-badge').style.display = 'none';
        $('unit-name').textContent = t.name;
        $('unit-class').textContent = '';
        renderTerrainInfoForHex(t);
        $('unit-combat-stats').innerHTML = '';
        $('unit-tags-abilities').innerHTML = '';
        hide('btn-tame');
        renderSpellBar(); // sem conjurador selecionado: esconde os slots
        portraitEl.onclick = null;
    } else {
        $('side-panel').classList.add('hidden');
    }
}

// ---- Helpers de HTML (compartilhados entre painel e modal de detalhes) ----

// HTML das barras de status (HP, MP, XP)
function unitBarsHtml(u) {
    const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (u.mp / u.maxMp) * 100));
    const showXP = u.faction === 1 && !u.isBoss;
    const xpPct = showXP ? Math.max(0, Math.min(100, (u.xp / u.maxXp) * 100)) : 0;

    let html = `
        <div class="stat-bar-side-row">
            <svg class="sb-ico ico-hp" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="g-hp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9d8a"/><stop offset=".5" stop-color="#e0492e"/><stop offset="1" stop-color="#8f1d10"/></linearGradient></defs><path d="M12 21C6.4 16.3 2.6 13 2.6 8.8c0-3 2.3-5.4 5.3-5.4 1.6 0 3.1.8 4.1 2 1-1.2 2.5-2 4.1-2 3 0 5.3 2.4 5.3 5.4 0 4.2-3.8 7.5-9.4 12.2Z" fill="url(#g-hp)" stroke="#ffc4b4" stroke-width=".8"/><path d="M7.6 5.4c-1.5.3-2.5 1.3-2.7 2.7" stroke="#ffd9d0" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>
            <div class="stat-bar-side-bg" role="progressbar" aria-label="Vida" aria-valuenow="${Math.floor(u.hp)}" aria-valuemin="0" aria-valuemax="${u.maxHp}">
                <div class="stat-bar-side-fill fill-hp" style="width:${hpPct}%"></div>
            </div>
            <span class="sb-val">${Math.floor(u.hp)}/${u.maxHp}</span>
        </div>
        <div class="stat-bar-side-row">
            <svg class="sb-ico ico-mp" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="g-mp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd4ff"/><stop offset=".5" stop-color="#3d8fd9"/><stop offset="1" stop-color="#1b4f8a"/></linearGradient></defs><path d="M6 3h6v8c0 1 .5 1.9 1.4 2.4l4.2 2.5c1.5.9 2.4 2.5 2.4 4.2V21H6z" fill="url(#g-mp)" stroke="#bfe0ff" stroke-width=".8"/><path d="M6.5 18.8h13" stroke="#d6ecff" stroke-width="1.1" stroke-linecap="round"/><path d="M7.7 5.3h2.6M7.7 7.8h2.6" stroke="#d6ecff" stroke-width="1" stroke-linecap="round"/></svg>
            <div class="stat-bar-side-bg" role="progressbar" aria-label="Movimento" aria-valuenow="${Math.floor(u.mp)}" aria-valuemin="0" aria-valuemax="${u.maxMp}">
                <div class="stat-bar-side-fill fill-mp" style="width:${mpPct}%"></div>
            </div>
            <span class="sb-val">${Math.floor(u.mp)}/${u.maxMp}</span>
        </div>`;

    if (showXP) {
        html += `
        <div class="stat-bar-side-row">
            <svg class="sb-ico ico-xp" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="g-xp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b2f7cf"/><stop offset=".55" stop-color="#3ec46d"/><stop offset="1" stop-color="#1c7a44"/></linearGradient></defs><path d="M12 2.6c.7 4.4 2.4 7.1 8.9 9.4-6.5 2.3-8.2 5-8.9 9.4-.7-4.4-2.4-7.1-8.9-9.4 6.5-2.3 8.2-5 8.9-9.4Z" fill="url(#g-xp)" stroke="#c9f7db" stroke-width=".8"/><circle cx="17.6" cy="5.4" r="1.1" fill="#a9f5c6"/></svg>
            <div class="stat-bar-side-bg" role="progressbar" aria-label="Experiência" aria-valuenow="${u.xp}" aria-valuemin="0" aria-valuemax="${u.maxXp}">
                <div class="stat-bar-side-fill fill-xp" style="width:${xpPct}%"></div>
            </div>
            <span class="sb-val">${u.xp}/${u.maxXp}</span>
        </div>`;
    }

    return html;
}

// Ícones de atributos — SVG linha (stroke: currentColor via .mm-ico),
// desenhados no padrão dourado do jogo. Uso único: chips + terrenos.
const ICON_ATK = '<path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>';       // espada
const ICON_ALC = '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>'; // alvo
const ICON_MOV = '<path d="M6 3h6v8c0 1 .5 1.9 1.4 2.4l4.2 2.5c1.5.9 2.4 2.5 2.4 4.2V21H6z"/><path d="M6 18.5h14"/><path d="M7.5 5.5h3M7.5 8h3"/>';   // bota
const ICON_DEF = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>';                                                              // escudo

// HTML dos chips de combate (ATK, ALC, DEF, MOV)
function unitChipsHtml(u) {
    let defInfo = '';
    const uH = game?.map?.get(`${u.q},${u.r}`);
    if (uH) {
        let defV = uH.terrain.def;
        if (u.fav?.includes(uH.terrain.id)) defV += 0.2;
        defInfo = `<div class="sc-chip-side def"><svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON_DEF}</svg><b>${Math.round(defV * 100)}%</b><span>DEF</span></div>`;
    }

    return `
        <div class="sc-chip-side atk"><svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON_ATK}</svg><b>${u.getEffectiveAtk(game)}</b><span>ATK</span></div>
        <div class="sc-chip-side range"><svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON_ALC}</svg><b>${u.getEffectiveRange(game)}</b><span>ALC</span></div>
        <div class="sc-chip-side move"><svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON_MOV}</svg><b>${u.maxMp}</b><span>MOV</span></div>
        ${defInfo}`;
}

// HTML dos trait badges (debuffs, tags, habilidades, efeitos) — todos
// com ÍCONES SVG (sem emoji), herdando a cor do chip
function unitTraitsHtml(u) {
    const getTraitHTML = (icon, title, desc, type) => `<div class="qol-tooltip trait-badge ${type}">${icon}<span class="qol-tooltiptext" style="font-family:sans-serif; text-align:left;"><strong>${title}</strong><br>${desc}</span></div>`;

    let iconsHtml = '';

    // Debuffs (prioridade visual)
    if (u.status === 'poison') iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.poison), 'Envenenado', 'Perde HP a cada turno.', 'status debuff');
    if (u.status === 'stun') iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.stun), 'Atordoado', 'Perde o turno atual.', 'status debuff');
    if (u.status === 'bind') iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.bind), 'Preso', 'Movimento 0.', 'status debuff');
    if (u.status === 'silenced') iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.silenced), 'Silenciado', 'Não pode lançar magias.', 'status debuff');
    if (u.status === 'chilled') iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.chilled), 'Resfriado', 'Movimento e ataque reduzidos.', 'status debuff');
    if (u.status === 'marked') iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.marked), 'Marcado', 'Recebe dano dobrado de Stalkers.', 'status debuff');
    if (u.faction === 0 && u.alerted) iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.alert), 'Alerta', 'Em estado de agressão.', 'status');

    // Tags (geram mana) — ícone SVG da mana correspondente
    (u.tags || []).forEach(t => {
        let tDef = TAGS[t];
        if (tDef) iconsHtml += getTraitHTML(svgIcon(TAG_ICONS[t]), tDef.name, tDef.desc, 'tag');
    });

    // Habilidades — ícone SVG próprio de cada uma
    u.abilities?.forEach(ab => {
        if (ABILITY_DESCRIPTIONS[ab]) iconsHtml += getTraitHTML(svgIcon(ABILITY_SVG[ab]), ab.toUpperCase(), ABILITY_DESCRIPTIONS[ab], 'ability');
    });

    // Efeitos especiais
    if (u.undyingTurns > 0) iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.immortal), 'Imortal', `Não morre por ${u.undyingTurns} turno(s).`, 'status');
    if (u.furyAtk > 0) iconsHtml += getTraitHTML(svgIcon(STATUS_SVG.fury), 'Fúria', `+${u.furyAtk} ATK temporário.`, 'status');

    return iconsHtml;
}

// HTML dos chips de terreno atual da unidade
function unitTerrainHtml(u) {
    const uH = game?.map?.get(`${u.q},${u.r}`);
    if (!uH) return '';
    const t = uH.terrain;
    const defPct = Math.round(t.def * 100);
    const defCol = t.def > 0 ? 'var(--success)' : (t.def < 0 ? 'var(--enemy-color)' : '#aaa');
    const costCol = t.cost === 1 ? 'var(--success)' : (t.cost >= 3 ? 'var(--enemy-color)' : '#aaa');

    return `
        <div class="terrain-chip">
            <svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${t.iconSvg || ''}</svg>
            <b style="color:${defCol}">${defPct}%</b><span>DEF</span>
        </div>
        <div class="terrain-chip">
            <svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON_MOV}</svg>
            <b style="color:${costCol}">${t.cost}</b><span>MOV</span>
        </div>
        <div class="terrain-chip" style="flex:1; text-align:left;">
            <b>${t.name}</b>
        </div>`;
}

// ---- Renders do painel (usam os helpers) ----

// Renderiza barras de status SVG (HP, MP, XP) — formato painel lateral
function renderUnitStatBars(u) {
    $('unit-bars').innerHTML = unitBarsHtml(u);
}

// Renderiza chips de combate (ATK, ALC, DEF, MOV) — formato painel lateral
function renderCombatChips(u) {
    $('unit-combat-stats').innerHTML = unitChipsHtml(u);
}

// Renderiza tags e habilidades da unidade — formato trait badges
function renderUnitTagsAbilities(u) {
    $('unit-tags-abilities').innerHTML = unitTraitsHtml(u) || '<span style="font-size:10px; color:#555;">Normal</span>';
}

// Renderiza info de terreno da unidade selecionada
function renderTerrainInfo(u) {
    const html = unitTerrainHtml(u);
    $('terrain-info').style.display = html ? 'block' : 'none';
    $('unit-terrain').innerHTML = html;
}

// Renderiza info de terreno quando hex selecionado (sem unidade)
function renderTerrainInfoForHex(t) {
    const defPct = Math.round(t.def * 100);
    const defCol = t.def > 0 ? 'var(--success)' : (t.def < 0 ? 'var(--enemy-color)' : '#aaa');
    const costCol = t.cost === 1 ? 'var(--success)' : (t.cost >= 3 ? 'var(--enemy-color)' : '#aaa');

    $('terrain-info').style.display = 'block';
    $('unit-terrain').innerHTML = `
        <div class="terrain-chip">
            <svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${t.iconSvg || ''}</svg>
            <b style="color:${defCol}">${defPct}%</b><span>DEF</span>
        </div>
        <div class="terrain-chip">
            <svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true">${ICON_MOV}</svg>
            <b style="color:${costCol}">${t.cost}</b><span>MOV</span>
        </div>
        <div class="terrain-chip" style="flex:1; text-align:left;">
            <b>${t.name}</b>
        </div>
    `;
}

// ==========================================
// 4. LOJA, GERENCIAMENTO E INVENTÁRIO
// ==========================================
function generateShopItems() {
    shopItems = [];
    let arts = typeof getActiveArtifacts === 'function' ? getActiveArtifacts() : [];
    let bLvl = game && game.currentLevel ? game.currentLevel : 1;

    // ==========================================
    // 1. LOJA EXCLUSIVA DO MODO DUELO
    // ==========================================
    if (game && game.isDuel) {
        let tags = game.leaderData.tags || [];
        let pool = [...BEASTS.LAND, ...BEASTS.WATER, ...BEASTS.SNOW].filter(b => b.tags && b.tags.some(t => tags.includes(t)) && !b.minLevel);
        if (pool.length === 0) pool = BEASTS.LAND;

        // Gera 6 Contratos Exclusivos da Tag do Líder
        for (let i = 0; i < 6; i++) {
            let rB = pool[Math.floor(Math.random() * pool.length)];
            shopItems.push({
                name: `Contrato: ${rB.name}`, icon: rB.e, sprite: rB.sprite, desc: `Adiciona ${rB.name} ao exército.`, cost: 10, rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'consumable', filter: rB.filter || 'none',
                action: async () => {
                    // Mágica das Passivas no Duelo!
                    let newAbilities = [...(rB.abilities || [])];
                    let newTags = [...(rB.tags || [])];
                    let newFilter = rB.filter || 'none';

                    if (game && game.leaderData) {
                        if (game.leaderData.name === 'Piromante' && !newAbilities.includes('burn')) newAbilities.push('burn');
                        if (game.leaderData.name === 'Doutor da Praga' && !newTags.includes('POISON')) {
                            newTags.push('POISON');
                            newFilter = newFilter === 'none' ? 'sepia(100%) hue-rotate(50deg) saturate(200%)' : newFilter + ' sepia(100%) hue-rotate(50deg) saturate(200%)';
                        }
                    }

                    let newUnit = new Unit({ q: 0, r: 0, faction: 1, isLeader: false, name: rB.name, baseName: rB.name, emoji: rB.e, sprite: rB.sprite, hp: rB.hp, maxHp: rB.hp, mp: rB.mp, maxMp: rB.mp, atk: rB.atk, range: rB.range, level: 1, abilities: newAbilities, isNew: true, filter: newFilter, tags: newTags, fav: rB.fav || [] });

                    // AUTO-DEPLOY: tenta colocar no time; se cheio, pede pra remover
                    let maxL = typeof window.getMaxBoxLimit === 'function' ? window.getMaxBoxLimit() : 6;
                    let currentTeam = deployedRoster.filter(u => !u.isLeader).length;
                    if (currentTeam < maxL) {
                        deployedRoster.push(newUnit);
                        if (typeof showZeldaPopup === 'function') await showZeldaPopup(rB.e, 'Tropa Recrutada!', `${rB.name} juntou-se ao seu exército!`);
                    } else {
                        // Time cheio: pergunta quem remover
                        let teamUnits = deployedRoster.filter(u => !u.isLeader);
                        let toRemove = await window.promptSelectUnit(`Time cheio! Remova alguém para ${rB.name} entrar:`, teamUnits);
                        if (toRemove) {
                            deployedRoster = deployedRoster.filter(u => u !== toRemove);
                            rosterMemory.push(toRemove);
                            deployedRoster.push(newUnit);
                            if (typeof showZeldaPopup === 'function') await showZeldaPopup(rB.e, 'Tropa Recrutada!', `${rB.name} entrou! ${toRemove.name} foi para a Box.`);
                        } else {
                            // Cancelou — vai pra Box
                            rosterMemory.push(newUnit);
                            if (typeof showZeldaPopup === 'function') await showZeldaPopup(rB.e, 'Na Box!', `${rB.name} foi para a Box (time cheio).`);
                        }
                    }
                    return true;
                }
            });
        }

        shopItems.push({ name: "Fruta da Evolução", icon: "🍎", desc: "+100 XP a uma fera.", cost: 8, rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'consumable', filter: 'none', action: async () => { let m = [...rosterMemory, ...deployedRoster].filter(u => !u.isLeader); if (m.length === 0) { alert("Nenhuma fera!"); return false; } let r = await window.promptSelectUnit("Quem receberá XP?", m); if (r) { r.addXp(100); return true; } return false; } });

        let gearPool = ['SWORD', 'SHIELD', 'BOOTS', 'BOW'];
        let randomGear = gearPool.sort(() => Math.random() - 0.5).slice(0, 2);
        randomGear.forEach(gId => {
            let iDef = typeof ITEMS !== 'undefined' ? ITEMS[gId] : null;
            if (iDef) shopItems.push({ name: iDef.name, icon: iDef.icon, sprite: iDef.sprite, desc: iDef.desc, cost: 12, rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'equip', filter: 'none', action: async () => { game.inventory.push({ id: gId, level: 1 }); return true; } });
        });

        return; // ENCERRA A FUNÇÃO AQUI SE FOR DUELO
    }


    // ==========================================
    // 2. LOJA PADRÃO (CAMPANHA E ROGUELITE)
    // ==========================================
    const rB = BEASTS.LAND[Math.floor(Math.random() * BEASTS.LAND.length)];
    let bName = rB.name;
    let bAtk = rB.atk + (bLvl - 1) * 6;
    let bHp = rB.hp + (bLvl - 1) * 20;
    if (bLvl >= 2) {
        let evArr = EVOS[rB.name] || [rB.name + ' Alfa', rB.name + ' Supremo'];
        bName = bLvl === 2 ? evArr[0] : (evArr[1] || evArr[0]);
    }

    // A AÇÃO DE COMPRA DA FERA CORRIGIDA! Tudo acontece aqui dentro:
    shopItems.push({
        name: `Contrato: ${bName}`, icon: rB.e, sprite: rB.sprite, desc: `Adiciona fera Lv${bLvl} ao exército.`, cost: 10 + (bLvl * 2), rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'consumable', filter: rB.filter || 'none',
        action: async () => {
            let newAbilities = [...(rB.abilities || [])];
            let newTags = [...(rB.tags || [])];
            let newFilter = rB.filter || 'none';

            if (game && game.leaderData) {
                // --- PASSIVA DO PIROMANTE ---
                if (game.leaderData.name === 'Piromante' && !newAbilities.includes('burn')) {
                    newAbilities.push('burn');
                }

                // --- PASSIVA DO DOUTOR DA PRAGA ---
                if (game.leaderData.name === 'Doutor da Praga' && !newTags.includes('POISON')) {
                    newTags.push('POISON');
                    if (newFilter === 'none') {
                        newFilter = 'sepia(100%) hue-rotate(50deg) saturate(200%)';
                    } else {
                        newFilter += ' sepia(100%) hue-rotate(50deg) saturate(200%)';
                    }
                }
            }

            // AUTO-DEPLOY: cria e coloca no TIME; se cheio, pergunta pra remover
            let newUnit = new Unit({
                q: 0, r: 0, faction: 1, isLeader: false,
                name: bName, baseName: rB.name, emoji: rB.e, sprite: rB.sprite,
                hp: bHp, maxHp: bHp, mp: rB.mp, maxMp: rB.mp,
                atk: bAtk, range: rB.range, level: bLvl,
                abilities: newAbilities,
                isNew: true,
                filter: newFilter,
                tags: newTags,
                fav: rB.fav || []
            });
            let maxL2 = typeof window.getMaxBoxLimit === 'function' ? window.getMaxBoxLimit() : 6;
            let currentTeam2 = deployedRoster.filter(u => !u.isLeader).length;
            if (currentTeam2 < maxL2) {
                deployedRoster.push(newUnit);
                if (typeof showZeldaPopup === 'function') await showZeldaPopup(rB.e, 'Tropa Recrutada!', `${bName} juntou-se ao seu exército!`);
            } else {
                let teamUnits2 = deployedRoster.filter(u => !u.isLeader);
                let toRemove2 = await window.promptSelectUnit(`Time cheio! Remova alguém para ${bName} entrar:`, teamUnits2);
                if (toRemove2) {
                    deployedRoster = deployedRoster.filter(u => u !== toRemove2);
                    rosterMemory.push(toRemove2);
                    deployedRoster.push(newUnit);
                    if (typeof showZeldaPopup === 'function') await showZeldaPopup(rB.e, 'Tropa Recrutada!', `${bName} entrou! ${toRemove2.name} foi para a Box.`);
                } else {
                    rosterMemory.push(newUnit);
                    if (typeof showZeldaPopup === 'function') await showZeldaPopup(rB.e, 'Na Box!', `${bName} foi para a Box (time cheio).`);
                }
            }

            return true;
        }
    });


    // Contrato Épico (Chefe) - 15% de chance de aparecer na loja!
    if (Math.random() < 0.15) {
        let bossPool = BEASTS.BOSSES.filter(b => !b.minLevel || bLvl >= b.minLevel);
        if (bossPool.length > 0) {
            let rBoss = bossPool[Math.floor(Math.random() * bossPool.length)];
            let bossHp = rBoss.hp + ((bLvl - 1) * 30);
            let bossAtk = rBoss.atk + ((bLvl - 1) * 8);
            shopItems.push({
                name: `Contrato Épico: ${rBoss.name}`, icon: rBoss.e, desc: `Adiciona um CHEFE Lv${bLvl} à Box.`,
                cost: 40 + (bLvl * 5), rarity: 'legendary', color: '#ff00ff', type: 'consumable', filter: rBoss.filter || 'none',
                action: async () => { rosterMemory.push(new Unit({ q: 0, r: 0, faction: 1, isLeader: false, name: rBoss.name, baseName: rBoss.name, emoji: rBoss.e, hp: bossHp, maxHp: bossHp, mp: rBoss.mp, maxMp: rBoss.mp, atk: bossAtk, range: rBoss.range, level: bLvl, abilities: [...rBoss.abilities], isNew: true, filter: rBoss.filter, tags: rBoss.tags || [], fav: rBoss.fav || [], isBoss: true })); return true; }
            });
        }
        // Centro Comercial: 2 Mercados adjacentes = 30% OFF em tudo!
        if (typeof checkAdjacency === 'function' && checkAdjacency('MARKET', 'MARKET')) {
            shopItems.forEach(item => {
                item.cost = Math.max(1, Math.floor(item.cost * 0.7));
                item.name += " (Promoção)";
            });
        }
    }

    // Bônus do Estábulo
    if (typeof countKingdomBuildings === 'function') {
        let stableLvl = window.countKingdomBuildings('STABLE');
        if (stableLvl > 0) {
            let horse = BEASTS.LAND.find(b => b.name === 'Cavalo');
            if (horse) {
                let hLevel = Math.min(3, stableLvl); // Limita ao Nv3
                let hHp = horse.hp + ((hLevel - 1) * 20);
                let hAtk = horse.atk + ((hLevel - 1) * 6);
                let hName = horse.name;
                if (hLevel >= 2) {
                    let evArr = EVOS[horse.name] || [horse.name + ' Alfa', horse.name + ' Supremo'];
                    hName = hLevel === 2 ? evArr[0] : (evArr[1] || evArr[0]);
                }
                shopItems.push({
                    name: `Cavalo do Estábulo (Nv${hLevel})`, icon: horse.e, desc: `Adiciona um ${hName} Nv${hLevel} à Box.`,
                    cost: 10 + ((hLevel - 1) * 5), rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'consumable', filter: 'none',
                    action: async () => {
                        let u = new Unit({ q: 0, r: 0, faction: 1, isLeader: false, name: hName, baseName: horse.name, emoji: horse.e, hp: hHp, maxHp: hHp, mp: horse.mp, maxMp: horse.mp, atk: hAtk, range: horse.range, level: hLevel, abilities: [...horse.abilities], isNew: true, filter: horse.filter, tags: horse.tags || [], fav: horse.fav || [] });
                        rosterMemory.push(u); return true;
                    }
                });
            }
        }

    }

    // --- 2. CONSUMÍVEIS DE STATUS (Embaralha e pega 2 aleatórios por loja) ---
    let consumablesPool = [
        { name: "Fruta da Evolução", icon: "🍎", desc: "+100 XP a uma fera.", cost: 8, rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'consumable', filter: 'none', action: async () => { let m = [...rosterMemory, ...deployedRoster].filter(u => !u.isLeader); if (m.length === 0) { alert("Nenhuma fera em campo ou na Box!"); return false; } let r = await window.promptSelectUnit("Quem receberá +100 XP?", m); if (r) { r.addXp(100); return true; } return false; } },
        { name: "Frasco de Fúria", icon: "🧪", desc: "+5 ATK permanente (fera).", cost: 10, rarity: 'rare', color: 'var(--rarity-rare)', type: 'consumable', filter: 'hue-rotate(90deg)', action: async () => { let m = [...rosterMemory, ...deployedRoster].filter(u => !u.isLeader); if (m.length === 0) { alert("Nenhuma fera!"); return false; } let r = await window.promptSelectUnit("Quem receberá +5 ATK?", m); if (r) { r.atk += 5; return true; } return false; } },
        { name: "Grimório de Táticas", icon: "📘", desc: "+200 XP para o Herói Líder.", cost: 15, rarity: 'epic', color: 'var(--rarity-epic)', type: 'consumable', filter: 'none', action: async () => { let l = deployedRoster.find(u => u.isLeader); if (l) { l.addXp(200); return true; } return false; } },
        { name: "Poção de Exército", icon: "🧪", desc: "Cura 30 HP de todos.", cost: 4, rarity: 'common', color: 'var(--rarity-common)', type: 'consumable', filter: 'none', action: async () => { rosterMemory.forEach(u => u.hp = Math.min(u.maxHp, u.hp + 30)); deployedRoster.forEach(u => u.hp = Math.min(u.maxHp, u.hp + 30)); return true; } }
    ];
    consumablesPool.sort(() => Math.random() - 0.5).slice(0, 2).forEach(item => shopItems.push(item));

    // --- 3. ITENS DE CAMPO PARA MOCHILA (Embaralha e pega 2 aleatórios por loja) ---
    let fieldItemsPool = [
        { id: 'isca', name: 'Isca de Carne', icon: '🍖', desc: 'Atrai feras e dobra a chance de doma.', cost: 5, rarity: 'common', color: 'var(--rarity-common)' },
        { id: 'rede', name: 'Rede Hexagonal', icon: '🕸️', desc: 'Prende uma fera, quebrando sua vontade.', cost: 6, rarity: 'uncommon', color: 'var(--rarity-uncommon)' },
        { id: 'potion', name: 'Poção de Cura', icon: '🧪', desc: 'Cura 30 HP de um aliado no campo.', cost: 4, rarity: 'common', color: 'var(--rarity-common)' },
        { id: 'bandage', name: 'Atadura Médica', icon: '🩹', desc: 'Cura 15 HP e remove Veneno.', cost: 3, rarity: 'common', color: 'var(--rarity-common)' },
        { id: 'scroll', name: 'Pergaminho Arcano', icon: '📜', desc: 'Causa 25 de dano mágico.', cost: 8, rarity: 'rare', color: 'var(--rarity-rare)' },
        { id: 'sphere', name: 'Esfera Elemental', icon: '🔮', desc: 'Aplica status negativo num inimigo.', cost: 7, rarity: 'rare', color: 'var(--rarity-rare)' },
        { id: 'adrenalina', name: 'Frasco de Adrenalina', icon: '💉', desc: 'Concede turno extra a um aliado.', cost: 15, rarity: 'epic', color: 'var(--rarity-epic)' },
        { id: 'apito', name: 'Apito Ancestral', icon: '🪈', desc: 'Doma livre (1x ao turno). Risco alto de contra-ataque!', cost: 15, rarity: 'epic', color: 'var(--rarity-epic)' },
        { id: 'trap_stun', name: 'Armadilha Atordoante', icon: '⚡', desc: 'Atordoa quem pisar nela.', cost: 8, rarity: 'uncommon', color: 'var(--rarity-uncommon)' },
        { id: 'trap_teleport', name: 'Armadilha de Teleporte', icon: '🌀', desc: 'Teleporta o alvo aleatoriamente.', cost: 10, rarity: 'rare', color: 'var(--rarity-rare)' },
        { id: 'silence', name: 'Selo de Silêncio', icon: '🔕', desc: 'Bloqueia magias e doma do alvo.', cost: 8, rarity: 'uncommon', color: 'var(--rarity-uncommon)' }
    ];
    fieldItemsPool.sort(() => Math.random() - 0.5).slice(0, 2).forEach(fi => {
        shopItems.push({
            name: fi.name, icon: fi.icon, desc: fi.desc, cost: fi.cost, rarity: fi.rarity, color: fi.color, type: 'consumable', filter: 'none',
            action: async () => {
                if (!game.fieldItems) game.fieldItems = { isca: 0, rede: 0, potion: 0, bandage: 0, scroll: 0, sphere: 0 };
                game.fieldItems[fi.id] = (game.fieldItems[fi.id] || 0) + 1;
                return true;
            }
        });
    });

    // --- 4. EQUIPAMENTOS (Embaralha e pega 2 para irem direto para o Inventário) ---
    let gearPool = ['RUSTY_SWORD', 'WOODEN_SHIELD', 'SWORD', 'SHIELD', 'BOOTS', 'BOW', 'WINGS_ICARUS', 'CATALYST'];
    let randomGear = gearPool.sort(() => Math.random() - 0.5).slice(0, 2);
    randomGear.forEach(gId => {
        let iDef = typeof ITEMS !== 'undefined' ? ITEMS[gId] : null;
        if (iDef) {
            shopItems.push({
                name: iDef.name, icon: iDef.icon, sprite: iDef.sprite, desc: iDef.desc, cost: 12, rarity: 'uncommon', color: 'var(--rarity-uncommon)', type: 'equip', filter: 'none',
                action: async () => {
                    game.inventory.push({ id: gId, level: 1 });
                    return true;
                }
            });
            // ==========================================
            // NOVO: PERGAMINHOS DE RECEITA NO MERCADO (CORRIGIDO)
            // ==========================================
            if (typeof RECIPES !== 'undefined') {
                Object.keys(RECIPES).forEach(key => {
                    let rec = RECIPES[key];

                    // TRAVA DE SEGURANÇA: Só tenta ler a mochila se o jogo e a mochila já existirem!
                    let hasInBag = false;
                    if (typeof game !== 'undefined' && game && game.inventory) {
                        hasInBag = game.inventory.some(i => i.isScroll && i.recipeKey === key);
                    }

                    if (rec.isLocked && !hasInBag && Math.random() < 0.4) {
                        shopItems.push({
                            name: `Planta: ${rec.name}`, icon: '📜', desc: `Aprenda a forjar: ${rec.name}`, cost: 40, rarity: 'rare', color: 'var(--rarity-rare)', type: 'consumable', filter: 'none',
                            action: async () => {
                                // Garante que a mochila existe na hora de entregar o item
                                if (typeof game !== 'undefined' && game && game.inventory) {
                                    game.inventory.push({ id: `SCROLL_${key}`, isScroll: true, recipeKey: key, level: 1 });
                                }
                                return true;
                            }
                        });
                    }
                });
            }
        }
    });

    // --- 5. ARTEFATOS (Apenas 1 por loja, sem repetir) ---
    let aA = ARTIFACTS.filter(a => !arts.includes(a.id) && a.id !== 'art_omega').sort(() => Math.random() - 0.5);
    for (let i = 0; i < 1; i++) {
        if (aA[i]) {
            let art = aA[i];
            shopItems.push({
                name: art.name, icon: art.icon, desc: art.desc, cost: art.cost, rarity: art.rarity, color: art.color, type: 'artifact', filter: 'none', action: async () => {
                    let myA = getActiveArtifacts(); myA.push(art.id);
                    localStorage.setItem(game.isRoguelite ? 'ht_artifacts_rogue' : 'ht_artifacts_camp', JSON.stringify(myA));
                    if (art.id === 'art_hp') { rosterMemory.forEach(u => { u.maxHp += 15; u.hp += 15; }); deployedRoster.forEach(u => { u.maxHp += 15; u.hp += 15; }); }
                    if (art.id === 'art_atk') { rosterMemory.forEach(u => u.atk += 8); deployedRoster.forEach(u => u.atk += 8); }
                    if (art.id === 'art_move') { let l = deployedRoster.find(u => u.isLeader); if (l) { l.maxMp++; l.mp++; } }
                    if (art.id === 'art_crystal') { let l = deployedRoster.find(u => u.isLeader); if (l) { l.range++; l.atk += 5; } }
                    if (art.id === 'art_umbral_seal') { deployedRoster.forEach(u => { if (!u.tags.includes('UMBRAL')) u.tags.push('UMBRAL'); }); }
                    if (art.id === 'art_celestial_seal') { deployedRoster.forEach(u => { if (!u.tags.includes('CELESTIAL')) u.tags.push('CELESTIAL'); }); }
                    await showZeldaPopup(art.icon, `Novo Artefato!`, `${art.name}: ${art.desc}`);
                    return true;
                }
            });
        }
    }

    // Centro Comercial: 2 Mercados adjacentes = 30% OFF em tudo!
    if (typeof checkAdjacency === 'function' && checkAdjacency('MARKET', 'MARKET')) {
        shopItems.forEach(item => {
            item.cost = Math.max(1, Math.floor(item.cost * 0.7));
            item.name += " (Promoção)";
        });
    }
}

function renderShop() {
    const grid = $('shop-grid'); grid.innerHTML = '';
    shopItems.forEach((item, index) => {
        const card = document.createElement('div'); card.className = `shop-card`; card.style.borderColor = item.color; let tB = item.type === 'artifact' ? 'Artefato' : 'Consumível';
        const shopIconHtml = item.sprite
            ? `<div style="display:flex;justify-content:center;align-items:center;width:100%;margin-bottom:6px;"><img src="${item.sprite}" alt="${item.name}" style="width:52px;height:52px;object-fit:contain;filter:${item.filter || 'none'};display:block;"></div>`
            : `<div style="display:flex;justify-content:center;width:100%;margin-bottom:6px;"><img src="img/sprites/itens/scroll.png" alt="${item.name}" style="width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5));"></div>`;
        card.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;text-align:center;">${shopIconHtml}<div class="shop-title" style="color:${item.color}">${item.name}</div><div style="font-size:9px;color:#888;text-transform:uppercase;margin-bottom:6px;">${tB}</div><div class="shop-desc">${item.desc}</div></div><button id="btn-buy-${index}" style="margin-top:10px;border-color:${item.color}">Comprar (-${item.cost} ouro)</button>`;
        grid.appendChild(card);
        $(`btn-buy-${index}`).onclick = async function () { if (game.gold >= item.cost) { let res = await item.action(); if (res !== false) { game.gold -= item.cost; $('shop-gold-display').innerText = game.gold; this.innerText = "Comprado"; this.disabled = true; this.style.borderColor = "var(--success)"; this.style.color = "var(--success)"; } } else { alert("Ouro insuficiente!"); } };
    });
}

function openShop() { hide('result-screen'); show('shop-screen'); $('shop-gold-display').innerText = game.gold; generateShopItems(); renderShop(); }

function calculateSynergies(roster) { let counts = {}; roster.forEach(u => { (u.tags || []).forEach(t => { counts[t] = (counts[t] || 0) + 1; }); }); return counts; }

function renderManagement(mode = 'prep') {
    let isBattle = (mode === 'battle');
    let readOnly = (mode === 'readonly');

    let arts = getActiveArtifacts();
    let maxLimit = window.getMaxBoxLimit();
    $('mgmt-limit').innerText = `${deployedRoster.filter(u => !u.isLeader).length}/${maxLimit}`;

    const invGrid = $('mgmt-inv-grid');
    if (invGrid) {
        invGrid.innerHTML = ''; // Limpa a grade para evitar duplicações

        game.inventory.forEach((item, idx) => {
            let iDef = item.isScroll ? { icon: '📜', name: `Planta: ${RECIPES[item.recipeKey].name}` } : ITEMS[item.id];
            if (!iDef) return;

            let el = document.createElement('div');
            el.className = 'beast-card unlocked';
            el.style.padding = '8px';

            let lvlStr = item.isScroll ? `<span style="color:#aaa;">Consumível</span>` : `Lv${item.level}`;
            el.innerHTML = `${itemIconHtml(gId, 24)}<div style="font-size:9px; color:var(--gold);">${lvlStr}</div>`;

            // === O TRECHO DO CLIQUE QUE VOCÊ ESTAVA PROCURANDO EXATAMENTE AQUI ===
            el.onclick = async () => {
                if (typeof readOnly !== 'undefined' && readOnly) return;

                if (item.isScroll) {
                    if (typeof useRecipeScroll === 'function') useRecipeScroll(item.recipeKey, idx);
                } else {
                    // 1. Validação usando a propriedade oficial equipSlot do seu data.js
                    let itemSlot = iDef.equipSlot;
                    if (!itemSlot) {
                        showMessage("Este item não pode ser equipado na equipe!", '#e74c3c');
                        return;
                    }

                    let targets = [...deployedRoster, ...rosterMemory];
                    let chosenUnit = await window.promptSelectUnit(`Equipar ${iDef.name} Lv${item.level} em quem?`, targets);

                    if (chosenUnit) {
                        if (!chosenUnit.equipment) chosenUnit.equipment = [];

                        let realIdx = game.inventory.indexOf(item);
                        if (realIdx === -1) return;

                        let itemToEquip = game.inventory.splice(realIdx, 1)[0];

                        // 2. Procura se a unidade já tem algo equipado no mesmo slot
                        let existingEqIdx = chosenUnit.equipment.findIndex(eq => ITEMS[eq.id] && ITEMS[eq.id].equipSlot === itemSlot);

                        if (existingEqIdx !== -1) {
                            // Auto-Swap seguro
                            let eq = chosenUnit.equipment[existingEqIdx];
                            let eqDef = ITEMS[eq.id];
                            if (eqDef && typeof eqDef.onUnequip === 'function') eqDef.onUnequip(chosenUnit, eq.level);

                            chosenUnit.equipment.splice(existingEqIdx, 1);
                            game.inventory.push(eq);
                            showMessage(`Trocou ${eqDef.name} por ${iDef.name}!`, '#3498db');
                        } else {
                            showMessage(`${iDef.name} equipado em ${chosenUnit.name}!`, '#2ecc71');
                        }

                        chosenUnit.equipment.push(itemToEquip);
                        if (iDef && typeof iDef.onEquip === 'function') iDef.onEquip(chosenUnit, itemToEquip.level);

                        renderManagement(mode);
                    }
                }
            };

            invGrid.appendChild(el);
        });
    }

    const renderBeast = (u, container, isBox) => {
        let card = document.createElement('div');
        card.className = u.isLeader ? 'beast-card unlocked leader-card' : 'beast-card unlocked';
        card.style.background = u.isLeader ? 'rgba(40,30,10,0.9)' : 'rgba(20,16,8,.8)';
        card.style.paddingBottom = "18px";

        let tagsHtml = `<div style="margin-top:4px;display:flex;flex-wrap:wrap;justify-content:center;gap:2px;">${(u.tags || []).map(t => getTagHTML(t)).join('')}</div>`;

        let equipsHtml = '';
        (u.equipment || []).forEach((eq, eqIdx) => {
            let eqDef = ITEMS[eq.id];
            equipsHtml += `<span class="equip-badge" data-idx="${eqIdx}" style="cursor:pointer; background:rgba(0,0,0,0.5); padding:2px; border-radius:3px; border:1px solid #555; margin-right: 2px;">${eqDef.icon}<span style="font-size:7px;color:var(--gold);">Lv${eq.level}</span></span>`;
        });

        let starIcon = u.starLevel === 2 ? '🥉' : u.starLevel === 3 ? '🥈' : u.starLevel >= 4 ? '🌟' : '';
        const unitIconHtml = u.sprite
            ? `<img class="beast-sprite-img" src="${u.sprite}" alt="${u.name}" style="width:44px;height:44px;object-fit:contain;filter:${u.filter || 'none'};">`
            : `<span class="beast-icon" style="filter:${u.filter}">${u.emoji}</span>`;
        card.innerHTML = `${unitIconHtml}<div class="beast-name">${u.name} <span style="color:#c9a227">Lv${u.level}${starIcon}</span></div><div class="beast-stats">HP:${u.hp}/${u.maxHp} | ATK:${u.atk}</div>${tagsHtml}<div class="unit-equip-icons" style="bottom:2px; left:0; width:100%; position:absolute;">${equipsHtml}</div>`;

        card.onclick = (e) => {
            if (readOnly) return;
            // Agora o clique abre a interface de personagem ao invés de mover pro time automaticamente
            openCharacterScreen(u, isBox, mode);
        }
        container.appendChild(card);
    };

    const addEmpty = (grid, msg) => {
        if (grid.children.length) return;
        const el = document.createElement('div');
        el.className = 'mgmt-empty';
        el.innerText = msg;
        grid.appendChild(el);
    };

    let depGrid = $('mgmt-deploy-grid'); depGrid.innerHTML = '';
    deployedRoster.forEach(u => renderBeast(u, depGrid, false));
    addEmpty(depGrid, 'Nenhuma lenda em campo.');

    let boxGrid = $('mgmt-box-grid'); boxGrid.innerHTML = '';
    rosterMemory.forEach(u => renderBeast(u, boxGrid, true));
    addEmpty(boxGrid, 'A Box está vazia. Dome feras ou compre tropas na loja.');

    let invGrid2 = $('mgmt-inv-grid');
    addEmpty(invGrid2, 'Mochila vazia. Vitórias e eventos trazem itens.');

    let synList = $('mgmt-synergy-list'); synList.innerHTML = '';
    let sys = calculateSynergies(deployedRoster);
    Object.keys(TAGS).forEach(tag => {
        let tData = TAGS[tag]; let count = sys[tag] || 0;
        if (count > 0) { let active = count >= tData.req; let el = document.createElement('div'); el.className = 'syn-item'; el.style.borderLeftColor = tData.col; el.innerHTML = `<span style="color:${tData.col};${active ? 'font-weight:bold;text-shadow:0 0 5px ' + tData.col : ''}">${tData.name} (${count}/${tData.req})</span><span style="font-size:9px;flex:1;text-align:right;margin-left:10px;color:${active ? '#fff' : '#666'}">${tData.desc}</span>`; synList.appendChild(el); }
    });
    addEmpty(synList, 'Nenhuma sinergia ativa — deplore unidades com tags em comum.');

    // contadores das abas (sempre visíveis no topo)
    const tabCounts = {
        'mgmt-count-deploy': deployedRoster.length,
        'mgmt-count-box': rosterMemory.length,
        'mgmt-count-inv': (game.inventory || []).length,
        'mgmt-count-syn': synList.querySelectorAll('.syn-item').length
    };
    Object.keys(tabCounts).forEach(id => {
        const el = $(id);
        if (el) el.innerText = tabCounts[id];
    });
}

// selo do tipo do próximo combate na preparação
function updateMgmtBattleBadge() {
    const badge = $('mgmt-battle-badge');
    if (!badge) return;
    const routeType = game.currentRouteType;
    const names = { BATTLE: 'Batalha', ELITE: 'Elite', BOSS: 'CHEFE' };
    const icons = {
        BATTLE: '<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5 16 8 M16 8l2.5-2.5 M6.5 15.5l3 3"/><path d="M19.5 19.5 8 8 M8 8 5.5 5.5 M17.5 15.5l-3 3"/></svg>',
        ELITE: '<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="11" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11" r="1.2" fill="currentColor" stroke="none"/><path d="M11 19v-2 M13 19v-2"/></svg>',
        BOSS: '<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18h16 M4 18 2.5 8l5.5 4 4-6.5 4 6.5 5.5-4L20 18"/></svg>'
    };
    if (routeType && names[routeType]) {
        badge.className = 'mgmt-battle-badge t-' + routeType;
        badge.innerHTML = (icons[routeType] || '') + '<span>Próximo: ' + names[routeType] + '</span>';
    } else {
        badge.classList.add('hidden');
    }
}

function openManagement() {
    hide('shop-screen');
    hide('main-menu');
    show('management-screen');
    hide('btn-close-team');
    show('btn-start-stage');

    const titleEl = $('mgmt-title');
    if (titleEl) titleEl.innerText = 'Preparação de Combate';
    updateMgmtBattleBadge();

    // CORREÇÃO: Declaramos a variável 'btn' antes de tentar mudar o texto dela!
    const btn = $('btn-start-stage');
    if (btn) {
        const lbl = $('btn-start-stage-label');
        if (lbl) lbl.innerText = 'Avançar Combate';
        btn.onclick = () => { advanceCampaign(); };
    }

    renderManagement('prep');
}

// Origem da tela de exército: se veio do menu de pausa, fechar volta pra
// pausa; se veio do botão da barra superior, fecha direto pro jogo
let teamViewFromPause = false;

function openTeamView() {
    if (game && !game.gameOver) {
        deployedRoster = game.units.filter(u => u.faction === 1);
    }
    const pm = $('pause-menu');
    teamViewFromPause = !!(pm && !pm.classList.contains('hidden'));
    if (pm) pm.classList.add('hidden');
    show('management-screen');
    hide('btn-start-stage');
    show('btn-close-team');

    const titleEl = $('mgmt-title');
    if (titleEl) titleEl.innerText = 'Seu Exército';
    const badge = $('mgmt-battle-badge');
    if (badge) badge.classList.add('hidden');

    // Reseta o comportamento do botão especificamente para o modo de Batalha
    const btnClose = $('btn-close-team');
    if (btnClose) {
        btnClose.onclick = () => {
            hide('management-screen');
            // O canvas do combate segue rodando atrás; se a origem foi o
            // menu de pausa, devolvemos o jogador pra ele
            if (teamViewFromPause) show('pause-menu');
        };
    }

    renderManagement('battle');
}

// ==========================================
// 5. TELAS EXTRAS (Seleção, Bestiário, Relicário)
// ==========================================
function openLeaderSelection(isRoguelite, isDuel = false, pickingOpponentFor = null) {
    $('mode-screen').classList.add('hidden');
    const leaderScreen = $('leader-selection');
    leaderScreen.classList.remove('hidden');

    // Título único (o HTML estático não deve ter outro) + selo do modo atual
    const icoShield = '<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 2.5V11c0 4.6-3 7.6-7 9-4-1.4-7-4.4-7-9V5.5Z"/></svg>';
    const icoSkull = '<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="11" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11" r="1.2" fill="currentColor" stroke="none"/><path d="M11 19v-2 M13 19v-2"/></svg>';
    const icoSwords = '<svg class="mm-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5 16 8 M16 8l2.5-2.5 M6.5 15.5l3 3"/><path d="M19.5 19.5 8 8 M8 8 5.5 5.5 M17.5 15.5l-3 3"/></svg>';
    const badgeDefs = {
        camp: { label: 'Modo Campanha', cls: 'leader-badge-camp', icon: icoShield },
        rogue: { label: 'Modo Roguelite', cls: 'leader-badge-rogue', icon: icoSkull },
        duel: { label: 'Modo Duelo', cls: 'leader-badge-duel', icon: icoSwords },
        opponent: { label: 'Escolha o Adversário', cls: 'leader-badge-opponent', icon: icoSwords }
    };
    const modeKey = pickingOpponentFor ? 'opponent' : (isDuel ? 'duel' : (isRoguelite ? 'rogue' : 'camp'));
    const badgeDef = badgeDefs[modeKey];
    const titleEl = $('leader-title');
    const badge = $('leader-mode-badge');
    if (titleEl) titleEl.innerText = pickingOpponentFor ? 'Selecione o Líder Adversário' : 'Selecione seu Líder';
    if (badge) {
        badge.className = 'leader-mode-badge ' + badgeDef.cls;
        badge.innerHTML = badgeDef.icon + '<span>' + badgeDef.label + '</span>';
    }

    // Remove o filtro antigo se existir
    let filterDiv = $('leader-filter-container');
    if (filterDiv) filterDiv.innerHTML = '';

    // Puxa as tags de todos os líderes
    let allTags = new Set();
    LEADERS.forEach(l => { (l.tags || []).forEach(t => allTags.add(t)); });
    let uniqueTags = Array.from(allTags).sort();

    const container = $('leader-list');

    let activeFilter = 'ALL';

    // Função que redesenha os botões do filtro para mostrar qual está "Aceso"
    const updateFilterUI = () => {
        if (!filterDiv) return;
        filterDiv.innerHTML = '';

        // Botão "TODOS"
        let allBtn = document.createElement('div');
        allBtn.className = 'leader-tag-btn' + (activeFilter === 'ALL' ? ' active' : '');
        allBtn.style.setProperty('--tag-col', 'var(--gold-light)');
        allBtn.innerHTML = '✦ TODOS';
        allBtn.onclick = () => { activeFilter = 'ALL'; renderList(); updateFilterUI(); };
        filterDiv.appendChild(allBtn);

        // Gera as Tags Estilizadas Dinamicamente
        uniqueTags.forEach(t => {
            let tDef = typeof TAGS !== 'undefined' ? TAGS[t] : null;
            let col = tDef ? tDef.col : '#888';
            let tName = tDef ? tDef.name : t;

            let tagBtn = document.createElement('div');
            tagBtn.className = 'leader-tag-btn' + (activeFilter === t ? ' active' : '');
            tagBtn.style.setProperty('--tag-col', col);
            tagBtn.innerHTML = tName;

            tagBtn.onclick = () => { activeFilter = t; renderList(); updateFilterUI(); };
            filterDiv.appendChild(tagBtn);
        });
    };

    // Função que lista os líderes de acordo com o filtro selecionado
    const renderList = () => {
        container.innerHTML = '';
        container.scrollLeft = 0; // volta ao início do carrossel ao filtrar
        const unlocked = typeof getUnlockedLeaders === 'function' ? getUnlockedLeaders() : LEADERS.map(l => l.id);
        let filteredLeaders = LEADERS.filter(l => unlocked.includes(l.id));

        if (activeFilter !== 'ALL') {
            filteredLeaders = filteredLeaders.filter(l => (l.tags || []).includes(activeFilter));
        }

        // Se nenhum líder corresponde ao filtro, mostra todos os desbloqueados
        if (filteredLeaders.length === 0) filteredLeaders = LEADERS.filter(l => unlocked.includes(l.id));

        filteredLeaders.forEach(l => {
            const btn = document.createElement('button');
            let gTags = l.tags || [];
            if (typeof LEADER_GRIMOIRE_TAGS !== 'undefined' && LEADER_GRIMOIRE_TAGS[l.id]) {
                gTags = LEADER_GRIMOIRE_TAGS[l.id];
            }
            const grimTags = gTags.map(t => getTagHTML(t)).join('');

            btn.className = 'leader-card';

            btn.innerHTML = `
                <div class="leader-card-art">
                    <img src="${l.sprite}" alt="${l.name}" loading="lazy"
                        onerror="this.onerror=null; this.outerHTML='<span class=\\'leader-emoji-fallback\\'>${l.emoji}</span>';"
                        style="filter:${l.filter || 'none'};">
                </div>
                <div class="leader-card-body">
                    <div class="leader-card-name">${l.name}</div>
                    <div class="leader-card-faction">${l.loreFaction}</div>
                    <div class="leader-card-stats">
                        <span title="Vida">HP ${l.hp}</span>
                        <span title="Ataque">ATK ${l.atk}</span>
                        <span title="Movimento">MOV ${l.mp}</span>
                        <span title="Alcance">ALC ${l.range}</span>
                        <span title="Limite de Exército">LIM ${l.limit}</span>
                    </div>
                    <div class="leader-card-desc">${l.desc || ''}</div>
                    <div class="leader-card-tags">${grimTags}</div>
                </div>
            `;

            // Remove fundo branco/sólido da arte do líder (flood-fill das bordas)
            (async function () {
                const imgEl = btn.querySelector('img');
                if (imgEl) {
                    imgEl.src = await window.stripBg(imgEl.src);
                }
            })();

            btn.onclick = async () => {
                if (isDuel && !pickingOpponentFor) {
                    openLeaderSelection(false, true, l.id);
                } else {
                    $('leader-selection').classList.add('hidden');
                    startGame(false, isRoguelite, pickingOpponentFor || l.id, isDuel, pickingOpponentFor ? l.id : null);

                    // === PASSO 3: GATILHO DA INTRODUÇÃO ===
                    let myLore = typeof LORE_DIALOGUES !== 'undefined' ? LORE_DIALOGUES[game.leaderData.loreFaction] : null;
                    if (myLore && !isDuel) { // Evita tocar a lore no modo Duelo
                        let possibleRivals = LEADERS.filter(leader => leader.loreFaction !== game.leaderData.loreFaction);
                        game.rivalLeader = possibleRivals[Math.floor(Math.random() * possibleRivals.length)] || LEADERS[1];

                        let seq = [
                            { name: game.leaderData.name, emoji: game.leaderData.emoji, sprite: game.leaderData.sprite, text: myLore.intro },
                            { name: game.rivalLeader.name, emoji: game.rivalLeader.emoji, sprite: game.rivalLeader.sprite, text: myLore.rivalIntro, isRival: true }
                        ];

                        if (typeof window.playDialogueSequence === 'function') {
                            await window.playDialogueSequence(seq);
                        }
                    }
                }
            };
            container.appendChild(btn);
        });

        if (filteredLeaders.length === 0) {
            container.innerHTML = '<div style="color:#aaa; text-align:center; padding:20px; font-style:italic;">Nenhum líder encontrado com essa especialidade.</div>';
        }
    };

    // Inicia os estados
    updateFilterUI();
    renderList();

    // ---- Carrossel (mobile): setas + contador ----
    // (onclick/onscroll por propriedade evita listeners duplicados em reaberturas)
    const prevBtn = $('leader-prev');
    const nextBtn = $('leader-next');
    const countEl = $('leader-count');
    const cardStep = () => {
        const card = container.querySelector('.leader-card');
        return card ? card.offsetWidth + 12 : 1;
    };
    const updateCount = () => {
        if (!countEl) return;
        const total = container.children.length;
        if (!total) { countEl.textContent = '0 / 0'; return; }
        const idx = Math.min(Math.round(container.scrollLeft / cardStep()), total - 1);
        countEl.textContent = `${idx + 1} / ${total}`;
    };
    if (prevBtn) prevBtn.onclick = () => container.scrollBy({ left: -cardStep(), behavior: 'smooth' });
    if (nextBtn) nextBtn.onclick = () => container.scrollBy({ left: cardStep(), behavior: 'smooth' });
    container.onscroll = updateCount;
    updateCount();

    // teclado: ←/→ navegam o carrossel (registrado uma única vez;
    // só age com a tela de seleção aberta)
    if (!window.__leaderKbInit) {
        window.__leaderKbInit = true;
        window.addEventListener('keydown', (e) => {
            const ls = document.getElementById('leader-selection');
            if (!ls || ls.classList.contains('hidden')) return;
            const t = e.target;
            if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
            const pb = document.getElementById('leader-prev');
            const nb = document.getElementById('leader-next');
            if (e.key === 'ArrowLeft' && pb) pb.click();
            else if (e.key === 'ArrowRight' && nb) nb.click();
        });
    }

    $('btn-close-leader').onclick = () => {
        $('leader-selection').classList.add('hidden');
        $('mode-screen').classList.remove('hidden');
    };
}

function openBestiary() {
    $('main-menu').classList.add('hidden'); $('bestiary-screen').classList.remove('hidden');
    const grid = $('bestiary-grid'); grid.innerHTML = '';
    const uniqueBeasts = []; const seen = new Set();
    ALL_BEASTS.forEach(b => { if (!seen.has(b.name)) { seen.add(b.name); uniqueBeasts.push(b); } });
    uniqueBeasts.forEach(b => {
        const isUnlocked = unlockedBeasts.includes(b.name);
        const card = document.createElement('div'); card.className = `beast-card ${isUnlocked ? 'unlocked' : 'locked'}`;
        // USA MAPA HARDCODED DE SPRITES
        const spritePath = window.BEAST_SPRITE_MAP?.[b.name] || b.sprite;
        const icon = spritePath
            ? `<img class="beast-sprite-img ${!isUnlocked ? 'locked-icon' : ''}" src="${spritePath}" alt="${b.name}" style="width:44px;height:44px;object-fit:contain;filter:${isUnlocked ? (b.filter || 'none') : 'grayscale(1)'};pointer-events:${isUnlocked ? 'auto' : 'none'};cursor:${isUnlocked ? 'pointer' : 'default'};" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex';">`
              + `<span class="beast-icon ${!isUnlocked ? 'locked-icon' : ''}" style="filter:${isUnlocked ? (b.filter || 'none') : 'none'};display:none;font-size:34px;">${b.e}</span>`
            : `<span class="beast-icon ${!isUnlocked ? 'locked-icon' : ''}" style="filter:${isUnlocked ? (b.filter || 'none') : 'none'}">${b.e}</span>`;
        const name = `<div class="beast-name">${isUnlocked ? b.name : '???'}</div>`;
        const stats = isUnlocked ? `<div class="beast-stats">HP:${b.hp}|ATK:${b.atk}<br>Alc:${b.range}|Mov:${b.mp}</div>` : `<div class="beast-stats">Desconhecido</div>`;
        const tags = isUnlocked ? `<div style="margin-top:4px;display:flex;flex-wrap:wrap;justify-content:center;gap:2px;">${(b.tags || []).map(t => getTagHTML(t)).join('')}</div>` : '';
        card.innerHTML = icon + name + stats + tags;
        if (isUnlocked) card.onclick = () => showBeastDetails(b);
        grid.appendChild(card);
    });
}

function openReliquary(fromPause = false) {
    $('main-menu').classList.add('hidden'); $('reliquary-screen').classList.remove('hidden');
    const grid = $('reliquary-grid'); grid.innerHTML = ''; let arts = [];
    if (fromPause && game) { $('btn-toggle-reliquary').classList.add('hidden'); arts = getActiveArtifacts(); $('reliquary-subtitle').innerText = game.isRoguelite ? "Artefatos Atuais (Roguelite)" : "Artefatos Atuais (Campanha)"; }
    else { $('btn-toggle-reliquary').classList.remove('hidden'); arts = reliquaryViewMode === 'camp' ? activeArtifactsCamp : activeArtifactsRogue; $('reliquary-subtitle').innerText = reliquaryViewMode === 'camp' ? "Todos os Artefatos (Campanha)" : "Todos os Artefatos (Roguelite)"; $('btn-toggle-reliquary').innerText = reliquaryViewMode === 'camp' ? "Ver Roguelite" : "Ver Campanha"; }
    if (arts.length === 0) { grid.innerHTML = '<div style="color:#aaa;grid-column:1/-1;text-align:center;padding:20px;">Nenhum artefato adquirido neste modo.</div>'; return; }
    arts = [...new Set(arts)];
    ARTIFACTS.forEach(art => { if (arts.includes(art.id)) { const card = document.createElement('div'); card.className = `shop-card rarity-${art.rarity}`; card.style.borderColor = art.color; const artIconHtml = art.sprite ? `<div style="display:flex;justify-content:center;margin-bottom:6px;"><img src="${art.sprite}" alt="${art.name}" style="width:44px;height:44px;object-fit:contain;filter:drop-shadow(0 2px 4px rgba(0,0,0,.5));"></div>` : `<div style="display:flex;justify-content:center;margin-bottom:6px;"><img src="img/sprites/itens/reliquia_antiga.png" alt="${art.name}" style="width:44px;height:44px;object-fit:contain;"></div>`; card.innerHTML = `${artIconHtml}<div class="shop-title" style="color:${art.color}">${art.name}</div><div class="shop-desc" style="margin-bottom:0;">${art.desc}</div>`; grid.appendChild(card); } });
}

// ==========================================
// 6. MAPA DE ROTAS E EVENTOS
// ==========================================

// NOVO: Função do Laboratório Quimérico
async function openLaboratory() {
    // retrato do NPC: placeholder até ter a arte — depois basta trocar por <img>
    $('ev-icon').innerHTML = `<svg class="mm-ico" viewBox="0 0 24 24" style="width:36px;height:36px;color:var(--gold);opacity:.6;"><path d="M8 3c0 6 8 6 8 12M16 3c0 6-8 6-8 12"/><path d="M9 7.5h6M9 13.5h6"/></svg>`;
    $('ev-title').innerText = 'Laboratório Quimérico';
    $('ev-desc').innerText = `Crie abominações perfeitas fundindo ou evoluindo suas feras.\nVocê possui: ${game.dna || 0} 🧬 DNA.`;

    const opts = $('ev-options');
    opts.innerHTML = '';

    // COMBINAÇÃO
    const btnComb = document.createElement('button');
    btnComb.className = 'event-choice-btn';
    btnComb.innerHTML = `<div class="event-choice-title">Combinação (Custo: 2 🧬)</div><div class="event-choice-desc">Sacrifica uma cópia exata para aumentar a Estrela 🌟 da fera base (+Status).</div>`;
    btnComb.disabled = (game.dna || 0) < 2;
    btnComb.onclick = async () => {
        let m = [...rosterMemory, ...deployedRoster].filter(u => !u.isLeader);
        let base = await window.promptSelectUnit("Selecione a Fera Base", m);
        if (!base) return;
        let copies = m.filter(u => u !== base && u.baseName === base.baseName);
        if (copies.length === 0) { alert("Você não possui nenhuma cópia desta fera!"); openLaboratory(); return; }
        let sac = await window.promptSelectUnit("Selecione o Sacrifício", copies);
        if (!sac) { openLaboratory(); return; }

        game.dna -= 2;
        base.starLevel = (base.starLevel || 1) + 1;
        base.maxHp += Math.floor(sac.maxHp * 0.5);
        base.hp = base.maxHp;
        base.atk += Math.floor(sac.atk * 0.5);

        let unlockMsg = "";

        // --- SISTEMA DE COMBINAÇÃO AVANÇADA (SKILL TREE) ---
        let pTag = (base.tags && base.tags.length > 0) ? base.tags[0] : null;

        if (base.starLevel === 2 && pTag) {
            if (!base.knownSpells) base.knownSpells = [];
            let sp1 = SPELLS.filter(s => s.level === 1 && s.tags.includes(pTag));
            sp1.forEach(s => { if (!base.knownSpells.includes(s.id)) base.knownSpells.push(s.id); });
            unlockMsg = "\n✨ Magias Nv1 Liberadas (Custo: 0)!";
        }
        else if (base.starLevel === 3 && pTag) {
            let tagAbilities = {
                'FIRE': 'burn', 'ICE': 'freeze', 'VENOM': 'poison', 'ROCK': 'counter', 'SAND': 'dodge',
                'CARAPACE': 'counter', 'WING': 'swift', 'SILVESTRE': 'swift', 'UMBRAL': 'lifesteal',
                'CELESTIAL': 'leadership', 'PRIMAL': 'corte_amplo', 'STALKER': 'hit_run', 'ABYSSAL': 'dodge'
            };
            let newAb = tagAbilities[pTag] || 'pierce';
            if (!base.abilities.includes(newAb)) base.abilities.push(newAb);
            unlockMsg = `\n🧬 Nova Passiva de Elite Adquirida!`;
        }
        else if (base.starLevel >= 4 && pTag && base.starLevel === 4) {
            if (!base.knownSpells) base.knownSpells = [];
            let tagUltimates = {
                'FIRE': 'sl_meteor', 'ICE': 'sl_world_freeze', 'VENOM': 'sl_mass_venom', 'ROCK': 'sl_sandstorm', 'SAND': 'sl_sandstorm',
                'CARAPACE': 'sl_primal_rage', 'WING': 'sl_storm_wing', 'SILVESTRE': 'sl_regen', 'UMBRAL': 'sl_apocalypse',
                'CELESTIAL': 'sl_resurrection', 'PRIMAL': 'sl_primal_rage', 'STALKER': 'sl_shadow_step', 'ABYSSAL': 'sl_tidal_wave'
            };
            let newUlt = tagUltimates[pTag] || 'sl_meteor';
            if (!base.knownSpells.includes(newUlt)) base.knownSpells.push(newUlt);
            unlockMsg = `\n🔥 Magia ULTIMATE Liberada!`;
        }

        if (rosterMemory.includes(sac)) rosterMemory.splice(rosterMemory.indexOf(sac), 1);
        if (deployedRoster.includes(sac)) deployedRoster.splice(deployedRoster.indexOf(sac), 1);

        alert(`Sucesso! ${base.name} alcançou Estrela ${base.starLevel}!${unlockMsg}`);
        openLaboratory();
    };
    opts.appendChild(btnComb);

    // FUSÃO
    const btnFus = document.createElement('button');
    btnFus.className = 'event-choice-btn';
    btnFus.innerHTML = `<div class="event-choice-title">Fusão Sombria (Custo: 3 🧬)</div><div class="event-choice-desc">Sacrifica qualquer fera para transferir 1 Tag, 1 Habilidade e Status para a base.</div>`;
    btnFus.disabled = (game.dna || 0) < 3;
    btnFus.onclick = async () => {
        let m = [...rosterMemory, ...deployedRoster].filter(u => !u.isLeader);
        let base = await window.promptSelectUnit("Selecione o Hospedeiro", m);
        if (!base) return;
        let sacs = m.filter(u => u !== base);
        if (sacs.length === 0) { alert("Não há feras suficientes para sacrificar."); openLaboratory(); return; }
        let sac = await window.promptSelectUnit("Selecione o Sacrifício", sacs);
        if (!sac) { openLaboratory(); return; }

        game.dna -= 3;
        base.maxHp += Math.floor(sac.maxHp * 0.3);
        base.hp += Math.floor(sac.maxHp * 0.3);
        base.atk += Math.floor(sac.atk * 0.3);

        let newTags = sac.tags.filter(t => !base.tags.includes(t));
        if (newTags.length > 0) base.tags.push(newTags[Math.floor(Math.random() * newTags.length)]);

        let newAbs = sac.abilities.filter(a => !base.abilities.includes(a));
        if (newAbs.length > 0) base.abilities.push(newAbs[Math.floor(Math.random() * newAbs.length)]);

        if (rosterMemory.includes(sac)) rosterMemory.splice(rosterMemory.indexOf(sac), 1);
        if (deployedRoster.includes(sac)) deployedRoster.splice(deployedRoster.indexOf(sac), 1);

        alert(`Fusão Concluída! ${base.name} absorveu ${sac.name}.`);
        openLaboratory();
    };
    opts.appendChild(btnFus);

    // SAIR
    const btnLeave = document.createElement('button');
    btnLeave.className = 'event-choice-btn';
    btnLeave.innerHTML = `<div class="event-choice-title">Sair do Laboratório</div><div class="event-choice-desc">Voltar para o mapa.</div>`;
    btnLeave.onclick = () => {
        hide('event-screen');
        renderRouteMap();
    };
    opts.appendChild(btnLeave);

    hide('management-screen');
    hide('route-map-screen');
    show('event-screen');
}

function showRandomEvent() {
    let ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    $('ev-icon').innerText = ''; // limpa
    $('ev-icon').innerHTML = `<span style="font-size:48px;filter:drop-shadow(0 0 12px var(--gold));">${ev.icon || '❓'}</span>`;
    $('ev-title').innerText = ev.title;
    $('ev-desc').innerText = ev.desc;
    const opts = $('ev-options');
    opts.innerHTML = '';

    ev.choices.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'event-choice-btn';
        btn.innerHTML = `<div class="event-choice-title">${c.text}</div><div class="event-choice-desc">${c.desc}</div>`;
        if (!c.req()) btn.disabled = true;

        btn.onclick = async () => {
            await c.action();
            hide('event-screen');
            renderRouteMap();
        };
        opts.appendChild(btn);
    });

    hide('management-screen');
    hide('route-map-screen');
    show('event-screen');
}

function generateRouteMap() {
    const map = [];
    const numFloors = 8; // Total de andares até o Boss

    // 1. Geração de Nós (Roteiro Fixo Tensão/Alívio para AMBOS os modos)
    for (let i = 0; i < numFloors; i++) {
        let numNodes = (i === numFloors - 1) ? 1 : 3;
        let floor = [];

        for (let j = 0; j < numNodes; j++) {
            let type = 'BATTLE';

            // Andar 0: Batalha Inicial
            // Andar 1: Respiro (Evento/Loja/Lab)
            // Andar 2: Batalha ou Elite
            // Andar 3: Respiro (Evento/Loja/Lab)
            // Andar 4: Batalha ou Elite
            // Andar 5: Respiro + Tesouro
            // Andar 6: Elite (Mini-Boss de preparo) ou Tesouro
            // Andar 7: Boss
            if (i === 0) {
                type = 'BATTLE';
            } else if (i === 1 || i === 3) {
                const pool = ['EVENT', 'SHOP', 'LAB'];
                type = pool[Math.floor(Math.random() * pool.length)];
            } else if (i === 2 || i === 4) {
                type = Math.random() < 0.7 ? 'BATTLE' : 'ELITE';
            } else if (i === 5) {
                const pool = ['EVENT', 'SHOP', 'LAB', 'TREASURE'];
                type = pool[Math.floor(Math.random() * pool.length)];
            } else if (i === 6) {
                type = j === 1 ? 'TREASURE' : 'ELITE';
            } else if (i === 7) {
                type = 'BOSS';
            }

            floor.push({ id: `f${i}_n${j}`, floor: i, pos: j, type: type, next: [], status: i === 0 ? 'reachable' : 'locked' });
        }
        map.push(floor);
    }

    // 2. Travas de Segurança (Garante que todo andar de respiro tenha opções vitais)
    [1, 3, 5].forEach(fIdx => {
        let floor = map[fIdx];
        if (!floor.some(n => n.type === 'SHOP')) floor[0].type = 'SHOP'; // Força Loja na esquerda
        if (!floor.some(n => n.type === 'LAB')) floor[2].type = 'LAB';   // Força Lab na direita
    });

    // 3. Criação das conexões (As teias de aranha entre os nós)
    for (let i = 0; i < numFloors - 1; i++) {
        let currentFloor = map[i];
        let nextFloor = map[i + 1];
        currentFloor.forEach((node, j) => {
            if (nextFloor.length === 1) { node.next.push(nextFloor[0].id); }
            else {
                node.next.push(nextFloor[j].id);
                // 40% de chance de cruzar caminhos com os nós dos lados
                if (j > 0 && Math.random() < 0.4) node.next.push(nextFloor[j - 1].id);
                if (j < nextFloor.length - 1 && Math.random() < 0.4) node.next.push(nextFloor[j + 1].id);
            }
        });
    }

    // 4. Trava de segurança (#8): todo caminho válido até o chefe precisa
    // passar por um número mínimo de nós de combate antes do Boss.
    // Se algum caminho ficar abaixo do mínimo, o nó não-combate mais
    // próximo do chefe nesse caminho é convertido em BATTLE e a checagem
    // se repete, até todos os caminhos cumprirem o mínimo.
    const COMBAT_TYPES = ['BATTLE', 'ELITE'];
    const MIN_COMBATS_BEFORE_BOSS = 3;
    const nodeById = {};
    map.flat().forEach(n => { nodeById[n.id] = n; });
    const predecessors = {};
    map.flat().forEach(n => { predecessors[n.id] = []; });
    map.flat().forEach(n => n.next.forEach(nextId => predecessors[nextId].push(n.id)));
    const bossNode = map[numFloors - 1][0];
    const minCombatsTo = () => {
        const dist = {};
        map.forEach(floor => floor.forEach(n => {
            const own = COMBAT_TYPES.includes(n.type) ? 1 : 0;
            dist[n.id] = predecessors[n.id].length === 0
                ? own
                : own + Math.min(...predecessors[n.id].map(id => dist[id]));
        }));
        return dist;
    };
    for (let guard = 0; guard < 20; guard++) {
        const dist = minCombatsTo();
        if (dist[bossNode.id] >= MIN_COMBATS_BEFORE_BOSS) break;
        // Reconstrói um caminho com o mínimo de combates até o chefe
        const path = [bossNode];
        let cursor = bossNode;
        while (predecessors[cursor.id].length > 0) {
            const predId = predecessors[cursor.id].reduce((a, b) => dist[a] <= dist[b] ? a : b);
            cursor = nodeById[predId];
            path.unshift(cursor);
        }
        const convertible = [...path].reverse().find(n => n !== bossNode && !COMBAT_TYPES.includes(n.type));
        if (!convertible) break;
        convertible.type = 'BATTLE';
    }

    game.routeMap = map;
    game.currentFloor = -1;
}

// Ícones desenhados dos nós de exploração (SVG linha, sem emoji)
window.ROUTE_ICONS = {
    BATTLE: '<path d="M4.5 19.5 16 8 M16 8l2.5-2.5 M6.5 15.5l3 3"/><path d="M19.5 19.5 8 8 M8 8 5.5 5.5 M17.5 15.5l-3 3"/>',
    ELITE: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.4 4.4 3 5.4V19h2v-2h4v2h2v-3.6c1.6-1 3-2.8 3-5.4a7 7 0 0 0-7-7Z"/><circle cx="9.3" cy="11" r="1.2" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11" r="1.2" fill="currentColor" stroke="none"/><path d="M11 19v-2 M13 19v-2"/>',
    EVENT: '<path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" transform="translate(0 1.5)"/><path d="M12 17.5v.02" transform="translate(0 1.5)"/>',
    TREASURE: '<path d="M7 4h10l4 5-9 12L3 9Z M3 9h18 M7 4l5 5 5-5 M12 21 8 9 M12 21l4-12"/>',
    SHOP: '<circle cx="12" cy="12" r="7.5"/><path d="M12 8.5v7 M9.8 10.2c.4-1 1.2-1.7 2.2-1.7 1.4 0 2.3.9 2.3 2 0 2.6-4.5 1.7-4.5 4.3.4 1 1.2 1.7 2.2 1.7 1 0 1.9-.5 2.3-1.4"/>',
    BOSS: '<path d="M4 18h16 M4 18 2.5 8l5.5 4 4-6.5 4 6.5 5.5-4L20 18"/>',
    LAB: '<path d="M10 3v5.5L4.8 18.5A2 2 0 0 0 6.5 21.5h11a2 2 0 0 0 1.7-3L14 8.5V3 M8 3h8 M7.5 14.5h9"/>'
};

function renderRouteMap() {
    const container = $('map-nodes-container');
    const svg = $('map-lines');
    container.innerHTML = '';
    svg.innerHTML = '';

    const nodeElements = {};
    game.routeMap.forEach(floor => {
        const floorDiv = document.createElement('div');
        floorDiv.className = 'map-floor';

        floor.forEach(node => {
            const nType = NODE_TYPES[node.type];
            const btn = document.createElement('div');
            btn.className = `map-node t-${node.type} ${node.status}`;
            btn.id = `node_${node.id}`;
            btn.innerHTML = `
                <div class="map-node-shape">
                    <div class="map-node-face">
                        <svg viewBox="0 0 24 24">${window.ROUTE_ICONS[node.type] || ''}</svg>
                    </div>
                </div>
                <div class="node-name" style="color:${nType.color}">${nType.name}</div>`;

            if (node.status === 'reachable') {
                btn.onclick = () => activateNode(node);
            }

            floorDiv.appendChild(btn);
            nodeElements[node.id] = { el: btn, data: node };
        });
        container.appendChild(floorDiv);
    });

    setTimeout(() => {
        const svgRect = svg.getBoundingClientRect();
        let linesHTML = '';
        game.routeMap.forEach(floor => {
            floor.forEach(node => {
                const startEl = $(`node_${node.id}`);
                node.next.forEach(nextId => {
                    const endEl = $(`node_${nextId}`);
                    if (startEl && endEl) {
                        const sRect = startEl.getBoundingClientRect();
                        const eRect = endEl.getBoundingClientRect();
                        const sx = sRect.left - svgRect.left + (sRect.width / 2);
                        const sy = sRect.top - svgRect.top + (sRect.height / 2);
                        const ex = eRect.left - svgRect.left + (eRect.width / 2);
                        const ey = eRect.top - svgRect.top + (eRect.height / 2);

                        let isActiveLine = (node.status === 'completed' && nodeElements[nextId].data.status !== 'locked');
                        let lineClass = isActiveLine ? 'map-line active' : 'map-line';

                        linesHTML += `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" class="${lineClass}"></line>`;
                    }
                });
            });
        });
        svg.innerHTML = linesHTML;
    }, 100);

    hide('game-container');
    hide('result-screen');
    hide('management-screen');
    hide('shop-screen');
    show('route-map-screen');
}

async function activateNode(node) {
    game.routeMap.forEach(floor => floor.forEach(n => {
        if (n.status === 'reachable') n.status = 'locked';
    }));
    node.status = 'completed';
    game.currentFloor = node.floor;
    game.currentRouteType = node.type;

    node.next.forEach(nextId => {
        let nData = game.routeMap.flat().find(x => x.id === nextId);
        if (nData) nData.status = 'reachable';
    });

    autoSave();
    hide('route-map-screen');

    if (!game.eventFlags) game.eventFlags = {};

    if (node.type === 'BATTLE' || node.type === 'ELITE' || node.type === 'BOSS') {
        if (node.type === 'BATTLE') game.eventFlags.easyBattle = true;
        if (node.type === 'ELITE') game.eventFlags.eliteNode = true;
        if (node.type === 'BOSS') game.isBossStage = true;

        openManagement();
    }
    else if (node.type === 'EVENT') { showRandomEvent(); }
    else if (node.type === 'TREASURE') {
        let lockedKeys = typeof RECIPES !== 'undefined' ? Object.keys(RECIPES).filter(k => RECIPES[k].isLocked && !game.inventory.some(i => i.isScroll && i.recipeKey === k)) : []; if (lockedKeys.length > 0 && Math.random() < 0.5) { // 50% de chance de ser uma Planta
            let rKey = lockedKeys[Math.floor(Math.random() * lockedKeys.length)];
            game.inventory.push({ id: `SCROLL_${rKey}`, isScroll: true, recipeKey: rKey, level: 1 });
            if (typeof showZeldaPopup === 'function') await showZeldaPopup('📜', "Planta Encontrada!", `Você achou o projeto arcano para: ${RECIPES[rKey].name}`);
        } else {
            await window.giveRandomArtifact('rare');
        }
        renderRouteMap();
    }
    else if (node.type === 'SHOP') {
        openShop();
        const btnL = $('btn-leave-shop');
        if (btnL) {
            btnL.innerText = "Voltar ao Mapa →";
            btnL.onclick = () => { renderRouteMap(); };
        }
    }
    // CHAMA O NOVO LABORATÓRIO!
    else if (node.type === 'LAB') {
        openLaboratory();
    }
}

// ==========================================
// 7. FLUXO DE JOGO E FINAIS DOS ATOS
// ==========================================
async function triggerStageEnd(win) {
    let pL = game.units.find(u => u.isLeader && u.faction === 1) || { name: game.leaderData?.name || 'Líder', emoji: game.leaderData?.emoji || '👑', level: game.leaderData?.level || 1 };

    // --- 1. REGISTRO DE HISTÓRICO PARA TODOS OS MODOS ---
    if (game && game.isDuel) {
        let history = JSON.parse(localStorage.getItem('ht_duel_history') || '[]');
        let eL = game.units.find(u => u.isLeader && u.faction === 2) || { name: 'CPU', emoji: '💀' };
        history.unshift({ date: new Date().toLocaleString(), win: win, pName: pL.name, pEmoji: pL.emoji, eName: eL.name, eEmoji: eL.emoji });
        if (history.length > 20) history.pop();
        localStorage.setItem('ht_duel_history', JSON.stringify(history));

        // APAGA O SAVE DO DUELO IMEDIATAMENTE APÓS TERMINAR!
        localStorage.removeItem('ht_save_duel');

        show('result-screen'); hide('rs-menu-win'); hide('rs-menu-lose');
        $('rs-title').innerText = win ? "Vitória no Duelo!" : "Derrota no Duelo";
        $('rs-title').style.color = win ? '#4a9edd' : '#c0392b';
        $('rs-desc').innerText = win ? "Você esmagou o adversário com maestria tática na Arena!" : "Sua equipe foi superada. Estude uma nova formação.";
        show('rs-menu-win');

        let btn = $('btn-go-shop');
        let novoBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(novoBtn, btn);
        btn = novoBtn;
        btn.innerText = "Voltar ao Menu Principal";
        btn.onclick = () => location.reload();
        return;
    } else {
        // Registro de histórico de Campanha / Roguelite (Igual ao sistema do Duelo)
        let hKey = game.isRoguelite ? 'ht_rogue_history' : 'ht_camp_history';
        let history = JSON.parse(localStorage.getItem(hKey) || '[]');
        history.unshift({
            date: new Date().toLocaleString(),
            win: win,
            level: game.currentLevel,
            floor: game.currentFloor + 1,
            pName: pL.name,
            pEmoji: pL.emoji
        });
        if (history.length > 20) history.pop();
        localStorage.setItem(hKey, JSON.stringify(history));
    }

    show('result-screen'); hide('rs-menu-win'); hide('rs-menu-lose');
    if (win) {
        // --- 2. VERIFICAÇÃO DE VITÓRIA TOTAL NO JOGO (ATO 5 CHEFE) ---
        if (game.isBossStage && game.currentLevel >= 5) {
            let hof = JSON.parse(localStorage.getItem('ht_hall_of_fame') || '[]');

            // Grava os detalhes riquíssimos das feras implantadas no mapa da vitória
            hof.unshift({
                date: new Date().toLocaleString(),
                mode: game.isRoguelite ? 'Roguelite' : 'Campanha',
                leader: { name: pL.name, emoji: pL.emoji, level: pL.level },
                team: game.units.filter(u => u.faction === 1 && !u.isLeader).map(u => ({
                    name: u.name,
                    emoji: u.emoji,
                    level: u.level,
                    starLevel: u.starLevel || 1,
                    filter: u.filter || 'none',
                    equipment: (u.equipment || []).map(eq => ({ id: eq.id, level: eq.level }))
                }))
            });
            localStorage.setItem('ht_hall_of_fame', JSON.stringify(hof));

            // Limpa o save do modo correspondente por concluir com sucesso
            localStorage.removeItem(game.isRoguelite ? 'ht_save_rogue' : 'ht_save_camp');
        }

        // ========================================================
        // DROP DO ARTEFATO ÔMEGA (SE FOR NÓ DE CHEFE)
        // ========================================================
        if (game.currentRouteType === 'BOSS' || game.isBossStage) {
            let omegaArt = ARTIFACTS.find(a => a.tier === 'omega' && a.region === game.currentRegionId);

            if (omegaArt) {
                // BLINDAGEM 1: Cria a mochila da partida atual se ela não existir
                if (!game.activeArtifacts) game.activeArtifacts = [];

                // Verifica se o jogador já não tem esse artefato
                if (!game.activeArtifacts.includes(omegaArt.id)) {
                    game.activeArtifacts.push(omegaArt.id);

                    // BLINDAGEM 2: Cria o inventário global (Hall da Fama) se não existir
                    if (typeof stats !== 'undefined') {
                        if (!stats.unlockedArtifacts) stats.unlockedArtifacts = [];

                        if (!stats.unlockedArtifacts.includes(omegaArt.id)) {
                            stats.unlockedArtifacts.push(omegaArt.id);
                            localStorage.setItem('ht_stats', JSON.stringify(stats));
                        }
                    }

                    // Dispara um alerta visual ÉPICO para o jogador
                    setTimeout(() => {
                        let div = document.createElement('div');
                        div.style.cssText = `position:fixed; top:40%; left:50%; transform:translate(-50%, -50%); background:rgba(0,0,0,0.9); border:2px solid var(--gold); padding:30px; text-align:center; z-index:10000; color:white; border-radius:10px; box-shadow: 0 0 30px var(--gold); animation: cineFade 4s forwards; pointer-events:none;`;
                        div.innerHTML = `
                            <h3 style="color:var(--gold); margin:0 0 10px 0; font-family:'Cinzel', serif;">ARTEFATO ÔMEGA OBTIDO!</h3>
                            <div style="font-size:40px; margin-bottom:10px;">${omegaArt.icon}</div>
                            <h2 style="margin:0 0 10px 0;">${omegaArt.name}</h2>
                            <p style="color:#ccc; font-size:14px; max-width:300px; margin:0 auto;">${omegaArt.desc}</p>
                        `;
                        document.body.appendChild(div);
                        setTimeout(() => div.remove(), 4500);
                    }, 1000);
                }
            }
        }

        if (typeof countKingdomBuildings === 'function' && game.kingdomMap) {
            let pWood = window.countKingdomBuildings('LUMBERMILL') * 3;
            let pStone = 0, pFerro = 0, pMineGold = 0;
            game.kingdomMap.forEach(h => {
                if (h.building === 'MINE') {
                    let lvl = h.bLevel || 1;
                    pStone += 3;
                    if (lvl >= 2) pFerro += 2;
                    if (lvl >= 3) pMineGold += 5;
                }
            });
            let pScales = window.countKingdomBuildings('FISHINGCAMP') * 3;
            let pSand = window.countKingdomBuildings('SANDPIT') * 3;
            let pGold = (window.countKingdomBuildings('MINE') * 10) + (window.countKingdomBuildings('PORT') * 5);

            // --- NOVO: COLETA DA BIBLIOTECA E ARMADILHEIRO ---
            let pDna = window.countKingdomBuildings('LIBRARY') * 1;
            let pTraps = window.countKingdomBuildings('TRAP_MAKER') * 1;

            if (!game.resources) game.resources = {};
            game.resources.wood = (game.resources.wood || 0) + pWood;
            game.resources.stone = (game.resources.stone || 0) + pStone;
            game.resources.scales = (game.resources.scales || 0) + pScales;
            game.resources.sand = (game.resources.sand || 0) + pSand;
            game.resources.ferro = (game.resources.ferro || 0) + pFerro;
            game.gold = (game.gold || 0) + pGold;

            game.dna = (game.dna || 0) + pDna;

            let mineMsg = `${pStone}⛰️`;
            if (pFerro > 0) mineMsg += ` ${pFerro}🛡️`;
            let extraMsg = "";
            if (pDna > 0) extraMsg += ` | +${pDna} 🧬`;
            if (pTraps > 0) {
                if (!game.fieldItems) game.fieldItems = { isca: 0, rede: 0, potion: 0, bandage: 0, scroll: 0, sphere: 0 };
                game.fieldItems.isca += pTraps;
                game.fieldItems.rede += pTraps;
                extraMsg += ` | +${pTraps}🍖/🕸️`;
            }

            if (pWood || pStone || pScales || pSand || pGold || pDna || pTraps) {
                setTimeout(() => showMessage(`Reino: ${pWood}🌲 ${pStone}⛰️ ${pScales}🐟 ${pSand}⏳ ${pGold}💰${extraMsg}`, '#2ecc71'), 1500);
            }
        }

        if (game.pendingDrop) {
            if (typeof window.giveRandomArtifact === 'function') window.giveRandomArtifact(game.pendingDrop);
            game.pendingDrop = null;
        }

        // TELA ÉPICA DE VITÓRIA (Smash Bros style)
        if (typeof showVictoryScreen === 'function') {
            await showVictoryScreen();
        }

        $('rs-title').innerText = "Vitória!"; $('rs-title').style.color = '#c9a227';
        show('rs-menu-win');
        let survivors = game.units.filter(u => u.faction === 1);
        deployedRoster = survivors.map(u => { u.furyAtk = 0; u.hasAttacked = false; u.status = null; u.spellsCast = 0; return u; });

        let btn = $('btn-go-shop');
        let novoBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(novoBtn, btn);
        btn = novoBtn;

        if (game.isBossStage || game.currentRouteType === 'BOSS') {
            // MARCA A REGIÃO COMO DOMINADA!
            if (game.currentRegionId && !game.conqueredRegions.includes(game.currentRegionId)) {
                game.conqueredRegions.push(game.currentRegionId);
            }

            if (game.currentRegionId !== 'CENTER') {
                $('rs-desc').innerText = `O Líder rival caiu e o setor foi purificado!\nVocê conquistou recursos abundantes.`;
                btn.innerText = "Retornar ao Tabuleiro Hexis 🌍";
                btn.onclick = () => {
                    game.currentFloor = -1;
                    game.isBossStage = false;
                    game.currentRegionId = null;
                    autoSave();
                    // Volta para escolher o próximo território!
                    openContinentMap();
                };
            } else {
                $('rs-desc').innerText = `PARABÉNS! Você derrotou o Leviatã Umbral e restaurou o Coração do Infinito!\nO Tabuleiro de Hexis foi unificado.`;
                btn.innerText = "🏆 Finalizar Jornada";

                let rogs = JSON.parse(localStorage.getItem('ht_artifacts_rogue') || '[]');
                if (!rogs.includes('art_omega')) {
                    rogs.push('art_omega');
                    localStorage.setItem('ht_artifacts_rogue', JSON.stringify(rogs));
                }

                btn.onclick = () => {
                    const sk = game.isRoguelite ? 'ht_save_rogue' : 'ht_save_camp';
                    localStorage.removeItem(sk);
                    location.reload();
                };
            }
        } else {
            $('rs-desc').innerText = `Avançando pelas linhas inimigas...`;
            btn.innerText = "Retornar ao Acampamento 🏰";
            btn.onclick = () => { openKingdom(); };
        }
    } else {
        $('rs-title').innerText = "Derrota"; $('rs-title').style.color = '#c0392b';
        if (game.isRoguelite) { $('rs-desc').innerText = 'Seu líder caiu. Fim da Run.'; $('btn-retry').innerText = '↺ Iniciar Nova Run'; localStorage.removeItem('ht_save_rogue'); }
        else { $('rs-desc').innerText = 'Seu exército recuou. Tente a fase novamente.'; $('btn-retry').innerText = '↺ Tentar Novamente'; }
        show('rs-menu-lose');
    }
}

// ==========================================
// TELA DE LOADING DA BATALHA
// ==========================================
// Pré-carrega o primeiro frame de cada terreno presente no mapa + os sprites
// das unidades; os frames restantes das animações continuam carregando em
// segundo plano (o engine repinta sozinho quando cada um chega).
window.showBattleLoading = function () {
    const el = $('battle-loading');
    if (!el) return;
    el.classList.remove('hidden');
    el.classList.remove('bl-done');
    window.setBattleLoadingProgress(0, 0);
};

window.setBattleLoadingProgress = function (loaded, total) {
    const fill = $('bl-bar-fill'), pct = $('bl-pct');
    if (!fill || !pct) return;
    const p = total > 0 ? Math.round((loaded / total) * 100) : 0;
    fill.style.width = p + '%';
    pct.textContent = total > 0 ? (p + '%') : '...';
};

window.hideBattleLoading = function () {
    const el = $('battle-loading');
    if (!el || el.classList.contains('hidden')) return;
    el.classList.add('bl-done');
    setTimeout(() => { el.classList.add('hidden'); el.classList.remove('bl-done'); }, 280);
};

function collectBattleAssetUrls() {
    const urls = new Set();
    try {
        if (game && game.map) {
            for (const hex of game.map.values()) {
                const t = hex.terrain;
                if (!t) continue;
                if (t.customSprite) urls.add(t.customSprite);
                if (t.frames && t.frames[0]) urls.add(t.frames[0]);
                if (t.variantFrames) t.variantFrames.forEach(v => { if (v && v[0]) urls.add(v[0]); });
            }
        }
        if (game && game.units) {
            for (const u of game.units) {
                const s = (typeof u.getSprite === 'function') ? u.getSprite() : u.sprite;
                if (s) urls.add(s);
            }
        }
    } catch (e) { /* defensivo: nunca bloquear a entrada */ }
    return [...urls].filter(Boolean);
}

window.preloadBattleAssets = function () {
    const list = collectBattleAssetUrls();
    const total = list.length;
    if (total === 0) return Promise.resolve();
    let loaded = 0;
    window.setBattleLoadingProgress(0, total);
    return Promise.all(list.map(src => new Promise(res => {
        const img = new Image();
        const done = () => { loaded++; window.setBattleLoadingProgress(loaded, total); res(); };
        img.onload = done;
        img.onerror = done;
        img.src = src;
    })));
};

window.queueRestOfBattleFrames = function () {
    try {
        if (!game || !game.map) return;
        for (const hex of game.map.values()) {
            const t = hex.terrain;
            if (!t) continue;
            const queue = [];
            if (t.frames) queue.push(...t.frames);
            if (t.variantFrames) t.variantFrames.forEach(v => { if (v) queue.push(...v); });
            queue.forEach(f => { const i = new Image(); i.src = f; });
        }
    } catch (e) { /* silencioso */ }
};

function advanceCampaign() {
    game.isAnimating = true; // Trava o jogo imediatamente!
    const tb = $('turn-blocker');
    if (tb) tb.style.display = 'block'; // Impede ações do usuário
    lastState = null;
    const undoBtn = $('btn-undo');
    if (undoBtn) undoBtn.disabled = true;

    if (game.currentLevel > stats.maxLevel) {
        stats.maxLevel = game.currentLevel;
        localStorage.setItem('ht_stats', JSON.stringify(stats));
    }

    game.spellCooldowns = {};

    // BLINDAGEM MÁXIMA DE TELAS
    hide('management-screen');
    hide('route-map-screen');
    hide('event-screen');
    hide('continent-map-screen');
    hide('kingdom-screen');
    showBattleLoading();
    show('game-container');

    setTimeout(async () => {
        const r = deployedRoster.map(m => new Unit({ ...m, q: 0, r: 0, hasAttacked: false, status: null, isNew: false }));
        // Salva o roster inicial desta batalha para a tela de vitória
        game.battleStartRoster = r.map(u => ({ name: u.name, baseName: u.baseName, level: u.level, isLeader: u.isLeader }));
        game.generateCampaignMap(r);
        renderer.initCamera(true);

        // LOADING: pré-carrega tiles/sprites do mapa gerado antes de revelar
        await preloadBattleAssets();
        hideBattleLoading();
        queueRestOfBattleFrames();

        // INTRO ORDENADA: segura o banner de turno do updateUI — a fila
        // mostra tudo na sequência certa (chefe → objetivo → turno)
        game._battleIntroPlaying = true;
        updateUI();
        autoSave();

        if (window.battleBanners) {
            window.battleBanners.reset();
            const epicUnit = game.units.find(u => u.faction === 0 && (u.isBoss || u.isElite));
            if (epicUnit) window.battleBanners.push(() => playBossIntroCine(epicUnit), 2400);
            // DESAFIANTE: intro cinematográfica própria (se existir na batalha)
            const challenger = game.units.find(u => u.isChallenger && u.hp > 0);
            if (challenger) window.battleBanners.push(() => playBossIntroCine(challenger), 2400);
            window.battleBanners.push(() => showObjectiveBannerText(objectiveText()), 2900);
            // "Seu Turno" entra DEPOIS do objetivo na sequência da intro
            window.battleBanners.push(() => {
                if (typeof showMessage === 'function') showMessage('Seu Turno', 'var(--player-color)');
            }, 2000);
            await window.battleBanners.drain();
        }
        game._turnBannerShown = true;
        game._battleIntroPlaying = false;

        // NÉVOA: calcular a visão imediatamente ao entrar na batalha
        // (se começou à noite, já escurece antes do primeiro clique)
        game.updateVisibility();
        if (renderer) renderer.draw();

        // Libera as travas pro jogador jogar
        game.isAnimating = false;
        if (tb) tb.style.display = 'none';
    }, 50);
}

function startGame(load, isRoguelite = false, leaderId = null, isDuel = false, opponentId = null) {
    game.isDuel = isDuel;
    game.opponentId = opponentId;
    hide('mode-screen'); hide('main-menu'); hide('result-screen');
    const sk = isDuel ? 'ht_save_duel' : (isRoguelite ? 'ht_save_rogue' : 'ht_save_camp'); game.isAnimating = false; const tb = $('turn-blocker'); if (tb) tb.style.display = 'none';
    lastState = null; const undoBtn = $('btn-undo'); if (undoBtn) undoBtn.disabled = true;
    game.manaPool = {}; game.spentMana = {}; game.spellCooldowns = {}; game.activeSpell = null; game.lastDeadAlly = null; game.turnCount = 0;
    window.fullCombatHistory = [];
    game.isDuel = isDuel;

    if (!ARTIFACTS.find(a => a.id === 'art_omega')) {
        ARTIFACTS.push({ id: 'art_omega', name: 'Coração do Infinito', icon: '🌌', desc: '+20 HP, +5 ATK e +1 Limite de Exército.', cost: 999, rarity: 'legendary', color: '#ff00ff', type: 'equip', onEquip: (u, lvl) => { u.maxHp += 20 * lvl; u.hp += 20 * lvl; u.atk += 5 * lvl; }, onUnequip: (u, lvl) => { u.maxHp -= 20 * lvl; u.atk -= 5 * lvl; u.hp = Math.min(u.hp, u.maxHp); } });
    }

    if (load) {
        const d = JSON.parse(localStorage.getItem(sk));
        game.resources = d.resources || { wood: 0, stone: 0, scales: 0, sand: 0, blood: 0 };
        game.kingdomMap = new Map(d.kingdomMap || []);
        game.currentLevel = d.level;
        game.cols = d.cols;
        game.rows = d.rows;
        game.gold = d.gold || 0;
        game.dna = d.dna || 0;
        game.isRoguelite = d.isRoguelite || false;
        game.conqueredRegions = d.conqueredRegions || [];
        game.currentRegionId = d.currentRegionId || null;
        game.routeMap = d.routeMap;
        game.currentFloor = d.currentFloor;
        game.inventory = d.inventory || [];
        game.isBossStage = d.isBossStage || false;
        game.currentRouteType = d.currentRouteType || 'BATTLE';
        game.currentObjective = d.currentObjective || null;
        game._objectiveStageId = d._objectiveStageId || null;
        game.manaPool = d.manaPool || {};
        game.spentMana = d.spentMana || {};
        game.turnCount = d.turnCount || 1;
        game.spellCooldowns = d.spellCooldowns || {};
        // <-- CARREGA A MOCHILA (ou cria vazia)
        game.fieldItems = d.fieldItems || { isca: 0, rede: 0, potion: 0, bandage: 0, scroll: 0, sphere: 0, picanha: 0, feromonio: 0, adrenalina: 0, apito: 0, trap_stun: 0, trap_teleport: 0, silence: 0 };

        // Carrega os pergaminhos aprendidos
        if (d.unlockedRecipes && typeof RECIPES !== 'undefined') {
            Object.keys(d.unlockedRecipes).forEach(k => {
                if (RECIPES[k]) RECIPES[k].isLocked = d.unlockedRecipes[k];
            });
        }

        const stInd = $('stage-indicator'); if (stInd) stInd.innerText = `ATO ${toRoman(game.currentLevel)} - NÓ ${game.currentFloor + 1}`;
        game.map.clear();
        if (d.leaderId) game.leaderData = LEADERS.find(l => l.id === d.leaderId) || LEADERS[0];
        d.map.forEach(h => game.map.set(`${h.q},${h.r}`, new Hex(h.q, h.r, TERRAINS[h.tId], h.owner)));
        game.units = d.units.map(u => new Unit({ ...u, isNew: false }));
        rosterMemory = (d.rosterMemory || []).map(u => new Unit({ ...u, isNew: false }));
        deployedRoster = (d.deployedRoster || game.units.filter(u => u.faction === 1)).map(u => new Unit({ ...u, isNew: false }));
        if (d.items) d.items.forEach(([k, v]) => game.items.set(k, v));
        let wildBoss = game.units.find(u => u.isBoss && u.faction === 0);
        if (game.currentObjective === 'BOSS' && wildBoss) {
            wildBoss.isObjectiveTarget = true;
        }
        game.currentTurn = 1;
        game.gameOver = false; game.selectPlayerLeader();
        updateUI(); renderer.initCamera(true); show('game-container');
        showBattleLoading();
        preloadBattleAssets().then(() => { hideBattleLoading(); queueRestOfBattleFrames(); });
    } else {
        if (localStorage.getItem(sk)) localStorage.removeItem(sk);
        game.currentLevel = 1; game.gold = 0; game.dna = 0; game.isRoguelite = isRoguelite; rosterMemory = []; deployedRoster = []; game.inventory = [];
        game.conqueredRegions = [];
        game.currentRegionId = null;
        // SE FOR DUELO, COMEÇA COM 50 DE OURO
        game.gold = isDuel ? 50 : 0;

        game.resources = { wood: 0, stone: 0, scales: 0, sand: 0, blood: 0 };
        game.generateKingdomMap();
        game.kingdomMap = new Map();
        if (leaderId) game.leaderData = LEADERS.find(l => l.id === leaderId) || LEADERS[0];

        generateRouteMap();

        let lD = game.leaderData;
        let initialSpells = [];

        // 1. Mapeamento de Assinaturas (O que é ÚNICO de cada líder)
        const assinaturas = {
            'Metamorfo': ['sl_forma_urso', 'sl_forma_falcao', 'sl_forma_dragao'],
            'Carrasco': ['sl_execucao'],
            'Invocador': ['sl_evocar_dragao', 'sl_evocar_lobo', 'sl_evocar_golem'],
            'Sereia': ['sl_cancao_sereia'],
            'Bruxa': ['sl_caldeirao'],
            'Fada': ['sl_turno_extra'],
            'Lord Vampiro': ['sl_mordida_vamp'],
            'Paladina': ['sl_bencao_paladina'],
            'Almirante': ['sl_bombardeio'],
            'Arqueira': ['sl_tiro_preciso'],
            'Piromante': ['sl_bola_fogo'],
            'Chefe Orc': ['sl_grito_orc'],
            'Necromante': ['sl_erguer_esq'],
            'Arquimago': ['sl_explosao_arcana'],
            'Rainha do Gelo': ['sl_barreira_gelo'],
            'Matriarca Harpia': ['sl_vendaval'],
            'Xamã da Tempestade': ['sl_furia_tempestade']
        };

        // Criamos uma lista de TODAS as magias assinaturas para garantir que ninguém mais as tenha
        const todasAssinaturas = Object.values(assinaturas).flat();

        // 2. Adiciona as Assinaturas do Líder escolhido
        if (assinaturas[lD.name]) {
            initialSpells = [...assinaturas[lD.name]];
        }

        // 3. Adiciona magias genéricas de Nível 1 (limite máximo de 2 magias iniciais no total)
        // REGRAS:
        // - Tem que ser Nível 1
        // - Tem que bater com as tags do líder
        // - NÃO pode ser uma magia de assinatura de outro líder
        // - Limite: no máximo 2 magias iniciais por líder
        if (lD.tags && initialSpells.length < 2) {
            SPELLS.forEach(s => {
                if (initialSpells.length >= 2) return;
                // Descobre quem é o verdadeiro dono dessa magia (se houver)
                let donoDaAssinatura = Object.keys(assinaturas).find(k => assinaturas[k].includes(s.id));

                // Filtros rigorosos
                const ehCompativel = s.level === 1 && s.tags.some(t => lD.tags.includes(t)) && !s.noStart;
                const podeAprender = !donoDaAssinatura || (donoDaAssinatura === lD.baseName);

                if (ehCompativel && podeAprender && !initialSpells.includes(s.id)) {
                    initialSpells.push(s.id);
                }
            });
        }


        deployedRoster.push(new Unit({
            q: 0, r: 0,
            faction: 1,
            isLeader: true,
            name: lD.name,
            emoji: lD.emoji,
            hp: lD.hp,
            maxHp: lD.hp,
            abilities: [...(lD.abilities || [])],
            mp: lD.mp || 3,
            maxMp: lD.mp || 3,
            atk: lD.atk,
            range: lD.range,
            isNew: true,
            tags: lD.tags || [],
            fav: lD.fav || [],
            knownSpells: initialSpells,
            grimTags: [...(lD.tags || [])]
        }));

        if (isDuel) {
            // Vai direto pro Mercador!
            openShop();
            const btnL = document.getElementById('btn-leave-shop');
            btnL.innerText = "⚔️ Ir para a Arena";
            btnL.onclick = () => {
                // 1. AUTO-DEPLOY: Pega tudo que você comprou na Box e joga para o Campo automaticamente
                rosterMemory.forEach(u => {
                    if (!deployedRoster.includes(u)) {
                        deployedRoster.push(u);
                    }
                });
                rosterMemory = []; // Esvazia a box para o duelo iniciar limpo

                hide('shop-screen');

                // 2. GERA O MAPA PRIMEIRO: Popula as unidades do jogador e da IA em game.units
                game.generateDuelMap();

                // 3. TELA VERSUS
                window.showVersusScreen(() => {
                    show('game-container');
                    renderer.initCamera(true);
                    updateUI();
                });
            };
        } else {
            openContinentMap();
        }
    }

}

// ==========================================
// SISTEMA DE GERENCIAMENTO DO REINO 2.0
// ==========================================

window.buildingImageCache = window.buildingImageCache || {};

window.getBuildingImage = function (id, level, rendererInstance) {
    let key = `${id}_${level}`;
    if (window.buildingImageCache[key]) return window.buildingImageCache[key];

    let img = new Image();
    let basePath = `img/buildings/${id.toLowerCase()}`;
    img.src = `${basePath}_${level}.jpeg`;

    img.onload = () => {
        // Quando a imagem baixar pela primeira vez, força o canvas do reino a atualizar!
        if (rendererInstance) rendererInstance.draw();
    };

    img.onerror = () => {
        // Fallback Inteligente: Se não achar nv 2 ou 3, tenta forçar o nv 1
        if (level > 1 && img.src.includes(`_${level}.jpeg`)) {
            img.src = `${basePath}_1.jpeg`;
        }
    };

    window.buildingImageCache[key] = img;
    return img;
};

let kingdomHexSize = 45;
let kingdomOffsetX = 0, kingdomOffsetY = 0;
let selectedBuilding = null;
let kRenderer = null;
let isKDragging = false;
let startKX, startKY, initKOffX, initKOffY;
let initKPinch = null, initKSize = null;

// Função para popups de recursos flutuantes na tela do Reino
window.showKingdomPopup = function (txt, hex, col) {
    if (!kRenderer) return;
    const p = kRenderer.getPos(hex.q, hex.r);
    const el = document.createElement('div');
    el.className = 'dmg-popup';
    el.innerText = txt;
    el.style.color = col;
    el.style.left = p.x + 'px';
    el.style.top = (p.y - 20) + 'px';
    el.style.transition = 'top 1.5s ease-out, opacity 1.5s ease-out';
    $('popup-layer').appendChild(el);
    setTimeout(() => { el.style.top = (p.y - 70) + 'px'; el.style.opacity = '0'; }, 50);
    setTimeout(() => el.remove(), 1500);
};

window.updateKingdomResourcesUI = function () {
    let res = game.resources || {};
    if ($('k-res-gold')) $('k-res-gold').innerText = game.gold || 0;
    if ($('k-res-wood')) $('k-res-wood').innerText = res.wood || 0;
    if ($('k-res-stone')) $('k-res-stone').innerText = res.stone || 0;
    if ($('k-res-scales')) $('k-res-scales').innerText = res.scales || 0;
    if ($('k-res-sand')) $('k-res-sand').innerText = res.sand || 0;
    if ($('k-res-garras')) $('k-res-garras').innerText = res.garras || 0;
    if ($('k-res-asas')) $('k-res-asas').innerText = res.asas || 0;
    if ($('k-res-ferro')) $('k-res-ferro').innerText = res.ferro || 0;
    if ($('k-res-ervas')) $('k-res-ervas').innerText = res.ervas || 0;
    if ($('k-res-po_magico')) $('k-res-po_magico').innerText = res.po_magico || 0;
};

function openKingdom() {
    hide('result-screen');
    hide('route-map-screen');
    hide('game-container');
    show('kingdom-screen');
    updateKingdomResourcesUI();

    // 1. Gera o mapa do Reino se não existir no save
    if (!game.kingdomMap || game.kingdomMap.size === 0) {
        game.kingdomMap = new Map();
        const kCols = 13, kRows = 9;
        for (let r = 0; r < kRows; r++) {
            const off = Math.floor(r / 2);
            for (let q = -off; q < kCols - off; q++) {
                const rnd = Math.random();
                let t = TERRAINS.PLAINS;
                if (rnd > 0.90) t = TERRAINS.MOUNTAIN;
                else if (rnd > 0.80) t = TERRAINS.SNOW;
                else if (rnd > 0.65) t = TERRAINS.WATER;
                else if (rnd > 0.50) t = TERRAINS.FOREST;
                else if (rnd > 0.35) t = TERRAINS.DESERT;
                game.kingdomMap.set(`${q},${r}`, { q: q, r: r, terrain: t, building: null, bLevel: null });
            }
        }
    }

    // Garante apenas um Castelo Real no centro do mapa (coordenadas 4,4)
    let hasCastle = Array.from(game.kingdomMap.values()).some(h => h.building === 'CASTLE');
    if (!hasCastle) {
        let centerHex = game.kingdomMap.get("4,4") || Array.from(game.kingdomMap.values())[0];
        if (centerHex) { centerHex.building = 'CASTLE'; centerHex.bLevel = 1; }
    }

    // Atualiza os contadores de recursos na tela
    let res = game.resources || {};
    if ($('k-res-gold')) $('k-res-gold').innerText = game.gold || 0;
    if ($('k-res-dna')) $('k-res-dna').innerText = game.dna || 0;
    if ($('k-res-wood')) $('k-res-wood').innerText = res.wood || 0;
    if ($('k-res-stone')) $('k-res-stone').innerText = res.stone || 0;
    if ($('k-res-scales')) $('k-res-scales').innerText = res.scales || 0;
    if ($('k-res-sand')) $('k-res-sand').innerText = res.sand || 0;

    // Inicializa o motor gráfico e os inputs de câmera livre
    setTimeout(() => {
        const canvasEl = $('kingdomCanvas');
        if (!canvasEl) return;

        if (!kRenderer) {
            kRenderer = new KingdomRenderer(canvasEl, game);

            // --- MOTOR DE PARTÍCULAS E SINALIZADORES VISUAIS ---
            kRenderer.currentEffect = null;
            kRenderer.animateHex = function (hex, type = "build") {
                let startTime = Date.now();
                let duration = 500;
                let color = type === "build" ? "#2ecc71" : "var(--gold-light)";
                let interval = setInterval(() => {
                    let elapsed = Date.now() - startTime;
                    if (elapsed >= duration || !kRenderer || $('kingdom-screen').classList.contains('hidden')) {
                        clearInterval(interval);
                        kRenderer.currentEffect = null;
                        kRenderer.draw();
                        return;
                    }
                    kRenderer.currentEffect = { hex: hex, progress: elapsed / duration, color: color, type: type };
                    kRenderer.draw();
                }, 1000 / 30);
            };

            // Injeta o renderizador de efeitos e imagens sobre o desenho do mapa original
            let originalDraw = kRenderer.draw.bind(kRenderer);
            kRenderer.draw = function () {
                // 1. Oculta os emojis temporariamente pro motor base não desenhá-los!
                let tempIcons = {};
                game.kingdomMap.forEach((h, key) => {
                    if (h.building && BUILDINGS[h.building]) {
                        tempIcons[key] = BUILDINGS[h.building].icon;
                        BUILDINGS[h.building].icon = '';
                    }
                });

                // 2. Chama a renderização do fundo (A grama, fumaças, rios)
                originalDraw();

                // 3. Devolve os ícones imediatamente para não perder dados da memória
                game.kingdomMap.forEach((h, key) => {
                    if (h.building && tempIcons[key] !== undefined) {
                        BUILDINGS[h.building].icon = tempIcons[key];
                    }
                });

                let ctx = this.ctx;

                // 4. Desenha nossos novos Sprites das Construções por cima!
                game.kingdomMap.forEach(h => {
                    if (h.building) {
                        let p = this.getPos(h.q, h.r);
                        let lvl = h.bLevel || 1;
                        let img = window.getBuildingImage(h.building, lvl, this);

                        if (img.complete && img.naturalWidth > 0) {
                            let w = this.hexSize * 1.6; // Ajuste este valor se as casas ficarem muito grandes ou pequenas
                            let hImg = w;
                            ctx.drawImage(img, p.x - w / 2, p.y - hImg / 2 - (this.hexSize * 0.1), w, hImg);
                        } else {
                            // Se a imagem ainda está baixando, renderiza o Emoji padrão como "Loading"
                            ctx.font = `${this.hexSize * 0.8}px Arial`;
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(BUILDINGS[h.building].icon, p.x, p.y);
                        }
                    }
                });

                // 5. Continua o efeito normal de expansão / shockwave verde ao construir (Seu código já existente)
                if (this.currentEffect) {
                    let eff = this.currentEffect;
                    let p = this.getPos(eff.hex.q, eff.hex.r);
                    ctx.save();
                    ctx.beginPath();
                    let radius = this.hexSize * (1 + eff.progress * 1.3);
                    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
                    ctx.strokeStyle = eff.color;
                    ctx.lineWidth = 5 * (1 - eff.progress);
                    ctx.globalAlpha = 1 - eff.progress;
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.arc(p.x, p.y, this.hexSize * (1 - eff.progress), 0, Math.PI * 2);
                    ctx.fillStyle = eff.color;
                    ctx.globalAlpha = (1 - eff.progress) * 0.2;
                    ctx.fill();
                    ctx.restore();
                }
            };

            // --- CONTROLES DE MOUSE (PC) ---
            canvasEl.addEventListener('mousedown', e => {
                isKDragging = false;
                startKX = e.clientX; startKY = e.clientY;
                initKOffX = kRenderer.offsetX; initKOffY = kRenderer.offsetY;
            });

            window.addEventListener('mousemove', e => {
                if (startKX === undefined || !kRenderer || $('kingdom-screen').classList.contains('hidden')) return;
                const dx = e.clientX - startKX;
                const dy = e.clientY - startKY;
                if (Math.abs(dx) > 8 || Math.abs(dy) > 8) isKDragging = true;
                if (isKDragging) {
                    kRenderer.offsetX = initKOffX + dx;
                    kRenderer.offsetY = initKOffY + dy;
                    kRenderer.draw();
                }
            });

            window.addEventListener('mouseup', e => {
                if (startKX === undefined) return;
                startKX = undefined;
                if (!isKDragging) {
                    const rect = canvasEl.getBoundingClientRect();
                    processKingdomClick(e.clientX - rect.left, e.clientY - rect.top);
                }
            });

            canvasEl.addEventListener('wheel', e => {
                if ($('kingdom-screen').classList.contains('hidden')) return;
                e.preventDefault();
                kRenderer.hexSize = Math.max(25, Math.min(kRenderer.hexSize + (e.deltaY > 0 ? -4 : 4), 100));
                kRenderer.draw();
            }, { passive: false });

            // --- CONTROLES DE TOQUE (MOBILE) ---
            canvasEl.addEventListener('touchstart', e => {
                if (e.touches.length === 2) {
                    initKPinch = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                    initKSize = kRenderer.hexSize;
                } else if (e.touches.length === 1) {
                    isKDragging = false;
                    startKX = e.touches[0].clientX; startKY = e.touches[0].clientY;
                    initKOffX = kRenderer.offsetX; initKOffY = kRenderer.offsetY;
                }
            }, { passive: false });

            canvasEl.addEventListener('touchmove', e => {
                if ($('kingdom-screen').classList.contains('hidden')) return;
                e.preventDefault();
                if (e.touches.length === 2 && initKPinch) {
                    const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                    kRenderer.hexSize = Math.max(25, Math.min(initKSize * (dist / initKPinch), 100));
                    kRenderer.draw();
                } else if (e.touches.length === 1 && startKX !== undefined) {
                    const dx = e.touches[0].clientX - startKX;
                    const dy = e.touches[0].clientY - startKY;
                    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) isKDragging = true;
                    if (isKDragging) {
                        kRenderer.offsetX = initKOffX + dx;
                        kRenderer.offsetY = initKOffY + dy;
                        kRenderer.draw();
                    }
                }
            }, { passive: false });

            canvasEl.addEventListener('touchend', e => {
                if (e.touches.length === 0) initKPinch = null;
                if (startKX === undefined) return;
                if (!isKDragging && e.changedTouches.length === 1) {
                    const rect = canvasEl.getBoundingClientRect();
                    processKingdomClick(e.changedTouches[0].clientX - rect.left, e.changedTouches[0].clientY - rect.top);
                }
                startKX = undefined;
            });
        }

        function processKingdomClick(x, y) {
            let clickedHex = null, minDist = 999;
            game.kingdomMap.forEach(h => {
                const p = kRenderer.getPos(h.q, h.r);
                const d = Math.hypot(p.x - x, p.y - y);
                if (d < kRenderer.hexSize && d < minDist) { minDist = d; clickedHex = h; }
            });
            kRenderer.selectedHex = clickedHex;
            kRenderer.draw();
            if ($('building-menu')) {
                $('building-menu').classList.remove('hidden');
                renderBuildingMenu();
            }
        }

        // Injeta o botão de Gerenciamento na HUD inferior do Reino
        let btnMgmt = document.getElementById('btn-kingdom-mgmt');
        if (!btnMgmt) {
            const bottomBar = document.querySelector('#kingdom-screen > div:last-child');
            if (bottomBar) {
                btnMgmt = document.createElement('button');
                btnMgmt.id = 'btn-kingdom-mgmt';
                btnMgmt.className = 'btn-primary';
                btnMgmt.style.cssText = 'font-size: 12px !important; padding: 8px 20px !important; border-radius: 20px !important; box-shadow: 0 4px 10px rgba(0,0,0,0.8) !important;';
                btnMgmt.innerText = '🛡️ Gerenciar Equipe';
                bottomBar.insertBefore(btnMgmt, bottomBar.firstChild);
            }
        }
        if (btnMgmt) {
            btnMgmt.onclick = () => {
                hide('kingdom-screen');
                show('management-screen');
                show('btn-close-team');
                hide('btn-start-stage');

                // Configura o botão de fechar do gerenciamento para retornar ao Reino perfeitamente
                $('btn-close-team').onclick = () => {
                    hide('management-screen');
                    openKingdom();
                };
                renderManagement('prep');
            };
        }

        kRenderer.initCamera();
        kRenderer.draw();
        if ($('building-menu')) hide('building-menu');
    }, 150);
}

// Mecânica Unificada de Trocas Selecionadas do Mercado Global
window.executeMarketTrade = function (resType, amount, goldChange) {
    if (goldChange < 0 && game.gold < Math.abs(goldChange)) { alert("Ouro insuficiente!"); return; }
    if (amount < 0 && game.resources[resType] < Math.abs(amount)) { alert("Recursos insuficientes!"); return; }

    game.resources[resType] = (game.resources[resType] || 0) + amount;
    game.gold = (game.gold || 0) + goldChange;

    let hex = kRenderer.selectedHex;
    let icon = resType === 'wood' ? '🌲' : resType === 'stone' ? '⛰️' : resType === 'scales' ? '🐟' : '⏳';

    // Feedback visual instantâneo por popup flutuante
    if (amount > 0) {
        window.showKingdomPopup(`+${amount} ${icon} / ${goldChange}💰`, hex, 'var(--success)');
    } else {
        window.showKingdomPopup(`${amount} ${icon} / +${goldChange}💰`, hex, 'var(--gold-light)');
    }

    // Atualiza contadores numéricos
    let resObj = game.resources || {};
    if ($('k-res-gold')) $('k-res-gold').innerText = game.gold;
    if ($('k-res-wood')) $('k-res-wood').innerText = resObj.wood || 0;
    if ($('k-res-stone')) $('k-res-stone').innerText = resObj.stone || 0;
    if ($('k-res-scales')) $('k-res-scales').innerText = resObj.scales || 0;
    if ($('k-res-sand')) $('k-res-sand').innerText = resObj.sand || 0;

    kRenderer.animateHex(hex, "build");
    autoSave();
    renderBuildingMenu();
};

function renderBuildingMenu() {
    const menu = $('building-menu');
    menu.innerHTML = '';

    if (!kRenderer) return;
    const hex = kRenderer.selectedHex;

    if (!hex) { menu.innerHTML = '<div style="color:#aaa; padding:10px;">Selecione um lote no mapa para interagir.</div>'; return; }

    // === MENU DE UPGRADE (Se o lote já tiver uma construção) ===
    if (hex.building) {
        let bData = BUILDINGS[hex.building];
        if (!bData) { menu.innerHTML = '<div style="color:var(--warning); padding:10px;">Estrutura desconhecida.</div>'; return; }

        let bLvl = hex.bLevel || 1;
        let maxLvl = bData.id === 'CASTLE' ? 1 : 3;

        // URL das Imagens com Fallback HTML
        let imgSrc = `img/buildings/${bData.id.toLowerCase()}_${bLvl}.jpeg`;
        let fallbackSrc = `img/buildings/${bData.id.toLowerCase()}_1.jpeg`;

        let html = `<div style="display:flex; flex-direction:column; min-width:170px; background:rgba(15,15,20,0.95); border:1px solid var(--gold-dark); padding:8px 12px; border-radius:8px; box-shadow: 0 5px 15px rgba(0,0,0,0.9); backdrop-filter:blur(5px);">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
                <div style="position:relative; width:40px; height:40px; border-radius:5px; background:rgba(0,0,0,0.5); display:flex; justify-content:center; align-items:center; overflow:hidden;">
                    <img src="${imgSrc}" onerror="this.onerror=null; this.src='${fallbackSrc}';" style="width:100%; height:100%; object-fit:contain; z-index:2;">
                    <span style="font-size:26px; position:absolute; z-index:1; opacity:0.3;">${bData.icon}</span>
                </div>
                <div style="text-align:left; line-height:1.2;">
                    <span style="font-size:12px; color:var(--gold-light); font-weight:bold;">${bData.name}</span><br>
                    <span style="color:#fff; background:#444; padding:1px 4px; border-radius:4px; font-size:9px;">Nv ${bLvl}</span>
                </div>
            </div>
            <div style="font-size:9px; color:#aaa; margin-bottom:6px; text-align:center; line-height:1.2;">${bData.desc}</div>`;

        if (bLvl < maxLvl) {
            let nextLvl = bLvl + 1;
            let canAfford = Object.entries(bData.cost).every(([res, amt]) => (game.resources[res] || 0) >= (amt * nextLvl));

            let costHtml = Object.entries(bData.cost).map(([res, amt]) => {
                let icon = res === 'wood' ? '🌲' : res === 'stone' ? '⛰️' : res === 'scales' ? '🐟' : res === 'sand' ? '⏳' : '🩸';
                let reqAmt = amt * nextLvl;
                let color = (game.resources[res] || 0) >= reqAmt ? '#fff' : 'var(--enemy-color)';
                return `<span style="color:${color}; font-size:11px; font-weight:bold;">${icon}${reqAmt}</span>`;
            }).join(' ');

            html += `<div style="margin-bottom:4px; font-size:9px; color:var(--gold-dark); text-transform:uppercase;">Melhoria para Nv ${nextLvl}:</div>
                     <div style="display:flex; gap:8px; margin-bottom:8px; background:rgba(0,0,0,0.5); padding:4px 8px; border-radius:4px;">${costHtml}</div>
                     <button id="btn-upgrade-b" class="btn-warning" style="padding:6px 12px; font-size:10px; cursor:${canAfford ? 'pointer' : 'not-allowed'}; opacity:${canAfford ? '1' : '0.5'};">⬆️ Dar Upgrade</button>`;
        } else {
            html += `<div style="color:var(--success); font-size:11px; font-weight:bold; margin-top:6px; letter-spacing:1px;">NÍVEL MÁXIMO</div>`;
        }

        // --- ADIÇÃO DOS PAINÉIS INTERATIVOS REFORMULADOS ---
        let actsHtml = '';
        if (bData.id === 'MARKET') {
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">
                         <div style="font-size:9px; color:var(--gold-dark); margin-bottom:4px; text-transform:uppercase;">Vender (1 Unidade ➔ +5💰)</div>
                         <div style="display:flex; gap:4px; margin-bottom:8px; width:100%;">
                             <button onclick="executeMarketTrade('wood', -1, 5)" class="btn-success" style="flex:1; padding:4px 0; font-size:11px;">🌲</button>
                             <button onclick="executeMarketTrade('stone', -1, 5)" class="btn-success" style="flex:1; padding:4px 0; font-size:11px;">⛰️</button>
                             <button onclick="executeMarketTrade('scales', -1, 5)" class="btn-success" style="flex:1; padding:4px 0; font-size:11px;">🐟</button>
                             <button onclick="executeMarketTrade('sand', -1, 5)" class="btn-success" style="flex:1; padding:4px 0; font-size:11px;">⏳</button>
                         </div>
                         <div style="font-size:9px; color:var(--gold-dark); margin-bottom:4px; text-transform:uppercase;">Comprar (-10💰 ➔ +2 Unidades)</div>
                         <div style="display:flex; gap:4px; width:100%;">
                             <button onclick="executeMarketTrade('wood', 2, -10)" class="btn-warning" style="flex:1; padding:4px 0; font-size:11px;">🌲</button>
                             <button onclick="executeMarketTrade('stone', 2, -10)" class="btn-warning" style="flex:1; padding:4px 0; font-size:11px;">⛰️</button>
                             <button onclick="executeMarketTrade('scales', 2, -10)" class="btn-warning" style="flex:1; padding:4px 0; font-size:11px;">🐟</button>
                             <button onclick="executeMarketTrade('sand', 2, -10)" class="btn-warning" style="flex:1; padding:4px 0; font-size:11px;">⏳</button>
                         </div>`;
        } else if (bData.id === 'FORGE') {
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">
                <div style="font-size:9px; color:var(--gold-dark); text-transform:uppercase; margin:4px 0;">O Coração da Indústria</div>
                <button onclick="openArcaneForge()" class="btn-warning" style="width:100%; padding:10px; font-weight:bold; letter-spacing:1px; box-shadow:0 0 10px rgba(243, 156, 18, 0.5);">🔨 ABRIR FORJA ARCANA</button>
            `;
        } else if (bData.id === 'BARRACKS') {
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">`;

            // --- MOSTRAR SINERGIAS ATIVAS ---
            let syns = [];
            if (checkAdjacency('BARRACKS', 'FORGE')) syns.push("🛡️ Pedra/Carapaça (Forja)");
            if (checkAdjacency('BARRACKS', 'CRYSTAL_TOWER')) syns.push("🔮 Místicas (Torre)");
            if (checkAdjacency('BARRACKS', 'PORT')) syns.push("🌊 Aquáticas (Porto)");
            if (checkAdjacency('BARRACKS', 'TRAP_MAKER')) syns.push("🗡️ Stalkers (Armadilha)");
            if (checkAdjacency('BARRACKS', 'SHADOW_ALTAR')) syns.push("🦇 Umbrais (Altar)");

            if (syns.length > 0) {
                actsHtml += `<div style="font-size:9px; color:#3498db; margin-bottom:6px; text-align:center; line-height:1.4;">Sinergias Ativas:<br><span style="color:#fff;">${syns.join(' | ')}</span></div>`;
            }

            actsHtml += `<div style="display:flex; gap:4px; width:100%;">
                             <button id="btn-barracks" class="btn-success" style="flex:2; font-size:10px; padding:6px;">Recrutar (-20💰)</button>
                             <button id="btn-barracks-pool" class="btn-primary" style="flex:1; font-size:10px; padding:6px; background:#2980b9;">Ver Tropas</button>
                         </div>`;
        } else if (bData.id === 'BLACKSMITH') { // O FERREIRO COM OURO
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">
                <div style="font-size:9px; color:var(--gold-light); text-transform:uppercase; margin:4px 0;">Forja a Ouro</div>
                <button onclick="craftGoldItem('RUSTY_SWORD', 10)" class="btn-warning" style="margin-bottom:4px;width:100%;font-size:10px;">🗡️ Espada Enferrujada (-10💰)</button>
                <button onclick="craftGoldItem('WOODEN_SHIELD', 10)" class="btn-warning" style="margin-bottom:4px;width:100%;font-size:10px;">🛡️ Escudo de Madeira (-10💰)</button>
                <button onclick="craftGoldItem('SWORD', 25)" class="btn-warning" style="margin-bottom:4px;width:100%;font-size:10px;">🗡️ Espada Longa (-25💰)</button>
                <button onclick="craftGoldItem('SHIELD', 25)" class="btn-warning" style="margin-bottom:4px;width:100%;font-size:10px;">🛡️ Escudo de Aço (-25💰)</button>
            `;

        } else if (bData.id === 'FORGE') { // A NOVA FORJA DE MONSTROS (CRAFT ESTRATÉGICO)
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">
                <div style="font-size:9px; color:var(--gold-dark); text-transform:uppercase; margin:4px 0;">Forja Sinergética</div>
                <button onclick="craftSpecialItem('BOOTS', {asas: 2, couro: 0})" class="btn-primary" style="margin-bottom:4px;width:100%;font-size:10px;">👢 Botas Aladas (-2 Asas)</button>
                <button onclick="craftSpecialItem('SWORD', {garras: 2, wood: 1})" class="btn-primary" style="margin-bottom:4px;width:100%;font-size:10px;">🗡️ Espada Feroz (-2 Garras, 1 Madeira)</button>
                <button onclick="craftSpecialItem('SHIELD', {ferro: 2})" class="btn-primary" style="margin-bottom:4px;width:100%;font-size:10px;">🛡️ Escudo Pesado (-2 Ferro)</button>
                <button onclick="craftSpecialItem('WINGS_ICARUS', {asas: 3, po_magico: 1})" class="btn-primary" style="margin-bottom:4px;width:100%;font-size:10px;">🪽 Asas de Ícaro (-3 Asas, 1 Pó)</button>
            `;
        } else if (bData.id === 'APOTHECARY') { // A BOTICA DE ITENS DE CAMPO
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">
                <div style="font-size:9px; color:#2ecc71; text-transform:uppercase; margin:4px 0;">Alquimia (Itens de Mochila)</div>
                <button onclick="craftFieldItem('potion', {ervas: 2})" class="btn-success" style="margin-bottom:4px;width:100%;font-size:10px;">🧪 Poção de Cura (-2 Ervas)</button>
                <button onclick="craftFieldItem('bandage', {ervas: 1})" class="btn-success" style="margin-bottom:4px;width:100%;font-size:10px;">🩹 Atadura (-1 Erva)</button>
                <button onclick="craftFieldItem('sphere', {po_magico: 2})" class="btn-info" style="margin-bottom:4px;width:100%;font-size:10px; background:#8e44ad;">🔮 Esfera Elemental (-2 Pó Mágico)</button>
                <button onclick="craftFieldItem('isca', {garras: 1})" class="btn-warning" style="margin-bottom:4px;width:100%;font-size:10px;">🍖 Isca de Carne (-1 Garra)</button>
            `;
        } else if (bData.id === 'BIOTERIUM') { // O INCRÍVEL BIOTÉRIO
            actsHtml += `<hr style="border-color:#444; width:100%; margin:8px 0;">
                <button id="btn-bioterium" class="btn-success" style="width:100%; font-size:10px; padding:6px; background:#27ae60;">🐾 Alocar fera da Box para Descansar</button>
            `;
        }

        html += actsHtml;
        html += `</div>`;
        menu.innerHTML = html;

        // Atribuição de ouvintes de eventos para botões estáticos pós-injeção
        if (bLvl < maxLvl) {
            const btnU = $('btn-upgrade-b');
            if (btnU) {
                btnU.onclick = () => {
                    let nextLvl = bLvl + 1;
                    let canAfford = Object.entries(bData.cost).every(([res, amt]) => (game.resources[res] || 0) >= (amt * nextLvl));
                    if (canAfford) {
                        Object.entries(bData.cost).forEach(([res, amt]) => game.resources[res] -= (amt * nextLvl));
                        hex.bLevel = nextLvl;

                        if (bData.id === 'FARM') {
                            [...rosterMemory, ...deployedRoster].forEach(u => { u.maxHp += 10; u.hp += 10; });
                            window.showKingdomPopup("🌾 Exército +10 HP!", hex, '#2ecc71');
                        }

                        let resObj = game.resources || {};
                        if ($('k-res-wood')) $('k-res-wood').innerText = resObj.wood || 0;
                        if ($('k-res-stone')) $('k-res-stone').innerText = resObj.stone || 0;
                        if ($('k-res-scales')) $('k-res-scales').innerText = resObj.scales || 0;
                        if ($('k-res-sand')) $('k-res-sand').innerText = resObj.sand || 0;
                        if ($('k-res-gold')) $('k-res-gold').innerText = game.gold;

                        kRenderer.animateHex(hex, "upgrade"); // Dispara o shockwave de melhoria
                        window.showKingdomPopup("⬆️ Nível Expandido!", hex, 'var(--gold-light)');
                        autoSave();
                        renderBuildingMenu();
                    }
                };
            }
        }
        if ($('btn-forge-gold')) {
            $('btn-forge-gold').onclick = async () => {
                if (game.gold >= 25) {
                    let gearPool = ['RUSTY_SWORD', 'WOODEN_SHIELD', 'SWORD', 'SHIELD', 'BOOTS', 'BOW'];
                    let forgedId = gearPool[Math.floor(Math.random() * gearPool.length)];
                    game.inventory.push({ id: forgedId, level: 1 });
                    game.gold -= 25;
                    updateKingdomResourcesUI();
                    kRenderer.animateHex(hex, "upgrade");
                    window.showKingdomPopup("Arma Comum Forjada!", hex, '#f1c40f');
                    autoSave(); renderBuildingMenu();
                } else { alert("Ouro insuficiente!"); }
            };
        }

        // Funções de Craft global
        window.craftSpecialItem = function (itemId, costObj) {
            for (let [res, amt] of Object.entries(costObj)) {
                if ((game.resources[res] || 0) < amt) { alert(`Falta ${res.toUpperCase()}! Você precisa de ${amt}.`); return; }
            }
            for (let [res, amt] of Object.entries(costObj)) { game.resources[res] -= amt; }
            game.inventory.push({ id: itemId, level: 1 });
            window.showKingdomPopup("Item Forjado!", kRenderer.selectedHex, '#f1c40f');
            updateKingdomResourcesUI(); autoSave();
        };

        // Crafting exclusivo do Ferreiro (Usa apenas Ouro)
        window.craftGoldItem = function (itemId, goldCost) {
            if ((game.gold || 0) < goldCost) { alert(`Ouro insuficiente! Você precisa de ${goldCost}💰.`); return; }
            game.gold -= goldCost;
            game.inventory.push({ id: itemId, level: 1 });
            window.showKingdomPopup("Equipamento Comprado!", kRenderer.selectedHex, '#f1c40f');
            updateKingdomResourcesUI(); autoSave();
        };

        window.craftFieldItem = function (itemId, costObj) {
            for (let [res, amt] of Object.entries(costObj)) {
                if ((game.resources[res] || 0) < amt) { alert(`Falta ${res.toUpperCase()}! Você precisa de ${amt}.`); return; }
            }
            for (let [res, amt] of Object.entries(costObj)) { game.resources[res] -= amt; }
            if (!game.fieldItems) game.fieldItems = {};
            game.fieldItems[itemId] = (game.fieldItems[itemId] || 0) + 1;
            window.showKingdomPopup("Medicina Criada!", kRenderer.selectedHex, '#2ecc71');
            updateKingdomResourcesUI(); autoSave();
        };

        // BIOTÉRIO
        if ($('btn-bioterium')) {
            $('btn-bioterium').onclick = async () => {
                // Junta a Box e a Equipe Ativa (excluindo apenas o Líder)
                let m = [...rosterMemory, ...deployedRoster.filter(u => !u.isLeader)];

                if (m.length === 0) { alert("Nenhuma fera disponível para alocar!"); return; }
                let u = await window.promptSelectUnit("Selecione a fera para o Biotério", m);
                if (u) {
                    u.hp = u.maxHp; // Cura Máxima

                    // Adquire a passiva de Terreno Baseado no Chão da Construção
                    let tId = hex.terrain.id || hex.terrain;
                    if (!u.fav) u.fav = [];
                    if (!u.fav.includes(tId)) {
                        u.fav.push(tId);
                    }

                    window.showKingdomPopup(`🐾 Adaptou-se a ${tId}!`, hex, '#2ecc71');
                    kRenderer.animateHex(hex, "build");
                    if (typeof showZeldaPopup === 'function') await showZeldaPopup(u.emoji, "Mutação Genética!", `${u.name} descansou e agora possui afinidade com: ${tId}`);
                    autoSave();
                }
            };
        }

        if ($('btn-forge')) {
            $('btn-forge').onclick = async () => {
                let cost = parseInt($('btn-forge').getAttribute('data-cost'));
                if (game.gold >= cost) {
                    let gearPool = ['RUSTY_SWORD', 'WOODEN_SHIELD', 'SWORD', 'SHIELD', 'BOOTS', 'BOW'];
                    let forgedId = gearPool[Math.floor(Math.random() * gearPool.length)];
                    let iDef = typeof ITEMS !== 'undefined' ? ITEMS[forgedId] : { icon: '🗡️', name: 'Arma', desc: 'Item.' };
                    game.inventory.push({ id: forgedId, level: 1 });
                    game.gold -= cost;
                    if ($('k-res-gold')) $('k-res-gold').innerText = game.gold;
                    kRenderer.animateHex(hex, "upgrade");
                    if (typeof showZeldaPopup === 'function') await showZeldaPopup(iDef.icon, "Equipamento Forjado!", `Você forjou: ${iDef.name}\n${iDef.desc}`);
                    autoSave(); renderBuildingMenu();
                } else { alert("Ouro insuficiente!"); }
            };
        }

        if ($('btn-barracks')) {
            $('btn-barracks').onclick = async () => { // Adicionado o async aqui!
                if (game.gold >= 20) {
                    let tags = game.leaderData.tags || [];
                    let masterPool = [...BEASTS.LAND, ...BEASTS.WATER, ...BEASTS.SNOW];
                    let pool = masterPool.filter(b => b.tags && b.tags.some(t => tags.includes(t)) && !b.minLevel);

                    if (checkAdjacency('BARRACKS', 'CRYSTAL_TOWER')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('MYSTIC') && !b.minLevel));
                    if (checkAdjacency('BARRACKS', 'PORT')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('WATER') && !b.minLevel));
                    if (checkAdjacency('BARRACKS', 'TRAP_MAKER')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('STALKER') && !b.minLevel));
                    if (checkAdjacency('BARRACKS', 'FORGE')) pool.push(...masterPool.filter(b => b.tags && (b.tags.includes('ROCK') || b.tags.includes('CARAPACE')) && !b.minLevel));
                    if (checkAdjacency('BARRACKS', 'SHADOW_ALTAR')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('UMBRAL') && !b.minLevel));

                    if (pool.length === 0) pool = BEASTS.LAND;
                    let b = pool[Math.floor(Math.random() * pool.length)];
                    let maxL = typeof window.getMaxBoxLimit === 'function' ? window.getMaxBoxLimit() : 6;
                    let newUnit = new Unit({ q: 0, r: 0, faction: 1, name: b.name, baseName: b.name, emoji: b.e, sprite: b.sprite, hp: b.hp, maxHp: b.hp, mp: b.mp, maxMp: b.mp, atk: b.atk, range: b.range, level: 1, abilities: [...b.abilities], isNew: true, filter: b.filter, tags: b.tags || [], fav: b.fav || [] });

                    if (deployedRoster.filter(u => !u.isLeader).length >= maxL) {
                        // Time cheio: pergunta quem remover
                        let teamUnits = deployedRoster.filter(u => !u.isLeader);
                        let toRemove = await window.promptSelectUnit(`Time cheio! Remova alguém para ${b.name} entrar:`, teamUnits);
                        if (toRemove) {
                            deployedRoster = deployedRoster.filter(u => u !== toRemove);
                            rosterMemory.push(toRemove);
                            deployedRoster.push(newUnit);
                            if (typeof showZeldaPopup === 'function') await showZeldaPopup(b.e, 'Tropa Recrutada!', `${b.name} entrou! ${toRemove.name} foi para a Box.`);
                        } else {
                            rosterMemory.push(newUnit);
                            if (typeof showZeldaPopup === 'function') await showZeldaPopup(b.e, 'Tropa na Box!', `${b.name} foi para a Box (time cheio).`);
                        }
                    } else {
                        deployedRoster.push(newUnit);
                        if (typeof showZeldaPopup === 'function') await showZeldaPopup(b.e, 'Tropa Recrutada!', `O ${b.name} juntou-se ao seu exército em campo!`);
                    }
                    game.gold -= 20;
                    if ($('k-res-gold')) $('k-res-gold').innerText = game.gold;

                    kRenderer.animateHex(hex, "build");
                    autoSave(); renderBuildingMenu();
                } else { alert("Ouro insuficiente!"); }
            };
        }

        if ($('btn-barracks-pool')) {
            $('btn-barracks-pool').onclick = async () => {
                let tags = game.leaderData.tags || [];
                let masterPool = [...BEASTS.LAND, ...BEASTS.WATER, ...BEASTS.SNOW];
                let pool = masterPool.filter(b => b.tags && b.tags.some(t => tags.includes(t)) && !b.minLevel);

                if (checkAdjacency('BARRACKS', 'CRYSTAL_TOWER')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('MYSTIC') && !b.minLevel));
                if (checkAdjacency('BARRACKS', 'PORT')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('WATER') && !b.minLevel));
                if (checkAdjacency('BARRACKS', 'TRAP_MAKER')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('STALKER') && !b.minLevel));
                if (checkAdjacency('BARRACKS', 'FORGE')) pool.push(...masterPool.filter(b => b.tags && (b.tags.includes('ROCK') || b.tags.includes('CARAPACE')) && !b.minLevel));
                if (checkAdjacency('BARRACKS', 'SHADOW_ALTAR')) pool.push(...masterPool.filter(b => b.tags && b.tags.includes('UMBRAL') && !b.minLevel));

                if (pool.length === 0) pool = BEASTS.LAND;

                // Extrai apenas nomes e ícones únicos
                let uniqueNames = [];
                pool.forEach(b => {
                    let str = `${b.e} ${b.name}`;
                    if (!uniqueNames.includes(str)) uniqueNames.push(str);
                });

                if (typeof showZeldaPopup === 'function') {
                    await showZeldaPopup('⛺', 'Tropas do Quartel', 'Feras baseadas nas tags do líder e nas sinergias adjacentes:\n\n' + uniqueNames.join(' | '));
                }
            };
        }

        if ($('btn-altar-sac')) {
            $('btn-altar-sac').onclick = async () => {
                let m = [...rosterMemory, ...deployedRoster].filter(u => !u.isLeader);
                if (m.length === 0) { alert("Nenhuma fera disponível na Box para o sacrifício!"); return; }
                let sac = await window.promptSelectUnit("Selecione o Sacrifício Sombrio", m);
                if (sac) {
                    if (rosterMemory.includes(sac)) rosterMemory.splice(rosterMemory.indexOf(sac), 1);
                    if (deployedRoster.includes(sac)) deployedRoster.splice(deployedRoster.indexOf(sac), 1);
                    game.resources.wood += 5; game.resources.stone += 5; game.resources.scales += 5; game.resources.sand += 5;

                    kRenderer.animateHex(hex, "upgrade");
                    window.showKingdomPopup(`🪦 Sacrificado! +5 Recursos`, hex, 'var(--blood-light)');

                    let resObj = game.resources || {};
                    if ($('k-res-wood')) $('k-res-wood').innerText = resObj.wood || 0;
                    if ($('k-res-stone')) $('k-res-stone').innerText = resObj.stone || 0;
                    if ($('k-res-scales')) $('k-res-scales').innerText = resObj.scales || 0;
                    if ($('k-res-sand')) $('k-res-sand').innerText = resObj.sand || 0;
                    autoSave(); renderBuildingMenu();
                }
            };
        }
        return;
    }

    // === MENU DE CONSTRUÇÃO (Lote Vazio) ===
    let hasOptions = false;
    let tId = 'PLAINS';
    if (hex.terrain) {
        if (hex.terrain.id) tId = hex.terrain.id;
        else if (typeof hex.terrain === 'string') tId = hex.terrain;
    }
    tId = tId.toUpperCase();

    // 1. Filtra as permitidas, Checa Unicidade e Ordena
    let availableBuildings = Object.values(BUILDINGS).filter(b => b.id !== 'CASTLE' && b.terrains && b.terrains.includes(tId));
    const nonUnique = ['MINE', 'LUMBERMILL', 'FISHINGCAMP', 'SANDPIT', 'FARM', 'RESIDENCE', 'MARKET', 'VILLAGE'];

    let bOpts = availableBuildings.map(b => {
        let isUnique = !nonUnique.includes(b.id);
        let alreadyHas = isUnique && Array.from(game.kingdomMap.values()).some(h => h.building === b.id);
        let canAfford = Object.entries(b.cost).every(([res, amt]) => (game.resources[res] || 0) >= amt);
        return { b, isUnique, alreadyHas, canAfford };
    });

    // 2. Ordena (Pode Comprar > Sem Recurso > Já Construído (Bloqueado))
    bOpts.sort((x, y) => {
        if (x.alreadyHas !== y.alreadyHas) return x.alreadyHas ? 1 : -1;
        if (x.canAfford !== y.canAfford) return x.canAfford ? -1 : 1;
        return 0;
    });

    bOpts.forEach(opt => {
        let b = opt.b;
        hasOptions = true;
        const btn = document.createElement('button');

        let btnStyle = opt.canAfford ? 'var(--success)' : '#555';
        let cursor = opt.canAfford ? 'pointer' : 'not-allowed';
        let opacity = 1;
        if (opt.alreadyHas) { btnStyle = '#e74c3c'; cursor = 'not-allowed'; opacity = 0.5; }

        // Deixei o botão um pouquinho mais largo (110px) para a descrição caber melhor
        btn.style.cssText = `display:flex; flex-direction:column; align-items:center; min-width:115px; max-width:125px; background:rgba(20,20,30,0.95); border:1px solid ${btnStyle}; padding:6px; border-radius:8px; cursor:${cursor}; opacity:${opacity}; box-shadow: 0 4px 10px rgba(0,0,0,0.6); backdrop-filter:blur(5px); transition: transform 0.1s;`;

        let costHtml = opt.alreadyHas
            ? `<span style="color:#e74c3c; font-size:9px; font-weight:bold;">LIMITE ÚNICO</span>`
            : Object.entries(b.cost).map(([res, amt]) => {
                let icon = res === 'wood' ? '🌲' : res === 'stone' ? '⛰️' : res === 'scales' ? '🐟' : res === 'sand' ? '⏳' : '🩸';
                let color = (game.resources[res] || 0) >= amt ? '#fff' : 'var(--enemy-color)';
                return `<span style="color:${color}; font-size:9px; font-weight:bold;">${icon}${amt}</span>`;
            }).join(' ');

        let imgSrc = `img/buildings/${b.id.toLowerCase()}_1.jpeg`;

        btn.innerHTML = `<div style="position:relative; width:35px; height:35px; margin-bottom:2px; display:flex; justify-content:center; align-items:center;">
                             <img src="${imgSrc}" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.style.display='block';" style="width:100%; height:100%; object-fit:contain;">
                             <span style="font-size:24px; display:none;">${b.icon}</span>
                         </div>
                         <span style="font-size:10px; color:var(--gold-light); font-weight:bold; text-align:center; line-height:1.1;">${b.name}</span>
                         <div style="display:flex; gap:3px; margin:4px 0; flex-wrap:wrap; justify-content:center;">${costHtml}</div>
                         <span style="font-size:8px; color:#aaa; margin-top:2px; text-align:center; line-height:1.2;">${b.desc}</span>`;

        if (opt.canAfford && !opt.alreadyHas) {
            btn.onclick = async () => {
                Object.entries(b.cost).forEach(([res, amt]) => game.resources[res] -= amt);

                // 3. Mecânica de Fusão de Residências -> VILA
                if (b.id === 'RESIDENCE') {
                    let neighbors = Hex.getNeighbors(hex.q, hex.r);
                    let merged = false;
                    for (let n of neighbors) {
                        let adj = game.kingdomMap.get(`${n.q},${n.r}`);
                        if (adj && adj.building === 'RESIDENCE') {
                            adj.building = null; adj.bLevel = null; // Apaga a antiga
                            hex.building = 'VILLAGE'; hex.bLevel = 1; // Transforma o lote atual
                            merged = true;
                            if (typeof showZeldaPopup === 'function') await showZeldaPopup('🏘️', 'Vila Fundada!', 'Duas residências se uniram para formar uma Vila!\n+1 Limite de Exército!');
                            break;
                        }
                    }
                    if (!merged) { hex.building = 'RESIDENCE'; hex.bLevel = 1; }
                } else {
                    hex.building = b.id; hex.bLevel = 1;
                }

                // 4. Igreja Sombria (Corvo Sombrio)
                if ((b.id === 'CHURCH' || b.id === 'SHADOW_ALTAR') && checkAdjacency('CHURCH', 'SHADOW_ALTAR') && (!game.eventFlags || !game.eventFlags.hasDarkCrow)) {
                    if (!game.eventFlags) game.eventFlags = {};
                    game.eventFlags.hasDarkCrow = true;
                    let crow = new Unit({ q: 0, r: 0, faction: 1, isLeader: false, name: "Corvo Sombrio", baseName: "Corvo", emoji: "🐦‍⬛", hp: 40, maxHp: 40, mp: 5, maxMp: 5, atk: 14, range: 1, level: 1, abilities: ['flying', 'lifesteal'], isNew: true, filter: 'none', tags: ['UMBRAL', 'WING'], fav: ['FOREST'] });
                    rosterMemory.push(crow);
                    if (typeof showZeldaPopup === 'function') await showZeldaPopup("🐦‍⬛", "Igreja Sombria!", "A combinação profana atraiu o Corvo Sombrio para a sua Box!");
                }

                if (b.id === 'CHURCH') {
                    let celestial = new Unit({ q: 0, r: 0, faction: 1, isLeader: false, name: "Guardião Celestial", baseName: "Guardião", emoji: "🕊️", hp: 45, maxHp: 45, mp: 4, maxMp: 4, atk: 12, range: 1, level: 1, abilities: ['leadership'], isNew: true, filter: 'none', tags: ['CELESTIAL'], fav: ['PLAINS'] });
                    rosterMemory.push(celestial);
                    if (typeof showZeldaPopup === 'function') await showZeldaPopup("🕊️", "Invocação Celestial!", "O Guardião Celestial foi enviado com sucesso para a Box!");
                }

                // Atualiza UI Geral
                let resObj = game.resources || {};
                if ($('k-res-wood')) $('k-res-wood').innerText = resObj.wood || 0;
                if ($('k-res-stone')) $('k-res-stone').innerText = resObj.stone || 0;
                if ($('k-res-scales')) $('k-res-scales').innerText = resObj.scales || 0;
                if ($('k-res-sand')) $('k-res-sand').innerText = resObj.sand || 0;
                kRenderer.animateHex(hex, "build");
                if (b.id !== 'CHURCH' && b.id !== 'RESIDENCE') window.showKingdomPopup("✨ Construído!", hex, '#2ecc71');
                autoSave(); renderBuildingMenu();
            };
        }
        menu.appendChild(btn);
    });

    if (!hasOptions) menu.innerHTML = '<div style="color:#aaa; padding:10px; font-style:italic;">Nenhuma construção disponível.</div>';
}

// ==========================================
// SISTEMA: LÍDER GÊNIA - TRÊS DESEJOS
// ==========================================
window.triggerGenieWishes = function () {
    const el = document.createElement('div');
    el.id = 'genie-wishes-modal';
    el.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.85); z-index:9999; display:flex; justify-content:center; align-items:center;`;

    el.innerHTML = `
        <div style="background:var(--bg-panel); border:2px solid #9b59b6; border-radius:10px; padding:20px; width:90%; max-width:400px; text-align:center;">
            <div style="font-size:50px; filter:hue-rotate(270deg);">🧞‍♀️</div>
            <h2 style="font-family:Cinzel,serif; color:#9b59b6; margin-bottom:5px;">Os Três Desejos</h2>
            <p style="font-size:13px; color:#ccc; margin-bottom:20px;">Faça sua escolha para iniciar a fase atual.</p>
            
            <button id="btn-wish-gold" class="btn-warning" style="width:100%; margin-bottom:10px; padding:10px;">💰 Desejo da Riqueza (+30 Ouro)</button>
            <button id="btn-wish-res" class="btn-success" style="width:100%; margin-bottom:10px; padding:10px;">🌲 Desejo da Construção (+10 Todos Recursos)</button>
            <button id="btn-wish-item" class="btn-primary" style="width:100%; padding:10px; background:#8e44ad; border-color:#9b59b6; color:#fff;">🎁 Desejo do Poder (Ganhar Item Forjado)</button>
        </div>
    `;

    document.body.appendChild(el);

    const closeWishes = () => { el.remove(); autoSave(); updateUI(); };

    $('btn-wish-gold').onclick = () => {
        game.gold += 30;
        showPopup("+30 Ouro!", game.units.find(u => u.isLeader), 'var(--gold-light)');
        closeWishes();
    };

    $('btn-wish-res').onclick = () => {
        game.resources.wood += 10; game.resources.stone += 10; game.resources.scales += 10; game.resources.sand += 10;
        showPopup("+Recursos!", game.units.find(u => u.isLeader), '#2ecc71');
        closeWishes();
    };

    $('btn-wish-item').onclick = () => {
        let itP = ['POTION', 'BANDAGE', 'SWORD', 'SHIELD', 'BOOTS', 'BOW', 'MAGIC'];
        let forged = itP[Math.floor(Math.random() * itP.length)];
        game.inventory.push({ id: forged, level: 1 });
        showPopup("Item Adquirido!", game.units.find(u => u.isLeader), '#9b59b6');
        closeWishes();
    };
};

window.renderFieldItemMenu = function () {
    const menu = $('field-item-menu');
    if (!menu) return;

    // Garante que a estrutura exista e cria itens iniciais para teste se estiver vazio
    if (!game.fieldItems) {
        game.fieldItems = { isca: 3, rede: 2, potion: 2, bandage: 1, scroll: 1, sphere: 1 };
    }

    // Dicionário visual de nomes bonitos para a interface
    const itemDefs = {
        isca: { name: "🍖 Isca de Carne" },
        picanha: { name: "🥩 Picanha" },
        rede: { name: "🕸️ Rede Hexagonal" },
        feromonio: { name: "🌸 Rede c/ Feromônio" },
        potion: { name: "🧪 Poção de Cura" },
        bandage: { name: "🩹 Atadura Médica" },
        scroll: { name: "📜 Pergaminho Arcano" },
        sphere: { name: "🔮 Esfera Elemental" },
        adrenalina: { name: "💉 Adrenalina" },
        apito: { name: "🪈 Apito Ancestral" },
        trap_stun: { name: "⚡ Armadilha Stun" },
        trap_teleport: { name: "🌀 Armadilha Teleporte" },
        silence: { name: "🔕 Selo de Silêncio" }
    };

    let html = '';
    Object.entries(game.fieldItems).forEach(([id, qtd]) => {
        if (qtd > 0 && itemDefs[id]) {
            html += `
                <div class="item-slot" onclick="useFieldItem('${id}')">
                    <span>${itemDefs[id].name}</span> 
                    <span style="color:var(--gold-light)">x<span id="qtd-${id}">${qtd}</span></span>
                </div>`;
        }
    });

    if (html === '') {
        html = '<div style="color:#aaa; padding:8px; font-size:11px; text-align:center; font-style:italic;">Mochila Vazia</div>';
    }

    menu.innerHTML = html;
};

window.showVersusScreen = function (callback) {
    const el = document.createElement('div');
    el.id = 'versus-screen';
    el.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:linear-gradient(135deg, #050505 0%, #1a1a2e 100%); z-index:10000; display:flex; flex-direction:column; justify-content:center; align-items:center; color:#fff; font-family:Cinzel,serif;`;

    let pTeam = game.units.filter(u => u.faction === 1);
    let eTeam = game.units.filter(u => u.faction === 2);

    let pL = pTeam.find(u => u.isLeader) || { name: 'Player', emoji: '👑', filter: 'none' };
    let eL = eTeam.find(u => u.isLeader) || { name: 'CPU', emoji: '💀', filter: 'none' };

    let renderTeam = (team) => team.filter(u => !u.isLeader).map(u => `<span style="font-size:22px; filter:${u.filter}; margin:2px;">${u.emoji}</span>`).join('');

    el.innerHTML = `
        <div style="font-size:30px; color:var(--gold); margin-bottom:30px; letter-spacing:3px; text-shadow:0 0 10px var(--gold);">DUELO DE LENDAS</div>
        <div style="display:flex; width:100%; max-width:700px; justify-content:space-between; align-items:flex-start; padding: 0 20px;">
            <div style="text-align:center; flex:1;">
                <div style="font-size:70px; filter:${pL.filter}; drop-shadow(0 0 15px #4a9edd);">${pL.emoji}</div>
                <div style="color:#4a9edd; font-size:18px; margin-top:10px; font-weight:bold;">${pL.name}</div>
                <div style="margin-top:15px; display:flex; justify-content:center; flex-wrap:wrap; max-width:200px; margin-left:auto; margin-right:auto; background:rgba(0,0,0,0.5); padding:10px; border-radius:8px; border:1px solid #4a9edd40;">${renderTeam(pTeam) || '<span style="font-size:12px;color:#888;">Solo</span>'}</div>
            </div>
            <div style="font-size:40px; font-weight:bold; color:var(--warning); font-style:italic; text-shadow:0 0 10px red; margin-top:30px;">VS</div>
            <div style="text-align:center; flex:1;">
                <div style="font-size:70px; filter:${eL.filter}; drop-shadow(0 0 15px #c0392b);">${eL.emoji}</div>
                <div style="color:#c0392b; font-size:18px; margin-top:10px; font-weight:bold;">${eL.name}</div>
                <div style="margin-top:15px; display:flex; justify-content:center; flex-wrap:wrap; max-width:200px; margin-left:auto; margin-right:auto; background:rgba(0,0,0,0.5); padding:10px; border-radius:8px; border:1px solid #c0392b40;">${renderTeam(eTeam) || '<span style="font-size:12px;color:#888;">Solo</span>'}</div>
            </div>
        </div>
        <div style="margin-top:50px; font-size:16px; color:#aaa; animation: pulse 1.5s infinite; cursor:pointer; padding:15px; border:1px solid #aaa; border-radius:30px;">[ ⚔️Clique para Iniciar a Batalha⚔️ ]</div>
    `;

    document.body.appendChild(el);
    el.onclick = () => { el.remove(); callback(); };
};

window.openDuelHistory = function () {
    let el = $('duel-history-modal');
    if (!el) {
        el = document.createElement('div');
        el.id = 'duel-history-modal';
        el.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.9); z-index:10000; display:flex; justify-content:center; align-items:center; flex-direction:column;`;
        document.body.appendChild(el);
    }

    let history = JSON.parse(localStorage.getItem('ht_duel_history') || '[]');
    let html = `<div style="background:var(--bg-panel); border:2px solid var(--gold); border-radius:10px; width:90%; max-width:500px; max-height:80vh; overflow-y:auto; padding:20px; text-align:center;">
        <h2 style="font-family:Cinzel,serif; color:var(--gold); margin-bottom:20px;">📜 Histórico de Duelos</h2>`;

    if (history.length === 0) {
        html += `<div style="color:#aaa; padding:20px;">Nenhum duelo registrado na Arena ainda.</div>`;
    } else {
        history.forEach(h => {
            let col = h.win ? '#4a9edd' : '#c0392b';
            let resTxt = h.win ? 'VITÓRIA' : 'DERROTA';
            html += `
                <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(0,0,0,0.5); border-left:4px solid ${col}; padding:10px; margin-bottom:10px; border-radius:4px;">
                    <div style="flex:1; text-align:left;">
                        <div style="font-size:20px;">${h.pEmoji} <span style="font-size:12px;color:#aaa;">vs</span> ${h.eEmoji}</div>
                        <div style="font-size:10px; color:#888; margin-top:4px;">${h.date}</div>
                    </div>
                    <div style="font-size:14px; font-weight:bold; color:${col};">${resTxt}</div>
                </div>
            `;
        });
    }

    html += `<button class="btn-danger" style="margin-top:15px; width:100%; padding:10px; font-weight:bold;" onclick="document.getElementById('duel-history-modal').style.display='none'">Fechar Aba</button></div>`;
    el.innerHTML = html;
    el.style.display = 'flex';
};

window.openHallOfFame = function () {
    let el = $('hall-fame-modal');
    if (!el) {
        el = document.createElement('div');
        el.id = 'hall-fame-modal';
        el.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(8,8,12,0.98); z-index:10000; display:flex; justify-content:center; align-items:center; flex-direction:column; color:#fff; font-family:Cinzel,serif;`;
        document.body.appendChild(el);
    }

    let hof = JSON.parse(localStorage.getItem('ht_hall_of_fame') || '[]');
    let html = `<div style="background:var(--bg-panel); border:2px solid var(--gold); border-radius:10px; width:95%; max-width:680px; max-height:85vh; overflow-y:auto; padding:25px; text-align:center; box-shadow:0 0 25px rgba(212,175,55,0.25);">
        <h2 style="color:var(--gold); font-size:26px; margin-bottom:2px; text-shadow:0 0 10px rgba(212,175,55,0.4); letter-spacing:1px;">🏛️ HALL DA FAMA</h2>
        <p style="font-size:10px; color:#aaa; margin-bottom:25px; text-transform:uppercase; letter-spacing:1px;">Esquadrões Eternizados na Arena Suprema</p>`;

    if (hof.length === 0) {
        html += `<div style="color:#888; padding:50px 20px; font-style:italic; font-size:13px; border:1px dashed #444; border-radius:6px; background:rgba(0,0,0,0.3);">Nenhum esquadrão alcançou a glória eterna ainda.<br>Derrote o Chefe do Ato V na Campanha ou Roguelite!</div>`;
    } else {
        hof.forEach((h) => {
            let teamHtml = h.team.map(u => {
                let starIcon = u.starLevel === 2 ? '🥉' : u.starLevel === 3 ? '🥈' : u.starLevel >= 4 ? '🌟' : '';
                let equips = (u.equipment || []).map(eq => {
                    let itemDef = typeof ITEMS !== 'undefined' ? ITEMS[eq.id] : { icon: '🗡️' };
                    return `<span class="qol-tooltip" style="position:relative; background:rgba(0,0,0,0.6); padding:2px 4px; border-radius:3px; border:1px solid var(--gold-dark); font-size:10px; margin:0 2px; display:inline-flex;align-items:center;gap:2px;">${itemIconHtml(eq.id, 14)}<span style="color:var(--gold); font-size:7px; font-weight:bold;">L${eq.level}</span></span>`;
                }).join('');

                return `
                    <div style="background:rgba(20,20,30,0.8); border:1px solid rgba(255,255,255,0.08); padding:8px 4px; border-radius:6px; width:105px; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:between; box-shadow:0 2px 5px rgba(0,0,0,0.5);">
                        <div style="font-size:28px; filter:${u.filter || 'none'}; margin-bottom:4px;">${u.emoji}</div>
                        <div style="font-size:10px; font-weight:bold; color:#fff; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:95px;">${u.name}</div>
                        <div style="font-size:9px; color:var(--gold-light); margin:2px 0;">Lv ${u.level} ${starIcon}</div>
                        <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:2px; margin-top:4px; min-height:16px;">${equips || '<span style="font-size:8px;color:#555;font-style:italic;">Sem Itens</span>'}</div>
                    </div>
                `;
            }).join('');

            html += `
                <div style="background:rgba(15,15,22,0.8); border:1px solid var(--gold); padding:15px; margin-bottom:20px; border-radius:8px; text-align:left; box-shadow:inset 0 0 10px rgba(0,0,0,0.8);">
                    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(212,175,55,0.25); padding-bottom:8px; margin-bottom:12px;">
                        <div>
                            <span style="font-size:18px; color:var(--gold); font-weight:bold; text-shadow:0 0 5px rgba(212,175,55,0.2);">${h.leader.emoji} ${h.leader.name}</span>
                            <span style="font-size:9px; background:rgba(212,175,55,0.15); color:var(--gold-light); border:1px solid var(--gold-dark); padding:1px 6px; border-radius:10px; margin-left:8px; font-weight:bold;">NÍVEL ${h.leader.level}</span>
                        </div>
                        <div style="text-align:right; font-size:10px; color:#999; font-family:sans-serif;">
                            <div style="font-family:Cinzel; color:#fff; font-size:11px; font-weight:bold; margin-bottom:2px;">${h.mode.toUpperCase()}</div>
                            <div>${h.date}</div>
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:start;">
                        ${teamHtml}
                    </div>
                </div>
            `;
        });
    }

    html += `<button class="btn-danger" style="margin-top:15px; width:100%; padding:12px; font-weight:bold; font-size:14px; letter-spacing:1px; box-shadow:0 4px 10px rgba(231,76,60,0.3);" onclick="document.getElementById('hall-fame-modal').style.display='none'">Fechar Galeria</button></div>`;
    el.innerHTML = html;
    el.style.display = 'flex';
};

// ==========================================
// CONTROLE DE ABAS DO GERENCIAMENTO (MOBILE)
// ==========================================
window.switchMgmtTab = function (tabId, btn) {
    // 1. Remove a cor de "ativo" de todos os botões de aba
    document.querySelectorAll('.mgmt-tab-btn').forEach(b => b.classList.remove('active'));

    // 2. Acende o botão que foi clicado
    if (btn) btn.classList.add('active');

    // 3. Esconde todos os painéis (no celular)
    document.querySelectorAll('.mgmt-panel').forEach(p => p.classList.remove('active-panel'));

    // 4. Mostra apenas o painel solicitado
    const target = document.getElementById('panel-' + tabId);
    if (target) target.classList.add('active-panel');
};

// ==========================================
// EDITOR DE MAPAS IN-GAME
// ==========================================
window.currentEditorBrush = 'PLAINS'; // A tinta inicial do pincel

window.initMapEditorUI = function () {
    const palette = $('editor-terrain-palette');
    if (!palette) return;
    palette.innerHTML = '';

    // Loop que varre todos os terrenos que existem no seu jogo
    Object.values(TERRAINS).forEach(t => {
        // Pula os terrenos de efeito mágico temporário para não sujar a paleta
        if (t.id === 'BURNING_FOREST' || t.id === 'ELECTRIC_WATER' || t.id === 'ASHES') return;

        const btn = document.createElement('button');
        btn.className = `editor-palette-btn qol-tooltip ${t.id === currentEditorBrush ? 'active' : ''}`;

        // Ícone do terreno e o Tooltip pra você saber o que está pintando
        btn.innerHTML = `
            ${t.icon}
            <span class="qol-tooltiptext" style="font-size:10px;">${t.name}</span>
        `;

        // Ao clicar numa tinta, acende o botão e atualiza o pincel
        btn.onclick = () => {
            currentEditorBrush = t.id;
            document.querySelectorAll('.editor-palette-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        };

        palette.appendChild(btn);
    });
};

// Ação dos Botões da Barra de Ferramentas
$('btn-editor-clear').onclick = () => {
    if (confirm("Tem certeza que deseja apagar tudo?")) {
        game.map.forEach(h => h.terrain = TERRAINS.PLAINS);
        renderer.draw();
    }
};

$('btn-editor-exit').onclick = () => {
    game.isEditorMode = false;
    location.reload(); // Recarrega a página para limpar a memória e voltar ao menu
};

// ==========================================
// SISTEMA DE SALVAR/CARREGAR NO EDITOR
// ==========================================
$('btn-editor-save').onclick = () => {
    let name = $('editor-map-name').value.trim();
    if (!name) {
        alert("Por favor, digite um nome para o mapa antes de salvar!");
        return;
    }

    let exportData = [];
    game.map.forEach(h => {
        // O SEGREDO DA COMPRESSÃO: Ignora as planícies sem variações visuais!
        if (h.terrain.id === 'PLAINS' && h.customVar === undefined) return;

        let node = { q: h.q, r: h.r, tId: h.terrain.id };
        if (h.customVar !== undefined) node.cV = h.customVar;
        exportData.push(node);
    });

    let saved = JSON.parse(localStorage.getItem('HexTactics_SavedMaps') || '{}');
    saved[name] = exportData;
    localStorage.setItem('HexTactics_SavedMaps', JSON.stringify(saved));

    alert(`O mapa '${name}' foi salvo com sucesso no seu Editor!`);
};

$('btn-editor-load').onclick = () => {
    let saved = JSON.parse(localStorage.getItem('HexTactics_SavedMaps') || '{}');
    let list = $('editor-load-list');
    list.innerHTML = '';

    if (Object.keys(saved).length === 0) {
        list.innerHTML = '<p style="color:#aaa; font-size:12px; text-align:center;">Nenhum mapa salvo ainda.</p>';
    } else {
        // Cria um botão para cada mapa salvo na memória
        for (let mapName in saved) {
            let btn = document.createElement('button');
            btn.innerText = `📄 ${mapName}`;
            btn.style.cssText = 'padding: 10px; font-size: 14px; text-align: left; background: #2c3e50; border: 1px solid #34495e; color: white; cursor: pointer; border-radius: 4px;';
            btn.onclick = () => {
                loadMapToEditor(saved[mapName], mapName);
                $('editor-load-modal').classList.add('hidden');
            };
            list.appendChild(btn);
        }
    }
    $('editor-load-modal').classList.remove('hidden');
};

window.loadMapToEditor = function (mapData, mapName) {
    $('editor-map-name').value = mapName;
    game.map.clear();

    // Recria a grama primeiro (por segurança)
    game.cols = 15; game.rows = 11;
    for (let r = 0; r < game.rows; r++) {
        const off = Math.floor(r / 2);
        for (let q = -off; q < game.cols - off; q++) {
            game.map.set(`${q},${r}`, new Hex(q, r, TERRAINS.PLAINS));
        }
    }

    // Pinta os terrenos salvos por cima
    mapData.forEach(h => {
        let tDef = TERRAINS[h.tId] || TERRAINS.PLAINS;
        let hex = new Hex(h.q, h.r, tDef);
        if (h.cV !== undefined) hex.customVar = h.cV;
        game.map.set(`${h.q},${h.r}`, hex);
    });

    renderer.draw();
};

$('btn-editor-export').onclick = () => {
    let name = $('editor-map-name').value.trim();
    if (!name) {
        alert("Digite o nome do mapa (ex: WEST_NO0 ou NORTH_NO2) no campo 'Arquivo' antes de exportar!");
        return;
    }

    let exportData = [];
    game.map.forEach(h => {
        // Ignora as planícies vazias para o arquivo ficar levinho
        if (h.terrain.id === 'PLAINS' && h.customVar === undefined) return;

        let node = { q: h.q, r: h.r, tId: h.terrain.id };
        if (h.customVar !== undefined) node.cV = h.customVar;
        exportData.push(node);
    });

    // Formata o código exatamente para a leitura da Engine
    let fileContent = `window.CUSTOM_MAPS = window.CUSTOM_MAPS || {};\nwindow.CUSTOM_MAPS["${name}"] = ${JSON.stringify(exportData)};`;

    // 1. Joga o texto na caixinha e abre o modal (Para copiar à mão, se quiser)
    $('editor-export-text').value = fileContent;
    $('editor-export-modal').classList.remove('hidden');

    // 2. Mágica do Download (Cria um arquivo .js virtual e baixa automático)
    let blob = new Blob([fileContent], { type: 'text/javascript' });
    let link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${name}.js`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

$('btn-editor-copy').onclick = () => {
    $('editor-export-text').select();
    document.execCommand('copy');
    alert('Código copiado para a Área de Transferência com sucesso!');
};

// Iniciar o Editor com uma tela em branco
window.startMapEditor = function () {
    $('main-menu').classList.add('hidden');
    $('game-container').classList.remove('hidden');
    $('map-editor-screen').classList.remove('hidden');

    // 1. Desliga a HUD de combate para o JavaScript não dar erro no console
    let uiLayer = $('ui-layer');
    if (uiLayer) uiLayer.classList.add('hidden');

    game.isEditorMode = true;
    game.isAnimating = false;
    game.currentLevel = 1; // Garante que o fundo da tela fique na cor clara do Ato 1
    game.map.clear();
    game.units = [];
    game.items.clear();

    // Cria uma caixa fantasma para evitar os erros vermelhos do mouse!
    if (!document.getElementById('combat-forecast')) {
        let fc = document.createElement('div');
        fc.id = 'combat-forecast';
        fc.style.display = 'none';
        document.body.appendChild(fc);
    }
    // 2. Cria um tabuleiro em branco de 15x11 e preenche tudo com Planícies
    game.cols = 15;
    game.rows = 11;
    for (let r = 0; r < game.rows; r++) {
        const off = Math.floor(r / 2);
        for (let q = -off; q < game.cols - off; q++) {
            game.map.set(`${q},${r}`, new Hex(q, r, TERRAINS.PLAINS));
        }
    }

    initMapEditorUI();
    renderer.initCamera(true);

    // 3. O SEGREDO: Força a câmera a focar no centro exato do mapa!
    let midQ = Math.floor(game.cols / 2);
    let midR = Math.floor(game.rows / 2);
    // Ajuste matemático para a inclinação do eixo Q no grid Hexagonal:
    renderer.centerOn(midQ - Math.floor(midR / 2), midR);
};

// ==========================================
// MÁQUINA DO TEMPO (CTRL+Z)
// ==========================================
window.editorUndoStack = [];

window.saveEditorState = function () {
    let state = [];
    game.map.forEach(h => state.push({ q: h.q, r: h.r, tId: h.terrain.id, cV: h.customVar }));
    window.editorUndoStack.push(state);
    // Limita a memória para os últimos 30 movimentos
    if (window.editorUndoStack.length > 30) window.editorUndoStack.shift();
};

window.addEventListener('keydown', (e) => {
    // Escuta o "Ctrl + Z"
    if (game.isEditorMode && e.ctrlKey && e.key.toLowerCase() === 'z') {
        if (window.editorUndoStack.length > 0) {
            let prevState = window.editorUndoStack.pop();
            game.map.clear();
            prevState.forEach(h => {
                let hex = new Hex(h.q, h.r, TERRAINS[h.tId] || TERRAINS.PLAINS);
                if (h.cV !== undefined) hex.customVar = h.cV;
                game.map.set(`${h.q},${h.r}`, hex);
            });
            renderer.draw();
        }
    }

    // ESC: alterna o menu de pausa dentro da batalha (o tooltip do botão
    // promete "(ESC)" — este handler cumpre). Fecha primeiro a confirmação
    // de abandono, se aberta; não se mete em campos de texto nem no editor.
    if (e.key === 'Escape' && !game.isEditorMode) {
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;

        const gc = document.getElementById('game-container');
        const pm = document.getElementById('pause-menu');
        if (!gc || gc.classList.contains('hidden') || !pm) return;

        if (!pm.classList.contains('hidden')) {
            const qb = document.getElementById('pause-quit-confirm');
            if (qb && !qb.classList.contains('hidden')) {
                qb.classList.add('hidden');
            } else {
                hidePauseMenu();
            }
        } else if (!game.gameOver) {
            // só abre quando nenhuma outra tela/modal está por cima da batalha
            const blockers = ['management-screen', 'bestiary-screen', 'reliquary-screen',
                'help-screen', 'shop-screen', 'result-screen', 'grimoire-screen',
                'event-screen', 'unit-select-modal', 'spell-learn-modal', 'kingdom-screen',
                'route-map-screen', 'continent-map-screen', 'full-log-modal', 'beast-details-modal',
                'ability-replace-modal', 'item-popup', 'unit-details-modal', 'pause-quit-confirm'].every(id => {
                    const el = document.getElementById(id);
                    return !el || el.classList.contains('hidden');
                });
            if (blockers) showPauseMenu();
        }
    }
});

window.openContinentMap = function () {
    hide('mode-screen');
    hide('result-screen');
    hide('game-container');
    hide('route-map-screen');
    hide('kingdom-screen');
    show('continent-map-screen');

    const container = $('macro-map-container');
    container.innerHTML = '';

    $('macro-info-panel').style.opacity = '0';
    $('macro-info-panel').style.pointerEvents = 'none';

    if (!game.conqueredRegions) game.conqueredRegions = [];

    // =========================================================
    // BLINDAGEM DA LORE (Sem variáveis duplicadas!)
    // =========================================================
    if (!game.leaderData) {
        game.leaderData = typeof LEADERS !== 'undefined' ? LEADERS[0] : {};
    }
    let facId = game.leaderData.loreFaction || 'SILVESTRE';
    let startNode = typeof LORE_FACTIONS !== 'undefined' && LORE_FACTIONS[facId] ? LORE_FACTIONS[facId].startNode : 'WEST';
    // =========================================================

    // Linhas de Conexão (Desenhadas dinamicamente pelas adjacências)
    let svg = `<svg style="position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none;">`;
    let drawn = new Set();
    Object.values(CONTINENT_REGIONS).forEach(r1 => {
        r1.adj.forEach(adjId => {
            let r2 = CONTINENT_REGIONS[adjId];
            if (r2) {
                let key = [r1.id, r2.id].sort().join('-');
                if (!drawn.has(key)) {
                    drawn.add(key);
                    svg += `<line x1="${r1.x}%" y1="${r1.y}%" x2="${r2.x}%" y2="${r2.y}%" stroke="#444" stroke-width="2" stroke-dasharray="5,5"/>`;
                }
            }
        });
    });
    svg += `</svg>`;
    container.innerHTML += svg;

    Object.values(CONTINENT_REGIONS).forEach(reg => {
        let isConquered = game.conqueredRegions.includes(reg.id);

        // A MÁGICA DOS NÓS: Você só ataca se estiver ao lado de onde você já conquistou!
        // DEV MODE: lê direto do localStorage (não depende de window.DEV_MODE)
        const _devOn = localStorage.getItem('ht_dev_mode') === 'true';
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
            isLocked = game.conqueredRegions.length < 4;
        }

        let canAttack = isReachable && !isConquered && !isLocked;
        // DEV: em modo dev, TODAS as regiões não-conquistadas são atacáveis
        if (_devOn && !isConquered) canAttack = true;

        let pin = document.createElement('div');
        let pinColor = isConquered ? 'var(--player-color)' : (canAttack ? 'var(--enemy-color)' : '#555');

        // Estilização: Se for um nó intermediário (NW, NE...), desenha menorzinho
        let isInter = ['NW', 'NE', 'SE', 'SW'].includes(reg.id);
        let sSize = isInter ? '35px' : '50px';
        let fSize = isInter ? '16px' : '24px';
        let anim = canAttack ? 'pulse 2s infinite' : 'none';

        pin.style.cssText = `position:absolute; top:${reg.y}%; left:${reg.x}%; transform:translate(-50%, -50%); 
                             background:rgba(10,10,15,0.9); border:2px solid ${pinColor}; border-radius:50%; 
                             width:${sSize}; height:${sSize}; display:flex; justify-content:center; align-items:center; 
                             font-size:${fSize}; cursor:${!canAttack && !isConquered ? 'not-allowed' : 'pointer'}; box-shadow:0 0 15px ${pinColor}80;
                             animation:${anim}; transition:transform 0.2s;`;

        pin.innerHTML = reg.icon;
        pin.removeAttribute('disabled');
        pin.classList.remove('locked', 'disabled');
        pin.style.setProperty('pointer-events', 'auto', 'important');
        pin.style.setProperty('cursor', 'pointer', 'important');

        pin.onclick = () => {
            $('macro-region-title').innerText = reg.name;
            $('macro-region-info').innerHTML = `
                <i>${reg.desc}</i><br><br>
                <b>Bioma Predominante:</b> ${reg.biome}
            `;

            const btnStart = $('btn-macro-start');

            // CORREÇÃO: Usando as variáveis corretamente declaradas no escopo!
            if (isConquered) {
                $('macro-region-status').innerText = '✅ Setor Seguro / Liberado';
                $('macro-region-status').style.color = 'var(--player-color)';
                $('macro-region-threat').innerHTML = 'Região pacificada. Seus aliados patrulham esta área.';

                btnStart.innerText = 'VOLTAR A ESTA REGIÃO';
                btnStart.className = 'btn-secondary';
                btnStart.disabled = false;
                btnStart.onclick = () => {
                    game.currentRegionId = reg.id;
                    hide('continent-map-screen');
                    generateRouteMap();
                    renderRouteMap();
                };
            } else if (canAttack) {
                $('macro-region-status').innerText = '⚠️ Dominado pelo Rival';
                $('macro-region-status').style.color = 'var(--enemy-color)';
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

                    hide('continent-map-screen');
                    generateRouteMap();
                    renderRouteMap();
                };
            } else {
                $('macro-region-status').innerText = '🔒 Setor Bloqueado (Névoa de Guerra)';
                $('macro-region-status').style.color = '#7f8c8d';
                $('macro-region-threat').innerHTML = 'Você precisa conquistar as regiões adjacentes antes de marchar para cá.';

                btnStart.innerText = 'CAMINHO BLOQUEADO';
                btnStart.className = 'btn-danger';
                btnStart.disabled = true;
                btnStart.onclick = null;
            }

            $('macro-info-panel').style.opacity = '1';
            $('macro-info-panel').style.pointerEvents = 'auto';
        };

        container.appendChild(pin);
    });
};

window.openBlackMarket = function () {
    // Blindagem: Garante que a mochila de recursos exista
    if (!game.resources) game.resources = {};

    // 1. POOL DE CONSUMÍVEIS (Sorteia 5)
    const consumablesPool = [
        { id: 'POTION', name: 'Poção', icon: '🧪', price: 10, desc: 'Cura HP' },
        { id: 'BANDAGE', name: 'Bandagem', icon: '🩹', price: 5, desc: 'Cura sangramento' },
        { id: 'MEAT', name: 'Isca de Carne', icon: '🍖', price: 15, desc: 'Atrai feras' },
        { id: 'APPLE', name: 'Maçã', icon: '🍎', price: 8, desc: 'Cura leve' },
        { id: 'MAGIC', name: 'Esfera Mágica', icon: '🔮', price: 20, desc: 'Recupera Mana' },
        { id: 'SCROLL', name: 'Pergaminho', icon: '📜', price: 25, desc: 'Magia aleatória' }
    ];
    let shopItems = consumablesPool.sort(() => 0.5 - Math.random()).slice(0, 5);

    // 2. LISTA DE RECURSOS PARA CONTRABANDO (Cotação Fixa)
    const resourceList = [
        { id: 'wood', name: 'Madeira', icon: '🌲', buy: 4, sell: 1 },
        { id: 'stone', name: 'Pedra', icon: '🪨', buy: 4, sell: 1 },
        { id: 'scales', name: 'Escamas', icon: '🐟', buy: 6, sell: 2 },
        { id: 'sand', name: 'Areia', icon: '⏳', buy: 4, sell: 1 },
        { id: 'garras', name: 'Garras', icon: '🐾', buy: 10, sell: 4 },
        { id: 'asas', name: 'Asas', icon: '🪽', buy: 15, sell: 6 },
        { id: 'ervas', name: 'Ervas', icon: '🌿', buy: 8, sell: 3 },
        { id: 'ferro', name: 'Ferro', icon: '🛡️', buy: 12, sell: 5 },
        { id: 'veneno', name: 'Veneno', icon: '☠️', buy: 15, sell: 6 },
        { id: 'po_magico', name: 'Pó Mágico', icon: '✨', buy: 20, sell: 8 },
        { id: 'brasa', name: 'Brasa', icon: '🔥', buy: 15, sell: 6 }
    ];

    // 3. CONSTRUÇÃO DO HTML DA LOJA
    let overlay = document.createElement('div');
    overlay.id = 'black-market-overlay';
    // O overflow-y:auto garante que o jogador possa rolar a tela se a lista ficar muito grande!
    overlay.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.92); z-index:10000; display:flex; justify-content:flex-start; align-items:center; flex-direction:column; color:white; font-family:Arial, sans-serif; overflow-y:auto; padding: 40px 20px; box-sizing:border-box;`;

    let html = `
        <h1 style="color:#f1c40f; text-shadow: 0 0 15px #f1c40f; margin-bottom: 5px;">⛺ Mercado Negro</h1>
        <p style="margin-bottom: 20px; color:#bdc3c7;">"Seja bem-vindo. Nós compramos de tudo."</p>
        <div style="font-size: 26px; color:var(--gold); margin-bottom: 30px; font-weight:bold; background:#2c3e50; padding:10px 20px; border-radius:10px; border:2px solid #f1c40f;">Seu Ouro: <span id="bm-gold">${game.gold}</span>💰</div>
        
        <h3 style="color:#e74c3c; border-bottom: 1px solid #e74c3c; padding-bottom:5px; margin-bottom: 15px; width:100%; max-width:800px; text-transform:uppercase; letter-spacing:2px;">Suprimentos Ilícitos</h3>
        <div style="display:flex; gap: 15px; flex-wrap:wrap; justify-content:center; max-width: 800px; margin-bottom: 40px;">
    `;

    // Renderiza os Itens de Campo
    shopItems.forEach((item, index) => {
        html += `
            <div style="background:#2c3e50; border:2px solid #34495e; border-radius:10px; padding:15px; text-align:center; width:130px; box-shadow: 0 4px 8px rgba(0,0,0,0.4);">
                <div style="font-size:35px; margin-bottom:5px;">${item.icon}</div>
                <h4 style="margin:0 0 5px 0; font-size:14px; color:#ecf0f1;">${item.name}</h4>
                <div style="font-size:11px; color:#95a5a6; margin-bottom:15px; height: 30px;">${item.desc}</div>
                <button id="bm-btn-${index}" style="background:#f1c40f; color:#000; border:none; padding:8px 15px; border-radius:5px; cursor:pointer; font-weight:bold; width:100%; transition:0.2s;">Comprar ${item.price}💰</button>
            </div>
        `;
    });

    html += `</div>
        <h3 style="color:#9b59b6; border-bottom: 1px solid #9b59b6; padding-bottom:5px; margin-bottom: 15px; width:100%; max-width:800px; text-transform:uppercase; letter-spacing:2px;">Contrabando de Recursos</h3>
        <div style="display:flex; gap: 15px; flex-wrap:wrap; justify-content:center; max-width: 900px; margin-bottom: 40px;">
    `;

    // Renderiza os Recursos (Bolsa de Valores do Mercado)
    resourceList.forEach(res => {
        let currentAmt = game.resources[res.id] || 0;
        html += `
            <div style="background:#1a252f; border:1px solid #9b59b6; border-radius:8px; padding:12px; text-align:center; width:140px; box-shadow: 0 4px 8px rgba(0,0,0,0.5);">
                <div style="font-size:25px;">${res.icon}</div>
                <div style="font-size:14px; font-weight:bold; margin:5px 0; color:#ecf0f1;">${res.name}</div>
                <div style="font-size:12px; color:#3498db; margin-bottom:12px;">Estoque: <span id="bm-res-${res.id}" style="font-weight:bold; font-size:14px;">${currentAmt}</span></div>
                
                <div style="display:flex; justify-content:space-between; gap:6px;">
                    <button id="bm-buy-${res.id}" style="flex:1; background:#c0392b; color:white; border:none; padding:6px; border-radius:4px; cursor:pointer; font-size:12px; font-weight:bold; transition:0.1s;" title="Pagar ${res.buy} Ouro por 1">-${res.buy}💰</button>
                    <button id="bm-sell-${res.id}" style="flex:1; background:#27ae60; color:white; border:none; padding:6px; border-radius:4px; cursor:pointer; font-size:12px; font-weight:bold; transition:0.1s;" title="Vender 1 por ${res.sell} Ouro">+${res.sell}💰</button>
                </div>
            </div>
        `;
    });

    html += `</div><button id="bm-close" style="margin-bottom:60px; background:#e74c3c; color:white; border:none; padding:15px 40px; font-size:18px; font-weight:bold; border-radius:8px; cursor:pointer; box-shadow: 0 4px 10px rgba(0,0,0,0.5); transition:0.2s;">Sair da Tenda</button>`;

    overlay.innerHTML = html;
    document.body.appendChild(overlay);

    // ==========================================
    // LÓGICA DOS BOTÕES
    // ==========================================

    // 1. Botões de Itens Consumíveis
    shopItems.forEach((item, index) => {
        let btn = document.getElementById(`bm-btn-${index}`);
        btn.onclick = () => {
            if (game.gold >= item.price) {
                game.gold -= item.price;
                document.getElementById('bm-gold').innerText = game.gold;
                if (typeof updateUI === 'function') updateUI();

                const mapping = { 'MEAT': 'isca', 'MAGIC': 'sphere', 'POTION': 'potion', 'BANDAGE': 'bandage', 'SCROLL': 'scroll', 'APPLE': 'apple' };
                let mapped = mapping[item.id];
                if (mapped) {
                    if (!game.fieldItems) game.fieldItems = { isca: 0, rede: 0, potion: 0, bandage: 0, scroll: 0, sphere: 0, apple: 0 };
                    game.fieldItems[mapped] = (game.fieldItems[mapped] || 0) + 1;
                }

                btn.innerText = "Comprado!";
                btn.style.background = "#27ae60";
                btn.style.color = "white";
                btn.disabled = true;
            } else {
                btn.innerText = "Pobre!";
                btn.style.background = "#e74c3c";
                setTimeout(() => { if (!btn.disabled) { btn.innerText = `Comprar ${item.price}💰`; btn.style.background = "#f1c40f"; } }, 1000);
            }
        };
    });

    // 2. Botões de Compra e Venda de Recursos (Bolsa de Valores)
    resourceList.forEach(res => {
        let btnBuy = document.getElementById(`bm-buy-${res.id}`);
        let btnSell = document.getElementById(`bm-sell-${res.id}`);
        let qtySpan = document.getElementById(`bm-res-${res.id}`);

        // Ação de Comprar
        btnBuy.onclick = () => {
            if (game.gold >= res.buy) {
                game.gold -= res.buy;
                game.resources[res.id] = (game.resources[res.id] || 0) + 1;
                document.getElementById('bm-gold').innerText = game.gold;
                qtySpan.innerText = game.resources[res.id];
                qtySpan.style.color = "#2ecc71"; // Pisca verde rápido
                setTimeout(() => qtySpan.style.color = "#3498db", 200);
                if (typeof updateUI === 'function') updateUI();
            } else {
                btnBuy.style.background = "#000"; // Feedback de falha
                setTimeout(() => btnBuy.style.background = "#c0392b", 200);
            }
        };

        // Ação de Vender
        btnSell.onclick = () => {
            if ((game.resources[res.id] || 0) > 0) {
                game.resources[res.id] -= 1;
                game.gold += res.sell;
                document.getElementById('bm-gold').innerText = game.gold;
                qtySpan.innerText = game.resources[res.id];
                qtySpan.style.color = "#e74c3c"; // Pisca vermelho rápido
                setTimeout(() => qtySpan.style.color = "#3498db", 200);
                if (typeof updateUI === 'function') updateUI();
            } else {
                btnSell.style.background = "#000"; // Feedback de falha (Não tem o recurso)
                setTimeout(() => btnSell.style.background = "#27ae60", 200);
            }
        };
    });

    // 3. Fechar Loja
    document.getElementById('bm-close').onclick = () => overlay.remove();
};

window.openArcaneForge = function () {
    let forgeState = { slot1: null, slot2: null, result: null, mode: 'MERGE' }; // mode: 'MERGE' ou 'CRAFT'

    let overlay = document.createElement('div');
    overlay.id = 'forge-overlay';
    overlay.style.cssText = `position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(5,5,10,0.95); z-index:10000; display:flex; justify-content:center; align-items:center; color:white; font-family:'Cinzel', serif;`;

    const renderForge = () => {
        let html = `
            <div style="background:var(--bg-panel); border:2px solid var(--gold-dark); border-radius:8px; width:95%; max-width:800px; height:80vh; display:flex; flex-direction:column; box-shadow:0 0 30px rgba(201, 162, 39, 0.2);">
                <div style="text-align:center; padding:15px; border-bottom:1px solid #444;">
                    <h2 style="color:var(--gold); margin:0;">🔨 FORJA ARCANA</h2>
                    <div style="display:flex; justify-content:center; gap:10px; margin-top:10px;">
                        <button class="btn-${forgeState.mode === 'MERGE' ? 'success' : 'secondary'}" onclick="document.getElementById('forge-overlay').__setMode('MERGE')">Síntese (Inventário)</button>
                        <button class="btn-${forgeState.mode === 'CRAFT' ? 'success' : 'secondary'}" onclick="document.getElementById('forge-overlay').__setMode('CRAFT')">Forjar (Receitas)</button>
                    </div>
                </div>

                <div class="forge-container">
                    <div class="forge-panel-left">
                        <h4 style="color:#aaa; text-transform:uppercase; margin-top:0;">${forgeState.mode === 'MERGE' ? 'Seu Inventário & Materiais' : 'Plantas de Biomante'}</h4>
                        <div id="forge-list-container" style="display:flex; flex-direction:column; gap:8px;"></div>
                    </div>

                 <div class="forge-panel-right">
                    <div style="width:50%; padding:20px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:radial-gradient(circle, rgba(40,30,10,0.8) 0%, transparent 80%);">
                        <div style="display:flex; align-items:center; gap:15px; margin-bottom:40px;">
                            <div id="f-slot-1" style="width:70px; height:70px; border:2px dashed #777; border-radius:10px; display:flex; justify-content:center; align-items:center; font-size:35px; background:rgba(0,0,0,0.6); cursor:pointer;" onclick="document.getElementById('forge-overlay').__clearSlot(1)">
                                ${forgeState.slot1 ? forgeState.slot1.icon : ''}
                            </div>
                            <div style="font-size:24px; color:#777;">+</div>
                            <div id="f-slot-2" style="width:70px; height:70px; border:2px dashed #777; border-radius:10px; display:flex; justify-content:center; align-items:center; font-size:35px; background:rgba(0,0,0,0.6); cursor:pointer;" onclick="document.getElementById('forge-overlay').__clearSlot(2)">
                                ${forgeState.slot2 ? forgeState.slot2.icon : (forgeState.mode === 'CRAFT' ? '🔒' : '')}
                            </div>
                            <div style="font-size:24px; color:var(--gold);">➔</div>
                            <div id="f-slot-3" style="width:90px; height:90px; border:2px solid ${forgeState.result ? 'var(--gold)' : '#444'}; border-radius:10px; display:flex; flex-direction:column; justify-content:center; align-items:center; background:${forgeState.result ? 'rgba(201, 162, 39, 0.2)' : 'rgba(0,0,0,0.8)'}; box-shadow:${forgeState.result ? '0 0 20px var(--gold)' : 'none'};">
                                <span style="font-size:40px;">${forgeState.result ? forgeState.result.icon : '❓'}</span>
                            </div>
                        </div>

                        <div style="height:60px; text-align:center; margin-bottom:20px;">
                            ${forgeState.result ? `<strong style="color:var(--gold); font-size:18px;">${forgeState.result.name}</strong><br><span style="font-size:12px; color:#ccc;">${forgeState.result.desc}</span>` : '<span style="color:#777;">Preencha os slots para ver o resultado...</span>'}
                        </div>

                        <button id="btn-synthesize" class="btn-success" style="padding:15px 40px; font-size:18px; font-weight:bold; letter-spacing:2px; ${!forgeState.result ? 'opacity:0.3; pointer-events:none;' : 'box-shadow:0 0 15px var(--success);'}" onclick="document.getElementById('forge-overlay').__synthesize()">SINTETIZAR</button>
                    </div>
                </div>
                <div style="padding:10px; border-top:1px solid #444; text-align:right;">
                    <button class="btn-danger" onclick="document.getElementById('forge-overlay').remove()">Sair da Forja</button>
                </div>
            </div>
        `;
        overlay.innerHTML = html;

        // Preenche a lista da esquerda
        let listContainer = document.getElementById('forge-list-container');

        if (forgeState.mode === 'CRAFT') {
            Object.values(RECIPES).forEach(rec => {
                if (rec.isLocked) return;
                // Checa se o jogador tem os recursos
                let canAfford = Object.entries(rec.cost).every(([r, a]) => r === 'gold' ? game.gold >= a : (game.resources[r] || 0) >= a);

                let btn = document.createElement('div');
                // Se não tiver recurso, o cursor vira o símbolo de 🚫
                btn.style.cssText = `background:rgba(20,20,30,0.8); border:1px solid ${canAfford ? 'var(--gold-dark)' : '#444'}; padding:10px; border-radius:6px; cursor:${canAfford ? 'pointer' : 'not-allowed'}; opacity:${canAfford ? 1 : 0.4};`;

                let costStr = Object.entries(rec.cost).map(([r, a]) => `${a} ${r.toUpperCase()}`).join(' | ');
                btn.innerHTML = `<strong>${rec.icon} ${rec.name}</strong><br><small style="color:${canAfford ? '#aaa' : '#e74c3c'};">Custo: ${costStr}</small>`;

                btn.onclick = () => {
                    // ==========================================
                    // A TRAVA DE SEGURANÇA QUE FALTAVA!
                    // ==========================================
                    if (!canAfford) {
                        if (typeof showMessage === 'function') showMessage("Recursos insuficientes!", "#e74c3c");
                        return; // O código morre aqui e não deixa a receita ir pro slot!
                    }

                    forgeState.slot1 = { type: 'RECIPE', icon: '📜', data: rec };
                    forgeState.slot2 = null; // Craft não usa slot 2
                    forgeState.result = { icon: rec.icon, name: rec.name, desc: rec.desc };
                    renderForge();
                };
                listContainer.appendChild(btn);
            });
        } else {
            // Modo MERGE (Inventário da mochila + Itens Equipados nas Feras)
            let validInventory = game.inventory.map((item, index) => ({ ...item, originalIndex: index, isEquipped: false, ownerUnit: null, equipIdx: null }));

            // Varre as feras e injeta os itens equipados delas na lista da Forja
            [...deployedRoster, ...rosterMemory].forEach(u => {
                (u.equipment || []).forEach((eq, eqIdx) => {
                    validInventory.push({
                        ...eq,
                        originalIndex: -1,
                        isEquipped: true,
                        ownerUnit: u,
                        equipIdx: eqIdx
                    });
                });
            });

            // Filtro de Fusão (Mesmo nível e ID)
            if (forgeState.slot1 && forgeState.slot1.type === 'ITEM') {
                validInventory = validInventory.filter(item => {
                    let isSameId = item.id === forgeState.slot1.data.id;
                    let isSameLevel = item.level === forgeState.slot1.data.level;

                    let isSameInstance = false;
                    if (forgeState.slot1.isEquipped && item.isEquipped) {
                        isSameInstance = (forgeState.slot1.ownerUnit === item.ownerUnit && forgeState.slot1.equipIdx === item.equipIdx);
                    } else if (!forgeState.slot1.isEquipped && !item.isEquipped) {
                        isSameInstance = (forgeState.slot1.invIdx === item.originalIndex);
                    }
                    return isSameId && isSameLevel && !isSameInstance;
                });
            }

            validInventory.forEach((item) => {
                let iDef = ITEMS[item.id];
                let btn = document.createElement('div');
                btn.style.cssText = `background:rgba(20,20,30,0.8); border:1px solid #444; padding:10px; border-radius:6px; cursor:pointer; display:flex; justify-content:space-between;`;

                let eqLabel = item.isEquipped ? `<span style="color:#e74c3c; font-size:9px;">[E: ${item.ownerUnit.name}]</span>` : '';
                btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${itemIconHtml(item.id, 20)} ${iDef.name} ${eqLabel}</span> <span style="color:var(--gold);">Lv${item.level}</span>`;

                btn.onclick = () => {
                    let obj = {
                        type: 'ITEM', icon: iDef.icon, name: iDef.name, data: item,
                        invIdx: item.originalIndex, isEquipped: item.isEquipped,
                        ownerUnit: item.ownerUnit, equipIdx: item.equipIdx
                    };
                    if (!forgeState.slot1) forgeState.slot1 = obj;
                    else {
                        let isSame = forgeState.slot1.isEquipped && obj.isEquipped ?
                            (forgeState.slot1.ownerUnit === obj.ownerUnit && forgeState.slot1.equipIdx === obj.equipIdx) :
                            (forgeState.slot1.invIdx === obj.invIdx);
                        if (!isSame) forgeState.slot2 = obj;
                    }
                    calculateResult(); renderForge();
                };
                listContainer.appendChild(btn);
            });

            // Materiais Biológicos
            ['brasa', 'veneno', 'asas', 'garras'].forEach(mat => {
                if ((game.resources[mat] || 0) > 0) {
                    let btn = document.createElement('div');
                    btn.style.cssText = `background:rgba(30,10,10,0.8); border:1px dashed #e74c3c; padding:10px; border-radius:6px; cursor:pointer; display:flex; justify-content:space-between;`;
                    let icons = { brasa: '🔥', veneno: '☠️', asas: '🪽', garras: '🐾' };
                    btn.innerHTML = `<span>${icons[mat]} Catalisador: ${mat.toUpperCase()}</span> <span>x${game.resources[mat]}</span>`;
                    btn.onclick = () => {
                        let obj = { type: 'MAT', icon: icons[mat], name: mat, data: mat };
                        if (!forgeState.slot1) forgeState.slot1 = obj;
                        else if (!forgeState.slot2) forgeState.slot2 = obj;
                        calculateResult(); renderForge();
                    };
                    listContainer.appendChild(btn);
                }
            });
        }
    };

    const calculateResult = () => {
        forgeState.result = null;
        if (forgeState.slot1 && forgeState.slot2) {
            let s1 = forgeState.slot1, s2 = forgeState.slot2;
            // REGRA 1: Fusão de Level (Item Igual)
            if (s1.type === 'ITEM' && s2.type === 'ITEM' && s1.data.id === s2.data.id && s1.data.level === s2.data.level) {
                let nLvl = s1.data.level + 1;
                forgeState.result = { icon: s1.icon, name: `${s1.name} +1`, desc: `Aumenta para o Nível ${nLvl}` };
            }
            // REGRA 2: Infusão Arcana (Item + Material)
            else if (s1.type === 'ITEM' && s2.type === 'MAT') {
                let comboKey = `${s1.data.id}_${s2.data}`;
                if (INFUSIONS[comboKey]) {
                    let rDef = ITEMS[INFUSIONS[comboKey]];
                    forgeState.result = { icon: rDef.icon, name: rDef.name, desc: rDef.desc, infusionId: INFUSIONS[comboKey] };
                }
            } else if (s2.type === 'ITEM' && s1.type === 'MAT') {
                let comboKey = `${s2.data.id}_${s1.data}`;
                if (INFUSIONS[comboKey]) {
                    let rDef = ITEMS[INFUSIONS[comboKey]];
                    forgeState.result = { icon: rDef.icon, name: rDef.name, desc: rDef.desc, infusionId: INFUSIONS[comboKey] };
                }
            }
        }
    };

    overlay.__setMode = (m) => { forgeState.mode = m; forgeState.slot1 = null; forgeState.slot2 = null; forgeState.result = null; renderForge(); };
    overlay.__clearSlot = (s) => { if (s === 1) forgeState.slot1 = null; else forgeState.slot2 = null; calculateResult(); renderForge(); };

    overlay.__synthesize = async () => {
        if (!forgeState.result) return;

        let btnSynthesize = document.getElementById('btn-synthesize');
        if (btnSynthesize) {
            btnSynthesize.style.pointerEvents = 'none';
            btnSynthesize.style.opacity = '0.3';
            btnSynthesize.innerText = 'FORJANDO...';
        }

        // Efeito Visual de Colisão
        document.getElementById('f-slot-1').style.transform = 'translateX(50px)';
        document.getElementById('f-slot-2').style.transform = 'translateX(-50px)';
        await sleep(200);

        if (forgeState.mode === 'CRAFT') {
            let rec = forgeState.slot1.data;
            Object.entries(rec.cost).forEach(([r, a]) => { if (r === 'gold') game.gold -= a; else game.resources[r] -= a; });
            game.inventory.push({ id: rec.resultItem, level: 1 });
            if (typeof showZeldaPopup === 'function') await showZeldaPopup(rec.icon, "Item Forjado!", rec.name);
        } else {
            let s1 = forgeState.slot1, s2 = forgeState.slot2;

            // Função interna e segura de extração e desequipamento automático
            const consumeItem = (slot) => {
                if (slot.isEquipped) {
                    let unit = slot.ownerUnit;
                    let eqItem = unit.equipment[slot.equipIdx];
                    let iDef = ITEMS[eqItem.id];

                    // Blindagem: Só executa se onUnequip existir E for uma função válida
                    if (eqItem && iDef && typeof iDef.onUnequip === 'function') {
                        iDef.onUnequip(unit, eqItem.level);
                    }

                    unit.equipment.splice(slot.equipIdx, 1);
                } else {
                    let actualIdx = game.inventory.findIndex((it, i) => i === slot.invIdx || (it.id === slot.data.id && it.level === slot.data.level));
                    if (actualIdx !== -1) game.inventory.splice(actualIdx, 1);
                }
            };

            if (s1.type === 'ITEM' && s2.type === 'ITEM') {
                // Ordena remoção se forem do mesmo boneco para evitar quebra de índice array
                if (s1.isEquipped && s2.isEquipped && s1.ownerUnit === s2.ownerUnit) {
                    if (s1.equipIdx > s2.equipIdx) { consumeItem(s1); consumeItem(s2); }
                    else { consumeItem(s2); consumeItem(s1); }
                } else {
                    consumeItem(s1); consumeItem(s2);
                }
                game.inventory.push({ id: s1.data.id, level: s1.data.level + 1 });
            } else {
                let itmSlot = s1.type === 'ITEM' ? s1 : s2;
                let matSlot = s1.type === 'MAT' ? s1 : s2;
                consumeItem(itmSlot);
                game.resources[matSlot.data] -= 1;
                game.inventory.push({ id: forgeState.result.infusionId, level: itmSlot.data.level });
            }
            if (typeof showZeldaPopup === 'function') await showZeldaPopup(forgeState.result.icon, "Síntese Concluída!", forgeState.result.name);
        }

        updateKingdomResourcesUI();
        overlay.__setMode(forgeState.mode); // Reseta a tela
    };

    document.body.appendChild(overlay);
    renderForge();
};

window.useRecipeScroll = async function (recipeKey, inventoryIndex) {
    if (RECIPES[recipeKey]) {
        RECIPES[recipeKey].isLocked = false; // Desbloqueia!

        // Remove o pergaminho consumido da mochila
        game.inventory.splice(inventoryIndex, 1);

        // Popup estilo clássico
        if (typeof showZeldaPopup === 'function') {
            await showZeldaPopup('📜', "Nova Planta Aprendida!", RECIPES[recipeKey].name);
        }

        // Atualiza a tela de gerenciamento
        if (typeof renderManagement === 'function') renderManagement('inventory');
    }
};

window.openCharacterScreen = function (u, isBox, mode) {
    if (mode === 'readonly') return;

    let overlay = document.getElementById('char-equip-modal');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'char-equip-modal';
        overlay.style.cssText = 'position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(10,10,15,0.95); z-index:3000; display:flex; justify-content:center; align-items:center; backdrop-filter: blur(5px);';
        document.body.appendChild(overlay);
    }
    overlay.classList.remove('hidden');

    const renderModal = () => {
        let btnTeamText = isBox ? 'Colocar no Time' : 'Tirar do Time';
        let btnTeamColor = isBox ? 'var(--success)' : 'var(--danger)';
        let disableTeamBtn = (u.isLeader) || (mode === 'battle');
        let btnStyle = disableTeamBtn ? 'opacity: 0.5; cursor: not-allowed;' : '';

        // 1. Renderiza os Equipamentos Atuais do Personagem
        let equipSlotsHtml = '';
        (u.equipment || []).forEach((eq, idx) => {
            let eqDef = ITEMS[eq.id];
            if (!eqDef) return;

            // Dicionário visual para os slots
            let slotNames = { 'weapon': 'Arma', 'shield': 'Escudo', 'boots': 'Botas', 'armor': 'Armadura', 'accessory': 'Acessório' };
            let slotStr = slotNames[eqDef.equipSlot] || 'Equip';

            equipSlotsHtml += `
                <div onclick="unequipFromChar(${idx})" style="border: 1px solid var(--gold); padding: 8px; margin: 4px 0; cursor:pointer; background: rgba(0,0,0,0.6); border-radius: 8px; display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; text-align: left; transition: 0.2s;">
                    <div style="font-size: 24px; flex-shrink: 0; filter: drop-shadow(0 0 2px var(--gold));">${eqDef.icon}</div>
                    <div style="flex-grow: 1; line-height: 1.2;">
                        <div style="font-size: 12px; color: var(--gold-light); font-weight: bold;"><span style="color:#aaa; font-size:9px;">[${slotStr}]</span> ${eqDef.name} <span style="font-size: 10px; color: #fff;">Lv${eq.level}</span></div>
                        <div style="font-size: 9px; color: #aaa; margin-top: 2px;">${eqDef.desc}</div>
                    </div>
                    <div style="font-size: 10px; color: #e74c3c; cursor: pointer; padding: 5px; font-weight: bold; text-transform: uppercase;">Remover</div>
                </div>
            `;
        });
        if (!u.equipment || u.equipment.length === 0) {
            equipSlotsHtml = '<div style="color: #666; font-size: 12px; padding: 10px; text-align: center;">Nenhum equipamento.</div>';
        }

        // 2. Renderiza a Mochila (Filtra pergaminhos)
        let invHtml = '';
        game.inventory.forEach((item, invIdx) => {
            if (item.isScroll) return;
            let iDef = ITEMS[item.id];
            if (!iDef) return;
            invHtml += `
                <div onclick="equipToChar(${invIdx})" style="border: 1px solid #444; padding: 8px; margin: 4px 0; cursor:pointer; background: rgba(20,20,30,0.8); border-radius: 6px; display: flex; align-items: center; gap: 10px; width: 100%; box-sizing: border-box; text-align: left; transition: 0.2s;">
                    <div style="flex-shrink: 0;">${itemIconHtml(invItem.id, 24)}</div>
                    <div style="flex-grow: 1; line-height: 1.2;">
                        <div style="font-size: 12px; color: #ddd; font-weight: bold;">${iDef.name} <span style="font-size: 10px; color: #fff;">Lv${item.level}</span></div>
                        <div style="font-size: 9px; color: #aaa; margin-top: 2px;">${iDef.desc}</div>
                    </div>
                    <div style="font-size: 10px; color: var(--success); cursor: pointer; padding: 5px; font-weight: bold; text-transform: uppercase;">Equipar</div>
                </div>
            `;
        });
        if (!invHtml) invHtml = '<div style="color:#666; font-size: 12px; padding: 10px; text-align: center;">Mochila vazia</div>';

        overlay.innerHTML = `
            <div class="modal-card" style="width: 95%; max-width: 380px; background: #1a1a1a; border: 2px solid var(--gold-dark); border-radius: 12px; padding: 20px; text-align: center; box-shadow: 0 0 20px rgba(0,0,0,0.8);">
                <div style="display:flex; align-items:center; gap: 15px; margin-bottom: 15px; border-bottom: 1px solid #333; padding-bottom: 10px;">
                    <div style="font-size: 48px; filter: ${u.filter};">${u.emoji}</div>
                    <div style="text-align: left;">
                        <h2 style="color: var(--gold-light); margin: 0; font-family: Cinzel, serif;">${u.name}</h2>
                        <div style="color: #ddd; font-size: 12px; margin-top: 5px;">HP: ${u.hp}/${u.maxHp} &nbsp;|&nbsp; ATK: ${u.atk}</div>
                    </div>
                </div>
                
                <h3 style="font-size: 12px; color: var(--gold); border-bottom: 1px dashed #444; padding-bottom: 5px; text-align: left; margin: 0 0 5px 0;">Slot de Equipamentos</h3>
                <div style="display:flex; flex-direction: column; margin-bottom: 15px; min-height: 60px;">
                    ${equipSlotsHtml}
                </div>

                <h3 style="font-size: 12px; color: var(--gold); border-bottom: 1px dashed #444; padding-bottom: 5px; text-align: left; margin: 0 0 5px 0;">Inventário Disponível</h3>
                <div style="max-height: 180px; overflow-y: auto; padding-right: 5px; margin-bottom: 20px; display: flex; flex-direction: column;">
                    ${invHtml}
                </div>

                <div style="display:flex; gap: 10px; justify-content: space-between;">
                    <button id="btn-toggle-team" style="flex:2; background: ${btnTeamColor}; color: #fff; border: none; padding: 12px; border-radius: 6px; font-weight: bold; ${btnStyle}">${btnTeamText}</button>
                    <button id="btn-close-equip" style="flex:1; background: #555; color: #fff; border: none; padding: 12px; border-radius: 6px; font-weight: bold;">Fechar</button>
                </div>
            </div>
        `;

        // Lógica de fechar a tela
        document.getElementById('btn-close-equip').onclick = () => {
            overlay.classList.add('hidden');
            renderManagement(mode); // Atualiza a tela de trás com as novas mudanças
        };

        // Lógica de adicionar/remover da Box
        document.getElementById('btn-toggle-team').onclick = () => {
            if (disableTeamBtn) {
                if (u.isLeader) showMessage("O Líder não pode sair do campo.", '#e74c3c');
                if (mode === 'battle') showMessage("Não pode trocar de feras em combate!", '#e74c3c');
                return;
            }
            if (isBox) {
                if (deployedRoster.filter(x => !x.isLeader).length < window.getMaxBoxLimit()) {
                    rosterMemory.splice(rosterMemory.indexOf(u), 1);
                    deployedRoster.push(u);
                    overlay.classList.add('hidden');
                    renderManagement(mode);
                } else {
                    alert("Limite máximo em campo!");
                }
            } else {
                deployedRoster.splice(deployedRoster.indexOf(u), 1);
                rosterMemory.push(u);
                overlay.classList.add('hidden');
                renderManagement(mode);
            }
        };

        // Lógica de remover o equipamento e voltar pra mochila
        window.unequipFromChar = (idx) => {
            if (mode === 'battle') { showMessage("Equipamentos só podem ser alterados fora de combate!", '#f39c12'); return; }
            let eq = u.equipment[idx];
            if (!eq) return;
            let eqDef = ITEMS[eq.id];
            if (eqDef.onUnequip) eqDef.onUnequip(u, eq.level);

            u.equipment.splice(idx, 1);
            game.inventory.push(eq);
            renderModal();
        };

        // Lógica limpa usando a propriedade oficial do data.js
        window.equipToChar = (invIdx) => {
            if (mode === 'battle') { showMessage("Equipamentos só podem ser alterados fora de combate!", '#f39c12'); return; }
            let invItem = game.inventory[invIdx];
            let iDef = ITEMS[invItem.id];

            // Puxa a sua variável oficial
            let itemSlot = iDef.equipSlot;

            if (!itemSlot) {
                showMessage("Este item não possui um slot equipável!", '#e74c3c');
                return;
            }

            // O splice extrai permanentemente o item novo do inventário
            let itemToEquip = game.inventory.splice(invIdx, 1)[0];

            // Busca se já existe um equipamento ocupando o mesmo slot exato
            let existingEqIdx = u.equipment.findIndex(eq => ITEMS[eq.id] && ITEMS[eq.id].equipSlot === itemSlot);

            if (existingEqIdx !== -1) {
                // Auto-Swap: Remove o equipamento velho
                let eq = u.equipment[existingEqIdx];
                let eqDef = ITEMS[eq.id];
                if (eqDef && typeof eqDef.onUnequip === 'function') eqDef.onUnequip(u, eq.level);

                u.equipment.splice(existingEqIdx, 1);
                game.inventory.push(eq); // Devolve o velho pra mochila
                showMessage(`Trocou ${eqDef.name} por ${iDef.name}!`, '#3498db');
            }

            // Equipa o novo
            u.equipment.push(itemToEquip);
            if (iDef && typeof iDef.onEquip === 'function') iDef.onEquip(u, itemToEquip.level);

            renderModal();
        };
    };

    renderModal();
};

window.playDialogueSequence = async function (sequence) {
    return new Promise(resolve => {
        let overlay = document.getElementById('dialogue-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'dialogue-overlay';
            document.body.appendChild(overlay);
        }

        let currentIndex = 0;
        overlay.classList.remove('hidden');

        const renderCurrentLine = () => {
            if (currentIndex >= sequence.length) {
                overlay.classList.add('hidden');
                resolve();
                return;
            }

            let line = sequence[currentIndex];
            let isRival = line.isRival || false;

            let flexDir = isRival ? 'row-reverse' : 'row';
            let textAlign = isRival ? 'right' : 'left';
            let nameColor = isRival ? '#e74c3c' : 'var(--gold-light)';

            let finalSprite = line.sprite;

            let portraitHtml = '';
            if (finalSprite) {
                portraitHtml = `<img src="${finalSprite}" onerror="console.error('Erro no Diálogo:', '${finalSprite}'); this.onerror=null; this.outerHTML='<span style=\\'font-size:36px;\\'>${line.emoji || '👤'}</span>';" style="width: 100%; height: 100%; object-fit: contain; image-rendering: pixelated;">`;
            } else {
                portraitHtml = `<span style="font-size: 36px;">${line.emoji || '👤'}</span>`;
            }

            overlay.style.flexDirection = flexDir;
            overlay.innerHTML = `
                <div class="dialogue-portrait" style="width: 70px; height: 70px; display: flex; justify-content: center; align-items: center; background: rgba(0,0,0,0.6); border: 2px solid var(--gold-dark); border-radius: 8px; overflow: hidden; flex-shrink: 0;">
                    ${portraitHtml}
                </div>
                <div class="dialogue-content" style="text-align: ${textAlign}; flex-grow: 1; margin: 0 12px;">
                    <div class="dialogue-name" style="color: ${nameColor}; font-weight: bold; font-family: Cinzel, serif; font-size: 15px; margin-bottom: 4px;">${line.name}</div>
                    <div class="dialogue-text" style="color: #fff; font-size: 13.5px; line-height: 1.4;">${line.text}</div>
                    <div class="dialogue-click" style="font-size: 9px; color: #888; text-align: right; margin-top: 4px;">▼ Toque para avançar</div>
                </div>
            `;
            (async function () {
                overlay.querySelectorAll('img').forEach(async function (imgEl) {
                    imgEl.src = await window.stripBg(imgEl.src);
                });
            })();
        };

        overlay.onclick = () => {
            currentIndex++;
            renderCurrentLine();
        };

        renderCurrentLine();
    });
};