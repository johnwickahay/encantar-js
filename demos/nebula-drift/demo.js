import * as THREE from 'three';

const CONFIG = {
    laneWidth: 4,
    maxLaneOffset: 6,
    playerZ: 8,
    spawnZ: -70,
    despawnZ: 24,
    baseSpeed: 18,
    maxSpeed: 30,
    boostDrain: 18,
    energyDrain: 6,
    energyGain: 14,
    damage: 24,
    spawnInterval: 0.9,
};

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x040510, 18, 120);

const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
const renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('scene'),
    antialias: true,
    alpha: true,
});
renderer.setPixelRatio(window.devicePixelRatio || 1);
renderer.setClearColor(0x05060c, 1);

const hud = {
    score: document.getElementById('score'),
    energyBar: document.getElementById('energy-bar'),
    streak: document.getElementById('streak'),
    startScreen: document.getElementById('start-screen'),
    startButton: document.getElementById('start-btn'),
    gameOver: document.getElementById('game-over'),
    restartButton: document.getElementById('restart-btn'),
    finalScore: document.getElementById('final-score'),
};

const clock = new THREE.Clock();
const interactive = {
    left: false,
    right: false,
    boost: false,
    pointerActive: false,
    pointerX: 0,
};

const state = {
    running: false,
    speed: CONFIG.baseSpeed,
    score: 0,
    energy: 100,
    streak: 1,
    spawnTimer: 0,
};

const lanes = [-CONFIG.laneWidth, 0, CONFIG.laneWidth];
let targetX = 0;

const player = createPlayer();
scene.add(player.group);

const track = createTrack();
scene.add(track);

const ambient = new THREE.AmbientLight(0x7d8cff, 0.4);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0x9fd8ff, 0.8);
keyLight.position.set(10, 18, 12);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x3af0ff, 0.4);
rimLight.position.set(-12, 6, -18);
scene.add(rimLight);

const entities = {
    shards: [],
    obstacles: [],
    gates: [],
};

function createPlayer() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
        new THREE.CapsuleGeometry(1.1, 2.4, 6, 12),
        new THREE.MeshStandardMaterial({
            color: 0x1e2d5c,
            metalness: 0.6,
            roughness: 0.2,
            emissive: 0x1b2a4e,
        })
    );
    body.rotation.z = Math.PI / 2;
    group.add(body);

    const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(0.8, 16, 16),
        new THREE.MeshStandardMaterial({
            color: 0x78f0ff,
            roughness: 0.15,
            metalness: 0.2,
            emissive: 0x1c8cff,
            emissiveIntensity: 0.5,
        })
    );
    canopy.position.set(0.8, 0.6, 0);
    group.add(canopy);

    const fins = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 1.4, 2.1),
        new THREE.MeshStandardMaterial({
            color: 0x2e5cff,
            roughness: 0.4,
            metalness: 0.4,
        })
    );
    fins.position.set(-0.5, 0, 0);
    group.add(fins);

    const glow = new THREE.Mesh(
        new THREE.TorusGeometry(1.6, 0.15, 12, 32),
        new THREE.MeshStandardMaterial({
            color: 0x35f0ff,
            emissive: 0x38fff2,
            emissiveIntensity: 0.8,
            roughness: 0.1,
        })
    );
    glow.rotation.x = Math.PI / 2;
    group.add(glow);

    group.position.set(0, 1.2, CONFIG.playerZ);

    return {
        group,
        radius: 1.4,
    };
}

function createTrack() {
    const group = new THREE.Group();
    const baseGeometry = new THREE.PlaneGeometry(30, 200, 20, 40);
    const baseMaterial = new THREE.MeshStandardMaterial({
        color: 0x0a1233,
        roughness: 0.6,
        metalness: 0.2,
        emissive: 0x040916,
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.rotation.x = -Math.PI / 2;
    base.position.z = -60;
    group.add(base);

    const grid = new THREE.GridHelper(30, 30, 0x18214e, 0x101735);
    grid.position.y = 0.05;
    grid.position.z = -60;
    group.add(grid);

    const rails = [-8.5, 8.5].map((x) => {
        const rail = new THREE.Mesh(
            new THREE.BoxGeometry(0.4, 1.2, 200),
            new THREE.MeshStandardMaterial({
                color: 0x1b2f5f,
                metalness: 0.5,
                roughness: 0.3,
            })
        );
        rail.position.set(x, 0.6, -60);
        return rail;
    });
    rails.forEach((rail) => group.add(rail));

    return group;
}

function createShard() {
    const geometry = new THREE.OctahedronGeometry(0.8, 1);
    const material = new THREE.MeshStandardMaterial({
        color: 0x62ffd8,
        emissive: 0x24ffe4,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.5,
    });
    const shard = new THREE.Mesh(geometry, material);
    shard.userData = { radius: 0.9, type: 'shard' };
    return shard;
}

function createGate() {
    const group = new THREE.Group();
    const ringMaterial = new THREE.MeshStandardMaterial({
        color: 0x3046ff,
        emissive: 0x1a67ff,
        emissiveIntensity: 0.7,
        metalness: 0.5,
        roughness: 0.3,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.22, 16, 40), ringMaterial);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const pylons = [-3.4, 3.4].map((x) => {
        const pylon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.25, 0.35, 3.2, 12),
            new THREE.MeshStandardMaterial({
                color: 0x1e2a54,
                roughness: 0.4,
                metalness: 0.6,
            })
        );
        pylon.position.set(x, 1.6, 0);
        return pylon;
    });
    pylons.forEach((pylon) => group.add(pylon));

    group.userData = { radius: 3.2, type: 'gate' };
    return group;
}

function createObstacle() {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.3, 0),
        new THREE.MeshStandardMaterial({
            color: 0xff6b6b,
            emissive: 0xff284f,
            emissiveIntensity: 0.6,
            roughness: 0.25,
            metalness: 0.2,
        })
    );
    group.add(core);

    const spikes = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.9, 0),
        new THREE.MeshStandardMaterial({
            color: 0x3d1b2a,
            roughness: 0.5,
            metalness: 0.1,
            transparent: true,
            opacity: 0.7,
        })
    );
    group.add(spikes);

    group.userData = { radius: 1.8, type: 'obstacle' };
    return group;
}

function spawnWave() {
    const laneIndex = Math.floor(Math.random() * lanes.length);
    const laneX = lanes[laneIndex];

    const gate = createGate();
    gate.position.set(laneX, 1.6, CONFIG.spawnZ - Math.random() * 10);
    scene.add(gate);
    entities.gates.push(gate);

    const shardCount = Math.random() > 0.4 ? 2 : 1;
    for (let i = 0; i < shardCount; i += 1) {
        const shard = createShard();
        shard.position.set(laneX + (i - 0.5) * 1.6, 2.4, gate.position.z - 6 - i * 2);
        scene.add(shard);
        entities.shards.push(shard);
    }

    if (Math.random() > 0.6) {
        const obstacle = createObstacle();
        const offsetLane = lanes[(laneIndex + 1) % lanes.length];
        obstacle.position.set(offsetLane, 1.8, gate.position.z - 12);
        scene.add(obstacle);
        entities.obstacles.push(obstacle);
    }
}

function updatePlayer(delta) {
    const input = (interactive.right ? 1 : 0) - (interactive.left ? 1 : 0);
    if (!interactive.pointerActive) {
        targetX += input * delta * 10;
    } else {
        targetX = THREE.MathUtils.lerp(targetX, interactive.pointerX, 0.15);
    }
    targetX = THREE.MathUtils.clamp(targetX, -CONFIG.maxLaneOffset, CONFIG.maxLaneOffset);
    player.group.position.x = THREE.MathUtils.lerp(player.group.position.x, targetX, 0.12);
    player.group.rotation.z = THREE.MathUtils.lerp(player.group.rotation.z, -targetX * 0.05, 0.1);
}

function updateEntities(delta) {
    const speed = state.speed * delta;

    const moveList = (list, spin) => {
        for (let i = list.length - 1; i >= 0; i -= 1) {
            const item = list[i];
            item.position.z += speed;
            if (spin) {
                item.rotation.y += delta * spin;
                item.rotation.x += delta * spin * 0.6;
            }
            if (item.position.z > CONFIG.despawnZ) {
                scene.remove(item);
                list.splice(i, 1);
            }
        }
    };

    moveList(entities.shards, 1.8);
    moveList(entities.obstacles, 1.2);
    moveList(entities.gates, 0.6);
}

function checkCollisions() {
    const playerPosition = player.group.position;

    const collideList = (list, onHit) => {
        for (let i = list.length - 1; i >= 0; i -= 1) {
            const item = list[i];
            const distance = playerPosition.distanceTo(item.position);
            if (distance < player.radius + item.userData.radius) {
                onHit(item);
                scene.remove(item);
                list.splice(i, 1);
            }
        }
    };

    collideList(entities.shards, () => {
        state.score += 15 * state.streak;
        state.energy = Math.min(100, state.energy + CONFIG.energyGain);
        state.streak = Math.min(5, state.streak + 0.5);
        pulseEnergyBar('#7bff9b');
    });

    collideList(entities.obstacles, () => {
        state.energy = Math.max(0, state.energy - CONFIG.damage);
        state.streak = 1;
        player.group.position.x *= -0.4;
        pulseEnergyBar('#ff7b7b');
    });

    collideList(entities.gates, () => {
        state.score += 8 * state.streak;
    });
}

function pulseEnergyBar(color) {
    hud.energyBar.animate(
        [{ transform: 'scaleY(1)', background: hud.energyBar.style.background }, { transform: 'scaleY(1.6)', background: color }, { transform: 'scaleY(1)', background: '' }],
        { duration: 240, easing: 'ease-out' }
    );
}

function updateHUD() {
    hud.score.textContent = Math.floor(state.score).toString();
    hud.streak.textContent = `x${state.streak.toFixed(1)}`;
    hud.energyBar.style.width = `${state.energy}%`;
}

function updateGame(delta) {
    const boostActive = interactive.boost && state.energy > 0;
    const targetSpeed = boostActive ? CONFIG.maxSpeed : CONFIG.baseSpeed;
    state.speed = THREE.MathUtils.lerp(state.speed, targetSpeed, 0.08);
    if (boostActive) {
        state.energy = Math.max(0, state.energy - CONFIG.boostDrain * delta);
    }

    state.energy = Math.max(0, state.energy - CONFIG.energyDrain * delta);

    state.spawnTimer += delta;
    if (state.spawnTimer > CONFIG.spawnInterval) {
        spawnWave();
        state.spawnTimer = 0;
    }

    updatePlayer(delta);
    updateEntities(delta);
    checkCollisions();

    if (state.energy <= 0) {
        endRun();
    }

    updateHUD();
}

function startRun() {
    resetRun();
    state.running = true;
    hud.startScreen.hidden = true;
    hud.gameOver.hidden = true;
}

function resetRun() {
    state.running = false;
    state.speed = CONFIG.baseSpeed;
    state.score = 0;
    state.energy = 100;
    state.streak = 1;
    state.spawnTimer = 0;
    targetX = 0;
    player.group.position.set(0, 1.2, CONFIG.playerZ);

    Object.values(entities).forEach((list) => {
        list.forEach((item) => scene.remove(item));
        list.length = 0;
    });

    updateHUD();
}

function endRun() {
    state.running = false;
    hud.finalScore.textContent = `Score ${Math.floor(state.score)}`;
    hud.gameOver.hidden = false;
}

function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    if (state.running) {
        updateGame(delta);
    }
    renderer.render(scene, camera);
}

function resize() {
    const { clientWidth, clientHeight } = renderer.domElement;
    camera.aspect = clientWidth / clientHeight;
    camera.position.set(0, 8, 20);
    camera.lookAt(0, 2.5, -15);
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
}

function handlePointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    interactive.pointerX = x * CONFIG.maxLaneOffset;
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        interactive.left = true;
    }
    if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        interactive.right = true;
    }
    if (event.code === 'Space') {
        interactive.boost = true;
    }
    if (event.code === 'Enter' && !state.running) {
        startRun();
    }
});

window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        interactive.left = false;
    }
    if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        interactive.right = false;
    }
    if (event.code === 'Space') {
        interactive.boost = false;
    }
});

renderer.domElement.addEventListener('pointerdown', (event) => {
    interactive.pointerActive = true;
    handlePointer(event);
});

renderer.domElement.addEventListener('pointermove', (event) => {
    if (interactive.pointerActive) {
        handlePointer(event);
    }
});

renderer.domElement.addEventListener('pointerup', () => {
    interactive.pointerActive = false;
});

hud.startButton.addEventListener('click', startRun);
hud.restartButton.addEventListener('click', startRun);

resize();
resetRun();
animate();
