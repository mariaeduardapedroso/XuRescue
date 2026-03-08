// === Puzzle Game - Memory Card Matching ===
const PuzzleGame = (() => {
    let canvas, ctx;
    let levelData;
    let cards = [];
    let gridCols, gridRows;
    let cardW, cardH, offsetX, offsetY;
    let flipped = [];
    let matched = [];
    let timeLeft = 0;
    let timer = null;
    let animating = false;
    let gameOver = false;
    let animFrame = null;
    let flipAnimations = {};
    let particles = [];

    function init(cvs, data) {
        canvas = cvs;
        ctx = canvas.getContext('2d');
        levelData = data;
        gridCols = data.gridCols;
        gridRows = data.gridRows;
        timeLeft = data.timeLimit;
        flipped = [];
        matched = [];
        animating = false;
        gameOver = false;
        flipAnimations = {};
        particles = [];

        // Create card objects
        cards = data.cards.map((emoji, i) => ({
            emoji,
            index: i,
            col: i % gridCols,
            row: Math.floor(i / gridCols),
            faceUp: false,
            matched: false
        }));

        resizeCanvas();
        setupInput();
        updateStats();
        startTimer();

        // Brief flash reveal
        cards.forEach(c => c.faceUp = true);
        render();
        setTimeout(() => {
            cards.forEach(c => c.faceUp = false);
            render();
        }, 1000);
    }

    function resizeCanvas() {
        const header = document.querySelector('.game-header');
        const headerH = header ? header.offsetHeight : 50;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight - headerH;

        const padding = 15;
        const gapX = 8, gapY = 8;
        const availW = canvas.width - padding * 2;
        const availH = canvas.height - padding * 2 - 40; // extra space for timer

        cardW = Math.floor((availW - (gridCols - 1) * gapX) / gridCols);
        cardH = Math.floor((availH - (gridRows - 1) * gapY) / gridRows);
        cardW = Math.min(cardW, cardH * 1.2);
        cardH = Math.min(cardH, cardW * 1.2);

        offsetX = (canvas.width - (gridCols * cardW + (gridCols - 1) * gapX)) / 2;
        offsetY = (canvas.height - (gridRows * cardH + (gridRows - 1) * gapY)) / 2 + 20;
    }

    function setupInput() {
        const handler = (e) => {
            if (animating || gameOver) return;
            e.preventDefault();

            const rect = canvas.getBoundingClientRect();
            const touch = e.touches ? e.touches[0] : e;
            const x = touch.clientX - rect.left;
            const y = touch.clientY - rect.top;

            // Find clicked card
            const gapX = 8, gapY = 8;
            for (const card of cards) {
                const cx = offsetX + card.col * (cardW + gapX);
                const cy = offsetY + card.row * (cardH + gapY);

                if (x >= cx && x <= cx + cardW && y >= cy && y <= cy + cardH) {
                    if (!card.faceUp && !card.matched && flipped.length < 2) {
                        flipCard(card);
                    }
                    break;
                }
            }
        };

        canvas.addEventListener('click', handler);
        canvas.addEventListener('touchstart', handler, { passive: false });
        canvas._puzzleHandler = handler;
    }

    function flipCard(card) {
        card.faceUp = true;
        flipped.push(card);
        render();

        if (flipped.length === 2) {
            animating = true;
            const [a, b] = flipped;

            if (a.emoji === b.emoji) {
                // Match!
                setTimeout(() => {
                    a.matched = true;
                    b.matched = true;
                    addParticles(
                        offsetX + a.col * (cardW + 8) + cardW / 2,
                        offsetY + a.row * (cardH + 8) + cardH / 2,
                        '#FF69B4'
                    );
                    addParticles(
                        offsetX + b.col * (cardW + 8) + cardW / 2,
                        offsetY + b.row * (cardH + 8) + cardH / 2,
                        '#FF69B4'
                    );
                    matched.push(a.emoji);
                    flipped = [];
                    animating = false;
                    render();
                    checkWin();
                }, 400);
            } else {
                // No match
                setTimeout(() => {
                    a.faceUp = false;
                    b.faceUp = false;
                    flipped = [];
                    animating = false;
                    render();
                }, 800);
            }
        }
    }

    function startTimer() {
        timer = setInterval(() => {
            if (gameOver) { clearInterval(timer); return; }
            timeLeft--;
            updateStats();
            render();

            if (timeLeft <= 0) {
                gameOver = true;
                clearInterval(timer);
                setTimeout(() => App.levelFailed(), 500);
            }
        }, 1000);
    }

    function checkWin() {
        if (matched.length >= levelData.numPairs) {
            gameOver = true;
            clearInterval(timer);
            const ratio = timeLeft / levelData.timeLimit;
            const hearts = ratio > 0.5 ? 3 : (ratio > 0.2 ? 2 : 1);
            setTimeout(() => App.levelComplete(hearts), 600);
        }
    }

    function addParticles(x, y, color) {
        for (let i = 0; i < 10; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 8,
                vy: (Math.random() - 0.5) * 8 - 2,
                life: 25,
                color,
                size: 2 + Math.random() * 3
            });
        }
    }

    function updateStats() {
        const stats = document.getElementById('game-stats');
        const timerColor = timeLeft <= 10 ? '#FF4444' : '#FFFFFF';
        stats.innerHTML = `
            <div class="stat-item">🃏 ${matched.length}/${levelData.numPairs}</div>
            <div class="stat-item" style="color:${timerColor}">⏱️ ${timeLeft}s</div>
        `;
    }

    function render() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Background
        ctx.fillStyle = '#1A0510';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Timer bar at top
        const timerW = (timeLeft / levelData.timeLimit) * (canvas.width - 40);
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        roundRect(ctx, 20, 10, canvas.width - 40, 8, 4);
        ctx.fill();
        const timerColor = timeLeft <= 10 ? '#FF4444' : '#FF69B4';
        ctx.fillStyle = timerColor;
        roundRect(ctx, 20, 10, Math.max(0, timerW), 8, 4);
        ctx.fill();

        // Cards
        const gapX = 8, gapY = 8;
        cards.forEach(card => {
            const cx = offsetX + card.col * (cardW + gapX);
            const cy = offsetY + card.row * (cardH + gapY);

            if (card.matched) {
                // Matched - faded
                ctx.globalAlpha = 0.2;
                ctx.fillStyle = '#FF69B4';
                roundRect(ctx, cx, cy, cardW, cardH, 10);
                ctx.fill();

                ctx.font = `${Math.min(cardW, cardH) * 0.5}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(card.emoji, cx + cardW / 2, cy + cardH / 2);
                ctx.globalAlpha = 1;
            } else if (card.faceUp) {
                // Face up
                ctx.fillStyle = '#2D0A1F';
                roundRect(ctx, cx, cy, cardW, cardH, 10);
                ctx.fill();
                ctx.strokeStyle = '#FF69B4';
                ctx.lineWidth = 2;
                roundRect(ctx, cx, cy, cardW, cardH, 10);
                ctx.stroke();

                ctx.font = `${Math.min(cardW, cardH) * 0.5}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#FFF';
                ctx.fillText(card.emoji, cx + cardW / 2, cy + cardH / 2);
            } else {
                // Face down
                const grad = ctx.createLinearGradient(cx, cy, cx + cardW, cy + cardH);
                grad.addColorStop(0, '#C2185B');
                grad.addColorStop(1, '#FF69B4');
                ctx.fillStyle = grad;
                roundRect(ctx, cx, cy, cardW, cardH, 10);
                ctx.fill();

                // Pattern on back
                ctx.font = `${Math.min(cardW, cardH) * 0.35}px sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('👑', cx + cardW / 2, cy + cardH / 2);

                ctx.strokeStyle = 'rgba(255,255,255,0.2)';
                ctx.lineWidth = 1;
                roundRect(ctx, cx + 4, cy + 4, cardW - 8, cardH - 8, 8);
                ctx.stroke();
            }
        });

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15;
            p.life--;

            ctx.globalAlpha = p.life / 25;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;

            if (p.life <= 0) particles.splice(i, 1);
        }

        if (particles.length > 0 || !gameOver) {
            // Keep rendering for timer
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
        if (timer) clearInterval(timer);
        if (animFrame) cancelAnimationFrame(animFrame);
        if (canvas._puzzleHandler) {
            canvas.removeEventListener('click', canvas._puzzleHandler);
            canvas.removeEventListener('touchstart', canvas._puzzleHandler);
        }
    }

    return { init, destroy };
})();
