// =============================================
//  3D Role Nodes — Photorealistic Planets
// =============================================
import * as THREE from 'three';
import { SYSTEM_Y_OFFSET } from './scene.js';

// Physical planet mappings based on role color legacy
const PLANET_TYPES = {
  ceo:      { color: 0xc96030, type: 'rocky', hasAtmosphere: true,  hasRings: false, name: 'CEO', icon: '👑', css: 'ceo' },
  designer: { color: 0xba306e, type: 'gas',   hasAtmosphere: true,  hasRings: true,  name: 'Designer', icon: '🎨', css: 'designer' },
  eng:      { color: 0x225588, type: 'earth', hasAtmosphere: true,  hasRings: false, name: 'Eng Manager', icon: '⚙️', css: 'eng' },
  qa:       { color: 0x4a7c59, type: 'gas',   hasAtmosphere: true,  hasRings: false, name: 'QA', icon: '🧪', css: 'qa' },
  release:  { color: 0x6a4c93, type: 'rocky', hasAtmosphere: false, hasRings: true,  name: 'Release', icon: '🚀', css: 'release' },
  doc:      { color: 0x56a6a6, type: 'ice',   hasAtmosphere: true,  hasRings: false, name: 'Doc Eng', icon: '📝', css: 'doc' },
};

export const ROLES = Object.keys(PLANET_TYPES).map(id => ({ id, ...PLANET_TYPES[id] }));

const RING_RADIUS = 6.5;
const NODE_RADIUS = 0.75;

let roleNodes = [];
let planetMeshes = [];
let atmosphereMeshes = [];
let ringMeshes = [];
let labelSprites = [];
let particleSystems = [];
let planetLights = [];

// Procedural Planet Texture Generator (Gas Giants & Rocky Planets)
function createPlanetTexture(colorHex, type) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  
  const baseColor = new THREE.Color(colorHex);
  ctx.fillStyle = '#' + baseColor.getHexString();
  ctx.fillRect(0, 0, 1024, 512);
  
  const imgData = ctx.getImageData(0,0,1024,512);
  const data = imgData.data;
  
  // Custom simple 2D noise for better geology
  const snoise = (x, y) => Math.sin(x*1.5 + Math.cos(y*2.1)) * Math.cos(y*1.2 + Math.sin(x*1.8));
  
  for(let i=0; i<data.length; i+=4) {
    const x = (i/4) % 1024;
    const y = Math.floor((i/4) / 1024);
    const u = x / 1024;
    const v = y / 512;
    
    let noise = 0;
    
    if (type === 'gas' || type === 'ice') {
      const band = Math.sin(v * Math.PI * 15 + Math.sin(u * Math.PI * 6) * 0.3);
      noise = band * 0.7 + (Math.random() - 0.5) * 0.3;
    } else {
      const nx = u * Math.PI * 10;
      const ny = v * Math.PI * 10;
      const n1 = snoise(nx, ny);
      const n2 = snoise(nx * 2.5, ny * 2.5) * 0.5;
      noise = (n1 + n2);
      if (type === 'earth') noise = noise > 0.0 ? 0.8 : -0.3; // Distinguish oceans/land
    }
    
    const intensity = (noise * 0.4); 
    
    data[i] = Math.max(0, Math.min(255, data[i] + intensity * 120));
    data[i+1] = Math.max(0, Math.min(255, data[i+1] + intensity * 120));
    data[i+2] = Math.max(0, Math.min(255, data[i+2] + intensity * 120));
  }
  
  ctx.putImageData(imgData, 0, 0);
  
  const diffuseMap = new THREE.CanvasTexture(canvas);
  diffuseMap.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(canvas); // reuse same texture for bump
  
  return { diffuseMap, bumpMap };
}

// Procedural Saturn-like rings texture
function createRingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; 
  canvas.height = 2;
  const ctx = canvas.getContext('2d');
  
  for(let i = 0; i < 512; i++) {
    const isGap = Math.random() > 0.85 || (i > 300 && i < 330) || (i > 450 && i < 480);
    const density = isGap ? 0 : Math.random() * 0.6 + 0.2;
    ctx.fillStyle = `rgba(220, 210, 190, ${density})`;
    ctx.fillRect(i, 0, 1, 2);
  }
  
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

// Rayleigh Scattering fake atmosphere shader
const AtmosphereShader = {
  vertexShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    uniform vec3 color;
    uniform float targetOpacity;
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);

      // Fresnel rim
      float fresnel = 1.0 - max(dot(viewDir, normal), 0.0);
      fresnel = pow(fresnel, 3.0);
      
      gl_FragColor = vec4(color, fresnel * targetOpacity);
    }
  `
};

export function createRoleNodes(scene) {
  roleNodes = [];
  planetMeshes = [];
  atmosphereMeshes = [];
  ringMeshes = [];
  labelSprites = [];
  particleSystems = [];
  planetLights = [];

  const sphereGeo = new THREE.SphereGeometry(NODE_RADIUS, 64, 64);

  ROLES.forEach((role, i) => {
    const angle = (i / ROLES.length) * Math.PI * 2 - Math.PI / 2;
    const radiusVar = RING_RADIUS + (Math.random() - 0.5);
    const x = Math.cos(angle) * radiusVar;
    const z = Math.sin(angle) * radiusVar;
    const y = SYSTEM_Y_OFFSET + (Math.random() - 0.5) * 1.5;

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.userData = { roleId: role.id, state: 'idle', index: i };

    // 1. Planet Mesh (Physically based)
    const { diffuseMap, bumpMap } = createPlanetTexture(role.color, role.type);
    
    // Set roughness based on type
    let roughness = 0.8;
    let metalness = 0.0;
    if (role.type === 'earth') roughness = 0.3; // glossy oceans
    if (role.type === 'ice') { roughness = 0.2; metalness = 0.1; }
    
    const planetMat = new THREE.MeshStandardMaterial({
      map: diffuseMap,
      bumpMap: bumpMap,
      bumpScale: 0.015,
      roughness: roughness,
      metalness: metalness,
    });

    const planet = new THREE.Mesh(sphereGeo, planetMat);
    // initial rotation tilt
    planet.rotation.z = (Math.random() - 0.5) * 0.4;
    group.add(planet);
    planetMeshes.push(planet);

    // 2. Realistic Atmosphere
    if (role.hasAtmosphere) {
      const atmosGeo = new THREE.SphereGeometry(NODE_RADIUS * 1.05, 64, 64);
      const atmosMat = new THREE.ShaderMaterial({
        vertexShader: AtmosphereShader.vertexShader,
        fragmentShader: AtmosphereShader.fragmentShader,
        uniforms: {
          color: { value: new THREE.Color(role.color).multiplyScalar(1.5) }, // brighter halo
          targetOpacity: { value: 0.3 }
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const atmosphere = new THREE.Mesh(atmosGeo, atmosMat);
      group.add(atmosphere);
      atmosphereMeshes.push(atmosphere);
    } else {
      atmosphereMeshes.push(null);
    }

    // 3. Realistic Asteroid/Dust Rings
    if (role.hasRings) {
      const ringGeo = new THREE.RingGeometry(NODE_RADIUS * 1.4, NODE_RADIUS * 2.2, 64);
      // Adjust geometry so u,v mapping works radially 
      const pos = ringGeo.attributes.position;
      const v3 = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v3.fromBufferAttribute(pos, i);
        // length maps from 1.4 to 2.2 -> normalize 0 to 1 for u
        const u = (v3.length() - (NODE_RADIUS * 1.4)) / (NODE_RADIUS * 2.2 - NODE_RADIUS * 1.4);
        ringGeo.attributes.uv.setXY(i, u, 0.5);
      }
      
      const ringMat = new THREE.MeshStandardMaterial({
        map: createRingTexture(),
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.9,
        color: new THREE.Color(0xdcd2be), // Dusty natural color
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      
      // Tilt like saturn
      ring.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
      ring.rotation.y = (Math.random() - 0.5) * 0.5;
      
      // Shadow casting from planet onto rings
      ring.receiveShadow = true;
      planet.castShadow = true;
      // Note: we can add shadow map setup to renderer in the future
      
      group.add(ring);
      ringMeshes.push(ring);
    } else {
      ringMeshes.push(null);
    }

    // 4. Activity Point Light (very subtle for realism)
    const pLight = new THREE.PointLight(role.color, 0, 5);
    group.add(pLight);
    planetLights.push(pLight);

    // 5. Data Flow Orbits (Sci-fi touch, hidden when idle)
    // To maintain realism, active indicators are minimalist sweeping arcs
    const arcGeo = new THREE.TorusGeometry(NODE_RADIUS * 1.2, 0.005, 4, 64, Math.PI);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0x00ffff,
      transparent: true,
      opacity: 0.0, // hidden initially
      blending: THREE.AdditiveBlending
    });
    const arcSystem = new THREE.Mesh(arcGeo, arcMat);
    arcSystem.rotation.x = Math.PI/2;
    group.add(arcSystem);
    particleSystems.push(arcSystem);

    // 6. Text label
    const label = createTextSprite(role.icon + ' ' + role.name);
    label.position.set(0, -NODE_RADIUS - 0.8, 0);
    label.scale.set(3.0, 0.7, 1);
    group.add(label);
    labelSprites.push(label);

    scene.add(group);
    roleNodes.push(group);
  });

  // Central Sun
  createCenterCore(scene);

  return roleNodes;
}

function createCenterCore(scene) {
  const coreGroup = new THREE.Group();
  coreGroup.position.y = SYSTEM_Y_OFFSET;
  
  // Soft massive flare (Galactic Core) instead of a hard sphere
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  
  // Create a realistic intense star/core glow
  const gradient = ctx.createRadialGradient(256, 256, 10, 256, 256, 256);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');       // Blinding white center
  gradient.addColorStop(0.15, 'rgba(255, 240, 210, 0.9)');  // Hot yellow
  gradient.addColorStop(0.4, 'rgba(200, 120, 60, 0.4)');    // Warm orange/brown falloff
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  
  const map = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({
    map: map,
    color: 0xffffff,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 1.0
  });
  
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(12, 12, 1); // Large soft galactic glow
  coreGroup.add(sprite);

  // Invisible tiny sphere for logical reference
  const invisibleGeo = new THREE.SphereGeometry(0.1);
  const invisibleMat = new THREE.MeshBasicMaterial({visible: false});
  const core = new THREE.Mesh(invisibleGeo, invisibleMat);
  coreGroup.add(core);
  
  coreGroup.userData = { isHub: true, corona: sprite };
  scene.add(coreGroup);
  window.__centerCore = coreGroup;
}

function createTextSprite(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(5, 5, 8, 0.6)';
  ctx.roundRect(0, 32, 512, 64, 8);
  ctx.fill();

  ctx.font = '500 32px Inter, sans-serif';
  ctx.fillStyle = '#cccccc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  return new THREE.Sprite(mat);
}

// State management for Planets
export function setRoleState(roleId, state) {
  const node = roleNodes.find(n => n.userData.roleId === roleId);
  if (!node) return;

  node.userData.state = state;
  const idx = node.userData.index;

  const planet = planetMeshes[idx];
  const atmos = atmosphereMeshes[idx];
  const sweepArc = particleSystems[idx];
  const light = planetLights[idx];

  switch (state) {
    case 'idle':
      planet.material.emissive.setHex(0x000000);
      planet.material.emissiveIntensity = 0;
      if(atmos) atmos.material.uniforms.targetOpacity.value = 0.3;
      sweepArc.material.opacity = 0;
      light.intensity = 0;
      break;
    case 'thinking':
      // Subtle pulse on the night side via emissive
      planet.material.emissive.setHex(ROLES[idx].color);
      planet.material.emissiveIntensity = 0.2; // dim pulse
      if(atmos) atmos.material.uniforms.targetOpacity.value = 0.6;
      sweepArc.material.opacity = 0.5;
      light.intensity = 2; // slight local illumination
      break;
    case 'active':
      planet.material.emissiveIntensity = 0.4;
      if(atmos) atmos.material.uniforms.targetOpacity.value = 0.9;
      sweepArc.material.opacity = 1.0;
      light.intensity = 5;
      break;
    case 'complete':
      planet.material.emissive.setHex(0x1088ff);
      planet.material.emissiveIntensity = 0.1;
      if(atmos) {
        atmos.material.uniforms.color.value = new THREE.Color(0x1088ff);
        atmos.material.uniforms.targetOpacity.value = 0.4;
      }
      sweepArc.material.opacity = 0.2;
      light.color.setHex(0x1088ff);
      light.intensity = 1;
      break;
  }
}

export function updateRoleAnimations(delta, elapsed) {
  // Update sun corona
  if (window.__centerCore && window.__centerCore.userData.corona) {
    const s = 1.0 + Math.sin(elapsed * 2) * 0.02;
    window.__centerCore.userData.corona.scale.set(s, s, s);
  }

  roleNodes.forEach((node, i) => {
    const state = node.userData.state;
    const planet = planetMeshes[i];
    const ring = ringMeshes[i];
    const sweepArc = particleSystems[i];

    // Smooth orbital float
    node.position.y = SYSTEM_Y_OFFSET + Math.sin(elapsed * 0.5 + i * 2.1) * 0.2;

    // Fast rotation mapping (makes planets look alive)
    planet.rotation.y += delta * 0.05;

    // Rotate dusty rings
    if(ring) ring.rotation.z -= delta * 0.02;

    // Sweep arc for active states
    if (state === 'active' || state === 'thinking') {
      sweepArc.rotation.z += delta * (state === 'active' ? 5 : 2);
    }

    // Emissive pulsing for activity
    if (state === 'thinking' || state === 'active') {
      const pulseSpeed = state === 'active' ? 4 : 2;
      planet.material.emissiveIntensity = (state === 'active' ? 0.3 : 0.1) + Math.sin(elapsed * pulseSpeed) * 0.1;
      planetLights[i].intensity = (state === 'active' ? 5 : 2) + Math.sin(elapsed * pulseSpeed) * 1.5;
    }
  });
}

export function getRoleNodes() { return roleNodes; }
