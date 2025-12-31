// --- Color Utility Helpers (from test.html) ---
function shadeColor(color, percent) {
    if (!color || color[0] !== '#') return color;
    let num = parseInt(color.slice(1), 16);
    let r = (num >> 16) & 0xff;
    let g = (num >> 8) & 0xff;
    let b = num & 0xff;

    r = Math.round(r + (255 * percent) / 100);
    g = Math.round(g + (255 * percent) / 100);
    b = Math.round(b + (255 * percent) / 100);

    r = Math.max(0, Math.min(255, r));
    g = Math.max(0, Math.min(255, g));
    b = Math.max(0, Math.min(255, b));

    const newColor = (r << 16) | (g << 8) | b;
    return "#" + newColor.toString(16).padStart(6, "0");
}

function lightenColor(c, p) { return shadeColor(c, p); }
function darkenColor(c, p) { return shadeColor(c, -p); }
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
const TUBE_WIDTH = 32;
const TUBE_HEIGHT = 120;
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
    // Realistic lab background: dark radial/linear gradient with soft tabletop horizon
    // Top: deep blue/gray, bottom: near-black, soft lighter band at lower half
    let bgGrad1 = ctx.createLinearGradient(0, canvas.height * 0.45, 0, canvas.height);
    bgGrad1.addColorStop(0, "rgba(35,36,58,0.0)");
    bgGrad1.addColorStop(0.15, "rgba(44,48,70,0.7)");
    bgGrad1.addColorStop(1, "rgba(5,6,10,1)");
    ctx.fillStyle = bgGrad1;
    ctx.fillRect(0, canvas.height * 0.45, canvas.width, canvas.height * 0.55);
    // Optional: subtle vignette at top
    let vignette = ctx.createRadialGradient(canvas.width/2, 0, 0, canvas.width/2, 0, canvas.width*0.7);
    vignette.addColorStop(0, "rgba(43,43,53,0.18)");
    vignette.addColorStop(1, "rgba(6,6,10,0.85)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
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
        // --- Realistic Test Tube Rendering ---
        const x = t.x + TUBE_WIDTH / 2;
        const y = TUBE_Y;
        const width = TUBE_WIDTH;
        const height = TUBE_HEIGHT;
        const fillLevel = t.drops && t.drops.length > 0 ? t.drops.length / t.capacity : 0;
        const liquidColor = t.drops && t.drops.length > 0 ? t.drops[t.drops.length - 1].color : t.color;

        drawRealisticTestTube(ctx, x, y, width, height, fillLevel, liquidColor, i === selectedTube);
    }

    // --- Realistic Test Tube Function ---
    function drawRealisticTestTube(ctx, x, y, width, height, fillLevel, liquidColor, isSelected) {
        const radius = width / 2;
        const glassThickness = Math.max(4, width * 0.08);
        const innerRadius = radius - glassThickness;
        const topEllipseHeight = radius * 0.45;
        const bottomY = y + height;

        // SHADOW ON TABLE
        ctx.save();
        const shadowY = bottomY + 10;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.ellipse(
            x + radius * 0.1,
            shadowY,
            radius * 1.25,
            radius * 0.55,
            0, 0, Math.PI * 2
        );
        const shadowGrad = ctx.createRadialGradient(
            x + radius * 0.1, shadowY, 0,
            x + radius * 0.1, shadowY, radius * 1.25
        );
        shadowGrad.addColorStop(0, "rgba(0,0,0,0.7)");
        shadowGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = shadowGrad;
        ctx.filter = 'blur(2.5px)';
        ctx.fill();
        ctx.filter = 'none';
        ctx.restore();

        // GLASS BODY
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = liquidColor;
        ctx.shadowBlur = isSelected ? 32 : 16;

        // Outer tube path
        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.lineTo(radius, height - radius);
        ctx.quadraticCurveTo(radius, height, 0, height);
        ctx.quadraticCurveTo(-radius, height, -radius, height - radius);
        ctx.lineTo(-radius, 0);
        ctx.ellipse(0, 0, radius, topEllipseHeight, 0, Math.PI, 0, true);
        ctx.closePath();

        // Glass gradient (side)
        const glassSideGrad = ctx.createLinearGradient(-radius, 0, radius, 0);
        glassSideGrad.addColorStop(0, "rgba(180, 190, 220, 0.04)");
        glassSideGrad.addColorStop(0.25, "rgba(255, 255, 255, 0.18)");
        glassSideGrad.addColorStop(0.5, "rgba(210, 220, 255, 0.05)");
        glassSideGrad.addColorStop(0.8, "rgba(10, 15, 35, 0.32)");
        glassSideGrad.addColorStop(1, "rgba(0, 0, 0, 0.6)");

        ctx.fillStyle = glassSideGrad;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();

        // INNER CAVITY CLIP (for liquid + inside shading)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(innerRadius, glassThickness * 0.6);
        ctx.lineTo(innerRadius, height - innerRadius * 0.85);
        ctx.quadraticCurveTo(innerRadius, height - glassThickness * 0.8, 0, height - glassThickness * 0.3);
        ctx.quadraticCurveTo(-innerRadius, height - glassThickness * 0.8, -innerRadius, height - innerRadius * 0.85);
        ctx.lineTo(-innerRadius, glassThickness * 0.6);
        ctx.ellipse(0, glassThickness * 0.6, innerRadius, topEllipseHeight * 0.72, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.clip();

        // LIQUID
        if (fillLevel > 0) {
            const usableHeight = height - glassThickness * 2.5;
            const liquidBottom = height - glassThickness * 0.9;
            const liquidTop = glassThickness * 0.6 + (1 - fillLevel) * usableHeight;

            // Body of liquid
            const liquidGrad = ctx.createLinearGradient(0, liquidTop, 0, liquidBottom);
            liquidGrad.addColorStop(0, lightenColor(liquidColor, 45));
            liquidGrad.addColorStop(0.3, liquidColor);
            liquidGrad.addColorStop(1, darkenColor(liquidColor, 35));

            ctx.beginPath();
            ctx.moveTo(-innerRadius, liquidTop);
            ctx.lineTo(-innerRadius, liquidBottom);
            ctx.quadraticCurveTo(-innerRadius, liquidBottom + 6, 0, liquidBottom + 2);
            ctx.quadraticCurveTo(innerRadius, liquidBottom + 6, innerRadius, liquidBottom);
            ctx.lineTo(innerRadius, liquidTop);
            // top ellipse of liquid
            const liquidEllipseH = topEllipseHeight * 0.63;
            ctx.ellipse(0, liquidTop, innerRadius, liquidEllipseH, 0, 0, Math.PI, true);
            ctx.closePath();
            ctx.fillStyle = liquidGrad;
            ctx.fill();

            // Internal vertical darkening near far wall (gives depth)
            const depthGrad = ctx.createLinearGradient(-innerRadius, 0, innerRadius, 0);
            depthGrad.addColorStop(0, "rgba(0,0,0,0.55)");
            depthGrad.addColorStop(0.45, "rgba(0,0,0,0.0)");
            depthGrad.addColorStop(1, "rgba(0,0,0,0.3)");
            ctx.globalAlpha = 0.5;
            ctx.fillStyle = depthGrad;
            ctx.fillRect(-innerRadius, liquidTop, innerRadius * 2, liquidBottom - liquidTop + 8);
            ctx.globalAlpha = 1;

            // Highlight on liquid surface
            ctx.beginPath();
            ctx.ellipse(0, liquidTop - 1, innerRadius * 0.7, liquidEllipseH * 0.55, 0, 0, Math.PI * 2);
            const surfaceGrad = ctx.createRadialGradient(0, liquidTop - 3, 0, 0, liquidTop - 3, innerRadius * 0.9);
            surfaceGrad.addColorStop(0, "rgba(255,255,255,0.5)");
            surfaceGrad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = surfaceGrad;
            ctx.fill();

            // --- Bubbles (copied from test.html) ---
            const bubbleAreaTop = liquidTop + (liquidBottom - liquidTop) * 0.2;
            const bubbleAreaBottom = liquidBottom - 15;
            drawBubble(ctx, -innerRadius * 0.4, bubbleAreaBottom, 4);
            drawBubble(ctx, innerRadius * 0.2, bubbleAreaBottom - 22, 5);
            drawBubble(ctx, -innerRadius * 0.1, bubbleAreaTop, 3);
            drawBubble(ctx, innerRadius * 0.5, bubbleAreaTop + 16, 2.5);
        }
            // --- Helper: drawBubble (from test.html) ---
            function drawBubble(ctx, x, y, r) {
                ctx.save();
                // outer subtle ring
                const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
                grad.addColorStop(0, "rgba(255,255,255,0.8)");
                grad.addColorStop(0.4, "rgba(255,255,255,0.3)");
                grad.addColorStop(1, "rgba(255,255,255,0.0)");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(x, y, r, 0, Math.PI * 2);
                ctx.fill();

                // bright tiny specular highlight
                ctx.beginPath();
                ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.35, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(255,255,255,0.9)";
                ctx.fill();
                ctx.restore();
            }
        ctx.restore(); // end inner cavity clip

        // INNER WALL RIM & GLASS HIGHLIGHTS
        // Inner rim line at top opening (dark edge)
        ctx.beginPath();
        ctx.ellipse(0, glassThickness * 0.6, innerRadius, topEllipseHeight * 0.72, 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(0,0,0,0.55)";
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Outer top rim bright edge
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, topEllipseHeight, 0, 0, Math.PI * 2);
        const rimGrad = ctx.createLinearGradient(-radius, 0, radius, 0);
        rimGrad.addColorStop(0, "rgba(255,255,255,0.1)");
        rimGrad.addColorStop(0.4, "rgba(255,255,255,0.8)");
        rimGrad.addColorStop(1, "rgba(160,160,190,0.1)");
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Long vertical highlight (nearest edge, light coming from top-left)
        ctx.beginPath();
        ctx.moveTo(-radius * 0.45, topEllipseHeight * 0.2);
        ctx.quadraticCurveTo(-radius * 0.65, height * 0.35, -radius * 0.3, height * 0.8);
        ctx.strokeStyle = "rgba(255,255,255,0.55)";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Softer secondary highlight
        ctx.beginPath();
        ctx.moveTo(-radius * 0.18, topEllipseHeight * 0.6);
        ctx.quadraticCurveTo(-radius * 0.2, height * 0.5, -radius * 0.05, height * 0.88);
        ctx.strokeStyle = "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Subtle dark line on far edge of glass
        ctx.beginPath();
        ctx.moveTo(radius * 0.65, topEllipseHeight * 0.3);
        ctx.quadraticCurveTo(radius * 0.9, height * 0.4, radius * 0.4, height * 0.85);
        ctx.strokeStyle = "rgba(0,0,0,0.5)";
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Ambient occlusion near bottom inside glass (dark band)
        const aoGrad = ctx.createLinearGradient(0, height - radius * 0.9, 0, height + radius * 0.2);
        aoGrad.addColorStop(0, "rgba(0,0,0,0.45)");
        aoGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aoGrad;
        ctx.fillRect(-innerRadius, height - radius * 0.9, innerRadius * 2, radius * 1.2);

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
