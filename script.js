import { startAnimation } from './confetti.js';

const testData = [
    { sticker: 'Robot', image: './Images/robot-7615434_1280.png', phrase: 'Beep beep boop, you found me!' },
    { sticker: 'Chicken', image: './Images/chicken-2521141_1280.png', phrase: 'Cluck cluck, you found me!' },
    { sticker: 'Unicorn', image: './Images/unicorn-9567240_1280.png', phrase: 'How magical, you found me!' }
];

const startBtn = document.getElementById('startGame');
const setupDiv = document.getElementById('setup');
const gameArea = document.getElementById('gameArea');
const popup = document.getElementById('popup');
const popupWord = document.getElementById('popupWord');
const popupImage = document.getElementById('popupImage');
const closePopup = document.getElementById('closePopup');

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
    generateHiddenSpots(sticker);
});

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
function generateHiddenSpots(sticker) {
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
            spot.addEventListener('click', () => showWord(sticker));
        } else {
            spot.addEventListener('click', () => spot.classList.add('selected'));
        }

        gameArea.appendChild(spot);
    }
}


function showWord(sticker) {
    const options = testData.filter(item => item.sticker === sticker);
    if (options.length === 0) {
        popupWord.textContent = "Hmmm... no matches here! Let’s try something else!";
        popupImage.src = '';
    } else {
        startAnimation();
        const randomWord = options[Math.floor(Math.random() * options.length)];
        popupWord.textContent = randomWord.phrase;
        popupImage.src = randomWord.image;
    }
    popup.style.display = 'block';
}

closePopup.addEventListener('click', () => {
    popup.style.display = 'none';
});