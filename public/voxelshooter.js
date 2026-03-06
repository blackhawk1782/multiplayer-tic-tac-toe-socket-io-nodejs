import * as THREE from 'https://esm.sh/three@0.160.0';

// Game State
const gameState = {
    socket: null,
    scene: null,
    camera: null,
    renderer: null,
    players: new Map(),
    bullets: [],
    myPlayer: null,
    isGameRunning: false,
    keys: {},
    mouse: { x: 0, y: 0 },
    health: 100,
    maxHealth: 100,
    ammo: 30,
    maxAmmo: 30,
    totalAmmo: 90,
    kills: 0,
    lastShot: 0,
    shootCooldown: 150,
    velocity: new THREE.Vector3(),
    direction: new THREE.Vector3(),
    canJump: false,
    inverseMouse: false,
    yaw: 0,       // horizontal rotation
    pitch: 0      // vertical rotation
};

// Player Settings for adjusting other player appearance
const playerSettings = {
    heightOffset: 0,
    bodyScale: 1,
    rotationOffset: 0,
    enemyBodyColor: '#ff4444',
    enemyHeadColor: '#ff5555',
    useTerminatorSkin: true  // Enable Terminator skin for enemies
};

// Terminator materials
const terminatorMaterials = {
    skin: null,
    chrome: null,
    endoskeleton: null,
    eye: null,
    damagedSkin: null
};

// Initialize Terminator materials
function initTerminatorMaterials() {
    // optional environment map for reflections (uses public THREE server textures)
    let envMap = null;
    try {
        const loader = new THREE.CubeTextureLoader();
        envMap = loader
            .setPath('https://threejs.org/examples/textures/cube/SwedishRoyalCastle/')
            .load(['px.jpg','nx.jpg','py.jpg','ny.jpg','pz.jpg','nz.jpg']);
        envMap.encoding = THREE.sRGBEncoding;
    } catch (e) {
        console.warn('Env map load failed, continuing without it', e);
    }

    terminatorMaterials.skin = new THREE.MeshStandardMaterial({
        color: 0xffdbac,
        metalness: 0,
        roughness: 0.8
    });
    
    terminatorMaterials.chrome = new THREE.MeshStandardMaterial({
        color: 0x888888,
        metalness: 0.95,
        roughness: 0.1,
        envMap: envMap,
        envMapIntensity: 1
    });
    
    terminatorMaterials.endoskeleton = new THREE.MeshStandardMaterial({
        color: 0x444444,
        metalness: 0.9,
        roughness: 0.3,
        envMap: envMap,
        envMapIntensity: 0.5
    });
    
    terminatorMaterials.eye = new THREE.MeshStandardMaterial({
        color: 0xff0000,
        emissive: 0xff0000,
        emissiveIntensity: 2,
        metalness: 0.8,
        roughness: 0.2
    });
    
    terminatorMaterials.damagedSkin = new THREE.MeshStandardMaterial({
        color: 0xcc9988,
        metalness: 0.2,
        roughness: 0.9
    });
}

// Create Terminator character model
function createTerminatorCharacter() {
    const terminator = new THREE.Group();
    const parts = {};
    
    // Hips
    const hipGeometry = new THREE.CylinderGeometry(0.35, 0.4, 0.6, 32);
    parts.hips = new THREE.Mesh(hipGeometry, terminatorMaterials.skin);
    parts.hips.position.y = 2.2;
    parts.hips.castShadow = true;
    terminator.add(parts.hips);
    
    // Torso
    const torsoGeometry = new THREE.CylinderGeometry(0.55, 0.35, 1.4, 32);
    parts.torso = new THREE.Mesh(torsoGeometry, terminatorMaterials.skin);
    parts.torso.position.y = 0.8;
    parts.torso.castShadow = true;
    parts.hips.add(parts.torso);
    
    // Chest plate (visible metal)
    const chestGeometry = new THREE.CylinderGeometry(0.5, 0.45, 0.6, 32);
    parts.chest = new THREE.Mesh(chestGeometry, terminatorMaterials.chrome);
    parts.chest.position.y = 0.3;
    parts.chest.position.z = 0.05;
    parts.chest.scale.set(0.9, 1, 0.5);
    parts.torso.add(parts.chest);
    
    // Neck
    const neckGeometry = new THREE.CylinderGeometry(0.15, 0.18, 0.4, 32);
    parts.neck = new THREE.Mesh(neckGeometry, terminatorMaterials.chrome);
    parts.neck.position.y = 0.9;
    parts.torso.add(parts.neck);
    
    // Head group
    parts.headGroup = new THREE.Group();
    parts.headGroup.position.y = 1.1;
    parts.torso.add(parts.headGroup);
    
    // Skull
    const skullGeometry = new THREE.SphereGeometry(0.35, 32, 32);
    parts.skull = new THREE.Mesh(skullGeometry, terminatorMaterials.skin);
    parts.skull.castShadow = true;
    parts.headGroup.add(parts.skull);
    
    // Face/jaw
    const jawGeometry = new THREE.CylinderGeometry(0.25, 0.3, 0.3, 32);
    parts.jaw = new THREE.Mesh(jawGeometry, terminatorMaterials.skin);
    parts.jaw.position.y = -0.25;
    parts.headGroup.add(parts.jaw);
    
    // Eyes
    const eyeSocketGeometry = new THREE.SphereGeometry(0.12, 32, 32);
    
    parts.leftEye = new THREE.Mesh(eyeSocketGeometry, terminatorMaterials.eye);
    parts.leftEye.position.set(-0.12, 0.05, 0.28);
    parts.leftEye.scale.set(1, 0.8, 0.5);
    parts.headGroup.add(parts.leftEye);
    
    parts.rightEye = new THREE.Mesh(eyeSocketGeometry, terminatorMaterials.eye);
    parts.rightEye.position.set(0.12, 0.05, 0.28);
    parts.rightEye.scale.set(1, 0.8, 0.5);
    parts.headGroup.add(parts.rightEye);
    
    // Shoulders
    const shoulderGeometry = new THREE.SphereGeometry(0.35, 32, 32);
    
    parts.leftShoulder = new THREE.Mesh(shoulderGeometry, terminatorMaterials.skin);
    parts.leftShoulder.position.set(-0.65, 0.5, 0);
    parts.torso.add(parts.leftShoulder);
    
    parts.rightShoulder = new THREE.Mesh(shoulderGeometry, terminatorMaterials.skin);
    parts.rightShoulder.position.set(0.65, 0.5, 0);
    parts.torso.add(parts.rightShoulder);
    
    // Arms
    const armGeometry = new THREE.CylinderGeometry(0.18, 0.15, 1.2, 32);
    
    parts.leftArm = new THREE.Mesh(armGeometry, terminatorMaterials.skin);
    parts.leftArm.position.set(-0.7, -0.3, 0);
    parts.leftArm.castShadow = true;
    parts.torso.add(parts.leftArm);
    
    parts.rightArm = new THREE.Mesh(armGeometry, terminatorMaterials.skin);
    parts.rightArm.position.set(0.7, -0.3, 0);
    parts.rightArm.castShadow = true;
    parts.torso.add(parts.rightArm);
    
    // Elbows
    const elbowGeometry = new THREE.SphereGeometry(0.2, 32, 32);
    
    parts.leftElbow = new THREE.Mesh(elbowGeometry, terminatorMaterials.chrome);
    parts.leftElbow.position.y = -0.6;
    parts.leftArm.add(parts.leftElbow);
    
    parts.rightElbow = new THREE.Mesh(elbowGeometry, terminatorMaterials.chrome);
    parts.rightElbow.position.y = -0.6;
    parts.rightArm.add(parts.rightElbow);
    
    // Forearms
    const forearmGeometry = new THREE.CylinderGeometry(0.15, 0.12, 1.0, 32);
    
    parts.leftForearm = new THREE.Mesh(forearmGeometry, terminatorMaterials.skin);
    parts.leftForearm.position.y = -0.6;
    parts.leftElbow.add(parts.leftForearm);
    
    parts.rightForearm = new THREE.Mesh(forearmGeometry, terminatorMaterials.skin);
    parts.rightForearm.position.y = -0.6;
    parts.rightElbow.add(parts.rightForearm);
    
    // Hands
    const handGeometry = new THREE.BoxGeometry(0.25, 0.3, 0.15);
    
    parts.leftHand = new THREE.Mesh(handGeometry, terminatorMaterials.chrome);
    parts.leftHand.position.y = -0.6;
    parts.leftForearm.add(parts.leftHand);
    
    parts.rightHand = new THREE.Mesh(handGeometry, terminatorMaterials.chrome);
    parts.rightHand.position.y = -0.6;
    parts.rightForearm.add(parts.rightHand);
    
    // Thighs
    const thighGeometry = new THREE.CylinderGeometry(0.25, 0.2, 1.2, 32);
    
    parts.leftThigh = new THREE.Mesh(thighGeometry, terminatorMaterials.skin);
    parts.leftThigh.position.set(-0.25, -0.7, 0);
    parts.leftThigh.castShadow = true;
    parts.hips.add(parts.leftThigh);
    
    parts.rightThigh = new THREE.Mesh(thighGeometry, terminatorMaterials.skin);
    parts.rightThigh.position.set(0.25, -0.7, 0);
    parts.rightThigh.castShadow = true;
    parts.hips.add(parts.rightThigh);
    
    // Knees
    const kneeGeometry = new THREE.SphereGeometry(0.22, 32, 32);
    
    parts.leftKnee = new THREE.Mesh(kneeGeometry, terminatorMaterials.chrome);
    parts.leftKnee.position.y = -0.6;
    parts.leftThigh.add(parts.leftKnee);
    
    parts.rightKnee = new THREE.Mesh(kneeGeometry, terminatorMaterials.chrome);
    parts.rightKnee.position.y = -0.6;
    parts.rightThigh.add(parts.rightKnee);
    
    // Shins
    const shinGeometry = new THREE.CylinderGeometry(0.2, 0.15, 1.2, 32);
    
    parts.leftShin = new THREE.Mesh(shinGeometry, terminatorMaterials.skin);
    parts.leftShin.position.y = -0.7;
    parts.leftKnee.add(parts.leftShin);
    
    parts.rightShin = new THREE.Mesh(shinGeometry, terminatorMaterials.skin);
    parts.rightShin.position.y = -0.7;
    parts.rightKnee.add(parts.rightShin);
    
    // Feet
    const footGeometry = new THREE.BoxGeometry(0.3, 0.15, 0.5);
    
    parts.leftFoot = new THREE.Mesh(footGeometry, terminatorMaterials.chrome);
    parts.leftFoot.position.set(0, -0.7, 0.15);
    parts.leftShin.add(parts.leftFoot);
    
    parts.rightFoot = new THREE.Mesh(footGeometry, terminatorMaterials.chrome);
    parts.rightFoot.position.set(0, -0.7, 0.15);
    parts.rightShin.add(parts.rightFoot);
    
    // Gun (holding in right hand)
    const gunGeometry = new THREE.BoxGeometry(0.15, 0.15, 0.6);
    const gunMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x333333,
        metalness: 0.8,
        roughness: 0.3
    });
    const gun = new THREE.Mesh(gunGeometry, gunMaterial);
    gun.position.set(0, -0.2, 0.3);
    parts.rightHand.add(gun);
    
    return { mesh: terminator, parts: parts };
}

// Terminator animation functions
function animateTerminatorIdle(parts, time) {
    const breath = Math.sin(time * 2) * 0.02;
    parts.torso.position.y = 0.8 + breath;
    parts.torso.rotation.x = breath * 0.5;
    
    // Slight arm movement
    parts.leftArm.rotation.z = Math.sin(time * 1.5) * 0.05 + 0.1;
    parts.rightArm.rotation.z = -Math.sin(time * 1.5) * 0.05 - 0.1;
    
    // Head subtle movement
    parts.headGroup.rotation.y = Math.sin(time * 0.5) * 0.1;
    parts.headGroup.rotation.x = Math.sin(time * 1) * 0.02;
}

function animateTerminatorWalk(parts, time) {
    const speed = 8;
    const walkCycle = time * speed;
    
    // Leg swing
    parts.leftThigh.rotation.x = Math.sin(walkCycle) * 0.6;
    parts.rightThigh.rotation.x = Math.sin(walkCycle + Math.PI) * 0.6;
    
    // Knee bend
    parts.leftKnee.rotation.x = Math.max(0, Math.sin(walkCycle - Math.PI/2) * 0.8);
    parts.rightKnee.rotation.x = Math.max(0, Math.sin(walkCycle + Math.PI/2) * 0.8);
    
    // Arm swing opposite to legs
    parts.leftArm.rotation.x = Math.sin(walkCycle + Math.PI) * 0.5;
    parts.rightArm.rotation.x = Math.sin(walkCycle) * 0.5;
    
    // Body bounce
    parts.hips.position.y = 2.2 + Math.abs(Math.sin(walkCycle * 2)) * 0.1;
    
    // Head stabilization
    parts.headGroup.rotation.x = -Math.sin(walkCycle * 2) * 0.05;
}

function animateTerminatorScan(parts, time) {
    const scanAngle = time * 2;
    
    // Head scanning left to right
    parts.headGroup.rotation.y = Math.sin(scanAngle) * 0.8;
    parts.headGroup.rotation.x = Math.sin(scanAngle * 2) * 0.2;
    
    // Eye glow pulse
    const eyeIntensity = 1.5 + Math.sin(time * 10) * 0.5;
    terminatorMaterials.eye.emissiveIntensity = eyeIntensity;
    
    // Torso slight twist - this function may be used standalone for dramatic scan
    parts.torso.rotation.y = Math.sin(scanAngle) * 0.2;
    
    // Arm ready position
    parts.rightArm.rotation.x = -0.5;
    parts.rightForearm.rotation.x = -0.8;
}

// Simplified head/eye scan for continuous background animation
function animateTerminatorHeadScan(parts, time) {
    const scanAngle = time * 2;
    parts.headGroup.rotation.y = Math.sin(scanAngle) * 0.8;
    parts.headGroup.rotation.x = Math.sin(scanAngle * 2) * 0.2;
    const eyeIntensity = 1.5 + Math.sin(time * 10) * 0.5;
    terminatorMaterials.eye.emissiveIntensity = eyeIntensity;
}

function resetTerminatorPose(parts) {
    parts.leftThigh.rotation.x = 0;
    parts.rightThigh.rotation.x = 0;
    parts.leftKnee.rotation.x = 0;
    parts.rightKnee.rotation.x = 0;
    parts.leftArm.rotation.x = 0;
    parts.rightArm.rotation.x = 0;
    parts.headGroup.rotation.y = 0;
    parts.headGroup.rotation.x = 0;
    parts.torso.rotation.y = 0;
}

// Map configuration
const MAP_SIZE = 50;
const BLOCK_SIZE = 2;
const WORLD_HEIGHT = 10;

// Initialize game
function init() {
    // setup terminator materials early so they are available when creating players
    initTerminatorMaterials();

    // Setup Socket.IO
    gameState.socket = io();
    
    // Setup Three.js scene
    setupScene();
    
    // Create map
    createVoxelMap();
    
    // Setup controls
    setupControls();
    
    // Setup event listeners
    setupEventListeners();
    
    // Start game loop
    animate();
    
    console.log('[Voxel Shooter] Game initialized');
}

function setupScene() {
    // Scene
    gameState.scene = new THREE.Scene();
    gameState.scene.background = new THREE.Color(0x87CEEB);
    gameState.scene.fog = new THREE.Fog(0x87CEEB, 10, 100);
    
    // Camera
    gameState.camera = new THREE.PerspectiveCamera(
        75, 
        window.innerWidth / window.innerHeight, 
        0.1, 
        1000
    );
    gameState.camera.position.y = 3;
    
    // Renderer
    gameState.renderer = new THREE.WebGLRenderer({ antialias: true });
    gameState.renderer.setSize(window.innerWidth, window.innerHeight);
    gameState.renderer.shadowMap.enabled = true;
    gameState.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    gameState.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    gameState.renderer.toneMappingExposure = 1.2;
    document.getElementById('gameCanvas').appendChild(gameState.renderer.domElement);
    
    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    gameState.scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(50, 100, 50);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    gameState.scene.add(directionalLight);

    // colorful accent lights around the arena to highlight metallic surfaces
    const redLight = new THREE.PointLight(0xff0000, 0.3, 50);
    redLight.position.set(-25, 10, 0);
    gameState.scene.add(redLight);

    const blueLight = new THREE.PointLight(0x0066ff, 0.3, 50);
    blueLight.position.set(25, 10, 0);
    gameState.scene.add(blueLight);
}

function createVoxelMap() {
    const geometry = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    
    // Materials for different block types
    const grassMaterial = new THREE.MeshLambertMaterial({ color: 0x4CAF50 });
    const dirtMaterial = new THREE.MeshLambertMaterial({ color: 0x8D6E63 });
    const stoneMaterial = new THREE.MeshLambertMaterial({ color: 0x757575 });
    const woodMaterial = new THREE.MeshLambertMaterial({ color: 0x5D4037 });
    
    // Ground
    for (let x = -MAP_SIZE/2; x < MAP_SIZE/2; x++) {
        for (let z = -MAP_SIZE/2; z < MAP_SIZE/2; z++) {
            // Grass top
            const block = new THREE.Mesh(geometry, grassMaterial);
            block.position.set(x * BLOCK_SIZE, 0, z * BLOCK_SIZE);
            block.castShadow = true;
            block.receiveShadow = true;
            gameState.scene.add(block);
            
            // Dirt below
            const dirt = new THREE.Mesh(geometry, dirtMaterial);
            dirt.position.set(x * BLOCK_SIZE, -BLOCK_SIZE, z * BLOCK_SIZE);
            dirt.receiveShadow = true;
            gameState.scene.add(dirt);
        }
    }
    
    // Random obstacles
    const obstacleCount = 30;
    for (let i = 0; i < obstacleCount; i++) {
        const x = (Math.random() * MAP_SIZE - MAP_SIZE/2) * BLOCK_SIZE;
        const z = (Math.random() * MAP_SIZE - MAP_SIZE/2) * BLOCK_SIZE;
        const height = Math.floor(Math.random() * 3) + 2;
        const material = Math.random() > 0.5 ? stoneMaterial : woodMaterial;
        
        for (let y = 1; y <= height; y++) {
            const block = new THREE.Mesh(geometry, material);
            block.position.set(x, y * BLOCK_SIZE, z);
            block.castShadow = true;
            block.receiveShadow = true;
            gameState.scene.add(block);
        }
    }
    
    // Walls around the map
    const wallHeight = 3;
    for (let x = -MAP_SIZE/2 - 1; x <= MAP_SIZE/2; x++) {
        for (let y = 1; y <= wallHeight; y++) {
            const block1 = new THREE.Mesh(geometry, stoneMaterial);
            block1.position.set(x * BLOCK_SIZE, y * BLOCK_SIZE, -MAP_SIZE/2 * BLOCK_SIZE - BLOCK_SIZE);
            block1.castShadow = true;
            gameState.scene.add(block1);
            
            const block2 = new THREE.Mesh(geometry, stoneMaterial);
            block2.position.set(x * BLOCK_SIZE, y * BLOCK_SIZE, MAP_SIZE/2 * BLOCK_SIZE);
            block2.castShadow = true;
            gameState.scene.add(block2);
        }
    }
    
    for (let z = -MAP_SIZE/2; z < MAP_SIZE/2; z++) {
        for (let y = 1; y <= wallHeight; y++) {
            const block1 = new THREE.Mesh(geometry, stoneMaterial);
            block1.position.set(-MAP_SIZE/2 * BLOCK_SIZE - BLOCK_SIZE, y * BLOCK_SIZE, z * BLOCK_SIZE);
            block1.castShadow = true;
            gameState.scene.add(block1);
            
            const block2 = new THREE.Mesh(geometry, stoneMaterial);
            block2.position.set(MAP_SIZE/2 * BLOCK_SIZE, y * BLOCK_SIZE, z * BLOCK_SIZE);
            block2.castShadow = true;
            gameState.scene.add(block2);
        }
    }
}

function setupControls() {
    // Pointer lock for FPS controls
    const canvas = gameState.renderer.domElement;
    
    canvas.addEventListener('click', () => {
        if (gameState.isGameRunning) {
            canvas.requestPointerLock();
        }
    });
    
    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement === canvas) {
            document.addEventListener('mousemove', onMouseMove);
        } else {
            document.removeEventListener('mousemove', onMouseMove);
        }
    });
    
    // Keyboard controls
    document.addEventListener('keydown', (e) => {
        gameState.keys[e.code] = true;
        
        if (e.code === 'Space' && gameState.canJump) {
            gameState.velocity.y = 0.3;
            gameState.canJump = false;
        }
        
        if (e.code === 'KeyR') {
            reload();
        }
    });
    
    document.addEventListener('keyup', (e) => {
        gameState.keys[e.code] = false;
    });
    
    // Shooting
    document.addEventListener('mousedown', (e) => {
        // Don't shoot if clicking on UI elements
        if (e.target.closest('#ui, #playerSettings, #instructions, #respawnScreen')) {
            return;
        }
        if (e.button === 0 && gameState.isGameRunning) {
            shoot();
        }
    });
    
    // Window resize
    window.addEventListener('resize', onWindowResize);
}

function onMouseMove(e) {
    if (!gameState.isGameRunning) return;
    const sensitivity = 0.002;

    // yaw update (horizontal)
    gameState.yaw -= e.movementX * sensitivity;

    // pitch update (vertical)
    const dy = e.movementY * sensitivity * (gameState.inverseMouse ? -1 : 1);
    gameState.pitch += dy;
    // clamp pitch to +/- 90 degrees minus a bit
    gameState.pitch = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, gameState.pitch));

    // apply using YXZ order so yaw rotates around world-up, pitch around local X
    gameState.camera.rotation.set(gameState.pitch, gameState.yaw, 0, 'YXZ');
}

function onWindowResize() {
    gameState.camera.aspect = window.innerWidth / window.innerHeight;
    gameState.camera.updateProjectionMatrix();
    gameState.renderer.setSize(window.innerWidth, window.innerHeight);
}

function shoot() {
    const now = Date.now();
    if (now - gameState.lastShot < gameState.shootCooldown) return;
    if (gameState.ammo <= 0) {
        reload();
        return;
    }
    
    gameState.lastShot = now;
    gameState.ammo--;
    updateAmmoDisplay();
    
    // Create bullet
    const bulletGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const bulletMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    const bullet = new THREE.Mesh(bulletGeometry, bulletMaterial);
    
    const startPos = gameState.camera.position.clone();
    startPos.y -= 0.5;
    bullet.position.copy(startPos);
    
    const direction = new THREE.Vector3();
    gameState.camera.getWorldDirection(direction);
    
    gameState.scene.add(bullet);
    
    const bulletData = {
        mesh: bullet,
        direction: direction,
        speed: 2,
        distance: 0,
        maxDistance: 100,
        playerId: gameState.socket.id
    };
    
    gameState.bullets.push(bulletData);
    
    // Send to server
    gameState.socket.emit('playerShoot', {
        position: startPos,
        direction: direction,
        playerId: gameState.socket.id
    });
    
    // Recoil effect
    gameState.camera.position.add(direction.clone().multiplyScalar(-0.1));
}

function reload() {
    if (gameState.totalAmmo <= 0 || gameState.ammo >= gameState.maxAmmo) return;
    
    const needed = gameState.maxAmmo - gameState.ammo;
    const available = Math.min(needed, gameState.totalAmmo);
    
    gameState.ammo += available;
    gameState.totalAmmo -= available;
    
    updateAmmoDisplay();
}

function updateAmmoDisplay() {
    document.getElementById('ammoCount').textContent = gameState.ammo;
    document.getElementById('ammoTotal').textContent = gameState.totalAmmo;
}

function updateHealth(health) {
    gameState.health = health;
    const healthFill = document.getElementById('healthFill');
    healthFill.style.width = health + '%';
    
    if (health <= 0) {
        die();
    }
}

function die() {
    gameState.isGameRunning = false;
    document.exitPointerLock();
    document.getElementById('respawnScreen').style.display = 'flex';
    
    gameState.socket.emit('playerDeath', {
        killer: null,
        position: gameState.camera.position
    });
}

function respawn() {
    gameState.health = gameState.maxHealth;
    gameState.ammo = gameState.maxAmmo;
    updateHealth(100);
    updateAmmoDisplay();
    
    // Random spawn position
    const x = (Math.random() * 30 - 15);
    const z = (Math.random() * 30 - 15);
    gameState.camera.position.set(x, 3, z);
    
    document.getElementById('respawnScreen').style.display = 'none';
    gameState.isGameRunning = true;
    
    gameState.socket.emit('playerRespawn', {
        position: gameState.camera.position
    });
}

function updateMovement() {
    if (!gameState.isGameRunning) return;
    
    const speed = 0.15;
    const direction = new THREE.Vector3();
    
    // Get camera direction (ignoring Y)
    const forward = new THREE.Vector3();
    gameState.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    
    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0));
    
    if (gameState.keys['KeyW']) direction.add(forward);
    if (gameState.keys['KeyS']) direction.sub(forward);
    if (gameState.keys['KeyA']) direction.sub(right);
    if (gameState.keys['KeyD']) direction.add(right);
    
    direction.normalize();
    
    // Apply movement
    gameState.camera.position.add(direction.multiplyScalar(speed));
    
    // Simple gravity
    if (gameState.camera.position.y > 3) {
        gameState.velocity.y -= 0.015;
    }
    
    gameState.camera.position.add(gameState.velocity);
    
    // Ground collision
    if (gameState.camera.position.y < 3) {
        gameState.camera.position.y = 3;
        gameState.velocity.y = 0;
        gameState.canJump = true;
    }
    
    // Map boundaries
    const bound = MAP_SIZE * BLOCK_SIZE / 2 - 2;
    gameState.camera.position.x = Math.max(-bound, Math.min(bound, gameState.camera.position.x));
    gameState.camera.position.z = Math.max(-bound, Math.min(bound, gameState.camera.position.z));
    
    // Send position to server
    gameState.socket.emit('playerMove', {
        position: gameState.camera.position,
        rotation: {
            x: gameState.camera.rotation.x,
            y: gameState.camera.rotation.y
        }
    });
}

function createHitEffect(position) {
    // Create a burst of particles for hit effect
    const particleCount = 8;
    const particles = [];
    
    for (let i = 0; i < particleCount; i++) {
        const geometry = new THREE.BoxGeometry(0.1, 0.1, 0.1);
        const material = new THREE.MeshBasicMaterial({ 
            color: 0xff4400,
            transparent: true,
            opacity: 1
        });
        const particle = new THREE.Mesh(geometry, material);
        
        particle.position.copy(position);
        particle.position.x += (Math.random() - 0.5) * 0.3;
        particle.position.y += (Math.random() - 0.5) * 0.3;
        particle.position.z += (Math.random() - 0.5) * 0.3;
        
        const velocity = new THREE.Vector3(
            (Math.random() - 0.5) * 0.2,
            (Math.random() - 0.5) * 0.2,
            (Math.random() - 0.5) * 0.2
        );
        
        gameState.scene.add(particle);
        particles.push({ mesh: particle, velocity: velocity, life: 1.0 });
    }
    
    // Flash effect
    const flashGeometry = new THREE.SphereGeometry(0.5, 8, 8);
    const flashMaterial = new THREE.MeshBasicMaterial({ 
        color: 0xffaa00,
        transparent: true,
        opacity: 0.8
    });
    const flash = new THREE.Mesh(flashGeometry, flashMaterial);
    flash.position.copy(position);
    gameState.scene.add(flash);
    
    // Animate hit effect
    const animateHit = () => {
        let activeParticles = false;
        
        particles.forEach(p => {
            if (p.life > 0) {
                p.mesh.position.add(p.velocity);
                p.mesh.material.opacity = p.life;
                p.mesh.rotation.x += 0.2;
                p.mesh.rotation.y += 0.2;
                p.life -= 0.05;
                activeParticles = true;
            } else {
                gameState.scene.remove(p.mesh);
                p.mesh.geometry.dispose();
                p.mesh.material.dispose();
            }
        });
        
        // Animate flash
        if (flash.material.opacity > 0) {
            flash.material.opacity -= 0.1;
            flash.scale.multiplyScalar(1.1);
            activeParticles = true;
        } else {
            gameState.scene.remove(flash);
            flash.geometry.dispose();
            flash.material.dispose();
        }
        
        if (activeParticles) {
            requestAnimationFrame(animateHit);
        }
    };
    
    animateHit();
}

function updateBullets() {
    const bulletsToRemove = new Set();
    
    for (let i = gameState.bullets.length - 1; i >= 0; i--) {
        const bullet = gameState.bullets[i];
        
        bullet.mesh.position.add(bullet.direction.clone().multiplyScalar(bullet.speed));
        bullet.distance += bullet.speed;
        
        // Check collision with obstacles (simplified)
        const pos = bullet.mesh.position;
        if (Math.abs(pos.x) > MAP_SIZE * BLOCK_SIZE / 2 || 
            Math.abs(pos.z) > MAP_SIZE * BLOCK_SIZE / 2 ||
            bullet.distance > bullet.maxDistance) {
            bulletsToRemove.add(i);
            continue;
        }
        
        // Check collision with players
        for (const [id, player] of gameState.players) {
            if (id === bullet.playerId) continue;

            // compute horizontal (XZ) distance ignoring vertical animation offset
            const px = player.mesh.position.x;
            const pz = player.mesh.position.z;

            const dx = bullet.mesh.position.x - px;
            const dz = bullet.mesh.position.z - pz;
            const horizDist = Math.hypot(dx, dz);

            // simple vertical check: assume player body spans y=0..1.5 on the ground
            const by = 0;
            const bh = 1.5;
            const byDist = bullet.mesh.position.y;

            if (horizDist < 1 && byDist >= by && byDist <= by + bh) {
                // Hit! Mark bullet for removal immediately
                bulletsToRemove.add(i);

                // Create hit effect at collision point
                createHitEffect(bullet.mesh.position.clone());

                // Only emit hit event if we're the shooter
                if (bullet.playerId === gameState.socket.id) {
                    // show damage effect immediately for the shooter as well
                    applyDamageEffect(player, 25);

                    gameState.socket.emit('playerHit', {
                        targetId: id,
                        damage: 25,
                        position: bullet.mesh.position
                    });
                }
                break;
            }
        }
    }
    
    // Remove bullets marked for deletion (in reverse order to avoid index issues)
    const indices = Array.from(bulletsToRemove).sort((a, b) => b - a);
    indices.forEach(i => {
        if (gameState.bullets[i]) {
            gameState.scene.remove(gameState.bullets[i].mesh);
            gameState.bullets[i].mesh.geometry.dispose();
            gameState.bullets[i].mesh.material.dispose();
            gameState.bullets.splice(i, 1);
        }
    });
}

function createPlayer(id, data) {
    const group = new THREE.Group();
    const isEnemy = id !== gameState.socket.id;
    let body = null;
    let head = null;
    let terminatorData = null;

    // if we want to display other players as Terminators, build the model
    if (isEnemy && playerSettings.useTerminatorSkin) {
        terminatorData = createTerminatorCharacter();
        group.add(terminatorData.mesh);
    } else {
        // Body - positioned so feet are at y=0 (body height 1.5, so center at 0.75)
        const bodyGeometry = new THREE.BoxGeometry(1, 1.5, 0.6);
        const bodyMaterial = new THREE.MeshLambertMaterial({
            color: isEnemy ? playerSettings.enemyBodyColor : 0x4488ff
        });
        body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.position.y = 0.75;
        body.castShadow = true;
        group.add(body);

        // Head - positioned on top of body (0.75 + 0.75 + 0.3 = 1.8)
        const headGeometry = new THREE.BoxGeometry(0.6, 0.6, 0.6);
        const headMaterial = new THREE.MeshLambertMaterial({
            color: isEnemy ? playerSettings.enemyHeadColor : 0x5599ff
        });
        head = new THREE.Mesh(headGeometry, headMaterial);
        head.position.y = 1.8;
        head.castShadow = true;
        group.add(head);

        // Gun - positioned at chest/shoulder height
        const gunGeometry = new THREE.BoxGeometry(0.2, 0.2, 0.8);
        const gunMaterial = new THREE.MeshLambertMaterial({ color: 0x333333 });
        const gun = new THREE.Mesh(gunGeometry, gunMaterial);
        gun.position.set(0.4, 1.2, 0.4);
        group.add(gun);
    }

    // Name tag
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 32px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(data.username || 'Player', 128, 42);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
    const sprite = new THREE.Sprite(spriteMaterial);
    sprite.position.y = 3.5;
    sprite.scale.set(3, 0.75, 1);
    group.add(sprite);

    if (data.position) {
        group.position.copy(data.position);
    }

    // Apply enemy player settings
    if (isEnemy) {
        // Apply height offset
        group.position.y = playerSettings.heightOffset;
        // Apply scale
        group.scale.set(playerSettings.bodyScale, playerSettings.bodyScale, playerSettings.bodyScale);
    }

    gameState.scene.add(group);

    const player = {
        id: id,
        mesh: group,
        body: body,
        head: head,
        health: 100,
        username: data.username || 'Player',
        lastUpdate: Date.now(),
        terminator: terminatorData || null,
        lastPosition: data.position ? new THREE.Vector3(data.position.x, data.position.y, data.position.z) : new THREE.Vector3()
    };

    gameState.players.set(id, player);

    if (id === gameState.socket.id) {
        gameState.myPlayer = player;
        // Hide local player's mesh from their own view (FPS style)
        group.visible = false;
    }

    return player;
}

function updateOtherPlayer(id, data) {
    const player = gameState.players.get(id);
    if (!player) {
        createPlayer(id, data);
        return;
    }
    
    if (data.position) {
        // Keep Y position at height offset for enemy players
        if (id !== gameState.socket.id) {
            player.mesh.position.x = data.position.x;
            player.mesh.position.z = data.position.z;
            player.mesh.position.y = playerSettings.heightOffset;
        } else {
            player.mesh.position.copy(data.position);
        }
    }
    if (data.rotation) {
        // Fix: Avatar should face the same direction as the camera
        // When camera looks at -Z (forward), rotation.y = -PI/2
        // Mesh should also have rotation.y = -PI/2 to face -Z
        // Apply rotation offset for enemy players
        const rotationOffset = id !== gameState.socket.id ? playerSettings.rotationOffset : 0;
        player.mesh.rotation.y = data.rotation.y + Math.PI + rotationOffset;
        // Fix: Head pitch should match camera pitch
        player.head.rotation.x = data.rotation.x;
    }
    
    player.lastUpdate = Date.now();
}

function removePlayer(id) {
    const player = gameState.players.get(id);
    if (player) {
        gameState.scene.remove(player.mesh);
        gameState.players.delete(id);
    }
}

function setupEventListeners() {
    // Start game button
    document.getElementById('startButton').addEventListener('click', async () => {
        document.getElementById('instructions').style.display = 'none';
        gameState.isGameRunning = true;
        gameState.renderer.domElement.requestPointerLock();
        
        // Get username from server
        let username = 'You';
        try {
            const response = await fetch('/api/user');
            const data = await response.json();
            if (data.loggedIn) {
                username = data.username;
            }
        } catch (e) {
            console.log('Could not get username, using default');
        }
        
        gameState.myUsername = username;
        
        // Spawn player
        createPlayer(gameState.socket.id, {
            username: username,
            position: { x: 0, y: 3, z: 0 }
        });
        
        gameState.socket.emit('joinGame', {
            gameType: 'voxelshooter',
            username: username
        });
    });
    
    // Respawn button
    document.getElementById('respawnButton').addEventListener('click', () => {
        respawn();
    });
    
    // Socket events
    gameState.socket.on('connect', () => {
        console.log('[Voxel Shooter] Socket connected to server');
        console.log('[Voxel Shooter] Socket ID:', gameState.socket.id);
    });
    
    gameState.socket.on('disconnect', (reason) => {
        console.log('[Voxel Shooter] Socket disconnected:', reason);
    });
    
    gameState.socket.on('connect_error', (error) => {
        console.error('[Voxel Shooter] Socket connection error:', error);
    });
    
    gameState.socket.on('reconnect', (attemptNumber) => {
        console.log('[Voxel Shooter] Socket reconnected after', attemptNumber, 'attempts');
    });
    
    gameState.socket.on('reconnect_attempt', (attemptNumber) => {
        console.log('[Voxel Shooter] Socket reconnection attempt:', attemptNumber);
    });
    
    gameState.socket.on('playerJoined', (data) => {
        console.log('[Voxel Shooter] Player joined:', data);
        if (data.id !== gameState.socket.id) {
            createPlayer(data.id, data);
            addKillFeed(`${data.username || 'Player'} joined the game`);
        }
    });
    
    gameState.socket.on('playerMoved', (data) => {
        updateOtherPlayer(data.id, data);
    });
    
    gameState.socket.on('playerLeft', (data) => {
        console.log('[Voxel Shooter] Player left:', data);
        removePlayer(data.id);
        addKillFeed(`${data.username || 'Player'} left the game`);
    });
    
    gameState.socket.on('bulletFired', (data) => {
        if (data.playerId !== gameState.socket.id) {
            createRemoteBullet(data);
        }
    });
    
    gameState.socket.on('playerHit', (data) => {
        // Server sends this event directly to the target socket, so this is always for the current player
        console.log('[Voxel Shooter] Player hit - Damage:', data.damage, 'Killer:', data.killer);
        updateHealth(gameState.health - data.damage, data.killer);
    });
    
    // new broadcast for animating damage on the specified player for all clients
    gameState.socket.on('playerDamaged', (data) => {
        const player = gameState.players.get(data.targetId);
        if (player) {
            applyDamageEffect(player, data.damage);
        }
    });
    
    gameState.socket.on('playerKilled', (data) => {
        if (data.victim === gameState.socket.id) {
            addKillFeed(`You were killed by ${data.killerName}`);
        } else if (data.killer === gameState.socket.id) {
            gameState.kills++;
            document.getElementById('killCount').textContent = gameState.kills;
            addKillFeed(`You killed ${data.victimName}!`);
        } else {
            addKillFeed(`${data.killerName} killed ${data.victimName}`);
        }
    });
    
    gameState.socket.on('existingPlayers', (players) => {
        players.forEach(p => {
            if (p.id !== gameState.socket.id) {
                createPlayer(p.id, p);
            }
        });
    });
    
    // Settings menu event listeners
    document.getElementById('settingsToggle').addEventListener('click', openSettingsMenu);
    document.getElementById('applySettings').addEventListener('click', closeSettingsMenu);
    document.getElementById('resetSettings').addEventListener('click', resetPlayerSettings);
    
    document.getElementById('heightOffset').addEventListener('input', updateHeightOffset);
    document.getElementById('bodyScale').addEventListener('input', updateBodyScale);
    document.getElementById('rotationOffset').addEventListener('input', updateRotationOffset);
    document.getElementById('enemyBodyColor').addEventListener('input', updateEnemyBodyColor);
    document.getElementById('enemyHeadColor').addEventListener('input', updateEnemyHeadColor);
    document.getElementById('terminatorSkin').addEventListener('change', updateUseTerminatorSkin);
    document.getElementById('terminatorWireframe').addEventListener('change', updateTerminatorWireframe);
}

function resetPlayerSettings() {
    // Reset to defaults
    playerSettings.heightOffset = 0;
    playerSettings.bodyScale = 1;
    playerSettings.rotationOffset = 0;
    playerSettings.enemyBodyColor = '#ff4444';
    playerSettings.enemyHeadColor = '#ff5555';
    playerSettings.useTerminatorSkin = true;
    playerSettings.terminatorWireframe = false;

    // Update UI
    document.getElementById('heightOffset').value = 0;
    document.getElementById('heightOffsetValue').textContent = '0.0';
    document.getElementById('bodyScale').value = 1;
    document.getElementById('bodyScaleValue').textContent = '1.00';
    document.getElementById('rotationOffset').value = 0;
    document.getElementById('rotationOffsetValue').textContent = '0°';
    document.getElementById('enemyBodyColor').value = '#ff4444';
    document.getElementById('enemyHeadColor').value = '#ff5555';
    document.getElementById('terminatorSkin').checked = true;
    document.getElementById('terminatorWireframe').checked = false;
    
    // Apply to existing players
    gameState.players.forEach((player, id) => {
        if (id !== gameState.socket.id) {
            player.mesh.position.y = 0;
            player.mesh.scale.set(1, 1, 1);
            if (player.body) player.body.material.color.set('#ff4444');
            if (player.head) player.head.material.color.set('#ff5555');
            // clear wireframe
            if (player.terminator) {
                player.terminator.mesh.traverse(m => {
                    if (m.isMesh) m.material.wireframe = false;
                });
            }
        }
    });
}

function createRemoteBullet(data) {
    const bulletGeometry = new THREE.SphereGeometry(0.1, 8, 8);
    const bulletMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });
    const bullet = new THREE.Mesh(bulletGeometry, bulletMaterial);
    
    bullet.position.copy(data.position);
    gameState.scene.add(bullet);
    
    const bulletData = {
        mesh: bullet,
        direction: new THREE.Vector3(data.direction.x, data.direction.y, data.direction.z),
        speed: 2,
        distance: 0,
        maxDistance: 100,
        playerId: data.playerId
    };
    
    gameState.bullets.push(bulletData);
}

function addKillFeed(message) {
    const killFeed = document.getElementById('killFeed');
    const msg = document.createElement('div');
    msg.className = 'killMessage';
    msg.textContent = message;
    killFeed.appendChild(msg);
    
    setTimeout(() => {
        msg.remove();
    }, 3000);
}

function updateMinimap() {
    const canvas = document.getElementById('minimap');
    const ctx = canvas.getContext('2d');
    canvas.width = 150;
    canvas.height = 150;
    
    // Clear
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, 150, 150);
    
    // Draw grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 150; i += 15) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 150);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(150, i);
        ctx.stroke();
    }
    
    // Scale factor
    const scale = 150 / (MAP_SIZE * BLOCK_SIZE);
    const offset = 75;
    
    // Draw other players
    gameState.players.forEach((player, id) => {
        if (id === gameState.socket.id) return;
        
        const x = offset + player.mesh.position.x * scale;
        const z = offset + player.mesh.position.z * scale;
        
        ctx.fillStyle = '#ff4444';
        ctx.beginPath();
        ctx.arc(x, z, 4, 0, Math.PI * 2);
        ctx.fill();
    });
    
    // Draw self
    const selfX = offset + gameState.camera.position.x * scale;
    const selfZ = offset + gameState.camera.position.z * scale;
    
    ctx.fillStyle = '#4488ff';
    ctx.beginPath();
    ctx.arc(selfX, selfZ, 5, 0, Math.PI * 2);
    ctx.fill();
    
    // Direction indicator
    const dirX = Math.sin(gameState.camera.rotation.y);
    const dirZ = Math.cos(gameState.camera.rotation.y);
    ctx.strokeStyle = '#4488ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(selfX, selfZ);
    ctx.lineTo(selfX + dirX * 10, selfZ + dirZ * 10);
    ctx.stroke();
}

function updatePlayerMesh() {
    // Sync player mesh with camera position for other players to see
    // Camera is at eye level (y=3), feet should be at y=0
    // Body extends from y=0 to y=1.5 (center at 0.75), head at y=1.8
    // So mesh should be at y=0 to place feet on ground
    if (gameState.myPlayer) {
        gameState.myPlayer.mesh.position.x = gameState.camera.position.x;
        gameState.myPlayer.mesh.position.z = gameState.camera.position.z;
        gameState.myPlayer.mesh.position.y = 0; // Feet on ground
        // Face direction using yaw state
        gameState.myPlayer.mesh.rotation.y = gameState.yaw;
        // Update head for pitch
        gameState.myPlayer.head.rotation.x = gameState.pitch;
    }
}

function animate() {
    requestAnimationFrame(animate);
    
    if (gameState.isGameRunning) {
        updateMovement();
        updateBullets();
        updateMinimap();
        updatePlayerMesh();
        animateTerminatorForPlayers(performance.now() / 1000);
    }
    
    gameState.renderer.render(gameState.scene, gameState.camera);
}

// Settings Menu Functions
function openSettingsMenu() {
    document.getElementById('playerSettings').style.display = 'block';
    // sync controls with current settings
    document.getElementById('heightOffset').value = playerSettings.heightOffset;
    document.getElementById('heightOffsetValue').textContent = playerSettings.heightOffset.toFixed(1);
    document.getElementById('bodyScale').value = playerSettings.bodyScale;
    document.getElementById('bodyScaleValue').textContent = playerSettings.bodyScale.toFixed(2);
    document.getElementById('rotationOffset').value = playerSettings.rotationOffset;
    document.getElementById('rotationOffsetValue').textContent = playerSettings.rotationOffset.toFixed(2) + '°';
    document.getElementById('enemyBodyColor').value = playerSettings.enemyBodyColor;
    document.getElementById('enemyHeadColor').value = playerSettings.enemyHeadColor;
    document.getElementById('terminatorSkin').checked = playerSettings.useTerminatorSkin;
    document.getElementById('terminatorWireframe').checked = playerSettings.terminatorWireframe || false;

    document.exitPointerLock();
}

function closeSettingsMenu() {
    document.getElementById('playerSettings').style.display = 'none';
    if (gameState.isGameRunning) {
        gameState.renderer.domElement.requestPointerLock();
    }
}

function updateHeightOffset() {
    const offset = parseFloat(document.getElementById('heightOffset').value);
    playerSettings.heightOffset = offset;
    document.getElementById('heightOffsetValue').textContent = offset.toFixed(1);
    
    // Update existing players
    gameState.players.forEach((player, id) => {
        if (id !== gameState.socket.id) {
            player.mesh.position.y = offset;
        }
    });
}

function updateBodyScale() {
    const scale = parseFloat(document.getElementById('bodyScale').value);
    playerSettings.bodyScale = scale;
    document.getElementById('bodyScaleValue').textContent = scale.toFixed(2);
    
    // Update existing players
    gameState.players.forEach((player, id) => {
        if (id !== gameState.socket.id && player.body) {
            player.mesh.scale.set(scale, scale, scale);
        }
    });
}

function updateRotationOffset() {
    const offset = parseFloat(document.getElementById('rotationOffset').value);
    playerSettings.rotationOffset = offset;
    document.getElementById('rotationOffsetValue').textContent = offset.toFixed(2);
    
    // Update existing players - force update on next position update
    // The rotation offset will be applied in updateOtherPlayer
}

function updateEnemyBodyColor() {
    const color = document.getElementById('enemyBodyColor').value;
    playerSettings.enemyBodyColor = color;
    
    // Update existing enemy players
    gameState.players.forEach((player, id) => {
        if (id !== gameState.socket.id) {
            if (player.body) {
                player.body.material.color.set(color);
            }
            if (player.terminator && terminatorMaterials.skin) {
                // tint skin color
                terminatorMaterials.skin.color.set(color);
            }
        }
    });
}

function updateEnemyHeadColor() {
    const color = document.getElementById('enemyHeadColor').value;
    playerSettings.enemyHeadColor = color;
    
    // Update existing enemy players
    gameState.players.forEach((player, id) => {
        if (id !== gameState.socket.id) {
            if (player.head) {
                player.head.material.color.set(color);
            }
            if (player.terminator && terminatorMaterials.skin) {
                // optionally tint the skin color as head color when using terminator
                terminatorMaterials.skin.color.set(color);
            }
        }
    });
}

// briefly flash damage on a player mesh
function applyDamageEffect(player, damage) {
    // flash red overlay
    if (player.body && player.body.material) {
        const orig = player.body.material.color.clone();
        player.body.material.color.set(0xff3333);
        setTimeout(() => {
            if (player.body && player.body.material) player.body.material.color.copy(orig);
        }, 200);
    }
    if (player.terminator) {
        // temporarily switch some parts to damaged skin material
        const originals = [];
        player.terminator.mesh.traverse((m) => {
            if (m.isMesh && m.material !== terminatorMaterials.endoskeleton) {
                originals.push({ mesh: m, mat: m.material });
                m.material = terminatorMaterials.damagedSkin;
            }
        });
        setTimeout(() => {
            originals.forEach(o => { if (o.mesh) o.mesh.material = o.mat; });
        }, 400);
    }
    // optional: add particle or shake effect here
}

function updateUseTerminatorSkin() {
    playerSettings.useTerminatorSkin = document.getElementById('terminatorSkin').checked;
    // rebuild all remote players so the correct model is used
    const backup = [];
    gameState.players.forEach((player, id) => {
        if (id !== gameState.socket.id) {
            backup.push({ id, username: player.username, position: player.mesh.position.clone() });
            removePlayer(id);
        }
    });
    backup.forEach(p => createPlayer(p.id, { username: p.username, position: p.position }));
    applyWireframeSetting();
}

function updateTerminatorWireframe() {
    playerSettings.terminatorWireframe = document.getElementById('terminatorWireframe').checked;
    applyWireframeSetting();
}

function applyWireframeSetting() {
    gameState.players.forEach((player, id) => {
        if (player.terminator) {
            player.terminator.mesh.traverse(m => {
                if (m.isMesh) m.material.wireframe = !!playerSettings.terminatorWireframe;
            });
        }
    });
}

function animateTerminatorForPlayers(time) {
    gameState.players.forEach((player, id) => {
        if (player.terminator) {
            // always perform head/eye scanning to confuse
            animateTerminatorHeadScan(player.terminator.parts, time);

            let movement = 0;
            if (player.lastPosition) {
                movement = player.mesh.position.distanceTo(player.lastPosition);
            }
            if (movement > 0.01) {
                // walking animation for limbs/torso
                animateTerminatorWalk(player.terminator.parts, time);
            } else {
                // standing still: idle animation for limbs/torso
                animateTerminatorIdle(player.terminator.parts, time);
            }

            player.lastPosition = player.mesh.position.clone();
        }
    });
}

// Start the game
init();
