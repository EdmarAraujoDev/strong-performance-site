import * as THREE from 'three';

/**
 * Meta oficial do Desafio da Pista (em segundos).
 * Ajuste este valor para deixar o desafio mais fácil ou mais difícil.
 */
export const TARGET_TIME_SECONDS = 17.5;

export const TRACK_HALF_WIDTH = 6.2;
export const OFF_TRACK_THRESHOLD_SQ = (TRACK_HALF_WIDTH - 0.3) * (TRACK_HALF_WIDTH - 0.3);
export const TRACK_SEGMENTS = 180;

export interface CheckpointDef {
  id: string;
  indexLabel: string;
  systemName: string;
  t: number;
  x: number;
  z: number;
  rotY: number;
}

/**
 * Traçado fechado técnico (~470 unidades): reta principal (+Z), 2 curvas rápidas, chicane/S e retorno largo.
 */
const CIRCUIT_CONTROL_POINTS = [
  new THREE.Vector3(0, 0, -18),    // Entrada da reta principal
  new THREE.Vector3(0, 0, 33),     // Reta principal após largada (t ~ 0)
  new THREE.Vector3(31, 0, 79),    // Curva 1 rápida à esquerda (+X)
  new THREE.Vector3(82, 0, 84),    // Reta oposta entrada do S
  new THREE.Vector3(105, 0, 44),   // Chicane perna 1
  new THREE.Vector3(77, 0, 10),    // Chicane perna 2
  new THREE.Vector3(108, 0, -31),  // Curva rápida 2
  new THREE.Vector3(72, 0, -72),   // Curva de retorno larga
  new THREE.Vector3(15, 0, -61),   // Retorno para reta principal
];

export const CIRCUIT_CURVE = new THREE.CatmullRomCurve3(
  CIRCUIT_CONTROL_POINTS,
  true,
  'catmullrom',
  0.5
);

export const TRACK_LENGTH = CIRCUIT_CURVE.getLength();

// Amostra plana (x, z) pré-calculada para detecção de saída de pista sem alocação
export const TRACK_CENTERLINE_XZ = new Float32Array(TRACK_SEGMENTS * 2);
for (let i = 0; i < TRACK_SEGMENTS; i++) {
  const pt = CIRCUIT_CURVE.getPointAt(i / TRACK_SEGMENTS);
  TRACK_CENTERLINE_XZ[i * 2] = pt.x;
  TRACK_CENTERLINE_XZ[i * 2 + 1] = pt.z;
}

function buildCheckpoint(
  id: string,
  indexLabel: string,
  systemName: string,
  t: number
): CheckpointDef {
  const pt = CIRCUIT_CURVE.getPointAt(t);
  const tan = CIRCUIT_CURVE.getTangentAt(t);
  return {
    id,
    indexLabel,
    systemName,
    t,
    x: pt.x,
    z: pt.z,
    rotY: Math.atan2(tan.x, tan.z),
  };
}

export const CIRCUIT_CHECKPOINTS: CheckpointDef[] = [
  buildCheckpoint('motor', '01', 'MOTOR', 0.2),
  buildCheckpoint('suspensao', '02', 'SUSPENSÃO', 0.4),
  buildCheckpoint('freios', '03', 'FREIOS', 0.6),
  buildCheckpoint('eletrica', '04', 'ELÉTRICA', 0.8),
];

// Largada e chegada na reta principal (t = 0)
const startPt = CIRCUIT_CURVE.getPointAt(0);
const startTan = CIRCUIT_CURVE.getTangentAt(0);
export const START_LINE = {
  x: startPt.x,
  z: startPt.z,
  heading: Math.atan2(startTan.x, startTan.z),
  spawnX: startPt.x - startTan.x * 5.0,
  spawnZ: startPt.z - startTan.z * 5.0,
};

export function createAsphaltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Asfalto escuro limpo
    ctx.fillStyle = '#262B35';
    ctx.fillRect(0, 0, 512, 512);

    // Zebras laranja #FF6B00 e branco nas bordas (esquerda e direita em U)
    const curbWidth = 28;
    const stripeCount = 8;
    const stripeH = 512 / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#FF6B00' : '#FFFFFF';
      ctx.fillRect(0, i * stripeH, curbWidth, stripeH);
      ctx.fillRect(512 - curbWidth, i * stripeH, curbWidth, stripeH);
    }

    // Linhas laterais brancas contínuas
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(curbWidth + 4, 0, 8, 512);
    ctx.fillRect(512 - curbWidth - 12, 0, 8, 512);

    // Faixa central tracejada sutil
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(253, i * 128 + 20, 6, 72);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, Math.round(TRACK_LENGTH / 14));
  tex.needsUpdate = true;
  return tex;
}

export function createFinishLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cols = 16;
    const rows = 4;
    const cw = 256 / cols;
    const ch = 64 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFFFF' : '#111317';
        ctx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Constrói uma única BufferGeometry de faixa (ribbon) acompanhando a curva fechada.
 */
export function createTrackRibbonGeometry(): THREE.BufferGeometry {
  const count = TRACK_SEGMENTS;
  const positions = new Float32Array((count + 1) * 2 * 3);
  const uvs = new Float32Array((count + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= count; i++) {
    const t = (i % count) / count;
    const pt = CIRCUIT_CURVE.getPointAt(t);
    const tan = CIRCUIT_CURVE.getTangentAt(t);
    // Normal lateral no plano XZ
    const nx = -tan.z;
    const nz = tan.x;
    const len = Math.hypot(nx, nz) || 1;
    const rx = (nx / len) * TRACK_HALF_WIDTH;
    const rz = (nz / len) * TRACK_HALF_WIDTH;

    const base = i * 6;
    positions[base] = pt.x - rx;
    positions[base + 1] = 0.02;
    positions[base + 2] = pt.z - rz;
    positions[base + 3] = pt.x + rx;
    positions[base + 4] = 0.02;
    positions[base + 5] = pt.z + rz;

    const uvBase = i * 4;
    const vCoord = i / count;
    uvs[uvBase] = 0;
    uvs[uvBase + 1] = vCoord;
    uvs[uvBase + 2] = 1;
    uvs[uvBase + 3] = vCoord;

    if (i < count) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Distância quadrada mínima até a linha central da pista (zero alocação).
 */
export function computeTrackMinDistSq(x: number, z: number): number {
  let minSq = Infinity;
  for (let i = 0; i < TRACK_CENTERLINE_XZ.length; i += 2) {
    const dx = x - TRACK_CENTERLINE_XZ[i];
    const dz = z - TRACK_CENTERLINE_XZ[i + 1];
    const sq = dx * dx + dz * dz;
    if (sq < minSq) minSq = sq;
  }
  return minSq;
}
