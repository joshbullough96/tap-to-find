import { startAnimation } from './confetti.js';

let stickerData = [];
const startBtn = document.getElementById('startGame');
const setupDiv = document.getElementById('setup');
const gameArea = document.getElementById('gameArea');
const popup = document.getElementById('popup');
const popupWord = document.getElementById('popupWord');
const popupImage = document.getElementById('popupImage');
const closePopup = document.getElementById('closePopup');

// Simplified to use only sticker for this version
//function generateHiddenSpots(sticker) {
//    const spotSize = 100; // size of each hidden spot
//    const numberOfSpots = 15; // total number of spots
//    gameArea.innerHTML = '';
//    const hiddenIndex = Math.floor(Math.random() * numberOfSpots);
//    for (let i = 0; i < numberOfSpots; i++) {
//        const spot = document.createElement('div');
//        spot.classList.add('hiddenSpot');
//        spot.style.top = `${Math.random() * 90}%`;
//        spot.style.left = `${Math.random() * 90}%`;
//        spot.style.width = `${spotSize}px`;
//        spot.style.height = `${spotSize}px`;

//        if (i === hiddenIndex) {
//            spot.addEventListener('click', () => showWord(sticker));
//        } else {
//            spot.addEventListener('click', () =>
//                //change circle color to white
//                spot.classList.add('selected')
//            );
//        }
//        gameArea.appendChild(spot);
//    }
//}

init();

async function init() {
    startBtn.disabled = true;
    addEventListeners();
    try {
        await loadAndBuildOptions();
        startBtn.disabled = stickerData.length === 0;
        if (!stickerData.length) {
            document.getElementById('sticker').options[0].textContent = 'No stickers available';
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
    const select = document.getElementById('sticker');
    stickerData.forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = item.sticker;
        select.appendChild(option);
    });
}

function generateHiddenSpots() {
    const spotSize = 100; // pixel size of each hidden spot
    const numberOfSpots = 15;
    const maxAttempts = 1000; // safety net to prevent infinite loops
    const placedSpots = [];
    gameArea.innerHTML = '';

    const hiddenIndex = Math.floor(Math.random() * numberOfSpots);

    for (let i = 0; i < numberOfSpots; i++) {
        let attempts = 0;
        let x, y;
        let overlaps;

        do {
            // Generate potential position (ensure full visibility within 100%)
            x = Math.random() * (100 - (spotSize / window.innerWidth * 100));
            y = Math.random() * (100 - (spotSize / window.innerHeight * 100));

            // Check overlap
            overlaps = placedSpots.some(s => {
                const dx = (x - s.x) * window.innerWidth / 100;
                const dy = (y - s.y) * window.innerHeight / 100;
                const distance = Math.sqrt(dx * dx + dy * dy);
                return distance < spotSize; // overlap if too close
            });

            attempts++;
            if (attempts > maxAttempts) {
                console.warn("Could not place all spots without overlap.");
                break;
            }
        } while (overlaps);

        placedSpots.push({ x, y });

        // Create spot element
        const spot = document.createElement('div');
        spot.classList.add('hiddenSpot');
        spot.style.top = `${y}%`;
        spot.style.left = `${x}%`;
        //spot.style.width = `${spotSize}px`;
        //spot.style.height = `${spotSize}px`;

        if (i === hiddenIndex) {
            spot.addEventListener('click', () => showWord());
        } else {
            spot.addEventListener('click', () => spot.classList.add('selected'));
        }

        gameArea.appendChild(spot);
    }
}

function initPopup(choice) {
    popupWord.textContent = choice.phrase;
    popupImage.src = choice.image;
}

function showWord() {
    startAnimation();
    popup.style.display = 'block';
}

function addEventListeners() {
    // Add any additional event listeners here if needed
    startBtn.addEventListener('click', () => {
        const sticker = stickerData.find(item => item.id === document.getElementById('sticker').value);

        if (!sticker) { //!sound || !pos
            Swal.fire({
                icon: 'warning',
                title: 'Hold on!',
                text: 'Please choose a sticker before starting.',
                confirmButtonColor: '#7b4bff'
            });
            return;
        }

        setupDiv.style.display = 'none';
        gameArea.style.display = 'block';
        generateHiddenSpots();
        initPopup(sticker);
    });

    closePopup.addEventListener('click', () => {
        popup.style.display = 'none';
    });
}
