// === Shoot Game - Aim & Shoot ===
const ShootGame = (() => {
    let canvas, ctx;
    let levelData;
    let targets = [];
    let projectiles = [];
    let shotsLeft = 0;
    let aiming = false;
    let aimStart = null;
    let aimEnd = null;
    let gameOver = false;
    let animFrame = null;
    let particles = [];
    let princessImg = null;
    let time = 0;

    function init(cvs, data) {
        canvas = cvs;
        ctx = canvas.getContext('2d');
        levelData = data;
        shotsLeft = data.maxShots;
        gameOver = false;
        particles = [];
        projectiles = [];
        aiming = false;
        time = 0;

        princessImg = new Image();
        princessImg.src = 'assets/IMG_6546.JPG';

        // Init targets with pixel positions
        resizeCanvas();
        targets = data.targets.map((t, i) => ({
            ...t,
            px: t.x * canvas.width,
            py: t.y * canvas.height,
            radius: t.size * canvas.width,
            alive: true,
            hp: t.hp || 1,
            angle: Math.random() * Math.PI * 2,
            origX: t.x * canvas.width,
            origY: t.y * canvas.height
        }));

        setupInput();
        updateStats();
        gameLoop();
    }

    function resizeCanvas() {
        const header = document.querySelector('.game-header');
        const headerH = header ? header.offsetHeight : 50;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight - headerH;
    }

    function setupInput() {
        const onStart = (e) => {
            if (gameOver || shotsLeft <= 0) return;
            e.preventDefault();
            const pos = getPos(e);
            // Only aim from bottom area
            if (pos.y > canvas.height * 0.7) {
                aiming = true;
                aimStart = pos;
                aimEnd = pos;
            }
        };

        const onMove = (e) => {
            if (!aiming) return;
            e.preventDefault();
            aimEnd = getPos(e);
        };

        const onEnd = (e) => {
            if (!aiming) return;
            aiming = false;

            // Calculate launch vector (opposite of drag direction, like slingshot)
            const dx = aimStart.x - aimEnd.x;
            const dy = aimStart.y - aimEnd.y;
            const power = Math.min(Math.sqrt(dx * dx + dy * dy), 200);

            if (power > 20) {
                const angle = Math.atan2(dy, dx);
                shoot(aimStart.x, aimStart.y, angle, power);
            }
            aimStart = null;
            aimEnd = null;
        };

        canvas.addEventListener('touchstart', onStart, { passive: false });
        canvas.addEventListener('touchmove', onMove, { passive: false });
        canvas.addEventListener('touchend', onEnd);
        canvas.addEventListener('mousedown', onStart);
        canvas.addEventListener('mousemove', onMove);
        canvas.addEventListener('mouseup', onEnd);

        canvas._shootHandlers = { onStart, onMove, onEnd };
    }

    function getPos(e) {
        const rect = canvas.getBoundingClientRect();
        const touch = e.touches ? e.touches[0] : e;
        return {
            x: touch.clientX - rect.left,
            y: touch.clientY - rect.top
        };
    }

    function shoot(x, y, angle, power) {
        shotsLeft--;
        const speed = power * 0.08;
        projectiles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alive: true,
            trail: []
        });
        updateStats();
    }

    function gameLoop() {
        if (gameOver) return;
        time++;
        update();
        render();
        animFrame = requestAnimationFrame(gameLoop);
    }

    function update() {
        // Update moving targets
        targets.forEach(t => {
            if (!t.alive) return;
            if (t.moving) {
                t.angle += 0.02 * t.speed;
                t.px = t.origX + Math.sin(t.angle) * 40;
                t.py = t.origY + Math.cos(t.angle * 0.7) * 25;
            }
        });

        // Update projectiles
        projectiles.forEach(p => {
            if (!p.alive) return;
            p.trail.push({ x: p.x, y: p.y });
            if (p.trail.length > 15) p.trail.shift();

            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15; // gravity

            // Out of bounds
            if (p.x < -50 || p.x > canvas.width + 50 || p.y > canvas.height + 50) {
                p.alive = false;
            }

            // Check collision with targets
            targets.forEach(t => {
                if (!t.alive || !p.alive) return;
                const dx = p.x - t.px;
                const dy = p.y - t.py;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < t.radius + 8) {
                    t.hp--;
                    if (t.hp <= 0) {
                        t.alive = false;
                        addParticles(t.px, t.py, '#FF69B4', 15);
                    } else {
                        addParticles(t.px, t.py, '#FFA500', 8);
                    }
                    p.alive = false;
                }
            });
        });

        // Update particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.1;
            p.life--;
            if (p.life <= 0) particles.splice(i, 1);
        }

        // Check win/lose
        const allDead = targets.every(t => !t.alive);
        const noAmmo = shotsLeft <= 0 && projectiles.every(p => !p.alive);

        if (allDead && !gameOver) {
            gameOver = true;
            const hearts = shotsLeft >= levelData.maxShots * 0.5 ? 3 :
                          (shotsLeft >= 1 ? 2 : 1);
            setTimeout(() => App.levelComplete(hearts), 600);
        } else if (noAmmo && !allDead && !gameOver) {
            gameOver = true;
            setTimeout(() => App.levelFailed(), 600);
        }
    }

    function addParticles(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            particles.push({
                x, y,
                vx: (Math.random() - 0.5) * 10,
                vy: (Math.random() - 0.5) * 10 - 3,
                life: 20 + Math.random() * 10,
                color,
                size: 2 + Math.random() * 4
            });
        }
    }

    function updateStats() {
        const alive = targets.filter(t => t.alive).length;
        const stats = document.getElementById('game-stats');
        stats.innerHTML = `
            <div class="stat-item">🎯 ${alive}</div>
            <div class="stat-item">💫 ${shotsLeft}</div>
        `;
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#1A0510');
        grad.addColorStop(0.7, '#2D0A1F');
        grad.addColorStop(1, '#3D1530');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Princess (trapped at top center)
        drawPrincess();

        // Targets (enemies)
        targets.forEach(t => {
            if (!t.alive) return;
            // Enemy body
            ctx.beginPath();
            ctx.arc(t.px, t.py, t.radius, 0, Math.PI * 2);
            ctx.fillStyle = t.hp > 1 ? '#B71C1C' : '#D32F2F';
            ctx.fill();
            ctx.strokeStyle = '#FF5722';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Enemy face
            ctx.font = `${t.radius * 1.2}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👹', t.px, t.py);

            // HP indicator for tough targets
            if (t.hp > 1) {
                ctx.fillStyle = '#FF5722';
                ctx.font = 'bold 12px sans-serif';
                ctx.fillText(`${t.hp}`, t.px, t.py - t.radius - 8);
            }
        });

        // Projectile trails and projectiles
        projectiles.forEach(p => {
            if (!p.alive && p.trail.length === 0) return;

            // Trail
            if (p.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(p.trail[0].x, p.trail[0].y);
                for (let i = 1; i < p.trail.length; i++) {
                    ctx.lineTo(p.trail[i].x, p.trail[i].y);
                }
                ctx.strokeStyle = 'rgba(255,105,180,0.4)';
                ctx.lineWidth = 3;
                ctx.stroke();
            }

            // Projectile
            if (p.alive) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
                ctx.fillStyle = '#FF69B4';
                ctx.fill();
                ctx.fillStyle = '#FFF';
                ctx.beginPath();
                ctx.arc(p.x - 2, p.y - 2, 3, 0, Math.PI * 2);
                ctx.fill();
            }
        });

        // Particles
        particles.forEach(p => {
            ctx.globalAlpha = p.life / 30;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        // Aim line
        if (aiming && aimStart && aimEnd) {
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(aimStart.x, aimStart.y);
            // Draw in opposite direction (slingshot)
            const dx = aimStart.x - aimEnd.x;
            const dy = aimStart.y - aimEnd.y;
            ctx.lineTo(aimStart.x + dx, aimStart.y + dy);
            ctx.strokeStyle = 'rgba(255,105,180,0.6)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.setLineDash([]);

            // Power indicator
            const power = Math.min(Math.sqrt(dx * dx + dy * dy), 200);
            ctx.beginPath();
            ctx.arc(aimStart.x, aimStart.y, 15, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255,105,180,${power / 200})`;
            ctx.fill();
        }

        // Launch zone indicator
        ctx.fillStyle = 'rgba(255,105,180,0.08)';
        ctx.fillRect(0, canvas.height * 0.7, canvas.width, canvas.height * 0.3);
        ctx.font = '14px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.textAlign = 'center';
        ctx.fillText('↕ Arraste aqui para atirar', canvas.width / 2, canvas.height * 0.92);
    }

    function drawPrincess() {
        const cx = canvas.width / 2;
        const cy = 50;
        const r = 25;

        // Cage
        ctx.strokeStyle = 'rgba(150,150,150,0.6)';
        ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(cx + i * 15, cy - 35);
            ctx.lineTo(cx + i * 15, cy + 35);
            ctx.stroke();
        }

        // Photo
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.clip();
        if (princessImg && princessImg.complete) {
            ctx.drawImage(princessImg, cx - r, cy - r, r * 2, r * 2);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFD700';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👑', cx, cy - r - 5);
    }

    function destroy() {
        if (animFrame) cancelAnimationFrame(animFrame);
        if (canvas._shootHandlers) {
            const h = canvas._shootHandlers;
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
