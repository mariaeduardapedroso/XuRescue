// === Rescue Game - Girl Rescue: Dragon Out! Style ===
// Zuma/tower defense: dragao colorido avanca pelo caminho, jogador usa canhoes coloridos
const RescueGame = (() => {
    let canvas, ctx;
    let levelData;
    let path = [];         // [{x,y}, ...] pontos do caminho
    let dragon = [];       // [{color, pos, alive}] segmentos do dragao
    let crates = [];       // [{color, used}] caixas disponiveis
    let cannons = [];      // [{color, ammo, slot, cooldown}] canhoes ativos
    let projectiles = [];  // [{x, y, vx, vy, color, target}]
    let particles = [];
    let princessImg = null;
    let animFrame = null;
    let gameOver = false;
    let gameWon = false;
    let lastTime = 0;
    let dragonSpeed = 0;
    let numColors = 3;
    let canvasW, canvasH;
    let segmentRadius = 0;
    let pathLength = 0;
    let warmup = 0;        // countdown before dragon starts moving
    let cratePanel = null;

    const COLORS = [
        { fill: '#FF1744', glow: '#FF5252', name: 'vermelho' },  // 0
        { fill: '#2979FF', glow: '#448AFF', name: 'azul' },      // 1
        { fill: '#00E676', glow: '#69F0AE', name: 'verde' },     // 2
        { fill: '#FFD600', glow: '#FFFF00', name: 'amarelo' },   // 3
        { fill: '#AA00FF', glow: '#D500F9', name: 'roxo' },      // 4
        { fill: '#FF6D00', glow: '#FF9100', name: 'laranja' },   // 5
    ];

    const CANNON_SLOTS = 4;
    const FIRE_COOLDOWN = 0.35; // seconds between shots
    const PROJECTILE_SPEED = 900; // px/sec
    const SEGMENT_SPACING = 0.022; // spacing between dragon segments (in path progress)

    function init(cvs, data) {
        canvas = cvs;
        ctx = canvas.getContext('2d');
        levelData = data;
        gameOver = false;
        gameWon = false;
        particles = [];
        projectiles = [];
        lastTime = 0;

        numColors = data.numColors || 3;
        dragonSpeed = data.dragonSpeed || 0.4;

        // Load princess image
        princessImg = new Image();
        princessImg.src = 'assets/IMG_6546.JPG';

        // Setup HTML crate panel
        cratePanel = document.getElementById('rescue-crate-panel');
        cratePanel.classList.add('active');

        // Generate game data
        generateDragon(data);
        generateCrates(data);
        cannons = [];
        for (let i = 0; i < CANNON_SLOTS; i++) {
            cannons.push(null);
        }

        // Auto-deploy first crate matching HEAD color
        const headColor = dragon.length > 0 ? dragon[0].color : 0;
        let autoCrateIdx = crates.findIndex(c => c.color === headColor);
        if (autoCrateIdx === -1) autoCrateIdx = 0;
        if (crates.length > 0) {
            crates[autoCrateIdx].used = true;
            cannons[0] = {
                color: crates[autoCrateIdx].color,
                ammo: levelData.cannonAmmo || 8,
                cooldown: 0
            };
        }

        buildCratePanel();
        resizeCanvas();
        generatePath();

        warmup = 3.0; // 3 seconds before dragon starts

        updateStats();
        lastTime = performance.now();
        animFrame = requestAnimationFrame(gameLoop);
    }

    function resizeCanvas() {
        const header = document.querySelector('.game-header');
        const headerH = header ? header.offsetHeight : 50;
        // Canvas gets remaining height MINUS the crate panel below it
        const panelH = cratePanel ? cratePanel.offsetHeight : 0;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight - headerH - panelH;
        canvasW = canvas.width;
        canvasH = canvas.height;

        segmentRadius = Math.min(canvasW, canvasH) * 0.028;
    }

    function generatePath() {
        path = [];
        const margin = 40;
        const topY = 60;
        const bottomY = canvasH - 50;
        const numZigs = 5;
        const segH = (bottomY - topY) / numZigs;

        // Zigzag path from top-right to bottom-center (princess)
        for (let i = 0; i <= numZigs; i++) {
            const y = topY + i * segH;
            const x = (i % 2 === 0)
                ? canvasW - margin
                : margin;

            if (i === 0) {
                path.push({ x, y });
            } else {
                // Add intermediate points for smooth curve
                const prevPt = path[path.length - 1];
                const steps = 20;
                for (let s = 1; s <= steps; s++) {
                    const t = s / steps;
                    const midX = (prevPt.x + x) / 2;
                    const midY = prevPt.y + (y - prevPt.y) * t;
                    const px = prevPt.x + (x - prevPt.x) * t;
                    path.push({ x: px, y: midY });
                }
            }
        }

        // End at princess position (bottom center)
        const lastPt = path[path.length - 1];
        const princessX = canvasW / 2;
        const princessY = bottomY;
        const steps = 10;
        for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            path.push({
                x: lastPt.x + (princessX - lastPt.x) * t,
                y: lastPt.y + (princessY - lastPt.y) * t
            });
        }

        // Calculate total path length
        pathLength = 0;
        for (let i = 1; i < path.length; i++) {
            const dx = path[i].x - path[i - 1].x;
            const dy = path[i].y - path[i - 1].y;
            pathLength += Math.sqrt(dx * dx + dy * dy);
        }
    }

    function getPointOnPath(progress) {
        // progress: 0.0 = start, 1.0 = end (princess)
        const targetDist = progress * pathLength;
        let dist = 0;

        for (let i = 1; i < path.length; i++) {
            const dx = path[i].x - path[i - 1].x;
            const dy = path[i].y - path[i - 1].y;
            const segLen = Math.sqrt(dx * dx + dy * dy);

            if (dist + segLen >= targetDist) {
                const t = (targetDist - dist) / segLen;
                return {
                    x: path[i - 1].x + dx * t,
                    y: path[i - 1].y + dy * t
                };
            }
            dist += segLen;
        }

        return path[path.length - 1];
    }

    function generateDragon(data) {
        dragon = [];
        const len = data.dragonLength || 20;
        const seed = data.level * 7 + 13;
        const rng = seededRandom(seed);

        // Fully random colors — no big clusters
        for (let i = 0; i < len; i++) {
            let color = Math.floor(rng() * numColors);
            // Avoid 3+ in a row (keep it varied)
            if (i >= 2 && dragon[i - 1].color === color && dragon[i - 2].color === color) {
                color = (color + 1) % numColors;
            }
            dragon.push({
                color,
                pos: -(i * SEGMENT_SPACING) - 0.05,
                alive: true
            });
        }
    }

    function generateCrates(data) {
        crates = [];
        const pool = data.cratePool || [];
        const seed = data.level * 11 + 7;
        const rng = seededRandom(seed);

        if (pool.length > 0) {
            for (const color of pool) {
                crates.push({ color, used: false });
            }
        } else {
            // Generate enough crates to cover all dragon colors
            const colorCounts = new Array(numColors).fill(0);
            dragon.forEach(seg => colorCounts[seg.color]++);

            for (let c = 0; c < numColors; c++) {
                const needed = Math.ceil(colorCounts[c] / (data.cannonAmmo || 8));
                for (let j = 0; j < Math.max(needed + 2, 3); j++) {
                    crates.push({ color: c, used: false });
                }
            }
            // Shuffle crates
            for (let i = crates.length - 1; i > 0; i--) {
                const j = Math.floor(rng() * (i + 1));
                [crates[i], crates[j]] = [crates[j], crates[i]];
            }
        }
    }

    function buildCratePanel() {
        cratePanel.innerHTML = '';

        // Cannon label
        const cannonLabel = document.createElement('div');
        cannonLabel.className = 'crate-label';
        cannonLabel.textContent = 'Canhões:';
        cratePanel.appendChild(cannonLabel);

        // Crate buttons row
        const crateRow = document.createElement('div');
        crateRow.className = 'crate-row';

        crates.forEach((crate, i) => {
            const btn = document.createElement('button');
            btn.className = 'crate-btn' + (crate.used ? ' used' : '');
            btn.style.background = `linear-gradient(to bottom, ${COLORS[crate.color].glow}, ${COLORS[crate.color].fill})`;
            btn.textContent = '💣';
            btn.dataset.idx = i;

            btn.addEventListener('click', () => {
                if (gameOver || crate.used) return;

                // Find empty cannon slot — NO replacement allowed
                let slotIdx = -1;
                for (let s = 0; s < CANNON_SLOTS; s++) {
                    if (!cannons[s]) { slotIdx = s; break; }
                }
                if (slotIdx === -1) return; // All slots occupied, wait for ammo to run out

                // Deploy cannon
                crate.used = true;
                btn.classList.add('used');
                cannons[slotIdx] = {
                    color: crate.color,
                    ammo: levelData.cannonAmmo || 8,
                    cooldown: 0
                };

                updateCannonRow();
            });

            crateRow.appendChild(btn);
        });

        // Cannon slots row (ABOVE crates)
        const cannonRow = document.createElement('div');
        cannonRow.className = 'cannon-row';
        cannonRow.id = 'cannon-slots-row';
        cratePanel.appendChild(cannonRow);

        // Munitions label
        const crateLabel = document.createElement('div');
        crateLabel.className = 'crate-label';
        crateLabel.textContent = 'Toque para ativar:';
        cratePanel.appendChild(crateLabel);

        cratePanel.appendChild(crateRow);

        updateCannonRow();
    }

    function updateCannonRow() {
        const row = document.getElementById('cannon-slots-row');
        if (!row) return;
        row.innerHTML = '';

        for (let s = 0; s < CANNON_SLOTS; s++) {
            const slot = document.createElement('div');
            slot.className = 'cannon-slot';

            if (cannons[s]) {
                const c = COLORS[cannons[s].color];
                slot.style.background = c.fill;
                slot.style.borderColor = c.glow;
                slot.textContent = cannons[s].ammo;
            }
            row.appendChild(slot);
        }
    }

    function gameLoop(timestamp) {
        if (!ctx) return;
        if (gameOver) return;

        const dt = lastTime === 0 ? 0.016 : Math.min((timestamp - lastTime) / 1000, 0.05);
        lastTime = timestamp;

        update(dt);
        render();

        animFrame = requestAnimationFrame(gameLoop);
    }

    function update(dt) {
        if (gameOver) return;

        // Warmup countdown — dragon doesn't move yet
        if (warmup > 0) {
            warmup -= dt;
            // Cannons can still fire during warmup
        }

        // Move dragon forward (only after warmup)
        const aliveSegments = dragon.filter(s => s.alive);
        if (warmup <= 0) {
            for (const seg of aliveSegments) {
                seg.pos += dragonSpeed * dt * 0.08;
            }
        }

        // Check if dragon head reached princess (index 0 = head = highest pos)
        if (aliveSegments.length > 0) {
            const head = aliveSegments[0];
            if (head.pos >= 0.98) {
                gameOver = true;
                setTimeout(() => App.levelFailed(), 800);
                return;
            }
        }

        // Check win
        if (aliveSegments.length === 0) {
            gameOver = true;
            gameWon = true;
            // Hearts based on remaining crates
            const usedCrates = crates.filter(c => c.used).length;
            const totalCrates = crates.length;
            const ratio = 1 - (usedCrates / totalCrates);
            const hearts = ratio > 0.4 ? 3 : (ratio > 0.15 ? 2 : 1);
            setTimeout(() => App.levelComplete(hearts), 800);
            return;
        }

        // Cannons fire
        for (let s = 0; s < CANNON_SLOTS; s++) {
            const cannon = cannons[s];
            if (!cannon || cannon.ammo <= 0) {
                if (cannon && cannon.ammo <= 0) {
                    cannons[s] = null;
                    updateCannonRow();
                }
                continue;
            }

            cannon.cooldown -= dt;
            if (cannon.cooldown <= 0) {
                // Find closest same-color target
                const target = findTarget(cannon.color);
                if (target !== null) {
                    fireCannon(s, cannon, target);
                    cannon.cooldown = FIRE_COOLDOWN;
                    cannon.ammo--;
                    updateCannonRow();
                }
            }
        }

        // Move projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
            const p = projectiles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;

            // Check collision with target segment
            if (p.targetIdx >= 0 && p.targetIdx < dragon.length && dragon[p.targetIdx].alive) {
                const seg = dragon[p.targetIdx];
                const pt = getPointOnPath(seg.pos);
                const dx = p.x - pt.x;
                const dy = p.y - pt.y;
                if (dx * dx + dy * dy < (segmentRadius * 2.5) * (segmentRadius * 2.5)) {
                    // Hit!
                    destroySegment(p.targetIdx);
                    projectiles.splice(i, 1);
                    continue;
                }
            }

            // Remove if off screen or expired
            if (p.life <= 0 || p.x < -50 || p.x > canvasW + 50 || p.y < -50 || p.y > canvasH + 50) {
                projectiles.splice(i, 1);
            }
        }

        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 200 * dt; // gravity
            p.life -= dt;
            if (p.life <= 0) particles.splice(i, 1);
        }

        updateStats();
    }

    function findTarget(color) {
        // Collect indices already targeted by in-flight projectiles
        const targeted = new Set();
        for (const p of projectiles) {
            targeted.add(p.targetIdx);
        }

        let closest = null;
        let maxPos = -Infinity;

        for (let i = 0; i < dragon.length; i++) {
            if (dragon[i].alive && dragon[i].color === color && dragon[i].pos > 0 && !targeted.has(i)) {
                // Find the one closest to the princess (highest pos)
                if (dragon[i].pos > maxPos) {
                    maxPos = dragon[i].pos;
                    closest = i;
                }
            }
        }
        return closest;
    }

    function fireCannon(slotIdx, cannon, targetIdx) {
        const pos = getCannonPos(slotIdx);
        const startX = pos.x;
        const startY = pos.y;

        const seg = dragon[targetIdx];
        const pt = getPointOnPath(seg.pos);

        const dx = pt.x - startX;
        const dy = pt.y - startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const vx = (dx / dist) * PROJECTILE_SPEED;
        const vy = (dy / dist) * PROJECTILE_SPEED;

        projectiles.push({
            x: startX,
            y: startY,
            vx, vy,
            color: cannon.color,
            targetIdx,
            life: 3
        });
    }

    function destroySegment(idx) {
        if (!dragon[idx].alive) return;

        const color = dragon[idx].color;
        dragon[idx].alive = false;

        const pt = getPointOnPath(dragon[idx].pos);
        addParticles(pt.x, pt.y, COLORS[color].fill, 10);
        // 1 tiro = 1 segmento destruído (sem cadeia)
    }

    function addParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 200,
                vy: (Math.random() - 0.5) * 200 - 100,
                life: 0.6 + Math.random() * 0.4,
                color,
                size: 2 + Math.random() * 4
            });
        }
    }

    function updateStats() {
        const stats = document.getElementById('game-stats');
        const alive = dragon.filter(s => s.alive).length;
        const total = dragon.length;
        stats.innerHTML = `
            <div class="stat-item">🐉 ${alive}/${total}</div>
        `;
    }

    function render() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvasW, canvasH);

        // Background
        ctx.fillStyle = '#1A0510';
        ctx.fillRect(0, 0, canvasW, canvasH);

        drawPath();
        drawPrincess();
        drawDragon();
        drawProjectiles();
        drawParticles();
        drawGameOverlay();
    }

    function drawPath() {
        if (path.length < 2) return;

        // Path shadow
        ctx.strokeStyle = 'rgba(255, 105, 180, 0.15)';
        ctx.lineWidth = segmentRadius * 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) {
            ctx.lineTo(path[i].x, path[i].y);
        }
        ctx.stroke();

        // Path border
        ctx.strokeStyle = 'rgba(255, 105, 180, 0.4)';
        ctx.lineWidth = segmentRadius * 3.5;
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) {
            ctx.lineTo(path[i].x, path[i].y);
        }
        ctx.stroke();

        // Path center
        ctx.strokeStyle = '#2D0A1F';
        ctx.lineWidth = segmentRadius * 2.8;
        ctx.beginPath();
        ctx.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) {
            ctx.lineTo(path[i].x, path[i].y);
        }
        ctx.stroke();
    }

    function drawPrincess() {
        const pt = getPointOnPath(1.0);
        const r = segmentRadius * 2.5;

        // Glow
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r + 6, 0, Math.PI * 2);
        ctx.fillStyle = gameOver && !gameWon ? 'rgba(255,0,0,0.3)' : 'rgba(255,105,180,0.3)';
        ctx.fill();

        // Photo
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.clip();
        if (princessImg && princessImg.complete) {
            const imgSize = Math.min(princessImg.width, princessImg.height);
            const sx = (princessImg.width - imgSize) / 2;
            const sy = princessImg.height * 0.05;
            ctx.drawImage(princessImg, sx, sy, imgSize, imgSize * 0.8,
                pt.x - r, pt.y - r, r * 2, r * 2);
        } else {
            ctx.fillStyle = '#FF69B4';
            ctx.fill();
        }
        ctx.restore();

        // Border
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Crown
        ctx.font = `${r * 0.8}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('👑', pt.x, pt.y - r - 4);
    }

    function drawDragon() {
        const alive = dragon.filter(s => s.alive);

        for (let i = 0; i < alive.length; i++) {
            const seg = alive[i];
            if (seg.pos < -0.01) continue; // Not yet on screen

            const pt = getPointOnPath(Math.max(0, Math.min(seg.pos, 1)));
            const c = COLORS[seg.color] || COLORS[0];
            const r = segmentRadius;

            // Glow
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r + 2, 0, Math.PI * 2);
            ctx.fillStyle = c.glow + '40';
            ctx.fill();

            // Body
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
            const grad = ctx.createRadialGradient(pt.x - r * 0.3, pt.y - r * 0.3, 0, pt.x, pt.y, r);
            grad.addColorStop(0, c.glow);
            grad.addColorStop(1, c.fill);
            ctx.fillStyle = grad;
            ctx.fill();

            // Shine
            ctx.beginPath();
            ctx.arc(pt.x - r * 0.25, pt.y - r * 0.25, r * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fill();

            // Head (first alive segment = head) - draw eyes
            if (i === 0) {
                const eyeR = r * 0.2;
                // Left eye
                ctx.beginPath();
                ctx.arc(pt.x - r * 0.3, pt.y - r * 0.15, eyeR, 0, Math.PI * 2);
                ctx.fillStyle = '#FFF';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(pt.x - r * 0.25, pt.y - r * 0.15, eyeR * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = '#000';
                ctx.fill();
                // Right eye
                ctx.beginPath();
                ctx.arc(pt.x + r * 0.3, pt.y - r * 0.15, eyeR, 0, Math.PI * 2);
                ctx.fillStyle = '#FFF';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(pt.x + r * 0.35, pt.y - r * 0.15, eyeR * 0.5, 0, Math.PI * 2);
                ctx.fillStyle = '#000';
                ctx.fill();
            }
        }
    }

    function drawProjectiles() {
        for (const p of projectiles) {
            const c = COLORS[p.color] || COLORS[0];
            ctx.beginPath();
            ctx.arc(p.x, p.y, segmentRadius * 0.6, 0, Math.PI * 2);
            ctx.fillStyle = c.fill;
            ctx.fill();

            // Trail
            ctx.beginPath();
            ctx.arc(p.x - p.vx * 0.01, p.y - p.vy * 0.01, segmentRadius * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = c.glow + '60';
            ctx.fill();
        }
    }

    // Cannon slot positions for projectile origins (on canvas)
    function getCannonPos(slotIdx) {
        const slotW = canvasW / CANNON_SLOTS;
        return { x: slotW * slotIdx + slotW / 2, y: canvasH - 10 };
    }

    function drawParticles() {
        for (const p of particles) {
            ctx.globalAlpha = Math.max(0, p.life / 1.0);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function drawGameOverlay() {
        // Warmup countdown
        if (warmup > 0 && !gameOver) {
            ctx.font = 'bold 48px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(255,215,0,0.9)';
            const sec = Math.ceil(warmup);
            ctx.fillText(sec.toString(), canvasW / 2, canvasH * 0.35);
            ctx.font = 'bold 16px sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.fillText('Prepare os canhões!', canvasW / 2, canvasH * 0.35 + 40);
        }

        if (gameOver && gameWon) {
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(0, 0, canvasW, canvasH);
            ctx.font = 'bold 32px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#FFD700';
            ctx.fillText('Princesa Salva! 👑', canvasW / 2, canvasH / 2);
        } else if (gameOver && !gameWon) {
            ctx.fillStyle = 'rgba(255,0,0,0.2)';
            ctx.fillRect(0, 0, canvasW, canvasH);
            ctx.font = 'bold 28px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#FF4444';
            ctx.fillText('O dragão chegou! 😢', canvasW / 2, canvasH / 2);
        }

        // Progress bar (dragon progress toward princess)
        const alive = dragon.filter(s => s.alive);
        if (alive.length > 0) {
            const headPos = Math.max(0, alive[alive.length - 1].pos);
            const barW = canvasW - 40;
            const barH = 6;
            const barX = 20;
            const barY = 8;

            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            roundRect(ctx, barX, barY, barW, barH, 3);
            ctx.fill();

            const dangerColor = headPos > 0.7 ? '#FF4444' : '#FF69B4';
            ctx.fillStyle = dangerColor;
            roundRect(ctx, barX, barY, barW * headPos, barH, 3);
            ctx.fill();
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

    function seededRandom(seed) {
        let s = seed;
        return function () {
            s = (s * 16807 + 0) % 2147483647;
            return (s - 1) / 2147483646;
        };
    }

    function destroy() {
        gameOver = true;
        if (animFrame) cancelAnimationFrame(animFrame);
        // Hide crate panel
        if (cratePanel) {
            cratePanel.classList.remove('active');
            cratePanel.innerHTML = '';
        }
    }

    return { init, destroy };
})();
