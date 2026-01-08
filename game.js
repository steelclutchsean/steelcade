// Super Mario Bros 8-Bit Clone
// Main Game Engine

// ============================================
// CONSTANTS & CONFIGURATION
// ============================================
const TILE_SIZE = 32;
const GRAVITY = 0.6;
const FRICTION = 0.85;
const MAX_SPEED = 5;
const RUN_SPEED = 8;
const JUMP_FORCE = -13;
const BOUNCE_FORCE = -8;

// Colors for 8-bit sprites
const COLORS = {
    sky: '#5c94fc',
    ground: '#c84c0c',
    groundDark: '#a83800',
    brick: '#d88000',
    brickDark: '#a85800',
    question: '#ffa500',
    questionDark: '#c87800',
    pipe: '#00a800',
    pipeDark: '#008000',
    pipeHighlight: '#88d800',
    mario: '#e52521',
    marioBrown: '#6b4423',
    marioSkin: '#ffa07a',
    goomba: '#d88000',
    goombaDark: '#6b4423',
    koopa: '#00a800',
    koopaDark: '#006800',
    coin: '#ffd700',
    cloud: '#ffffff',
    bush: '#00a800',
    hill: '#00a800',
    hillDark: '#006800',
    castle: '#888888',
    flag: '#00a800',
    flagPole: '#666666'
};

// ============================================
// KEY BINDINGS SYSTEM
// ============================================
const DEFAULT_KEYS = {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    jump: ['Space', 'KeyW', 'ArrowUp'],
    run: ['ShiftLeft', 'ShiftRight', 'KeyX'],
    crouch: ['ArrowDown', 'KeyS']
};

let keyBindings = JSON.parse(localStorage.getItem('marioKeyBindings')) || JSON.parse(JSON.stringify(DEFAULT_KEYS));

// Save key bindings
function saveKeyBindings() {
    localStorage.setItem('marioKeyBindings', JSON.stringify(keyBindings));
}

// ============================================
// GAME STATE
// ============================================
let canvas, ctx;
let gameStarted = false;
let gamePaused = false;
let gameOver = false;
let levelComplete = false;

let score = 0;
let coins = 0;
let lives = 3;
let time = 400;
let world = '1-1';

let cameraX = 0;
let levelWidth = 0;

// Input state
const keys = {};

// Game objects
let player;
let platforms = [];
let enemies = [];
let collectibles = [];
let decorations = [];
let particles = [];
let floatingTexts = [];

// Animation frame
let animationFrame = 0;
let lastTime = 0;

// ============================================
// SOUND SYSTEM (Web Audio API)
// ============================================
class SoundManager {
    constructor() {
        this.audioContext = null;
        this.enabled = true;
    }

    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('Web Audio API not supported');
            this.enabled = false;
        }
    }

    playTone(frequency, duration, type = 'square', volume = 0.1) {
        if (!this.enabled || !this.audioContext) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.type = type;
        oscillator.frequency.value = frequency;

        gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    jump() {
        this.playTone(400, 0.1);
        setTimeout(() => this.playTone(600, 0.1), 50);
    }

    coin() {
        this.playTone(988, 0.1);
        setTimeout(() => this.playTone(1319, 0.15), 100);
    }

    stomp() {
        this.playTone(200, 0.1);
    }

    powerup() {
        [523, 659, 784, 1047].forEach((freq, i) => {
            setTimeout(() => this.playTone(freq, 0.15), i * 100);
        });
    }

    die() {
        [400, 350, 300, 250, 200, 150].forEach((freq, i) => {
            setTimeout(() => this.playTone(freq, 0.2), i * 100);
        });
    }

    bump() {
        this.playTone(100, 0.1);
    }

    flagpole() {
        [262, 330, 392, 523, 659, 784].forEach((freq, i) => {
            setTimeout(() => this.playTone(freq, 0.2), i * 150);
        });
    }
}

const sound = new SoundManager();

// ============================================
// SPRITE DRAWING (8-bit pixel art)
// ============================================
class SpriteRenderer {
    static drawMario(ctx, x, y, width, height, direction, frame, isBig, isFire) {
        ctx.save();

        if (direction === -1) {
            ctx.translate(x + width, y);
            ctx.scale(-1, 1);
            x = 0;
            y = 0;
        }

        const baseColor = isFire ? '#ffffff' : COLORS.mario;
        const overallColor = isFire ? '#e52521' : COLORS.marioBrown;

        if (isBig) {
            // Big Mario (simplified)
            ctx.fillStyle = baseColor;
            ctx.fillRect(x + 8, y, 16, 12); // Hat
            ctx.fillStyle = COLORS.marioSkin;
            ctx.fillRect(x + 4, y + 12, 24, 12); // Face
            ctx.fillStyle = overallColor;
            ctx.fillRect(x + 8, y + 12, 8, 4); // Mustache
            ctx.fillStyle = baseColor;
            ctx.fillRect(x + 4, y + 24, 24, 20); // Body
            ctx.fillStyle = overallColor;
            ctx.fillRect(x + 8, y + 28, 16, 16); // Overalls

            // Legs animation
            if (frame % 2 === 0) {
                ctx.fillStyle = overallColor;
                ctx.fillRect(x + 4, y + 44, 10, 12);
                ctx.fillRect(x + 18, y + 44, 10, 12);
            } else {
                ctx.fillRect(x + 2, y + 44, 10, 12);
                ctx.fillRect(x + 20, y + 44, 10, 12);
            }
        } else {
            // Small Mario
            // Hat
            ctx.fillStyle = baseColor;
            ctx.fillRect(x + 6, y, 14, 8);
            ctx.fillRect(x + 4, y + 4, 20, 4);

            // Face
            ctx.fillStyle = COLORS.marioSkin;
            ctx.fillRect(x + 4, y + 8, 20, 10);

            // Mustache & features
            ctx.fillStyle = overallColor;
            ctx.fillRect(x + 8, y + 12, 10, 4);

            // Body/Overalls
            ctx.fillStyle = baseColor;
            ctx.fillRect(x + 4, y + 18, 20, 6);
            ctx.fillStyle = overallColor;
            ctx.fillRect(x + 6, y + 20, 16, 6);

            // Legs with animation
            ctx.fillStyle = overallColor;
            if (frame % 2 === 0) {
                ctx.fillRect(x + 4, y + 24, 8, 8);
                ctx.fillRect(x + 16, y + 24, 8, 8);
            } else {
                ctx.fillRect(x + 2, y + 24, 8, 8);
                ctx.fillRect(x + 18, y + 24, 8, 8);
            }
        }

        ctx.restore();
    }

    static drawGoomba(ctx, x, y, frame) {
        // Body
        ctx.fillStyle = COLORS.goomba;
        ctx.fillRect(x + 4, y + 8, 24, 16);

        // Head
        ctx.fillStyle = COLORS.goomba;
        ctx.beginPath();
        ctx.arc(x + 16, y + 10, 12, Math.PI, 0);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 6, y + 6, 6, 8);
        ctx.fillRect(x + 18, y + 6, 6, 8);

        // Pupils
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 10, y + 8, 3, 6);
        ctx.fillRect(x + 18, y + 8, 3, 6);

        // Feet with animation
        ctx.fillStyle = COLORS.goombaDark;
        if (frame % 2 === 0) {
            ctx.fillRect(x + 2, y + 24, 10, 8);
            ctx.fillRect(x + 20, y + 24, 10, 8);
        } else {
            ctx.fillRect(x + 4, y + 24, 10, 8);
            ctx.fillRect(x + 18, y + 24, 10, 8);
        }

        // Eyebrows (angry look)
        ctx.fillStyle = COLORS.goombaDark;
        ctx.fillRect(x + 6, y + 4, 8, 2);
        ctx.fillRect(x + 18, y + 4, 8, 2);
    }

    static drawKoopa(ctx, x, y, direction, frame) {
        ctx.save();

        if (direction === -1) {
            ctx.translate(x + 32, y);
            ctx.scale(-1, 1);
            x = 0;
            y = 0;
        }

        // Shell
        ctx.fillStyle = COLORS.koopa;
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 24, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Shell pattern
        ctx.fillStyle = COLORS.koopaDark;
        ctx.fillRect(x + 10, y + 18, 4, 12);
        ctx.fillRect(x + 18, y + 18, 4, 12);

        // Head
        ctx.fillStyle = '#90EE90';
        ctx.beginPath();
        ctx.arc(x + 24, y + 10, 8, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 22, y + 6, 6, 6);
        ctx.fillStyle = '#000000';
        ctx.fillRect(x + 24, y + 8, 3, 4);

        // Feet animation
        ctx.fillStyle = '#FFA500';
        if (frame % 2 === 0) {
            ctx.fillRect(x + 6, y + 28, 8, 6);
            ctx.fillRect(x + 18, y + 28, 8, 6);
        } else {
            ctx.fillRect(x + 4, y + 28, 8, 6);
            ctx.fillRect(x + 20, y + 28, 8, 6);
        }

        ctx.restore();
    }

    static drawShell(ctx, x, y, color = COLORS.koopa) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 16, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#006800';
        ctx.fillRect(x + 10, y + 10, 4, 12);
        ctx.fillRect(x + 18, y + 10, 4, 12);
    }

    static drawBrick(ctx, x, y) {
        ctx.fillStyle = COLORS.brick;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        ctx.fillStyle = COLORS.brickDark;
        ctx.fillRect(x, y, TILE_SIZE, 2);
        ctx.fillRect(x, y + 14, TILE_SIZE, 2);
        ctx.fillRect(x + 14, y, 2, 14);
        ctx.fillRect(x, y + 14, 2, 18);
        ctx.fillRect(x + 28, y + 14, 2, 18);
    }

    static drawQuestionBlock(ctx, x, y, frame, isEmpty = false) {
        ctx.fillStyle = isEmpty ? COLORS.brickDark : COLORS.question;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        ctx.fillStyle = '#000';
        ctx.fillRect(x, y, TILE_SIZE, 2);
        ctx.fillRect(x, y, 2, TILE_SIZE);
        ctx.fillRect(x + TILE_SIZE - 2, y, 2, TILE_SIZE);
        ctx.fillRect(x, y + TILE_SIZE - 2, TILE_SIZE, 2);

        if (!isEmpty) {
            // Question mark with bounce animation
            const bounce = Math.sin(frame * 0.2) * 2;
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 18px sans-serif';
            ctx.fillText('?', x + 10, y + 22 + bounce);
        }
    }

    static drawGround(ctx, x, y) {
        ctx.fillStyle = COLORS.ground;
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

        // Add texture
        ctx.fillStyle = COLORS.groundDark;
        for (let i = 0; i < 4; i++) {
            for (let j = 0; j < 4; j++) {
                if ((i + j) % 2 === 0) {
                    ctx.fillRect(x + i * 8 + 2, y + j * 8 + 2, 4, 4);
                }
            }
        }
    }

    static drawPipe(ctx, x, y, height, hasTop = true) {
        const segments = height / TILE_SIZE;

        // Pipe body
        ctx.fillStyle = COLORS.pipe;
        ctx.fillRect(x + 4, y + (hasTop ? TILE_SIZE : 0), TILE_SIZE - 8, height - (hasTop ? TILE_SIZE : 0));

        // Highlight
        ctx.fillStyle = COLORS.pipeHighlight;
        ctx.fillRect(x + 6, y + (hasTop ? TILE_SIZE : 0), 4, height - (hasTop ? TILE_SIZE : 0));

        // Dark side
        ctx.fillStyle = COLORS.pipeDark;
        ctx.fillRect(x + TILE_SIZE - 8, y + (hasTop ? TILE_SIZE : 0), 4, height - (hasTop ? TILE_SIZE : 0));

        if (hasTop) {
            // Pipe top
            ctx.fillStyle = COLORS.pipe;
            ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

            ctx.fillStyle = COLORS.pipeHighlight;
            ctx.fillRect(x + 2, y, 6, TILE_SIZE);

            ctx.fillStyle = COLORS.pipeDark;
            ctx.fillRect(x + TILE_SIZE - 6, y, 4, TILE_SIZE);

            // Top rim
            ctx.fillStyle = '#003800';
            ctx.fillRect(x, y, TILE_SIZE, 4);
        }
    }

    static drawCoin(ctx, x, y, frame) {
        const squeeze = Math.abs(Math.sin(frame * 0.15));
        const width = 8 + squeeze * 8;
        const offsetX = (16 - width) / 2;

        ctx.fillStyle = COLORS.coin;
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 16, width / 2, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#b8860b';
        ctx.beginPath();
        ctx.ellipse(x + 16, y + 16, width / 3, 8, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    static drawMushroom(ctx, x, y, type = 'super') {
        // Stem
        ctx.fillStyle = '#f5deb3';
        ctx.fillRect(x + 10, y + 16, 12, 16);

        // Cap
        ctx.fillStyle = type === 'super' ? '#ff0000' : '#00ff00';
        ctx.beginPath();
        ctx.arc(x + 16, y + 14, 14, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(x + 2, y + 14, 28, 4);

        // Spots
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + 10, y + 8, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + 22, y + 8, 4, 0, Math.PI * 2);
        ctx.fill();

        // Eyes
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 10, y + 18, 3, 4);
        ctx.fillRect(x + 19, y + 18, 3, 4);
    }

    static drawFireFlower(ctx, x, y, frame) {
        // Stem
        ctx.fillStyle = '#00a800';
        ctx.fillRect(x + 14, y + 20, 4, 12);

        // Petals (animated)
        const colors = ['#ff0000', '#ffa500', '#ffff00', '#ffffff'];
        const petalOffset = frame % 4;

        for (let i = 0; i < 4; i++) {
            const angle = (i * Math.PI / 2) + (frame * 0.1);
            const px = x + 16 + Math.cos(angle) * 8;
            const py = y + 12 + Math.sin(angle) * 8;
            ctx.fillStyle = colors[(i + petalOffset) % 4];
            ctx.beginPath();
            ctx.arc(px, py, 6, 0, Math.PI * 2);
            ctx.fill();
        }

        // Center
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x + 16, y + 12, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    static drawCloud(ctx, x, y, size = 1) {
        ctx.fillStyle = COLORS.cloud;
        const s = size * 20;
        ctx.beginPath();
        ctx.arc(x + s, y + s, s, 0, Math.PI * 2);
        ctx.arc(x + s * 2, y + s * 0.7, s * 1.2, 0, Math.PI * 2);
        ctx.arc(x + s * 3, y + s, s, 0, Math.PI * 2);
        ctx.fill();
    }

    static drawBush(ctx, x, y, size = 1) {
        ctx.fillStyle = COLORS.bush;
        const s = size * 15;
        ctx.beginPath();
        ctx.arc(x + s, y, s, 0, Math.PI * 2);
        ctx.arc(x + s * 2, y - s * 0.3, s * 1.2, 0, Math.PI * 2);
        ctx.arc(x + s * 3, y, s, 0, Math.PI * 2);
        ctx.fill();
    }

    static drawHill(ctx, x, y, size = 1) {
        const width = size * 120;
        const height = size * 60;

        ctx.fillStyle = COLORS.hill;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + width / 2, y - height, x + width, y);
        ctx.fill();

        // Spots
        ctx.fillStyle = COLORS.hillDark;
        ctx.beginPath();
        ctx.arc(x + width * 0.3, y - height * 0.3, 5 * size, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x + width * 0.6, y - height * 0.5, 4 * size, 0, Math.PI * 2);
        ctx.fill();
    }

    static drawCastle(ctx, x, y) {
        // Main body
        ctx.fillStyle = COLORS.castle;
        ctx.fillRect(x, y + 48, 96, 80);

        // Door
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 32, y + 96, 32, 32);

        // Towers
        ctx.fillStyle = COLORS.castle;
        ctx.fillRect(x - 8, y + 16, 32, 32);
        ctx.fillRect(x + 72, y + 16, 32, 32);
        ctx.fillRect(x + 32, y, 32, 48);

        // Battlements
        ctx.fillStyle = '#666666';
        for (let i = 0; i < 3; i++) {
            ctx.fillRect(x - 8 + i * 12, y + 8, 8, 16);
            ctx.fillRect(x + 72 + i * 12, y + 8, 8, 16);
        }
        for (let i = 0; i < 2; i++) {
            ctx.fillRect(x + 32 + i * 16, y - 8, 12, 16);
        }

        // Windows
        ctx.fillStyle = '#000';
        ctx.fillRect(x + 8, y + 56, 16, 16);
        ctx.fillRect(x + 72, y + 56, 16, 16);
        ctx.fillRect(x + 40, y + 16, 16, 16);
    }

    static drawFlagPole(ctx, x, y, flagY = 0) {
        // Pole
        ctx.fillStyle = COLORS.flagPole;
        ctx.fillRect(x + 14, y, 4, 160);

        // Ball on top
        ctx.fillStyle = '#00a800';
        ctx.beginPath();
        ctx.arc(x + 16, y, 8, 0, Math.PI * 2);
        ctx.fill();

        // Flag
        ctx.fillStyle = COLORS.flag;
        ctx.beginPath();
        ctx.moveTo(x + 18, y + flagY);
        ctx.lineTo(x + 50, y + flagY + 16);
        ctx.lineTo(x + 18, y + flagY + 32);
        ctx.closePath();
        ctx.fill();
    }
}

// ============================================
// GAME CLASSES
// ============================================

class Entity {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.vx = 0;
        this.vy = 0;
        this.active = true;
    }

    getBounds() {
        return {
            left: this.x,
            right: this.x + this.width,
            top: this.y,
            bottom: this.y + this.height
        };
    }

    collidesWith(other) {
        const a = this.getBounds();
        const b = other.getBounds();
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }
}

class Player extends Entity {
    constructor(x, y) {
        super(x, y, 24, 32);
        this.direction = 1;
        this.grounded = false;
        this.jumping = false;
        this.running = false;
        this.crouching = false;
        this.frame = 0;
        this.frameTimer = 0;
        this.isBig = false;
        this.hasFire = false;
        this.invincible = false;
        this.invincibleTimer = 0;
        this.dead = false;
        this.deathTimer = 0;
        this.finishedLevel = false;
    }

    update() {
        if (this.dead) {
            this.deathTimer++;
            if (this.deathTimer < 30) {
                this.vy = -8;
            } else {
                this.vy += GRAVITY;
            }
            this.y += this.vy;
            return;
        }

        if (this.finishedLevel) {
            // Slide down flagpole animation
            this.vy = 3;
            this.y += this.vy;
            return;
        }

        // Handle input
        const maxSpeed = this.running ? RUN_SPEED : MAX_SPEED;

        if (isKeyPressed('left')) {
            this.vx -= 0.5;
            this.direction = -1;
        }
        if (isKeyPressed('right')) {
            this.vx += 0.5;
            this.direction = 1;
        }

        this.running = isKeyPressed('run');
        this.crouching = isKeyPressed('crouch') && this.grounded;

        // Apply friction
        if (!isKeyPressed('left') && !isKeyPressed('right')) {
            this.vx *= FRICTION;
        }

        // Clamp speed
        this.vx = Math.max(-maxSpeed, Math.min(maxSpeed, this.vx));

        // Jumping
        if (isKeyPressed('jump') && this.grounded && !this.jumping) {
            this.vy = JUMP_FORCE;
            this.grounded = false;
            this.jumping = true;
            sound.jump();
        }

        // Variable jump height
        if (!isKeyPressed('jump') && this.vy < -4) {
            this.vy = -4;
        }

        if (!isKeyPressed('jump')) {
            this.jumping = false;
        }

        // Apply gravity
        this.vy += GRAVITY;
        this.vy = Math.min(this.vy, 15);

        // Update position
        this.x += this.vx;
        this.y += this.vy;

        // Keep player in bounds
        if (this.x < 0) this.x = 0;
        if (this.x > levelWidth - this.width) this.x = levelWidth - this.width;

        // Check for death by falling
        if (this.y > canvas.height + 50) {
            this.die();
        }

        // Update animation
        this.frameTimer++;
        if (this.frameTimer > 8) {
            this.frame++;
            this.frameTimer = 0;
        }

        // Update invincibility
        if (this.invincible) {
            this.invincibleTimer--;
            if (this.invincibleTimer <= 0) {
                this.invincible = false;
            }
        }
    }

    draw(ctx) {
        if (this.invincible && Math.floor(this.invincibleTimer / 4) % 2 === 0) {
            return; // Blinking effect
        }

        const drawY = this.isBig ? this.y - 24 : this.y;
        SpriteRenderer.drawMario(
            ctx,
            this.x - cameraX,
            drawY,
            this.width,
            this.isBig ? this.height + 24 : this.height,
            this.direction,
            this.grounded && Math.abs(this.vx) > 0.5 ? this.frame : 0,
            this.isBig,
            this.hasFire
        );
    }

    die() {
        if (this.invincible || this.dead) return;

        if (this.isBig) {
            this.isBig = false;
            this.hasFire = false;
            this.invincible = true;
            this.invincibleTimer = 120;
            this.height = 32;
            sound.bump();
            return;
        }

        this.dead = true;
        this.vy = 0;
        sound.die();
        lives--;

        setTimeout(() => {
            if (lives > 0) {
                resetLevel();
            } else {
                showGameOver();
            }
        }, 2000);
    }

    powerUp(type) {
        if (type === 'mushroom') {
            if (!this.isBig) {
                this.isBig = true;
                this.height = 56;
                sound.powerup();
                addScore(1000);
            }
        } else if (type === 'fire') {
            this.isBig = true;
            this.hasFire = true;
            this.height = 56;
            sound.powerup();
            addScore(1000);
        }
    }

    bounce() {
        this.vy = BOUNCE_FORCE;
    }
}

class Platform extends Entity {
    constructor(x, y, width, height, type = 'ground') {
        super(x, y, width, height);
        this.type = type;
        this.isEmpty = false;
        this.bumpOffset = 0;
        this.contents = null; // 'coin', 'mushroom', 'fire'
    }

    draw(ctx) {
        const drawX = this.x - cameraX;
        const drawY = this.y + this.bumpOffset;

        if (this.type === 'ground') {
            for (let i = 0; i < this.width / TILE_SIZE; i++) {
                for (let j = 0; j < this.height / TILE_SIZE; j++) {
                    SpriteRenderer.drawGround(ctx, drawX + i * TILE_SIZE, drawY + j * TILE_SIZE);
                }
            }
        } else if (this.type === 'brick') {
            for (let i = 0; i < this.width / TILE_SIZE; i++) {
                SpriteRenderer.drawBrick(ctx, drawX + i * TILE_SIZE, drawY);
            }
        } else if (this.type === 'question') {
            SpriteRenderer.drawQuestionBlock(ctx, drawX, drawY, animationFrame, this.isEmpty);
        } else if (this.type === 'pipe') {
            SpriteRenderer.drawPipe(ctx, drawX, drawY, this.height);
        } else if (this.type === 'invisible') {
            // Don't draw invisible blocks until hit
            if (this.isEmpty) {
                SpriteRenderer.drawBrick(ctx, drawX, drawY);
            }
        }

        // Update bump animation
        if (this.bumpOffset < 0) {
            this.bumpOffset += 2;
        }
    }

    bump(player) {
        if (this.type === 'question' && !this.isEmpty) {
            this.bumpOffset = -8;
            this.isEmpty = true;
            sound.coin();

            if (this.contents === 'coin') {
                addCoin();
                spawnCoinEffect(this.x + 8, this.y - 32);
            } else if (this.contents === 'mushroom') {
                spawnPowerUp(this.x, this.y - TILE_SIZE, 'mushroom');
            } else if (this.contents === 'fire') {
                if (player.isBig) {
                    spawnPowerUp(this.x, this.y - TILE_SIZE, 'fire');
                } else {
                    spawnPowerUp(this.x, this.y - TILE_SIZE, 'mushroom');
                }
            } else {
                addCoin();
                spawnCoinEffect(this.x + 8, this.y - 32);
            }
        } else if (this.type === 'brick') {
            if (player.isBig) {
                // Break brick
                this.active = false;
                spawnBrickParticles(this.x, this.y);
                sound.bump();
                addScore(50);
            } else {
                this.bumpOffset = -4;
                sound.bump();
            }
        } else if (this.type === 'invisible' && !this.isEmpty) {
            this.isEmpty = true;
            this.bumpOffset = -8;
            if (this.contents === 'coin') {
                addCoin();
                spawnCoinEffect(this.x + 8, this.y - 32);
            } else if (this.contents) {
                spawnPowerUp(this.x, this.y - TILE_SIZE, this.contents);
            }
            sound.coin();
        }
    }
}

class Enemy extends Entity {
    constructor(x, y, type = 'goomba') {
        super(x, y, 32, 32);
        this.type = type;
        this.vx = -1.5;
        this.direction = -1;
        this.frame = 0;
        this.frameTimer = 0;
        this.isDead = false;
        this.deathTimer = 0;
        this.isShell = false;
        this.shellMoving = false;
    }

    update() {
        if (this.isDead) {
            this.deathTimer++;
            if (this.type === 'goomba') {
                // Flatten animation
                if (this.deathTimer > 30) {
                    this.active = false;
                }
            }
            return;
        }

        if (this.isShell && !this.shellMoving) {
            return; // Shell is stationary
        }

        // Move
        this.x += this.vx;
        this.vy += GRAVITY * 0.5;
        this.y += this.vy;

        // Animation
        this.frameTimer++;
        if (this.frameTimer > 10) {
            this.frame++;
            this.frameTimer = 0;
        }

        // Check platform collisions
        for (const platform of platforms) {
            if (!platform.active) continue;
            if (this.collidesWith(platform)) {
                const bounds = this.getBounds();
                const pBounds = platform.getBounds();

                // Landing on top
                if (this.vy > 0 && bounds.bottom > pBounds.top && bounds.bottom < pBounds.top + 20) {
                    this.y = pBounds.top - this.height;
                    this.vy = 0;
                }
                // Side collision
                else if (bounds.right > pBounds.left && bounds.left < pBounds.right) {
                    this.vx *= -1;
                    this.direction *= -1;
                }
            }
        }

        // Reverse at edges (simple behavior)
        if (this.x < 0 || this.x > levelWidth - this.width) {
            this.vx *= -1;
            this.direction *= -1;
        }

        // Remove if fallen
        if (this.y > canvas.height + 50) {
            this.active = false;
        }
    }

    draw(ctx) {
        const drawX = this.x - cameraX;

        if (this.type === 'goomba') {
            if (this.isDead) {
                // Squished goomba
                ctx.save();
                ctx.scale(1, 0.3);
                SpriteRenderer.drawGoomba(ctx, drawX, this.y * 3.3 + 22, this.frame);
                ctx.restore();
            } else {
                SpriteRenderer.drawGoomba(ctx, drawX, this.y, this.frame);
            }
        } else if (this.type === 'koopa') {
            if (this.isShell) {
                SpriteRenderer.drawShell(ctx, drawX, this.y);
            } else {
                SpriteRenderer.drawKoopa(ctx, drawX, this.y, this.direction, this.frame);
            }
        }
    }

    stomp(player) {
        if (this.type === 'goomba') {
            this.isDead = true;
            sound.stomp();
            addScore(100);
            player.bounce();
        } else if (this.type === 'koopa') {
            if (!this.isShell) {
                this.isShell = true;
                this.shellMoving = false;
                this.height = 24;
                sound.stomp();
                addScore(100);
                player.bounce();
            } else if (!this.shellMoving) {
                this.shellMoving = true;
                this.vx = player.x < this.x ? 8 : -8;
                sound.stomp();
            } else {
                this.shellMoving = false;
                this.vx = 0;
                sound.stomp();
            }
        }
    }

    kickShell(direction) {
        if (this.isShell) {
            this.shellMoving = true;
            this.vx = direction * 8;
            sound.stomp();
        }
    }
}

class Collectible extends Entity {
    constructor(x, y, type = 'coin') {
        super(x, y, 24, 32);
        this.type = type;
        this.frame = 0;
        this.emerging = true;
        this.emergeY = y;
        this.targetY = y - TILE_SIZE;
        this.collected = false;
    }

    update() {
        if (this.collected) {
            this.active = false;
            return;
        }

        if (this.emerging) {
            this.y -= 2;
            if (this.y <= this.targetY) {
                this.y = this.targetY;
                this.emerging = false;
            }
            return;
        }

        if (this.type === 'mushroom' || this.type === 'fire') {
            // Move and apply physics
            if (this.type === 'mushroom') {
                this.vx = this.vx || 2;
            }

            this.x += this.vx;
            this.vy += GRAVITY * 0.5;
            this.y += this.vy;

            // Platform collisions
            for (const platform of platforms) {
                if (!platform.active) continue;
                if (this.collidesWith(platform)) {
                    const bounds = this.getBounds();
                    const pBounds = platform.getBounds();

                    if (this.vy > 0 && bounds.bottom > pBounds.top) {
                        this.y = pBounds.top - this.height;
                        this.vy = 0;
                    }
                    if (this.vx > 0 && bounds.right > pBounds.left && bounds.left < pBounds.left) {
                        this.vx *= -1;
                    }
                    if (this.vx < 0 && bounds.left < pBounds.right && bounds.right > pBounds.right) {
                        this.vx *= -1;
                    }
                }
            }

            if (this.y > canvas.height) {
                this.active = false;
            }
        }

        this.frame++;
    }

    draw(ctx) {
        const drawX = this.x - cameraX;

        if (this.type === 'coin') {
            SpriteRenderer.drawCoin(ctx, drawX, this.y, this.frame);
        } else if (this.type === 'mushroom') {
            SpriteRenderer.drawMushroom(ctx, drawX, this.y, 'super');
        } else if (this.type === 'fire') {
            SpriteRenderer.drawFireFlower(ctx, drawX, this.y, this.frame);
        }
    }

    collect(player) {
        if (this.collected || this.emerging) return;

        this.collected = true;

        if (this.type === 'coin') {
            addCoin();
            sound.coin();
        } else if (this.type === 'mushroom') {
            player.powerUp('mushroom');
        } else if (this.type === 'fire') {
            player.powerUp('fire');
        }
    }
}

class Particle {
    constructor(x, y, vx, vy, color, size = 4, lifetime = 30) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.size = size;
        this.lifetime = lifetime;
        this.active = true;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.3;
        this.lifetime--;
        if (this.lifetime <= 0) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - cameraX, this.y, this.size, this.size);
    }
}

class FloatingText {
    constructor(x, y, text, color = '#ffffff') {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.lifetime = 60;
        this.active = true;
    }

    update() {
        this.y -= 1;
        this.lifetime--;
        if (this.lifetime <= 0) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.font = '12px "Press Start 2P", monospace';
        ctx.fillText(this.text, this.x - cameraX, this.y);
    }
}

class Decoration {
    constructor(x, y, type, size = 1) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.size = size;
    }

    draw(ctx) {
        const drawX = this.x - cameraX;

        if (this.type === 'cloud') {
            SpriteRenderer.drawCloud(ctx, drawX, this.y, this.size);
        } else if (this.type === 'bush') {
            SpriteRenderer.drawBush(ctx, drawX, this.y, this.size);
        } else if (this.type === 'hill') {
            SpriteRenderer.drawHill(ctx, drawX, this.y, this.size);
        } else if (this.type === 'castle') {
            SpriteRenderer.drawCastle(ctx, drawX, this.y);
        } else if (this.type === 'flagpole') {
            const flagY = levelComplete ? Math.min(128, (animationFrame - this.flagStartFrame) * 2) : 8;
            SpriteRenderer.drawFlagPole(ctx, drawX, this.y, flagY);
        }
    }
}

// ============================================
// LEVEL GENERATION
// ============================================

function createLevel() {
    platforms = [];
    enemies = [];
    collectibles = [];
    decorations = [];
    particles = [];
    floatingTexts = [];

    levelWidth = 6800;
    const groundY = canvas.height - TILE_SIZE * 2;

    // Ground sections
    const groundSections = [
        { start: 0, end: 2240 },
        { start: 2368, end: 2432 },
        { start: 2560, end: 4608 },
        { start: 4736, end: 6800 }
    ];

    for (const section of groundSections) {
        platforms.push(new Platform(section.start, groundY, section.end - section.start, TILE_SIZE * 2, 'ground'));
    }

    // Decorations - Hills
    decorations.push(new Decoration(0, groundY, 'hill', 1.5));
    decorations.push(new Decoration(800, groundY, 'hill', 1));
    decorations.push(new Decoration(1600, groundY, 'hill', 1.2));
    decorations.push(new Decoration(2800, groundY, 'hill', 1));
    decorations.push(new Decoration(4000, groundY, 'hill', 1.5));

    // Decorations - Clouds
    decorations.push(new Decoration(200, 80, 'cloud', 1));
    decorations.push(new Decoration(600, 60, 'cloud', 1.5));
    decorations.push(new Decoration(1200, 100, 'cloud', 1.2));
    decorations.push(new Decoration(1800, 50, 'cloud', 1));
    decorations.push(new Decoration(2400, 80, 'cloud', 1.3));
    decorations.push(new Decoration(3200, 60, 'cloud', 1));
    decorations.push(new Decoration(4200, 90, 'cloud', 1.5));
    decorations.push(new Decoration(5000, 70, 'cloud', 1.2));

    // Decorations - Bushes
    decorations.push(new Decoration(300, groundY, 'bush', 1));
    decorations.push(new Decoration(1100, groundY, 'bush', 1.5));
    decorations.push(new Decoration(2000, groundY, 'bush', 1));
    decorations.push(new Decoration(3500, groundY, 'bush', 1.2));

    // Question blocks with coins
    const questionBlocks = [
        { x: 512, y: groundY - 128, contents: 'coin' },
        { x: 640, y: groundY - 128, contents: 'mushroom' },
        { x: 672, y: groundY - 128, contents: 'coin' },
        { x: 704, y: groundY - 128, contents: 'coin' },
        { x: 672, y: groundY - 256, contents: 'mushroom' },
        { x: 1248, y: groundY - 128, contents: 'coin' },
        { x: 1504, y: groundY - 128, contents: 'fire' },
        { x: 1792, y: groundY - 256, contents: 'coin' },
        { x: 2880, y: groundY - 128, contents: 'mushroom' },
        { x: 3392, y: groundY - 128, contents: 'coin' },
        { x: 3456, y: groundY - 256, contents: 'coin' },
        { x: 4160, y: groundY - 128, contents: 'fire' },
    ];

    for (const qb of questionBlocks) {
        const block = new Platform(qb.x, qb.y, TILE_SIZE, TILE_SIZE, 'question');
        block.contents = qb.contents;
        platforms.push(block);
    }

    // Brick platforms
    const brickRows = [
        { x: 608, y: groundY - 128, count: 1 },
        { x: 736, y: groundY - 128, count: 1 },
        { x: 1216, y: groundY - 128, count: 1 },
        { x: 1280, y: groundY - 128, count: 5 },
        { x: 1472, y: groundY - 128, count: 1 },
        { x: 1536, y: groundY - 128, count: 2 },
        { x: 1600, y: groundY - 256, count: 8 },
        { x: 1920, y: groundY - 256, count: 3 },
        { x: 2048, y: groundY - 256, count: 1 },
        { x: 2080, y: groundY - 128, count: 2 },
        { x: 2624, y: groundY - 128, count: 3 },
        { x: 2816, y: groundY - 128, count: 1 },
        { x: 2944, y: groundY - 128, count: 2 },
        { x: 3008, y: groundY - 256, count: 6 },
        { x: 3200, y: groundY - 128, count: 1 },
        { x: 3328, y: groundY - 128, count: 2 },
        { x: 3520, y: groundY - 128, count: 1 },
    ];

    for (const row of brickRows) {
        for (let i = 0; i < row.count; i++) {
            platforms.push(new Platform(row.x + i * TILE_SIZE, row.y, TILE_SIZE, TILE_SIZE, 'brick'));
        }
    }

    // Pipes
    const pipes = [
        { x: 896, y: groundY - 64, height: 64 },
        { x: 1152, y: groundY - 96, height: 96 },
        { x: 1344, y: groundY - 128, height: 128 },
        { x: 1856, y: groundY - 128, height: 128 },
        { x: 2752, y: groundY - 64, height: 64 },
        { x: 4480, y: groundY - 64, height: 64 },
        { x: 5120, y: groundY - 96, height: 96 },
    ];

    for (const pipe of pipes) {
        platforms.push(new Platform(pipe.x, pipe.y, TILE_SIZE, pipe.height, 'pipe'));
    }

    // Stairs
    function createStairs(startX, startY, height, direction = 1) {
        for (let i = 0; i < height; i++) {
            const x = direction === 1 ? startX + i * TILE_SIZE : startX - i * TILE_SIZE;
            platforms.push(new Platform(x, startY - i * TILE_SIZE, TILE_SIZE, TILE_SIZE * (i + 1), 'ground'));
        }
    }

    createStairs(4288, groundY, 4, 1);
    createStairs(4544, groundY, 4, -1);
    createStairs(4704, groundY, 4, 1);
    createStairs(5056, groundY, 5, -1);
    createStairs(5280, groundY, 8, 1);

    // Floating coins
    const coinPositions = [
        { x: 768, y: groundY - 200 },
        { x: 1008, y: groundY - 160 },
        { x: 1040, y: groundY - 160 },
        { x: 1072, y: groundY - 160 },
        { x: 2176, y: groundY - 128 },
        { x: 2208, y: groundY - 128 },
        { x: 2592, y: groundY - 128 },
        { x: 3648, y: groundY - 160 },
        { x: 3680, y: groundY - 160 },
        { x: 3712, y: groundY - 160 },
    ];

    for (const pos of coinPositions) {
        const coin = new Collectible(pos.x, pos.y, 'coin');
        coin.emerging = false;
        collectibles.push(coin);
    }

    // Enemies
    const enemyPositions = [
        { x: 704, y: groundY - 32, type: 'goomba' },
        { x: 1280, y: groundY - 32, type: 'goomba' },
        { x: 1600, y: groundY - 32, type: 'goomba' },
        { x: 1664, y: groundY - 32, type: 'goomba' },
        { x: 2016, y: groundY - 32, type: 'koopa' },
        { x: 2624, y: groundY - 32, type: 'goomba' },
        { x: 2688, y: groundY - 32, type: 'goomba' },
        { x: 3072, y: groundY - 288, type: 'goomba' },
        { x: 3136, y: groundY - 288, type: 'goomba' },
        { x: 3392, y: groundY - 32, type: 'koopa' },
        { x: 3840, y: groundY - 32, type: 'goomba' },
        { x: 3904, y: groundY - 32, type: 'goomba' },
        { x: 4224, y: groundY - 32, type: 'goomba' },
        { x: 4928, y: groundY - 32, type: 'goomba' },
        { x: 4992, y: groundY - 32, type: 'goomba' },
    ];

    for (const pos of enemyPositions) {
        enemies.push(new Enemy(pos.x, pos.y, pos.type));
    }

    // Castle and flagpole
    const flagpole = new Decoration(6304, groundY - 160, 'flagpole');
    flagpole.flagStartFrame = 0;
    decorations.push(flagpole);
    decorations.push(new Decoration(6432, groundY - 128, 'castle'));

    // Create invisible wall at flagpole for level complete trigger
    const flagTrigger = new Platform(6304, groundY - 160, 32, 160, 'invisible');
    flagTrigger.isFlagPole = true;
    platforms.push(flagTrigger);
}

// ============================================
// HELPER FUNCTIONS
// ============================================

function isKeyPressed(action) {
    const bindings = keyBindings[action] || [];
    return bindings.some(key => keys[key]);
}

function addScore(points) {
    score += points;
    updateUI();
}

function addCoin() {
    coins++;
    addScore(200);
    if (coins >= 100) {
        coins = 0;
        lives++;
    }
    updateUI();
}

function updateUI() {
    document.getElementById('score').textContent = score.toString().padStart(6, '0');
    document.getElementById('coins-display').textContent = `×${coins.toString().padStart(2, '0')}`;
    document.getElementById('lives').textContent = lives;
    document.getElementById('time').textContent = time;
}

function spawnCoinEffect(x, y) {
    floatingTexts.push(new FloatingText(x, y, '+200', '#ffd700'));

    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        particles.push(new Particle(
            x + 8,
            y + 16,
            Math.cos(angle) * 3,
            Math.sin(angle) * 3 - 2,
            COLORS.coin,
            4,
            20
        ));
    }
}

function spawnBrickParticles(x, y) {
    for (let i = 0; i < 4; i++) {
        const vx = (i % 2 === 0 ? -1 : 1) * (2 + Math.random() * 2);
        const vy = -5 - Math.random() * 3;
        particles.push(new Particle(
            x + (i % 2) * 16,
            y + Math.floor(i / 2) * 16,
            vx, vy,
            COLORS.brick,
            8,
            60
        ));
    }
}

function spawnPowerUp(x, y, type) {
    const powerup = new Collectible(x, y + TILE_SIZE, type);
    collectibles.push(powerup);
}

function showGameOver() {
    gameOver = true;
    document.getElementById('game-over-screen').classList.remove('hidden');
    document.getElementById('final-score').textContent = score;
}

function resetLevel() {
    player = new Player(64, canvas.height - TILE_SIZE * 3);
    cameraX = 0;
    time = 400;
    levelComplete = false;
    createLevel();
    updateUI();
}

function startGame() {
    gameStarted = true;
    gameOver = false;
    levelComplete = false;
    score = 0;
    coins = 0;
    lives = 3;
    time = 400;

    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-over-screen').classList.add('hidden');
    document.getElementById('level-complete-screen').classList.add('hidden');

    sound.init();
    resetLevel();
    updateUI();
    requestAnimationFrame(gameLoop);
}

function triggerLevelComplete() {
    if (levelComplete) return;

    levelComplete = true;
    player.finishedLevel = true;
    sound.flagpole();

    // Find flagpole decoration and set start frame
    for (const dec of decorations) {
        if (dec.type === 'flagpole') {
            dec.flagStartFrame = animationFrame;
        }
    }

    // Calculate time bonus
    const timeBonus = time * 50;

    setTimeout(() => {
        addScore(timeBonus);
        document.getElementById('level-complete-screen').classList.remove('hidden');
        document.getElementById('time-bonus').textContent = timeBonus;
    }, 2000);
}

// ============================================
// GAME LOOP
// ============================================

function gameLoop(timestamp) {
    if (!gameStarted || gamePaused) {
        requestAnimationFrame(gameLoop);
        return;
    }

    // Delta time
    const deltaTime = timestamp - lastTime;
    lastTime = timestamp;

    animationFrame++;

    // Time countdown
    if (animationFrame % 30 === 0 && !levelComplete && !player.dead) {
        time--;
        if (time <= 0) {
            player.die();
        }
        updateUI();
    }

    // Update player
    player.update();

    // Camera follow
    const targetCameraX = player.x - canvas.width / 3;
    cameraX = Math.max(0, Math.min(targetCameraX, levelWidth - canvas.width));

    // Update enemies
    for (const enemy of enemies) {
        if (enemy.active) {
            enemy.update();
        }
    }

    // Update collectibles
    for (const collectible of collectibles) {
        if (collectible.active) {
            collectible.update();
        }
    }

    // Update particles
    for (const particle of particles) {
        if (particle.active) {
            particle.update();
        }
    }

    // Update floating texts
    for (const text of floatingTexts) {
        if (text.active) {
            text.update();
        }
    }

    // Clean up inactive objects
    enemies = enemies.filter(e => e.active);
    collectibles = collectibles.filter(c => c.active);
    particles = particles.filter(p => p.active);
    floatingTexts = floatingTexts.filter(t => t.active);
    platforms = platforms.filter(p => p.active);

    // Collision detection
    if (!player.dead && !levelComplete) {
        // Platform collisions
        player.grounded = false;
        for (const platform of platforms) {
            if (!platform.active) continue;

            // Check for flagpole trigger
            if (platform.isFlagPole && player.collidesWith(platform)) {
                triggerLevelComplete();
                continue;
            }

            if (player.collidesWith(platform)) {
                const pBounds = player.getBounds();
                const platBounds = platform.getBounds();

                // Calculate overlap on each side
                const overlapLeft = pBounds.right - platBounds.left;
                const overlapRight = platBounds.right - pBounds.left;
                const overlapTop = pBounds.bottom - platBounds.top;
                const overlapBottom = platBounds.bottom - pBounds.top;

                // Find minimum overlap
                const minOverlapX = Math.min(overlapLeft, overlapRight);
                const minOverlapY = Math.min(overlapTop, overlapBottom);

                if (minOverlapY < minOverlapX) {
                    // Vertical collision
                    if (overlapTop < overlapBottom && player.vy > 0) {
                        // Landing on top
                        player.y = platBounds.top - player.height;
                        player.vy = 0;
                        player.grounded = true;
                    } else if (overlapBottom < overlapTop && player.vy < 0) {
                        // Hitting from below
                        player.y = platBounds.bottom;
                        player.vy = 0;
                        platform.bump(player);
                    }
                } else {
                    // Horizontal collision
                    if (platform.type === 'pipe' || platform.type === 'ground') {
                        if (overlapLeft < overlapRight) {
                            player.x = platBounds.left - player.width;
                        } else {
                            player.x = platBounds.right;
                        }
                        player.vx = 0;
                    }
                }
            }
        }

        // Enemy collisions
        for (const enemy of enemies) {
            if (!enemy.active || enemy.isDead) continue;

            if (player.collidesWith(enemy)) {
                const pBounds = player.getBounds();
                const eBounds = enemy.getBounds();

                // Check if stomping (player above enemy and falling)
                if (player.vy > 0 && pBounds.bottom < eBounds.top + 16) {
                    enemy.stomp(player);
                } else if (!player.invincible) {
                    // Check shell
                    if (enemy.isShell && !enemy.shellMoving) {
                        enemy.kickShell(player.direction);
                    } else {
                        player.die();
                    }
                }
            }
        }

        // Collectible collisions
        for (const collectible of collectibles) {
            if (!collectible.active || collectible.collected) continue;

            if (player.collidesWith(collectible)) {
                collectible.collect(player);
            }
        }
    }

    // Draw
    draw();

    requestAnimationFrame(gameLoop);
}

function draw() {
    // Clear canvas
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw decorations (background)
    for (const decoration of decorations) {
        decoration.draw(ctx);
    }

    // Draw platforms
    for (const platform of platforms) {
        if (platform.active) {
            platform.draw(ctx);
        }
    }

    // Draw collectibles
    for (const collectible of collectibles) {
        if (collectible.active) {
            collectible.draw(ctx);
        }
    }

    // Draw enemies
    for (const enemy of enemies) {
        if (enemy.active) {
            enemy.draw(ctx);
        }
    }

    // Draw player
    player.draw(ctx);

    // Draw particles
    for (const particle of particles) {
        if (particle.active) {
            particle.draw(ctx);
        }
    }

    // Draw floating texts
    for (const text of floatingTexts) {
        if (text.active) {
            text.draw(ctx);
        }
    }
}

// ============================================
// KEY BINDINGS UI
// ============================================

function updateKeyBindingsUI() {
    document.querySelectorAll('.keybind-btn').forEach(btn => {
        const action = btn.dataset.action;
        if (keyBindings[action]) {
            const displayKeys = keyBindings[action].map(k => {
                return k.replace('Key', '').replace('Arrow', '').replace('ShiftLeft', 'Shift').replace('ShiftRight', 'Shift');
            });
            btn.textContent = displayKeys.join(' / ');
        }
    });
}

function setupKeyBindingsModal() {
    const modal = document.getElementById('settings-modal');
    const settingsBtn = document.getElementById('settings-btn');
    const closeBtn = document.getElementById('close-modal-btn');
    const resetBtn = document.getElementById('reset-keys-btn');

    settingsBtn.addEventListener('click', () => {
        modal.classList.add('active');
        gamePaused = true;
        updateKeyBindingsUI();
    });

    closeBtn.addEventListener('click', () => {
        modal.classList.remove('active');
        gamePaused = false;
    });

    resetBtn.addEventListener('click', () => {
        keyBindings = JSON.parse(JSON.stringify(DEFAULT_KEYS));
        saveKeyBindings();
        updateKeyBindingsUI();
    });

    // Handle key binding changes
    let listeningBtn = null;

    document.querySelectorAll('.keybind-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (listeningBtn) {
                listeningBtn.classList.remove('listening');
            }
            listeningBtn = btn;
            btn.classList.add('listening');
            btn.textContent = 'Press a key...';
        });
    });

    document.addEventListener('keydown', (e) => {
        if (listeningBtn) {
            e.preventDefault();
            const action = listeningBtn.dataset.action;

            // Add or replace key binding
            if (!keyBindings[action].includes(e.code)) {
                if (e.shiftKey && !e.code.includes('Shift')) {
                    // If shift is held, add both shift and the key
                    keyBindings[action] = [e.code];
                } else {
                    keyBindings[action] = [e.code];
                }
            }

            saveKeyBindings();
            updateKeyBindingsUI();
            listeningBtn.classList.remove('listening');
            listeningBtn = null;
        }
    });
}

// ============================================
// INPUT HANDLING
// ============================================

function setupInput() {
    document.addEventListener('keydown', (e) => {
        keys[e.code] = true;

        // Start game on space
        if (!gameStarted && e.code === 'Space') {
            startGame();
        }

        // Continue after level complete
        if (levelComplete && e.code === 'Space') {
            document.getElementById('level-complete-screen').classList.add('hidden');
            // In a full game, this would load the next level
            world = '1-2';
            document.getElementById('world').textContent = world;
            resetLevel();
        }

        // Prevent scrolling
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
            e.preventDefault();
        }
    });

    document.addEventListener('keyup', (e) => {
        keys[e.code] = false;
    });

    // Start screen click
    document.getElementById('start-screen').addEventListener('click', () => {
        if (!gameStarted) {
            startGame();
        }
    });

    // Play again button
    document.getElementById('play-again-btn').addEventListener('click', () => {
        startGame();
    });

    // Restart button
    document.getElementById('restart-btn').addEventListener('click', () => {
        if (gameStarted) {
            resetLevel();
        }
    });

    // Fullscreen button
    document.getElementById('fullscreen-btn').addEventListener('click', () => {
        const container = document.getElementById('game-container');
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else {
            container.requestFullscreen();
        }
    });
}

// ============================================
// INITIALIZATION
// ============================================

function init() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');

    // Disable image smoothing for pixelated look
    ctx.imageSmoothingEnabled = false;

    setupInput();
    setupKeyBindingsModal();
    updateKeyBindingsUI();

    // Draw initial screen
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// Start when DOM is loaded
document.addEventListener('DOMContentLoaded', init);
