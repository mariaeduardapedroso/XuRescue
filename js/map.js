// === Map Module - Mapa estilo Candy Crush com serpentina clara ===
const GameMap = (() => {
    const TOTAL_LEVELS = 200;
    const NODES_PER_ROW = 5;
    let mapPath, scrollEl;

    // Fundos tematicos visiveis por mundo
    const WORLD_THEMES = [
        { bg: 'linear-gradient(180deg, #1b4332, #2d6a4f)', emoji: '🌸🌿🌷🦋' },     // Jardim
        { bg: 'linear-gradient(180deg, #3c1361, #6a1b9a)', emoji: '🏰💎✨🔮' },       // Castelo
        { bg: 'linear-gradient(180deg, #1b5e20, #2e7d32)', emoji: '🌿🍃🌲🍄' },      // Floresta
        { bg: 'linear-gradient(180deg, #4e342e, #6d4c41)', emoji: '💎⛏️🪙🕯️' },     // Caverna
        { bg: 'linear-gradient(180deg, #01579b, #0277bd)', emoji: '🧜‍♀️🐚🌊🐠' },   // Ilha
        { bg: 'linear-gradient(180deg, #37474f, #546e7a)', emoji: '❄️⛰️🌨️🦌' },     // Montanhas
        { bg: 'linear-gradient(180deg, #e65100, #bf360c)', emoji: '🏜️🌵☀️🐪' },     // Deserto
        { bg: 'linear-gradient(180deg, #b71c1c, #c62828)', emoji: '🐉🔥🌋⚔️' },      // Vulcao
        { bg: 'linear-gradient(180deg, #1a237e, #283593)', emoji: '⭐🌙✨💫' },        // Ceu
        { bg: 'linear-gradient(180deg, #f57f17, #ff8f00)', emoji: '🗼👑🏆💖' },       // Torre Final
    ];

    function init() {
        mapPath = document.getElementById('map-path');
        scrollEl = document.getElementById('map-scroll');

        document.getElementById('btn-logout').addEventListener('click', () => {
            Login.reset();
            App.showScreen('login');
        });
    }

    function render() {
        mapPath.innerHTML = '';
        const maxLevel = Storage.getMaxLevel();
        updateProgress(maxLevel);

        // Princesa no topo
        const princessTop = document.createElement('div');
        princessTop.style.cssText = 'text-align:center;padding:25px 0 10px;background:rgba(0,0,0,0.3);';
        princessTop.innerHTML = `
            <div style="position:relative;display:inline-block;">
                <div style="width:65px;height:65px;border-radius:50%;overflow:hidden;border:3px solid #FFD700;
                    margin:0 auto;box-shadow:0 0 20px rgba(255,215,0,0.4);">
                    <img src="assets/IMG_6546.JPG" style="width:100%;height:100%;object-fit:cover;object-position:center 15%;">
                </div>
                <span style="position:absolute;top:-12px;left:50%;transform:translateX(-50%);font-size:22px;">👑</span>
            </div>
            <p style="color:#FFB6C1;font-size:12px;margin-top:5px;font-style:italic;">Me salva! 💕</p>
        `;
        mapPath.appendChild(princessTop);

        // Mundos de 10 a 1
        for (let w = 9; w >= 0; w--) {
            const world = LevelGen.WORLDS[w];
            const theme = WORLD_THEMES[w];
            const startLevel = w * 20 + 1;
            const endLevel = w * 20 + 20;

            // Container com fundo tematico
            const container = document.createElement('div');
            container.className = 'world-section';
            container.style.background = theme.bg;
            container.style.position = 'relative';
            container.style.overflow = 'hidden';

            // Emojis decorativos de fundo
            const emojis = theme.emoji.match(/./gu) || [];
            for (let d = 0; d < 12; d++) {
                const deco = document.createElement('span');
                deco.className = 'world-bg-emoji';
                deco.textContent = emojis[d % emojis.length];
                deco.style.left = `${5 + Math.random() * 85}%`;
                deco.style.top = `${5 + Math.random() * 90}%`;
                deco.style.fontSize = `${18 + Math.random() * 24}px`;
                deco.style.opacity = `${0.06 + Math.random() * 0.06}`;
                container.appendChild(deco);
            }

            // Banner
            const banner = document.createElement('div');
            banner.className = 'world-banner';
            banner.innerHTML = `<h3>${world.emoji} ${world.name}</h3><p>Fases ${startLevel} - ${endLevel}</p>`;
            container.appendChild(banner);

            // Fases em serpentina: filas de 5
            // Levels go from endLevel down to startLevel
            const levels = [];
            for (let i = endLevel; i >= startLevel; i--) levels.push(i);

            for (let rowIdx = 0; rowIdx < Math.ceil(levels.length / NODES_PER_ROW); rowIdx++) {
                const rowLevels = levels.slice(rowIdx * NODES_PER_ROW, (rowIdx + 1) * NODES_PER_ROW);
                // Alternate direction: even rows left-to-right, odd rows right-to-left
                if (rowIdx % 2 === 1) rowLevels.reverse();

                const rowEl = document.createElement('div');
                rowEl.className = 'map-snake-row';

                rowLevels.forEach(lvl => {
                    const node = createNode(lvl, maxLevel);
                    rowEl.appendChild(node);
                });

                // Fill empty slots to keep alignment
                for (let e = rowLevels.length; e < NODES_PER_ROW; e++) {
                    const spacer = document.createElement('div');
                    spacer.className = 'map-node-spacer';
                    rowEl.appendChild(spacer);
                }

                container.appendChild(rowEl);

                // Connector line between rows
                if (rowIdx < Math.ceil(levels.length / NODES_PER_ROW) - 1) {
                    const conn = document.createElement('div');
                    conn.className = 'snake-connector';
                    // Connector on the side where the snake turns
                    const side = rowIdx % 2 === 0 ? 'right' : 'left';
                    conn.style[side] = '32px';
                    container.appendChild(conn);
                }
            }

            mapPath.appendChild(container);
        }

        setTimeout(() => scrollToCurrentLevel(maxLevel), 150);
    }

    function createNode(level, maxLevel) {
        const node = document.createElement('div');
        node.className = 'map-node';
        node.dataset.level = level;

        const hearts = Storage.getHearts(level);
        const isCompleted = hearts > 0;
        const isCurrent = level === maxLevel;
        const isAvailable = level <= maxLevel;

        if (isCurrent) {
            node.classList.add('current');
        } else if (isCompleted) {
            node.classList.add('completed');
        } else if (isAvailable) {
            node.classList.add('available');
        } else {
            node.classList.add('locked');
        }

        if (!isAvailable && !isCompleted) {
            node.innerHTML = `<span class="node-lock">🔒</span>`;
        } else {
            const num = document.createElement('span');
            num.className = 'node-num';
            num.textContent = level;
            node.appendChild(num);
        }

        // Coracoes
        if (isCompleted) {
            const heartsEl = document.createElement('div');
            heartsEl.className = 'node-hearts';
            for (let h = 1; h <= 3; h++) {
                const heart = document.createElement('span');
                heart.className = 'node-heart' + (h <= hearts ? '' : ' empty');
                heart.textContent = '💖';
                heartsEl.appendChild(heart);
            }
            node.appendChild(heartsEl);
        }

        if (isAvailable || isCompleted) {
            node.addEventListener('click', () => App.startLevel(level));
        }

        return node;
    }

    function updateProgress(maxLevel) {
        const completed = Storage.getCompletedCount();
        document.getElementById('map-progress-text').textContent = `Fase ${maxLevel}/200`;
        document.getElementById('map-progress-fill').style.width = `${(completed / TOTAL_LEVELS) * 100}%`;
    }

    function scrollToCurrentLevel(maxLevel) {
        const currentNode = mapPath.querySelector(`.map-node[data-level="${maxLevel}"]`);
        if (currentNode) {
            const row = currentNode.closest('.map-snake-row');
            if (row) {
                const section = row.closest('.world-section');
                const target = section.offsetTop + row.offsetTop - scrollEl.clientHeight / 2 + row.clientHeight / 2;
                scrollEl.scrollTop = Math.max(0, target);
            }
        }
    }

    return { init, render };
})();
