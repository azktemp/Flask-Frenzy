// --- Overlay Utility ---
function hideOverlay() {
    const overlay = document.getElementById('ui-overlay');
    if (overlay && !overlay.classList.contains('hidden')) {
        overlay.classList.add('hidden');
    }
}

// --- Keyboard Controls ---
let selectedTube = 0;
document.addEventListener('keydown', (e) => {
    if (!gameState.running) return;
    // Move selected tube left
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (gameState.beakers.length > 0) {
            let t = gameState.beakers[selectedTube];
            t.x = Math.max(0, t.x - 16);
        }
    }
    // Move selected tube right
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (gameState.beakers.length > 0) {
            let t = gameState.beakers[selectedTube];
            t.x = Math.min(CANVAS_WIDTH - TUBE_WIDTH, t.x + 16);
        }
    }
    // Tab to switch selected tube
    if (e.key === 'Tab') {
        e.preventDefault();
        selectedTube = (selectedTube + 1) % gameState.beakers.length;
    }
    // Space to hard-drop current droplet
    if (e.key === ' ' || e.key === 'Spacebar') {
        for (const d of gameState.droplets) {
            if (!d.hardDrop) {
                d.hardDrop = true;
                break;
            }
        }
    }
});
// Flask Frenzy - Main Game Script
// See idea.txt for full requirements and rules

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Game State ---
let gameState = {
    running: false,
    score: 0,
    level: 1,
    incidents: 0,
    beakers: [], // {x, color, drops: [{color}], capacity, contaminated}
    droplets: [], // {x, y, color, speed, hardDrop}
    hazard: { x: 0, width: 60, speed: 2, dir: 1 },
    // Theme: vibrant chemical colors
    colors: [
        '#ff5252', // Red (Acidic)
        '#40c4ff', // Blue (Coolant)
        '#ffd740', // Yellow (Sulfur)
        '#69f0ae', // Green (Base)
        '#b388ff'  // Purple (Mystery)
    ],
    maxIncidents: 5,
    gameOver: false
};


// --- Game Constants ---
const CANVAS_WIDTH = 300;
const CANVAS_HEIGHT = 440;
const TUBE_WIDTH = 40;
const TUBE_HEIGHT = 88;
const TUBE_GAP = 20;
const TUBE_Y = CANVAS_HEIGHT - TUBE_HEIGHT - 8;
const DROPLET_RADIUS = 12;
const HAZARD_HEIGHT = 16;

// --- Utility ---
function getTubeX(index, total) {
    const totalWidth = total * TUBE_WIDTH + (total - 1) * TUBE_GAP;
    const startX = (CANVAS_WIDTH - totalWidth) / 2;
    return startX + index * (TUBE_WIDTH + TUBE_GAP);
}

// --- Game Loop ---
function gameLoop() {
    if (!gameState.running) return;
    // Spawn new droplet if none exists (for now, 1 at a time)
    if (gameState.droplets.length === 0 && !gameState.gameOver) {
        const colorIdx = Math.floor(Math.random() * 4);
        // Spawn X anywhere within canvas, leaving a margin for droplet radius
        const margin = DROPLET_RADIUS + 2;
        const spawnX = Math.random() * (CANVAS_WIDTH - 2 * margin) + margin;
        gameState.droplets.push({
            x: spawnX,
            y: 0,
            color: gameState.colors[colorIdx],
            speed: 2 + gameState.level * 0.3,
            hardDrop: false
        });
    }


    // Move droplets and check for collisions
    let remainingDroplets = [];
    for (const d of gameState.droplets) {
        if (!d.hardDrop) {
            d.y += d.speed;
        } else {
            d.y += 16; // Hard drop is much faster
        }

        // Check for collision with top of stack in tube (or tube bottom if empty)
        let landed = false;
        for (const t of gameState.beakers) {
            if (
                d.x > t.x &&
                d.x < t.x + TUBE_WIDTH
            ) {
                // Where should this drop land?
                let stackIndex = t.drops ? t.drops.length : 0;
                let dropYTarget = TUBE_Y + TUBE_HEIGHT - 18 - (stackIndex * (TUBE_HEIGHT - 24) / t.capacity);
                if (d.y >= dropYTarget) {
                    // Landed on stack
                    landed = true;
                    if (!t.drops) t.drops = [];
                    if (t.drops.length < t.capacity) {
                        t.drops.push({ color: d.color });
                        if (d.color === t.color) {
                            t.contaminated = false;
                        } else {
                            t.contaminated = true;
                        }
                    }
                    // If tube is full, just ignore the drop (do not add)
                    break;
                }
            }
        }
        if (!landed) {
            // Check for hazard bar
            if (
                d.y >= TUBE_Y - HAZARD_HEIGHT &&
                d.y <= TUBE_Y - HAZARD_HEIGHT / 2 &&
                d.x > gameState.hazard.x &&
                d.x < gameState.hazard.x + gameState.hazard.width
            ) {
                // Hit by hazard bar
                gameState.incidents += 1;
                // TODO: show lab incident feedback
            } else if (d.y < CANVAS_HEIGHT) {
                // Still falling, keep droplet
                remainingDroplets.push(d);
            }
            // else: missed tube and hazard (spill), droplet disappears
        }
    }
    gameState.droplets = remainingDroplets;

    draw();
    requestAnimationFrame(gameLoop);
}


// --- Start Game ---
function startGame() {
    gameState.running = true;
    gameState.score = 0;
    gameState.level = 1;
    gameState.incidents = 0;
    gameState.gameOver = false;
    // Initialize test tubes (4 tubes, 4 colors)
    gameState.beakers = [];
    for (let i = 0; i < 4; i++) {
        gameState.beakers.push({
            x: getTubeX(i, 4),
            color: gameState.colors[i],
            drops: [],
            capacity: 6,
            contaminated: false
        });
    }
    // No droplets yet
    gameState.droplets = [];
    // Hazard bar starts at left
    gameState.hazard = { x: 0, width: 60, speed: 2, dir: 1 };
    hideOverlay();
    gameLoop();
}


// --- Draw Function ---
function draw() {
    // Science lab theme
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    // Colorful vertical gradient
    let bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, '#e0eafc');
    bgGrad.addColorStop(0.3, '#b3e5fc');
    bgGrad.addColorStop(0.6, '#fffde7');
    bgGrad.addColorStop(1, '#ffe082');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Big colored flasks
    const bgFlaskColors = ['#40c4ff88', '#ffd74088', '#ff525288', '#69f0ae88', '#b388ff88'];
    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(60 + i * 48, 120 + (i % 2) * 60, 36, 0, 2 * Math.PI);
        ctx.fillStyle = bgFlaskColors[i % bgFlaskColors.length];
        ctx.globalAlpha = 0.22;
        ctx.fill();
    }
    // Bubbles
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.arc(20 + (i * 24) % canvas.width, 60 + (i * 38) % 220, 6 + (i % 4), 0, 2 * Math.PI);
        ctx.fillStyle = '#fff';
        ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    ctx.restore();
    hideOverlay();

    // Draw test tubes (vibrant glass, colored glow, liquid fills most of tube)
    for (let i = 0; i < gameState.beakers.length; i++) {
        const t = gameState.beakers[i];
        ctx.save();
        // Soft shadow under tube
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.ellipse(t.x + TUBE_WIDTH / 2, TUBE_Y + TUBE_HEIGHT + 2, TUBE_WIDTH * 0.7, 7, 0, 0, 2 * Math.PI);
        ctx.fillStyle = t.color;
        ctx.filter = 'blur(2.5px)';
        ctx.fill();
        ctx.filter = 'none';
        ctx.restore();

        // Colored glow for each tube
        ctx.shadowColor = t.color;
        ctx.shadowBlur = (i === selectedTube) ? 32 : 16;
        // Tube body (glass)
        ctx.beginPath();
        ctx.moveTo(t.x + 4, TUBE_Y);
        ctx.lineTo(t.x + TUBE_WIDTH - 4, TUBE_Y);
        ctx.lineTo(t.x + TUBE_WIDTH - 4, TUBE_Y + TUBE_HEIGHT - 12);
        ctx.arc(t.x + TUBE_WIDTH / 2, TUBE_Y + TUBE_HEIGHT - 12, TUBE_WIDTH / 2 - 4, 0, Math.PI, false);
        ctx.lineTo(t.x + 4, TUBE_Y + TUBE_HEIGHT - 12);
        ctx.closePath();
        // HD glass gradient
        let glassGrad = ctx.createLinearGradient(t.x, TUBE_Y, t.x + TUBE_WIDTH, TUBE_Y + TUBE_HEIGHT);
        glassGrad.addColorStop(0, '#e3f2fd');
        glassGrad.addColorStop(0.18, '#fff');
        glassGrad.addColorStop(0.5, '#b0bec5');
        glassGrad.addColorStop(0.8, '#e3f2fd');
        glassGrad.addColorStop(1, '#b0bec5');
        ctx.fillStyle = glassGrad;
        ctx.globalAlpha = 0.97;
        ctx.fill();
        ctx.globalAlpha = 1.0;
        ctx.strokeStyle = '#90a4ae';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        // Glass highlight
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.beginPath();
        ctx.moveTo(t.x + TUBE_WIDTH * 0.23, TUBE_Y + 8);
        ctx.bezierCurveTo(
            t.x + TUBE_WIDTH * 0.18, TUBE_Y + TUBE_HEIGHT * 0.25,
            t.x + TUBE_WIDTH * 0.38, TUBE_Y + TUBE_HEIGHT * 0.55,
            t.x + TUBE_WIDTH * 0.23, TUBE_Y + TUBE_HEIGHT * 0.95
        );
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        ctx.restore();
        // Fill (if any)
        // Draw liquid fill for stacked drops (like water)
        if (t.drops && t.drops.length > 0) {
            // Calculate fill height so first drop covers the base exactly
            const baseOffset = 12; // matches the tube arc radius
            const fillHeight = (TUBE_HEIGHT - baseOffset) * (t.drops.length / t.capacity) + baseOffset;
            const fillY = TUBE_Y + TUBE_HEIGHT - fillHeight;
            // Use the color of the top drop for the liquid
            const fillColor = t.drops[t.drops.length - 1].color;
            ctx.save();
            // Draw the liquid as a single path with rounded bottom and top
            ctx.beginPath();
            // Top ellipse (liquid surface)
            ctx.ellipse(t.x + TUBE_WIDTH / 2, fillY, (TUBE_WIDTH - 12) / 2, 7, 0, Math.PI, 0, true);
            // Right wall down
            ctx.lineTo(t.x + TUBE_WIDTH - 6, TUBE_Y + TUBE_HEIGHT - 12);
            // Bottom arc (matches tube base)
            ctx.arc(t.x + TUBE_WIDTH / 2, TUBE_Y + TUBE_HEIGHT - 12, TUBE_WIDTH / 2 - 6, 0, Math.PI, false);
            // Left wall up
            ctx.lineTo(t.x + 6, fillY);
            ctx.closePath();
            ctx.fillStyle = fillColor;
            ctx.globalAlpha = 0.92;
            ctx.shadowColor = fillColor;
            ctx.shadowBlur = 8;
            ctx.fill();
            ctx.globalAlpha = 1.0;
            ctx.restore();
        }
        // Tube rim (brighter metal)
        ctx.beginPath();
        ctx.ellipse(t.x + TUBE_WIDTH / 2, TUBE_Y, TUBE_WIDTH / 2 - 4, 6, 0, 0, 2 * Math.PI);
        let rimGrad = ctx.createLinearGradient(t.x, TUBE_Y, t.x + TUBE_WIDTH, TUBE_Y + 12);
        rimGrad.addColorStop(0, '#b0bec5');
        rimGrad.addColorStop(1, '#fff');
        ctx.fillStyle = rimGrad;
        ctx.fill();
        ctx.strokeStyle = '#78909c';
        ctx.stroke();
        ctx.restore();
    }

    // Draw hazard bar (lab hazard tape look)
    ctx.save();
    let hazardGrad = ctx.createLinearGradient(gameState.hazard.x, TUBE_Y - HAZARD_HEIGHT, gameState.hazard.x + gameState.hazard.width, TUBE_Y);
    hazardGrad.addColorStop(0, '#ff5252');
    hazardGrad.addColorStop(0.5, '#fff176');
    hazardGrad.addColorStop(1, '#ff5252');
    ctx.fillStyle = hazardGrad;
    ctx.fillRect(gameState.hazard.x, TUBE_Y - HAZARD_HEIGHT, gameState.hazard.width, HAZARD_HEIGHT);
    // Diagonal stripes
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#fffde7';
    for (let i = 0; i < gameState.hazard.width; i += 10) {
        ctx.beginPath();
        ctx.moveTo(gameState.hazard.x + i, TUBE_Y - HAZARD_HEIGHT);
        ctx.lineTo(gameState.hazard.x + i + 8, TUBE_Y);
        ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
    ctx.restore();

    // Draw droplets
    for (const d of gameState.droplets) {
        ctx.save();
        ctx.beginPath();
        // Draw a more natural teardrop: rounded top, smooth sides, pointed bottom
        ctx.moveTo(d.x, d.y - DROPLET_RADIUS * 1.1); // top center
        ctx.bezierCurveTo(
            d.x + DROPLET_RADIUS * 0.9, d.y - DROPLET_RADIUS * 0.7, // right upper curve
            d.x + DROPLET_RADIUS * 0.8, d.y + DROPLET_RADIUS * 0.8, // right lower curve
            d.x, d.y + DROPLET_RADIUS * 1.3 // bottom point
        );
        ctx.bezierCurveTo(
            d.x - DROPLET_RADIUS * 0.8, d.y + DROPLET_RADIUS * 0.8, // left lower curve
            d.x - DROPLET_RADIUS * 0.9, d.y - DROPLET_RADIUS * 0.7, // left upper curve
            d.x, d.y - DROPLET_RADIUS * 1.1 // back to top
        );
        ctx.closePath();
        ctx.fillStyle = d.color;
        ctx.shadowColor = d.color;
        ctx.shadowBlur = 10;
        ctx.globalAlpha = 0.93;
        ctx.fill();
        // Add a soft highlight
        ctx.globalAlpha = 0.22;
        ctx.beginPath();
        ctx.ellipse(d.x - DROPLET_RADIUS * 0.25, d.y - DROPLET_RADIUS * 0.7, DROPLET_RADIUS * 0.22, DROPLET_RADIUS * 0.38, -0.3, 0, 2 * Math.PI);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.globalAlpha = 1.0;
        ctx.restore();
    }
    // Update info bar with score, level, incidents
    const infoBar = document.getElementById('info-bar');
    if (infoBar) {
        infoBar.innerHTML = `
            <span>Score: <b>${gameState.score}</b></span>
            <span>Level: <b>${gameState.level}</b></span>
            <span>Incidents: <b>${gameState.incidents}</b></span>
        `;
    }
}


// --- Input Handlers ---
let draggingTube = null;
let dragOffsetX = 0;

function getPointerPosition(e) {
    if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else {
        return { x: e.clientX, y: e.clientY };
    }
}

function handlePointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    const pos = getPointerPosition(e);
    const x = pos.x - rect.left;
    const y = pos.y - rect.top;
    for (let i = 0; i < gameState.beakers.length; i++) {
        const t = gameState.beakers[i];
        if (x > t.x && x < t.x + TUBE_WIDTH && y > TUBE_Y && y < TUBE_Y + TUBE_HEIGHT) {
            draggingTube = i;
            dragOffsetX = x - t.x;
            selectedTube = i;
            // For pointer events, capture pointer
            if (e.pointerId !== undefined && canvas.setPointerCapture) {
                canvas.setPointerCapture(e.pointerId);
            }
            e.preventDefault();
            return;
        }
    }
    // Check if pointer is on a droplet (for hard drop)
    for (const d of gameState.droplets) {
        const dx = x - d.x;
        const dy = y - d.y;
        if (dx * dx + dy * dy < DROPLET_RADIUS * DROPLET_RADIUS) {
            d.hardDrop = true;
            e.preventDefault();
            return;
        }
    }
}

function handlePointerMove(e) {
    if (draggingTube !== null) {
        const rect = canvas.getBoundingClientRect();
        const pos = getPointerPosition(e);
        let x = pos.x - rect.left - dragOffsetX;
        // Clamp within canvas
        x = Math.max(0, Math.min(x, CANVAS_WIDTH - TUBE_WIDTH));
        // Move the dragged tube
        let t1 = gameState.beakers[draggingTube];
        t1.x = x;

        // Push other tubes if overlap
        for (let i = 0; i < gameState.beakers.length; i++) {
            if (i === draggingTube) continue;
            let t2 = gameState.beakers[i];
            // If overlapping, push t2 away in drag direction
            if (t1.x < t2.x + TUBE_WIDTH && t1.x + TUBE_WIDTH > t2.x) {
                if (x > t2.x) {
                    // Dragging right, push t2 right
                    t2.x = t1.x + TUBE_WIDTH;
                } else {
                    // Dragging left, push t2 left
                    t2.x = t1.x - TUBE_WIDTH;
                }
                // Clamp pushed tube
                t2.x = Math.max(0, Math.min(t2.x, CANVAS_WIDTH - TUBE_WIDTH));
            }
        }
        // Clamp all tubes after push
        for (let i = 0; i < gameState.beakers.length; i++) {
            gameState.beakers[i].x = Math.max(0, Math.min(gameState.beakers[i].x, CANVAS_WIDTH - TUBE_WIDTH));
        }
        e.preventDefault();
    }
}

function handlePointerUp(e) {
    draggingTube = null;
    // For pointer events, release pointer capture
    if (e.pointerId !== undefined && canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    e.preventDefault();
}

canvas.addEventListener('pointerdown', handlePointerDown);
canvas.addEventListener('pointermove', handlePointerMove);
canvas.addEventListener('pointerup', handlePointerUp);
canvas.addEventListener('touchstart', handlePointerDown, { passive: false });
canvas.addEventListener('touchmove', handlePointerMove, { passive: false });

canvas.addEventListener('touchend', handlePointerUp, { passive: false });


document.addEventListener('DOMContentLoaded', () => {
    startGame();
});
// Add more functions and logic as you build out the game!
