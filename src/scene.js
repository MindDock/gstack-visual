// =============================================
//  Three.js Scene Setup (High-Fidelity Realistic)
// =============================================
import * as THREE from 'three';
import { OrbitControls } from 'three-stdlib';

let scene, camera, renderer, clock, controls;
let galaxyParticles, nebulaClouds = [];

// Base height for the orbital plane (moves everything up visually)
export const SYSTEM_Y_OFFSET = 2.5;

// Create realistic, subtle nebula texture
function createNebulaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  
  const gradient = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
  gradient.addColorStop(0.3, 'rgba(120, 140, 180, 0.4)');
  gradient.addColorStop(0.6, 'rgba(40, 50, 80, 0.1)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  
  // Add some dust noise
  for(let i=0; i<3000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random()*0.1})`;
    ctx.fillRect(Math.random()*512, Math.random()*512, 4, 4);
  }
  
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

export function initScene() {
  clock = new THREE.Clock();

  // Scene - true black deep space
  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.015);
  scene.background = new THREE.Color(0x000000);

  // Camera
  camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, SYSTEM_Y_OFFSET + 3, 16);
  
  // Renderer (Physically accurate parameters)
  const canvas = document.getElementById('three-canvas');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  
  // Photorealistic tone mapping
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  // Orbit controls pivoting around the elevated system center
  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, SYSTEM_Y_OFFSET, 0); 
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.maxDistance = 40;
  controls.minDistance = 6;
  controls.maxPolarAngle = Math.PI / 2 + 0.1; // Limit looking from below
  
  // Ambient Light (subtle starlight)
  const ambientLight = new THREE.AmbientLight(0x101520, 0.2); 
  scene.add(ambientLight);

  // Central Sun Light - Physical point light
  const sunLight = new THREE.PointLight(0xfffbee, 120, 50); // High intensity for ACES decay
  sunLight.position.set(0, SYSTEM_Y_OFFSET, 0);
  sunLight.decay = 2.0; 
  scene.add(sunLight);
  
  // Very dim fill light from galaxy
  const fillLight = new THREE.DirectionalLight(0x8a9abb, 0.1);
  fillLight.position.set(20, -10, 20);
  scene.add(fillLight);

  // Create environment
  createRealisticGalaxy();
  createBackgroundNebulas();
  
  window.addEventListener('resize', onResize);

  return { scene, camera, renderer, clock };
}

function createRealisticGalaxy() {
  const particleCount = 30000;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const sizes = new Float32Array(particleCount);
  
  const coreColor = new THREE.Color(0xffeab5); // Warm dense core
  const dustColor = new THREE.Color(0x2a1a15); // Dark brown dust lanes
  const edgeColor = new THREE.Color(0x081025); // Deep blue outer edge
  
  const arms = 2;
  const spin = 1.2;
  const radius = 35;
  const randomnessPower = 2.5;

  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3;
    
    const r = Math.random() * radius;
    const spinAngle = r * spin;
    const branchAngle = ((i % arms) / arms) * Math.PI * 2;
    
    // Spread density: denser at center, exponentially sparser outside
    const isCore = r < 5;
    const randomness = isCore ? 0.8 : (1.0 - r/radius) * 1.5 + 0.5;
    
    const randomX = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * randomness;
    const randomY = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * randomness * (isCore ? 0.8 : 0.15); 
    const randomZ = Math.pow(Math.random(), randomnessPower) * (Math.random() < 0.5 ? 1 : -1) * randomness;
    
    positions[i3] = Math.cos(branchAngle + spinAngle) * r + randomX;
    // Galaxy visually sits slightly below the orbital plane
    positions[i3 + 1] = randomY + SYSTEM_Y_OFFSET - 3.5; 
    positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * r + randomZ;
    
    // Color mixing based on distance and role (core vs dust lane vs young stars)
    let finalColor;
    
    if (r < 3) {
      finalColor = coreColor;
    } else {
      // Create dark dust lanes by mixing a dark brown
      const isDustLine = Math.abs(randomY) < 0.05 && Math.random() < 0.4;
      if (isDustLine) {
        finalColor = dustColor;
      } else {
        // Gradient from core to deep space blue
        finalColor = coreColor.clone().lerp(edgeColor, r / radius);
        
        // Occasional young blue stars
        if (Math.random() > 0.95 && r > 10 && !isCore) {
          finalColor = new THREE.Color(0x88bbff);
        }
      }
    }
    
    colors[i3] = finalColor.r;
    colors[i3 + 1] = finalColor.g;
    colors[i3 + 2] = finalColor.b;
    
    // Variable star sizes
    sizes[i] = (Math.random() * 0.4 + 0.1) * (isCore ? 1.5 : 1.0);
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  
  // Soft round star texture
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(8, 8, 0, 8, 8, 8);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.3, 'rgba(255,255,255,0.8)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 16, 16);
  
  const particleTexture = new THREE.CanvasTexture(canvas);

  const material = new THREE.PointsMaterial({
    size: 0.2, // realistic subtle stars
    vertexColors: true,
    map: particleTexture,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.8
  });

  galaxyParticles = new THREE.Points(geometry, material);
  scene.add(galaxyParticles);
}

function createBackgroundNebulas() {
  const nebulaTex = createNebulaTexture();
  const nebulaGeo = new THREE.PlaneGeometry(50, 50);
  
  // Muted, realistic deep space nebula colors (Orion/Carina nebula vibes)
  const colors = [0x5c2b29, 0x1d2e42, 0x3d1f3b, 0x182c25];
  
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: nebulaTex,
      transparent: true,
      opacity: 0.05 + Math.random() * 0.04,
      color: colors[i],
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    
    const nebula = new THREE.Mesh(nebulaGeo, mat);
    
    nebula.position.set(
      (Math.random() - 0.5) * 60,
      (Math.random() - 0.5) * 30 + SYSTEM_Y_OFFSET,
      -30 - Math.random() * 20
    );
    
    nebula.rotation.z = Math.random() * Math.PI * 2;
    const scale = 1.0 + Math.random() * 1.5;
    nebula.scale.set(scale, scale, 1);
    
    nebula.lookAt(0, SYSTEM_Y_OFFSET, 0);
    
    scene.add(nebula);
    nebulaClouds.push(nebula);
  }
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

export function animate(updateCallback) {
  function loop() {
    requestAnimationFrame(loop);
    const delta = clock.getDelta();
    const elapsed = clock.getElapsedTime();

    if (controls) {
      controls.autoRotate = true;
      controls.autoRotateSpeed = 0.3; // slower, majestic rotation
      controls.update();
    }

    if (galaxyParticles) {
      galaxyParticles.rotation.y = elapsed * 0.01;
    }
    
    nebulaClouds.forEach((cloud, i) => {
      cloud.rotation.z += delta * 0.005 * (i % 2 === 0 ? 1 : -1);
    });

    if (updateCallback) updateCallback(delta, elapsed);

    renderer.render(scene, camera);
  }
  loop();
}

export function getScene() { return scene; }
export function getCamera() { return camera; }
