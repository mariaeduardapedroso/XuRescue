// === App Controller - Main navigation and game flow ===
const App = (() => {
    let currentScreen = 'login';
    let currentLevel = 1;
    let currentGame = null;

    function init() {
        Login.init();
        GameMap.init();

        // Win screen buttons
        document.getElementById('btn-next-level').addEventListener('click', () => {
            const maxLevel = Storage.getMaxLevel();
            if (currentLevel < 200) {
                startLevel(currentLevel + 1);
            } else {
                showScreen('final');
            }
        });

        document.getElementById('btn-replay').addEventListener('click', () => {
            startLevel(currentLevel);
        });

        document.getElementById('btn-back-map').addEventListener('click', () => {
            showScreen('map');
        });

        // Lose screen buttons
        document.getElementById('btn-retry').addEventListener('click', () => {
            startLevel(currentLevel);
        });

        document.getElementById('btn-lose-map').addEventListener('click', () => {
            showScreen('map');
        });

        // Game back button
        document.getElementById('btn-back-game').addEventListener('click', () => {
            destroyCurrentGame();
            showScreen('map');
        });

        // Final screen
        document.getElementById('btn-final-map').addEventListener('click', () => {
            showScreen('map');
        });

        // Register service worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js').catch(() => {});
        }

        // Handle resize
        window.addEventListener('resize', () => {
            if (currentScreen === 'game' && currentGame) {
                // Games handle their own resize
            }
        });
    }

    function showScreen(name) {
        document.querySelectorAll('.screen').forEach(s => {
            s.classList.remove('active');
        });

        const screen = document.getElementById(`screen-${name}`);
        if (screen) {
            screen.classList.add('active', 'screen-enter');
            setTimeout(() => screen.classList.remove('screen-enter'), 300);
        }

        currentScreen = name;

        if (name === 'map') {
            GameMap.render();
        }

        if (name === 'final') {
            startFireworks();
        }
    }

    function startLevel(level) {
        currentLevel = level;
        destroyCurrentGame();

        const levelData = LevelGen.generate(level);
        const type = levelData.type;
        const worldInfo = LevelGen.getWorldInfo(level);

        // Update header
        document.getElementById('game-level-num').textContent = `Fase ${level}`;
        document.getElementById('game-level-type').textContent = LevelGen.getTypeName(type);

        showScreen('game');

        const canvas = document.getElementById('game-canvas');

        // Set canvas size
        setTimeout(() => {
            switch (type) {
                case 'rescue':
                    currentGame = RescueGame;
                    RescueGame.init(canvas, levelData);
                    break;
                case 'match3':
                    currentGame = Match3Game;
                    Match3Game.init(canvas, levelData);
                    break;
                case 'shoot':
                    currentGame = ShootGame;
                    ShootGame.init(canvas, levelData);
                    break;
                case 'puzzle':
                    currentGame = PuzzleGame;
                    PuzzleGame.init(canvas, levelData);
                    break;
            }
        }, 50);
    }

    function destroyCurrentGame() {
        if (currentGame && currentGame.destroy) {
            currentGame.destroy();
        }
        currentGame = null;

        // Clean canvas event listeners by replacing canvas
        const oldCanvas = document.getElementById('game-canvas');
        const newCanvas = oldCanvas.cloneNode(false);
        newCanvas.id = 'game-canvas';
        oldCanvas.parentNode.replaceChild(newCanvas, oldCanvas);
    }

    function levelComplete(hearts) {
        Storage.setHearts(currentLevel, hearts);
        Storage.setMaxLevel(currentLevel + 1);

        destroyCurrentGame();

        // Check if last level
        if (currentLevel >= 200) {
            showScreen('final');
            return;
        }

        // Show win screen
        showScreen('win');

        // Render hearts
        const heartsEl = document.getElementById('win-hearts');
        heartsEl.innerHTML = '';
        for (let i = 1; i <= 3; i++) {
            const h = document.createElement('span');
            h.className = 'win-heart' + (i <= hearts ? '' : ' empty');
            h.textContent = '💖';
            h.style.animationDelay = `${i * 0.2}s`;
            heartsEl.appendChild(h);
        }

        // Win particles
        startWinParticles();
    }

    function levelFailed() {
        destroyCurrentGame();
        showScreen('lose');
    }

    function startWinParticles() {
        const container = document.getElementById('win-particles');
        container.innerHTML = '';
        const emojis = ['💖', '✨', '🌸', '💕', '⭐'];

        for (let i = 0; i < 20; i++) {
            setTimeout(() => {
                const p = document.createElement('span');
                p.className = 'particle';
                p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
                p.style.left = Math.random() * 100 + '%';
                p.style.fontSize = (14 + Math.random() * 16) + 'px';
                p.style.animationDuration = (2 + Math.random() * 3) + 's';
                container.appendChild(p);
                setTimeout(() => p.remove(), 5000);
            }, i * 150);
        }
    }

    function startFireworks() {
        const container = document.getElementById('fireworks');
        container.innerHTML = '';

        const colors = ['#FF69B4', '#FFD700', '#FF1493', '#FFB6C1', '#FF4081'];

        function createFirework() {
            const fw = document.createElement('div');
            fw.className = 'firework';
            fw.style.left = (10 + Math.random() * 80) + '%';
            fw.style.top = (10 + Math.random() * 60) + '%';
            fw.style.background = colors[Math.floor(Math.random() * colors.length)];
            fw.style.animationDuration = (1 + Math.random()) + 's';
            fw.style.animationDelay = Math.random() * 0.5 + 's';
            container.appendChild(fw);
            setTimeout(() => fw.remove(), 2000);
        }

        // Continuous fireworks
        const interval = setInterval(() => {
            if (currentScreen !== 'final') {
                clearInterval(interval);
                return;
            }
            for (let i = 0; i < 3; i++) {
                createFirework();
            }
        }, 500);

        // Initial burst
        for (let i = 0; i < 10; i++) {
            setTimeout(createFirework, i * 100);
        }
    }

    return { init, showScreen, startLevel, levelComplete, levelFailed };
})();

// Start the app
document.addEventListener('DOMContentLoaded', App.init);
