const confettiUrl = new URL('./confetti.js', import.meta.url);
// Use the same build version for the module dependency as for the entry point.
confettiUrl.search = new URL(import.meta.url).search;
const celebrationAnimation = import(confettiUrl.href).catch(error => {
    console.warn('Celebration animation did not load:', error);
});

let stickerData = [];
const startBtn = document.getElementById('startGame');
const setupDiv = document.getElementById('setup');
const gameArea = document.getElementById('gameArea');
const popup = document.getElementById('popup');
const popupWord = document.getElementById('popupWord');
const popupImage = document.getElementById('popupImage');
const stickerSelect = document.getElementById('sticker');
const surpriseBtn = document.getElementById('surpriseMe');
const playAgainBtn = document.getElementById('playAgain');
const chooseStickerBtn = document.getElementById('chooseSticker');
const soundToggle = document.getElementById('soundToggle');
const celebrationSound = document.getElementById('celebrationSound');
const muteKey = 'tap-to-find-sound-muted';

let activeSticker = null;
let roundWon = false;
let soundMuted = false;
try {
    soundMuted = localStorage.getItem(muteKey) === 'true';
} catch {
    // Sound can still be toggled if browser storage is unavailable.
}

init();
new ResizeObserver(layoutSpots).observe(gameArea);

async function init() {
    updateSoundToggle();
    addEventListeners();
    try {
        await loadAndBuildOptions();
        startBtn.disabled = surpriseBtn.disabled = stickerData.length === 0;
        if (!stickerData.length) {
            stickerSelect.options[0].textContent = 'No stickers available';
        }
    } catch (error) {
        console.error('Could not load stickers:', error);
        Swal.fire({
            icon: 'error',
            title: 'Could not load stickers',
            text: 'Please refresh the page to try again.',
            confirmButtonColor: '#7b4bff'
        });
    }
}

async function loadAndBuildOptions() {
    const api = document.querySelector('meta[name="tap-to-find-sticker-api"]')?.content.trim();
    let rows;
    if (api) {
        const url = new URL('/stickers', api);
        const response = await fetch(url);
        if (!response.ok) throw new Error('Sticker service returned ' + response.status);
        const data = await response.json();
        if (!Array.isArray(data)) throw new Error('Sticker service returned an invalid list');
        rows = data.filter(item => item && typeof item.id === 'string' &&
            /^[A-Za-z0-9_-]{1,128}$/.test(item.id) && typeof item.sticker === 'string' &&
            typeof item.phrase === 'string' && item.image === '/images/' + item.id)
            .map(item => ({ ...item, image: new URL(item.image, url).href }));
    } else {
        // Keep the current catalog until the dedicated backend is ready.
        const response = await fetch('https://getsheet.josh-bullough12.workers.dev?spreadsheet=WordBank&sheet=Sheet3');
        if (!response.ok) throw new Error('Existing catalog returned ' + response.status);
        const data = await response.json();
        if (!Array.isArray(data.values)) throw new Error('Existing catalog returned an invalid list');
        rows = data.values.slice(1).map((row, index) =>
            ({ id: 'legacy-' + index, sticker: row[0], image: row[1], phrase: row[2] }));
    }
    stickerData = rows.filter(item => item.sticker && item.image);
    stickerData.forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.sticker;
        stickerSelect.appendChild(option);
    });
}

function generateHiddenSpots() {
    const numberOfSpots = 15;
    const hiddenIndex = Math.floor(Math.random() * numberOfSpots);
    gameArea.replaceChildren();

    for (let i = 0; i < numberOfSpots; i++) {
        const spot = document.createElement('button');
        spot.type = 'button';
        spot.classList.add('hiddenSpot');
        spot.setAttribute('aria-label', 'Spot ' + (i + 1));
        if (i === hiddenIndex) {
            spot.addEventListener('click', showWord);
        } else {
            spot.addEventListener('click', () => spot.classList.add('selected'));
        }
        gameArea.appendChild(spot);
    }
}

function layoutSpots() {
    const { clientWidth: width, clientHeight: height, children: spots } = gameArea;
    if (!width || !height || !spots.length) return;

    const padding = Math.min(6, width / 20, height / 20);
    const availableWidth = width - 2 * padding;
    const availableHeight = height - 2 * padding;
    const columns = width >= height ? 5 : 3;
    const rows = Math.ceil(spots.length / columns);
    const cellWidth = availableWidth / columns;
    const cellHeight = availableHeight / rows;
    const smallTablet = window.matchMedia(
        '(min-width: 600px) and (max-width: 768px) and (min-height: 600px) and (any-pointer: coarse)'
    ).matches;
    const sizeLimit = smallTablet ? 85 : window.matchMedia('(max-width: 768px)').matches ? 50 : 100;
    const size = Math.min(sizeLimit, Math.min(cellWidth, cellHeight) * 0.76);
    const gap = Math.min(6, size * 0.15);
    const spacingSquared = (size + gap) ** 2;
    const positions = [];

    // Sample the entire board, not one spot per cell.
    for (let i = 0; i < spots.length; i++) {
        let position;
        for (let attempt = 0; attempt < 140; attempt++) {
            const x = Math.random() * (availableWidth - size);
            const y = Math.random() * (availableHeight - size);
            if (positions.every(p => (x - p.x) ** 2 + (y - p.y) ** 2 >= spacingSquared)) {
                position = { x, y };
                break;
            }
        }
        if (!position) break;
        positions.push(position);
    }

    // An unusually unlucky round still gets all 15 usable targets.
    if (positions.length !== spots.length) {
        positions.length = 0;
        for (let i = 0; i < spots.length; i++) {
            positions.push({
                x: (i % columns) * cellWidth + gap / 2 + Math.random() * (cellWidth - size - gap),
                y: Math.floor(i / columns) * cellHeight + gap / 2 + Math.random() * (cellHeight - size - gap),
            });
        }
    }

    for (const [index, spot] of Array.from(spots).entries()) {
        spot.style.width = size + 'px';
        spot.style.left = (positions[index].x + padding) + 'px';
        spot.style.top = (positions[index].y + padding) + 'px';
    }
}

function startRound(sticker) {
    if (!celebrationSound.paused) celebrationSound.pause();
    // Start loading from a tap when the phone ignores preload.
    if (!soundMuted &&
        celebrationSound.readyState === HTMLMediaElement.HAVE_NOTHING &&
        celebrationSound.networkState !== HTMLMediaElement.NETWORK_LOADING) {
        celebrationSound.load();
    }
    activeSticker = sticker;
    roundWon = false;
    popup.style.display = 'none';
    popupWord.textContent = sticker.phrase;
    popupImage.alt = sticker.sticker;
    popupImage.src = sticker.image;
    setupDiv.style.display = 'none';
    gameArea.style.display = 'block';
    gameArea.inert = false;
    generateHiddenSpots();
    layoutSpots();
    gameArea.firstElementChild.focus();
}

function showWord() {
    if (roundWon) return;
    roundWon = true;
    // Play directly from the winning tap, before changing focus.
    if (!soundMuted) {
        try {
            celebrationSound.currentTime = 0;
            celebrationSound.play().catch(error => console.warn('Celebration sound did not play:', error));
        } catch (error) {
            console.warn('Celebration sound did not start:', error);
        }
    }
    gameArea.inert = true;
    popup.style.display = 'block';
    playAgainBtn.focus();
    celebrationAnimation.then(module => module?.startAnimation());
}

function updateSoundToggle() {
    soundToggle.setAttribute('aria-pressed', String(soundMuted));
    soundToggle.title = soundMuted ? 'Unmute celebration sound' : 'Mute celebration sound';
    soundToggle.firstElementChild.textContent = soundMuted ? '🔇' : '🔊';
}

function addEventListeners() {
    startBtn.addEventListener('click', () => {
        const sticker = stickerData.find(item => item.id === stickerSelect.value);
        if (!sticker) {
            Swal.fire({
                icon: 'warning',
                title: 'Hold on!',
                text: 'Please choose a sticker before starting.',
                confirmButtonColor: '#7b4bff'
            });
            return;
        }
        startRound(sticker);
    });

    surpriseBtn.addEventListener('click', () => {
        if (!stickerData.length) return;
        startRound(stickerData[Math.floor(Math.random() * stickerData.length)]);
    });

    playAgainBtn.addEventListener('click', () => {
        if (activeSticker) startRound(activeSticker);
    });

    chooseStickerBtn.addEventListener('click', () => {
        celebrationSound.pause();
        popup.style.display = 'none';
        gameArea.style.display = 'none';
        setupDiv.style.display = '';
        stickerSelect.focus();
    });

    soundToggle.addEventListener('click', () => {
        soundMuted = !soundMuted;
        if (soundMuted) celebrationSound.pause();
        updateSoundToggle();
        try {
            localStorage.setItem(muteKey, String(soundMuted));
        } catch {
            // The preference still applies for this visit.
        }
    });
}
