function frame() {
    // launch a few confetti from the left edge
    confetti({
        particleCount: 5,
        angle: 145,
        spread: 120,
        origin: { x: .5, y: .5 }
    });
    // and launch a few from the right edge
    confetti({
        particleCount: 5,
        angle: 45,
        spread: 120,
        origin: { x: .5, y: .5 }
    });
};

export async function startAnimation() {
    // do this for 5 seconds
    var duration = 2 * 1000;
    var end = Date.now() + duration;

    // keep going until we are out of time
    async function doAnimation() {
        if (Date.now() < end) {
            await delay(95);
            requestAnimationFrame(frame);
            doAnimation();
        }
    }

    doAnimation();
};

function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}