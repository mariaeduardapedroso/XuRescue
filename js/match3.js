// === Match-3 Game - Candy Crush Style ===
const Match3Game = (() => {
    let canvas, ctx;
    let levelData, grid, colors;
    let cols, rows, cellW, cellH, offsetX, offsetY;
    let movesLeft, score, targetScore;
    let selected = null;
    let animating = false;
    let animFrame = null;
    let particles = [];
    let swapAnim = null;
    let fallAnims = [];
    let gameOver = false;

    const GEM_COLORS = [
        { fill: '#FF1744', glow: '#FF5252', icon: '♥' },  // Vermelho
        { fill: '#AA00FF', glow: '#D500F9', icon: '◆' },  // Roxo
        { fill: '#2979FF', glow: '#448AFF', icon: '●' },  // Azul
        { fill: '#00E676', glow: '#69F0AE', icon: '★' },  // Verde
        { fill: '#FFD600', glow: '#FFFF00', icon: '▲' },  // Amarelo
        { fill: '#FF6D00', glow: '#FF9100', icon: '⬟' },  // Laranja
        { fill: '#FFFFFF', glow: '#E0E0E0', icon: '◇' },  // Branco
    ];
    const GEM_SHAPES = ['❤️', '💜', '💙', '💚', '💛', '🧡', '🤍'];

    function init(cvs, data) {
        canvas = cvs;
        ctx = canvas.getContext('2d');
        levelData = data;
        cols = data.cols;
        rows = data.rows;
        colors = data.colors;
        grid = data.grid.map(r => [...r]);
        movesLeft = data.maxMoves;
        score = 0;
        targetScore = data.targetScore;
        selected = null;
        animating = false;
        particles = [];
        gameOver = false;

        resizeCanvas();
        setupInput();
        updateStats();
        render();
    }

    function resizeCanvas() {
        const header = document.querySelector('.game-header');
        const headerH = header ? header.offsetHeight : 50;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight - headerH;

        const padding = 15;
        const availW = canvas.width - padding * 2;
        const availH = canvas.height - padding * 2;

        cellW = Math.floor(Math.min(availW / cols, availH / rows));
        cellH = cellW;
        offsetX = (canvas.width - cols * cellW) / 2;
        offsetY = (canvas.height - rows * cellH) / 2;
    }

    function setupInput() {
        let startX, startY, dragging = false;

        const onStart = (e) => {
            if (animating || gameOver) return;
            e.preventDefault();
            const pos = getGridPos(e);
            if (!pos) return;

            if (selected && isAdjacent(selected, pos)) {
                trySwap(selected, pos);
                selected = null;
            } else {
                selected = pos;
                startX = pos.col;
                startY = pos.row;
                dragging = true;
            }
            render();
        };

        const onMove = (e) => {
            if (!dragging || animating || gameOver) return;
            e.preventDefault();
            const pos = getGridPos(e);
            if (pos && isAdjacent({ row: startY, col: startX }, pos) &&
                (pos.row !== startY || pos.col !== startX)) {
                dragging = false;
                trySwap({ row: startY, col: startX }, pos);
                selected = null;
                render();
            }
        };

        const onEnd = () => { dragging = false; };

        canvas.addEventListener('touchstart', onStart, { passive: false });
        canvas.addEventListener('touchmove', onMove, { passive: false });
        canvas.addEventListener('touchend', onEnd);
        canvas.addEventListener('mousedown', onStart);
        canvas.addEventListener('mousemove', onMove);
        canvas.addEventListener('mouseup', onEnd);

        canvas._match3Handlers = { onStart, onMove, onEnd };
    }

    function getGridPos(e) {
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches ? e.touches[0] : e;
        const x = touch.clientX - rect.left;
        const y = touch.clientY - rect.top;

        const col = Math.floor((x - offsetX) / cellW);
        const row = Math.floor((y - offsetY) / cellH);

        if (col >= 0 && col < cols && row >= 0 && row < rows) {
            return { row, col };
        }
        return null;
    }

    function isAdjacent(a, b) {
        return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
    }

    function trySwap(a, b) {
        // Swap
        [grid[a.row][a.col], grid[b.row][b.col]] = [grid[b.row][b.col], grid[a.row][a.col]];

        const matches = findMatches();
        if (matches.length > 0) {
            movesLeft--;
            animating = true;
            processMatches(matches);
        } else {
            // Swap back
            [grid[a.row][a.col], grid[b.row][b.col]] = [grid[b.row][b.col], grid[a.row][a.col]];
        }
        updateStats();
    }

    function findMatches() {
        const matched = new Set();

        // Horizontal
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c <= cols - 3; c++) {
                if (grid[r][c] !== -1 &&
                    grid[r][c] === grid[r][c + 1] &&
                    grid[r][c] === grid[r][c + 2]) {
                    let end = c + 2;
                    while (end + 1 < cols && grid[r][end + 1] === grid[r][c]) end++;
                    for (let i = c; i <= end; i++) matched.add(`${r},${i}`);
                }
            }
        }

        // Vertical
        for (let c = 0; c < cols; c++) {
            for (let r = 0; r <= rows - 3; r++) {
                if (grid[r][c] !== -1 &&
                    grid[r][c] === grid[r + 1][c] &&
                    grid[r][c] === grid[r + 2][c]) {
                    let end = r + 2;
                    while (end + 1 < rows && grid[end + 1][c] === grid[r][c]) end++;
                    for (let i = r; i <= end; i++) matched.add(`${i},${c}`);
                }
            }
        }

        return [...matched].map(s => {
            const [r, c] = s.split(',').map(Number);
            return { row: r, col: c };
        });
    }

    function processMatches(matches) {
        // Add particles and score
        matches.forEach(m => {
            addParticles(
                offsetX + m.col * cellW + cellW / 2,
                offsetY + m.row * cellH + cellH / 2,
                colors[grid[m.row][m.col]] || '#FF69B4'
            );
            grid[m.row][m.col] = -1;
            score += 10;
        });

        render();

        // Gravity + fill
        setTimeout(() => {
            applyGravity();
            fillEmpty();
            render();

            // Check for cascading matches
            setTimeout(() => {
                const newMatches = findMatches();
                if (newMatches.length > 0) {
                    processMatches(newMatches);
                } else {
                    animating = false;
                    updateStats();
                    checkWinLose();
                }
            }, 200);
        }, 250);
    }

    function applyGravity() {
        for (let c = 0; c < cols; c++) {
            let writePos = rows - 1;
            for (let r = rows - 1; r >= 0; r--) {
                if (grid[r][c] !== -1) {
                    grid[writePos][c] = grid[r][c];
                    if (writePos !== r) grid[r][c] = -1;
                    writePos--;
                }
            }
            for (let r = writePos; r >= 0; r--) {
                grid[r][c] = -1;
            }
        }
    }

    function fillEmpty() {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (grid[r][c] === -1) {
                    grid[r][c] = Math.floor(Math.random() * levelData.numColors);
                }
            }
        }
    }

    function checkWinLose() {
        if (score >= targetScore) {
            gameOver = true;
            const hearts = movesLeft > levelData.maxMoves * 0.5 ? 3 :
                          (movesLeft > levelData.maxMoves * 0.2 ? 2 : 1);
            setTimeout(() => App.levelComplete(hearts), 500);
        } else if (movesLeft <= 0) {
            gameOver = true;
            setTimeout(() => App.levelFailed(), 500);
        }
    }

    function addParticles(x, y, color) {
        for (let i = 0; i < 6; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8 - 2,
                life: 25,
                color: color || '#FF69B4',
                size: 2 + Math.random() * 3
            });
        }
    }

    function updateStats() {
        const stats = document.getElementById('game-stats');
        stats.innerHTML = `
            <div class="stat-item">🎯 ${score}/${targetScore}</div>
            <div class="stat-item">👆 ${movesLeft}</div>
        `;
    }

    function render() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Background
        ctx.fillStyle = '#1A0510';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Grid background
        ctx.fillStyle = 'rgba(255,105,180,0.05)';
        ctx.fillRect(offsetX - 5, offsetY - 5, cols * cellW + 10, rows * cellH + 10);

        // Gems
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const x = offsetX + c * cellW;
                const y = offsetY + r * cellH;
                const gem = grid[r][c];

                if (gem === -1) continue;

                const gemInfo = GEM_COLORS[gem] || GEM_COLORS[0];
                const cx = x + cellW / 2;
                const cy = y + cellH / 2;
                const r2 = cellW * 0.38;

                // Selection highlight
                if (selected && selected.row === r && selected.col === c) {
                    ctx.fillStyle = 'rgba(255,215,0,0.25)';
                    roundRect(ctx, x + 1, y + 1, cellW - 2, cellH - 2, 8);
                    ctx.fill();
                    ctx.strokeStyle = '#FFD700';
                    ctx.lineWidth = 2.5;
                    roundRect(ctx, x + 1, y + 1, cellW - 2, cellH - 2, 8);
                    ctx.stroke();
                }

                // Gem glow
                ctx.beginPath();
                ctx.arc(cx, cy, r2 + 3, 0, Math.PI * 2);
                ctx.fillStyle = gemInfo.glow + '40';
                ctx.fill();

                // Gem body
                ctx.beginPath();
                ctx.arc(cx, cy, r2, 0, Math.PI * 2);
                const gemGrad = ctx.createRadialGradient(cx - r2 * 0.3, cy - r2 * 0.3, 0, cx, cy, r2);
                gemGrad.addColorStop(0, gemInfo.glow);
                gemGrad.addColorStop(1, gemInfo.fill);
                ctx.fillStyle = gemGrad;
                ctx.fill();

                // Gem shine
                ctx.beginPath();
                ctx.arc(cx - r2 * 0.25, cy - r2 * 0.25, r2 * 0.3, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,255,255,0.35)';
                ctx.fill();

                // Gem icon
                ctx.font = `bold ${cellW * 0.3}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = 'rgba(255,255,255,0.8)';
                ctx.fillText(gemInfo.icon, cx, cy + 1);
            }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.2;
            p.life--;

            ctx.globalAlpha = p.life / 25;
            ctx.fillStyle = '#FFD700';
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;

            if (p.life <= 0) particles.splice(i, 1);
        }

        // Score bar
        const barY = offsetY - 30;
        if (barY > 10) {
            const progress = Math.min(1, score / targetScore);
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            roundRect(ctx, offsetX, barY, cols * cellW, 12, 6);
            ctx.fill();
            ctx.fillStyle = '#FF69B4';
            roundRect(ctx, offsetX, barY, cols * cellW * progress, 12, 6);
            ctx.fill();
        }

        if (particles.length > 0) {
            animFrame = requestAnimationFrame(render);
        }
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function destroy() {
        if (animFrame) cancelAnimationFrame(animFrame);
        if (canvas._match3Handlers) {
            const h = canvas._match3Handlers;
            canvas.removeEventListener('touchstart', h.onStart);
            canvas.removeEventListener('touchmove', h.onMove);
            canvas.removeEventListener('touchend', h.onEnd);
            canvas.removeEventListener('mousedown', h.onStart);
            canvas.removeEventListener('mousemove', h.onMove);
            canvas.removeEventListener('mouseup', h.onEnd);
        }
    }

    return { init, destroy };
})();
