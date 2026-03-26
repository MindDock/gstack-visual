// =============================================
//  Animated Connection Lines (Realistic Data Flows)
// =============================================
import * as THREE from 'three';
import { ROLES } from './roles-3d.js';
import { SYSTEM_Y_OFFSET } from './scene.js';

const RING_RADIUS = 6.5;
let connectionLines = [];
let flowParticles = [];
let activeConnection = -1;

export function createConnections(scene) {
  connectionLines = [];
  flowParticles = [];

  // Create connections between sequential roles
  for (let i = 0; i < ROLES.length; i++) {
    const nextIdx = (i + 1) % ROLES.length;
    const angle1 = (i / ROLES.length) * Math.PI * 2 - Math.PI / 2;
    const angle2 = (nextIdx / ROLES.length) * Math.PI * 2 - Math.PI / 2;
    
    const p1 = new THREE.Vector3(Math.cos(angle1) * RING_RADIUS, SYSTEM_Y_OFFSET, Math.sin(angle1) * RING_RADIUS);
    const p2 = new THREE.Vector3(Math.cos(angle2) * RING_RADIUS, SYSTEM_Y_OFFSET, Math.sin(angle2) * RING_RADIUS);

    // Arc connection line - dip down strongly towards center
    const mid = new THREE.Vector3().lerpVectors(p1, p2, 0.5);
    mid.multiplyScalar(0.4); 
    mid.y = SYSTEM_Y_OFFSET - 2.5; 

    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2);
    const points = curve.getPoints(50);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);

    // Realistic faint tether
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x3a4a6a, // dim metallic blue
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(lineGeo, lineMat);
    line.userData = { fromIdx: i, toIdx: nextIdx, curve };
    scene.add(line);
    connectionLines.push(line);

    // Data packets (small intense streaks)
    createFlowParticles(scene, curve, ROLES[i].color, i);
  }

  // Radial tethers to central sun
  for (let i = 0; i < ROLES.length; i++) {
    const angle = (i / ROLES.length) * Math.PI * 2 - Math.PI / 2;
    const p = new THREE.Vector3(Math.cos(angle) * RING_RADIUS, SYSTEM_Y_OFFSET, Math.sin(angle) * RING_RADIUS);

    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, SYSTEM_Y_OFFSET, 0), new THREE.Vector3(p.x * 0.5, SYSTEM_Y_OFFSET - 1.0, p.z * 0.5), p);
    const points = curve.getPoints(30);
    const lineGeo = new THREE.BufferGeometry().setFromPoints(points);

    // Barely visible gravitational/data tether
    const lineMat = new THREE.LineBasicMaterial({
      color: ROLES[i].color,
      transparent: true,
      opacity: 0.03,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Line(lineGeo, lineMat));
  }
}

function createFlowParticles(scene, curve, color, index) {
  // Fewer, faster packets for realism
  const packetCount = 8; 
  const packetGeo = new THREE.BufferGeometry();
  const packetPositions = new Float32Array(packetCount * 3);
  const packetOffsets = [];
  const packetSpeeds = [];

  for (let p = 0; p < packetCount; p++) {
    packetOffsets.push(Math.random());
    packetSpeeds.push(0.8 + Math.random() * 0.7); // High speed communication
    packetPositions[p * 3] = 0;
    packetPositions[p * 3 + 1] = 0;
    packetPositions[p * 3 + 2] = 0;
  }

  packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPositions, 3));
  packetGeo.userData = { offsets: packetOffsets, speeds: packetSpeeds, curve };

  // Generate streak texture instead of blurry circle
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 4;
  const ctx = canvas.getContext('2d');
  
  const gradient = ctx.createLinearGradient(0, 0, 32, 0);
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(0.5, '#ffffff');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 4);
  const packetTex = new THREE.CanvasTexture(canvas);

  const packetMat = new THREE.PointsMaterial({
    color: color, 
    map: packetTex,
    size: 0.8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const packetSys = new THREE.Points(packetGeo, packetMat);
  scene.add(packetSys);
  flowParticles.push(packetSys);
}

export function setActiveConnection(fromIdx) {
  activeConnection = fromIdx;

  connectionLines.forEach((line, i) => {
    if (i === fromIdx) {
      line.material.color.setHex(ROLES[fromIdx].color);
      line.material.opacity = 0.6;
    } else if (i < fromIdx) {
      line.material.color.setHex(0x55aaee); 
      line.material.opacity = 0.25;
    } else {
      line.material.color.setHex(0x3a4a6a);
      line.material.opacity = 0.15;
    }
  });
}

export function resetConnections() {
  activeConnection = -1;
  connectionLines.forEach(line => {
    line.material.color.setHex(0x3a4a6a);
    line.material.opacity = 0.15;
  });
  flowParticles.forEach(p => p.material.opacity = 0);
}

export function updateConnections(delta, elapsed) {
  flowParticles.forEach((system, i) => {
    if (i !== activeConnection) {
      system.material.opacity *= 0.8; // Quick fade
      return;
    }

    system.material.opacity = 0.9;
    
    const geo = system.geometry;
    const positions = geo.attributes.position.array;
    const offsets = geo.userData.offsets;
    const speeds = geo.userData.speeds;
    const curve = geo.userData.curve;

    for (let p = 0; p < offsets.length; p++) {
      // Speed up flow 
      offsets[p] = (offsets[p] + delta * speeds[p]) % 1;
      
      const t = offsets[p];
      const point = curve.getPoint(t);
      
      positions[p * 3] = point.x;
      positions[p * 3 + 1] = point.y;
      positions[p * 3 + 2] = point.z;
    }
    geo.attributes.position.needsUpdate = true;
  });
}
