// === Login Module ===
const Login = (() => {
    const VALID_CODES = ['0204', '1605'];
    let currentPin = '';
    let dots, errorEl, particles;

    function init() {
        dots = document.querySelectorAll('.pin-dot');
        errorEl = document.getElementById('pin-error');
        particles = document.getElementById('login-particles');
        currentPin = '';

        // Numpad clicks
        document.querySelectorAll('.num-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const num = btn.dataset.num;
                if (num === 'del') {
                    deleteDigit();
                } else if (num !== '') {
                    addDigit(num);
                }
            });
        });

        startParticles();
    }

    function addDigit(d) {
        if (currentPin.length >= 4) return;
        currentPin += d;
        updateDots();

        if (currentPin.length === 4) {
            setTimeout(validatePin, 200);
        }
    }

    function deleteDigit() {
        if (currentPin.length === 0) return;
        currentPin = currentPin.slice(0, -1);
        updateDots();
        errorEl.textContent = '';
    }

    function updateDots() {
        dots.forEach((dot, i) => {
            dot.classList.toggle('filled', i < currentPin.length);
            dot.classList.remove('error');
        });
    }

    function validatePin() {
        if (VALID_CODES.includes(currentPin)) {
            // Sucesso
            Storage.setCode(currentPin);
            document.querySelector('.lock-icon').textContent = '🔓';
            document.querySelector('.lock-icon').classList.add('unlocked');
            setTimeout(() => {
                App.showScreen('map');
            }, 500);
        } else {
            // Erro
            dots.forEach(dot => dot.classList.add('error'));
            errorEl.textContent = 'Código incorreto!';
            setTimeout(() => {
                currentPin = '';
                updateDots();
            }, 600);
        }
    }

    function startParticles() {
        const hearts = ['💕', '💖', '💗', '💝', '✨', '🌸'];
        setInterval(() => {
            const p = document.createElement('span');
            p.className = 'particle';
            p.textContent = hearts[Math.floor(Math.random() * hearts.length)];
            p.style.left = Math.random() * 100 + '%';
            p.style.animationDuration = (3 + Math.random() * 3) + 's';
            p.style.animationDelay = Math.random() * 0.5 + 's';
            particles.appendChild(p);
            setTimeout(() => p.remove(), 6000);
        }, 400);
    }

    function reset() {
        currentPin = '';
        updateDots();
        document.querySelector('.lock-icon').textContent = '🔒';
        document.querySelector('.lock-icon').classList.remove('unlocked');
        errorEl.textContent = '';
    }

    return { init, reset };
})();
