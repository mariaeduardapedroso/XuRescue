// === Storage Module - Persistencia por codigo de acesso ===
const Storage = (() => {
    let currentCode = null;

    function key(name) {
        return `xuresuce_${currentCode}_${name}`;
    }

    return {
        setCode(code) {
            currentCode = code;
        },

        getCode() {
            return currentCode;
        },

        getMaxLevel() {
            return parseInt(localStorage.getItem(key('maxLevel')) || '1');
        },

        setMaxLevel(level) {
            const current = this.getMaxLevel();
            if (level > current) {
                localStorage.setItem(key('maxLevel'), level.toString());
            }
        },

        getHearts(level) {
            return parseInt(localStorage.getItem(key(`hearts_${level}`)) || '0');
        },

        setHearts(level, hearts) {
            const current = this.getHearts(level);
            if (hearts > current) {
                localStorage.setItem(key(`hearts_${level}`), hearts.toString());
            }
        },

        getTotalHearts() {
            let total = 0;
            for (let i = 1; i <= 200; i++) {
                total += this.getHearts(i);
            }
            return total;
        },

        getCompletedCount() {
            let count = 0;
            for (let i = 1; i <= 200; i++) {
                if (this.getHearts(i) > 0) count++;
            }
            return count;
        },

        clearProgress() {
            if (!currentCode) return;
            for (let i = 1; i <= 200; i++) {
                localStorage.removeItem(key(`hearts_${i}`));
            }
            localStorage.removeItem(key('maxLevel'));
        }
    };
})();
