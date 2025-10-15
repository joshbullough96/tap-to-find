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

    try {
        addEventListeners();
        loadAndBuildOptions();
    } catch (error) {
        console.error("Error adding event listeners:", error);
        Swal.fire({
            icon: 'error',
            title: 'Oops...',
            text: 'There was an error setting up the game. Please refresh the page.',
            confirmButtonColor: '#7b4bff'
        });
    }    

}

async function loadAndBuildOptions() {
    const sheet = {
        spreadsheet: 'WordBank',
        sheetName: 'Sheet3'
    };

    const data = await fetchData(sheet);

    const rows = data.values.slice(1); // Skip header row

    stickerData = rows.map(x => {
        return { sticker: x[0], image: x[1], phrase: x[2] }
    });

    const sticker = document.getElementById('sticker');
    stickerData.forEach(item => {
        const option = document.createElement('option')
        option.value = item.sticker;
        option.innerText = item.sticker;
        sticker.appendChild(option);
    });
}

async function fetchData(sheet) {
    const res = await fetch(`https://getsheet.josh-bullough12.workers.dev?spreadsheet=${sheet.spreadsheet}&sheet=${sheet.sheetName}`);
    const json = await res.json();
    return json;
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

function initPopup(sticker) {
    const choice = stickerData.find(item => item.sticker === sticker);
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
        const sticker = document.getElementById('sticker').value;

        if (!sticker) { //!sound || !pos
            Swal.fire({
                icon: 'warning',
                title: 'Hold on!',
                text: 'Please select both a sticker before starting.',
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
