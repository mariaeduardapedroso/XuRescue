// === Level Generator - 200 fases procedurais ===
const LevelGen = (() => {
    const WORLDS = [
        { name: 'Jardim Encantado', emoji: '🌸', color: '#FF69B4' },
        { name: 'Castelo de Cristal', emoji: '🏰', color: '#E040FB' },
        { name: 'Floresta Mágica', emoji: '🌿', color: '#66BB6A' },
        { name: 'Caverna dos Tesouros', emoji: '💎', color: '#FFA726' },
        { name: 'Ilha das Sereias', emoji: '🧜‍♀️', color: '#29B6F6' },
        { name: 'Montanhas Nevadas', emoji: '❄️', color: '#B3E5FC' },
        { name: 'Deserto Dourado', emoji: '🏜️', color: '#FFD54F' },
        { name: 'Vulcão do Dragão', emoji: '🐉', color: '#FF5722' },
        { name: 'Céu Estrelado', emoji: '⭐', color: '#7E57C2' },
        { name: 'Torre Final', emoji: '🗼', color: '#FFD700' }
    ];

    // Tipo de fase para cada posicao dentro de um mundo (20 fases)
    // R=rescue, M=match3, S=shoot, P=puzzle
    const PATTERN = [
        'R','R','M','S','R','M','R','P','M','R',
        'M','R','S','P','R','M','R','S','M','R'
    ];

    function getWorld(level) {
        return Math.floor((level - 1) / 20);
    }

    function getWorldInfo(level) {
        return WORLDS[getWorld(level)] || WORLDS[9];
    }

    function getType(level) {
        const pos = (level - 1) % 20;
        const typeCode = PATTERN[pos];
        const types = { R: 'rescue', M: 'match3', S: 'shoot', P: 'puzzle' };
        return types[typeCode];
    }

    function getTypeName(type) {
        const names = {
            rescue: '🛡️ Resgate',
            match3: '💎 Combinar',
            shoot: '🎯 Tiro',
            puzzle: '🧩 Memória'
        };
        return names[type] || type;
    }

    function difficulty(level) {
        // 0.0 (fase 1) a 1.0 (fase 200)
        return (level - 1) / 199;
    }

    function generateRescue(level) {
        const d = difficulty(level);

        // Dragon Out! style - Zuma/tower defense
        const numColors = Math.min(6, Math.floor(3 + d * 3));    // 3-6 cores
        const dragonLength = Math.floor(15 + d * 35);             // 15-50 segmentos
        const dragonSpeed = 0.2 + d * 0.6;                        // 0.2-0.8
        const cannonAmmo = Math.max(4, Math.floor(10 - d * 6));   // 10-4 tiros

        return {
            type: 'rescue',
            level,
            numColors,
            dragonLength,
            dragonSpeed,
            cannonAmmo,
            cratePool: [] // rescue.js gera internamente
        };
    }

    function generateMatch3(level) {
        const d = difficulty(level);
        const cols = Math.min(7, Math.floor(6 + d * 2));
        const rows = Math.min(8, Math.floor(7 + d * 2));
        const numColors = Math.floor(4 + d * 3); // 4-7
        const maxMoves = Math.floor(25 - d * 13); // 25-12
        const targetScore = Math.floor(500 + d * 2500); // 500-3000

        const colors = ['❤️', '💜', '💙', '💚', '💛', '🧡', '🤍'].slice(0, numColors);

        const seed = level * 11 + 7;
        const rng = seededRandom(seed);

        // Gera grid inicial sem matches
        const grid = [];
        for (let r = 0; r < rows; r++) {
            grid[r] = [];
            for (let c = 0; c < cols; c++) {
                let color;
                do {
                    color = Math.floor(rng() * numColors);
                } while (
                    (c >= 2 && grid[r][c - 1] === color && grid[r][c - 2] === color) ||
                    (r >= 2 && grid[r - 1][c] === color && grid[r - 2][c] === color)
                );
                grid[r][c] = color;
            }
        }

        return {
            type: 'match3',
            level,
            cols,
            rows,
            grid,
            colors,
            numColors,
            maxMoves,
            targetScore
        };
    }

    function generateShoot(level) {
        const d = difficulty(level);
        const numTargets = Math.floor(3 + d * 5); // 3-8
        const maxShots = Math.max(3, Math.floor(6 - d * 3)); // 6-3
        const moving = level > 100;

        const seed = level * 17 + 3;
        const rng = seededRandom(seed);

        const targets = [];
        for (let i = 0; i < numTargets; i++) {
            targets.push({
                x: 0.3 + rng() * 0.6,
                y: 0.1 + rng() * 0.5,
                size: 0.04 + (1 - d) * 0.03,
                moving: moving && rng() > 0.5,
                speed: 0.5 + rng() * 1.5,
                hp: d > 0.7 ? 2 : 1
            });
        }

        return {
            type: 'shoot',
            level,
            targets,
            maxShots,
            moving
        };
    }

    function generatePuzzle(level) {
        const d = difficulty(level);
        const numPairs = Math.floor(4 + d * 8); // 4-12
        const timeLimit = Math.floor(60 - d * 40); // 60-20 seconds

        const allEmojis = ['👑', '💖', '🌹', '🦋', '🌙', '⭐', '💎', '🎀', '🌸', '🔮', '🦄', '🎠'];
        const emojis = allEmojis.slice(0, numPairs);

        // Cria pares e embaralha
        const cards = [...emojis, ...emojis];
        const seed = level * 23 + 1;
        const rng = seededRandom(seed);
        for (let i = cards.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [cards[i], cards[j]] = [cards[j], cards[i]];
        }

        const gridCols = numPairs <= 6 ? 4 : (numPairs <= 9 ? 5 : 6);
        const gridRows = Math.ceil((numPairs * 2) / gridCols);

        return {
            type: 'puzzle',
            level,
            cards,
            numPairs,
            timeLimit,
            gridCols,
            gridRows
        };
    }

    function seededRandom(seed) {
        let s = seed;
        return function () {
            s = (s * 16807 + 0) % 2147483647;
            return (s - 1) / 2147483646;
        };
    }

    function generate(level) {
        const type = getType(level);
        switch (type) {
            case 'rescue': return generateRescue(level);
            case 'match3': return generateMatch3(level);
            case 'shoot': return generateShoot(level);
            case 'puzzle': return generatePuzzle(level);
        }
    }

    return {
        WORLDS,
        getWorld,
        getWorldInfo,
        getType,
        getTypeName,
        generate,
        difficulty
    };
})();
