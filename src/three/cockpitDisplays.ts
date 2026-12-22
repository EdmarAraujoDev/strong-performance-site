import * as THREE from 'three';
import { TestDriveState } from './testDrivePhysics';
import {
  CIRCUIT_CHECKPOINTS,
  START_LINE,
  TARGET_TIME_SECONDS,
  TRACK_CENTERLINE_XZ,
  TRACK_SEGMENTS,
} from './trackCircuit';

// Constantes de ajuste fino no espaço local de carVisual (+X esquerda, +Y cima, +Z frente)
export const CLUSTER_POS = new THREE.Vector3(0.36, 0.72, 0.56);
export const CLUSTER_ROT = new THREE.Euler(-0.18, Math.PI, 0);
export const CLUSTER_SIZE = { width: 0.25, height: 0.115 };

export const GPS_POS = new THREE.Vector3(0.0, 0.76, 0.58);
export const GPS_ROT = new THREE.Euler(-0.08, Math.PI + 0.14, 0);
export const GPS_SIZE = { width: 0.26, height: 0.14 };

const UPDATE_INTERVAL_SEC = 0.05; // Alterna Cluster e GPS (~10 FPS cada, nunca 2 uploads no mesmo frame)

// Pré-cálculo único do bounding box da pista para o minimapa (zero alocação no loop)
let trackMinX = Infinity;
let trackMaxX = -Infinity;
let trackMinZ = Infinity;
let trackMaxZ = -Infinity;
for (let i = 0; i < TRACK_SEGMENTS; i++) {
  const x = TRACK_CENTERLINE_XZ[i * 2];
  const z = TRACK_CENTERLINE_XZ[i * 2 + 1];
  if (x < trackMinX) trackMinX = x;
  if (x > trackMaxX) trackMaxX = x;
  if (z < trackMinZ) trackMinZ = z;
  if (z > trackMaxZ) trackMaxZ = z;
}
const TRACK_MID_X = (trackMinX + trackMaxX) * 0.5;
const TRACK_MID_Z = (trackMinZ + trackMaxZ) * 0.5;
const TRACK_SPAN = Math.max(trackMaxX - trackMinX, trackMaxZ - trackMinZ, 1);

const MAP_BOX_X = 8;
const MAP_BOX_Y = 8;
const MAP_BOX_W = 104;
const MAP_BOX_H = 122;
const MAP_CENTER_X = MAP_BOX_X + MAP_BOX_W * 0.5;
const MAP_CENTER_Y = MAP_BOX_Y + MAP_BOX_H * 0.5;
const MAP_SCALE = (Math.min(MAP_BOX_W, MAP_BOX_H) - 16) / TRACK_SPAN;

function toMapX(worldX: number): number {
  return MAP_CENTER_X - (worldX - TRACK_MID_X) * MAP_SCALE;
}

function toMapY(worldZ: number): number {
  return MAP_CENTER_Y - (worldZ - TRACK_MID_Z) * MAP_SCALE;
}

export interface CockpitDisplaysController {
  clusterMesh: THREE.Mesh;
  gpsMesh: THREE.Mesh;
  setVisible: (visible: boolean) => void;
  alignToMeshes: (
    carVisual: THREE.Object3D,
    clusterTarget: THREE.Mesh | null,
    gpsTarget: THREE.Mesh | null
  ) => void;
  update: (
    state: TestDriveState,
    mode: 'SHOWROOM' | 'TEST_DRIVE' | 'FINISHED',
    nowSec: number
  ) => void;
  dispose: () => void;
}

export function createCockpitDisplays(): CockpitDisplaysController {
  // 1. Painel Digital de Velocidade & RPM (256x128)
  const clusterCanvas = document.createElement('canvas');
  clusterCanvas.width = 256;
  clusterCanvas.height = 128;
  const clusterCtx = clusterCanvas.getContext('2d')!;
  const clusterTex = new THREE.CanvasTexture(clusterCanvas);
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  clusterTex.generateMipmaps = false;
  clusterTex.minFilter = THREE.LinearFilter;
  clusterTex.magFilter = THREE.LinearFilter;

  const clusterGeo = new THREE.PlaneGeometry(CLUSTER_SIZE.width, CLUSTER_SIZE.height);
  const clusterMat = new THREE.MeshBasicMaterial({
    map: clusterTex,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const clusterMesh = new THREE.Mesh(clusterGeo, clusterMat);
  clusterMesh.position.copy(CLUSTER_POS);
  clusterMesh.rotation.copy(CLUSTER_ROT);
  clusterMesh.visible = false;

  // 2. Tela de GPS Central (256x160)
  const gpsCanvas = document.createElement('canvas');
  gpsCanvas.width = 256;
  gpsCanvas.height = 160;
  const gpsCtx = gpsCanvas.getContext('2d')!;
  const gpsTex = new THREE.CanvasTexture(gpsCanvas);
  gpsTex.colorSpace = THREE.SRGBColorSpace;
  gpsTex.generateMipmaps = false;
  gpsTex.minFilter = THREE.LinearFilter;
  gpsTex.magFilter = THREE.LinearFilter;

  // Pré-renderiza o fundo estático do GPS + traçado da pista uma única vez (zero path stroke no loop)
  const gpsBgCanvas = document.createElement('canvas');
  gpsBgCanvas.width = 256;
  gpsBgCanvas.height = 160;
  const gpsBgCtx = gpsBgCanvas.getContext('2d')!;
  gpsBgCtx.fillStyle = '#0A0D14';
  gpsBgCtx.fillRect(0, 0, 256, 160);
  gpsBgCtx.strokeStyle = '#1E293B';
  gpsBgCtx.lineWidth = 2;
  gpsBgCtx.strokeRect(2, 2, 252, 156);
  gpsBgCtx.fillStyle = '#0F1522';
  gpsBgCtx.fillRect(MAP_BOX_X, MAP_BOX_Y, MAP_BOX_W, MAP_BOX_H);
  gpsBgCtx.strokeStyle = '#1E293B';
  gpsBgCtx.lineWidth = 1;
  gpsBgCtx.strokeRect(MAP_BOX_X, MAP_BOX_Y, MAP_BOX_W, MAP_BOX_H);
  gpsBgCtx.beginPath();
  for (let i = 0; i < TRACK_SEGMENTS; i++) {
    const px = toMapX(TRACK_CENTERLINE_XZ[i * 2]);
    const py = toMapY(TRACK_CENTERLINE_XZ[i * 2 + 1]);
    if (i === 0) gpsBgCtx.moveTo(px, py);
    else gpsBgCtx.lineTo(px, py);
  }
  gpsBgCtx.closePath();
  gpsBgCtx.strokeStyle = '#475569';
  gpsBgCtx.lineWidth = 4;
  gpsBgCtx.stroke();
  const bgStartX = toMapX(START_LINE.x);
  const bgStartY = toMapY(START_LINE.z);
  gpsBgCtx.fillStyle = '#FFFFFF';
  gpsBgCtx.fillRect(bgStartX - 4, bgStartY - 2, 8, 4);

  const gpsGeo = new THREE.PlaneGeometry(GPS_SIZE.width, GPS_SIZE.height);
  const gpsMat = new THREE.MeshBasicMaterial({
    map: gpsTex,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const gpsMesh = new THREE.Mesh(gpsGeo, gpsMat);
  gpsMesh.position.copy(GPS_POS);
  gpsMesh.rotation.copy(GPS_ROT);
  gpsMesh.visible = false;

  let lastDrawSec = -1;
  let drawClusterNext = true;
  const tmpBox = new THREE.Box3();
  const tmpCenter = new THREE.Vector3();
  const tmpSize = new THREE.Vector3();

  const drawCluster = (state: TestDriveState, nowSec: number) => {
    const ctx = clusterCtx;
    ctx.fillStyle = '#0A0D14';
    ctx.fillRect(0, 0, 256, 128);

    // Moldura sutil
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 252, 124);

    // Marcha virtual + Velocidade digital
    const absSpeed = Math.abs(state.speed);
    const kmh = Math.round(absSpeed * 6.9);
    let gear = 'N';
    if (state.speed < -0.3) gear = 'R';
    else if (absSpeed >= 0.3) {
      const g = Math.min(6, Math.max(1, Math.ceil((absSpeed / 26) * 6)));
      gear = `${g}`;
    }

    // Barra de RPM dinâmica no topo
    const rpmNorm = Math.min(1, Math.max(0.08, absSpeed / 26));
    ctx.fillStyle = '#161E2E';
    ctx.fillRect(14, 14, 228, 12);

    const activeSegments = Math.round(rpmNorm * 18);
    for (let i = 0; i < 18; i++) {
      if (i < activeSegments) {
        if (i < 10) ctx.fillStyle = '#22C55E';
        else if (i < 15) ctx.fillStyle = '#FF6B00';
        else ctx.fillStyle = '#EF4444';
      } else {
        ctx.fillStyle = '#1E293B';
      }
      ctx.fillRect(16 + i * 12.5, 16, 9.5, 8);
    }

    // Velocidade grande no centro
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 46px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${kmh}`, 114, 66);

    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('KM/H', 114, 98);

    // Caixa da Marcha à direita
    ctx.fillStyle = '#131926';
    ctx.fillRect(184, 40, 56, 54);
    ctx.strokeStyle = '#FF6B00';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(184, 40, 56, 54);
    ctx.fillStyle = '#FF6B00';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(gear, 212, 69);

    // Indicador de FREIO à esquerda
    if (state.isBraking || state.isDrifting) {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(14, 44, 52, 22);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('FREIO', 40, 56);
    } else {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(14, 44, 52, 22);
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('M-PRO', 40, 56);
    }

    // Alerta OFF TRACK piscando na base
    if (state.isOffTrack) {
      const blink = Math.floor(nowSec * 6) % 2 === 0;
      ctx.fillStyle = blink ? '#EF4444' : '#FF6B00';
      ctx.fillRect(14, 106, 228, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('OFF TRACK', 128, 115);
    } else {
      ctx.fillStyle = '#64748B';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('STRONG PERFORMANCE', 128, 116);
    }

    clusterTex.needsUpdate = true;
  };

  const drawGps = (
    state: TestDriveState,
    mode: 'SHOWROOM' | 'TEST_DRIVE' | 'FINISHED'
  ) => {
    const ctx = gpsCtx;
    ctx.drawImage(gpsBgCanvas, 0, 0);

    // Próximo setor/alvo em laranja #FF6B00
    const hasPendingGate = state.nextCheckpointIndex < CIRCUIT_CHECKPOINTS.length;
    const targetWorldX = hasPendingGate
      ? CIRCUIT_CHECKPOINTS[state.nextCheckpointIndex].x
      : START_LINE.x;
    const targetWorldZ = hasPendingGate
      ? CIRCUIT_CHECKPOINTS[state.nextCheckpointIndex].z
      : START_LINE.z;
    const gateX = toMapX(targetWorldX);
    const gateY = toMapY(targetWorldZ);
    ctx.beginPath();
    ctx.arc(gateX, gateY, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FF6B00';
    ctx.fill();

    // Seta da BMW em tempo real no minimapa
    const carMapX = toMapX(state.x);
    const carMapY = toMapY(state.z);
    const mapAngle = -Math.PI * 0.5 - state.heading;
    ctx.save();
    ctx.translate(carMapX, carMapY);
    ctx.rotate(mapAngle);
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.restore();

    // Painel de instrução à direita (x: 118..248)
    const rx = 183;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (mode === 'FINISHED') {
      const won = state.elapsedTime > 0 && state.elapsedTime <= TARGET_TIME_SECONDS;
      ctx.fillStyle = won ? '#16A34A' : '#FF6B00';
      ctx.fillRect(118, 12, 130, 114);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(won ? '✓ 5% OFF' : 'META NÃO', rx, 56);
      ctx.fillText(won ? 'LIBERADO!' : 'BATIDA', rx, 76);
    } else if (state.countdownRemaining > 0) {
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(118, 12, 130, 114);
      ctx.fillStyle = '#FF6B00';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('PREPARE-SE', rx, 40);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px monospace';
      const sec = Math.ceil(state.countdownRemaining);
      ctx.fillText(sec >= 1 ? `${sec}` : 'ACELERE!', rx, 82);
    } else if (state.isOffTrack) {
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(118, 12, 130, 114);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText('⚠', rx, 46);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('VOLTE À', rx, 76);
      ctx.fillText('PISTA!', rx, 94);
    } else {
      // Calcula instrução direcional olhando adiante na curva
      let arrowGlyph = '↑';
      let line1 = 'SIGA EM';
      let line2 = 'FRENTE';

      if (!hasPendingGate) {
        // Falta cruzar a linha de chegada
        const dx = START_LINE.x - state.x;
        const dz = START_LINE.z - state.z;
        const dist = Math.hypot(dx, dz) || 1;
        const fx = Math.sin(state.heading);
        const fz = Math.cos(state.heading);
        const leftCross = (dx * fz - dz * fx) / dist;
        if (leftCross > 0.24) {
          arrowGlyph = '↰';
          line1 = 'CURVA À';
          line2 = 'ESQUERDA';
        } else if (leftCross < -0.24) {
          arrowGlyph = '↱';
          line1 = 'CURVA À';
          line2 = 'DIREITA';
        } else {
          arrowGlyph = '↑';
          line1 = 'CRUZE A';
          line2 = 'CHEGADA!';
        }
      } else {
        // Encontra ponto mais próximo na centerline e olha ~10 segmentos adiante
        let closestIdx = 0;
        let bestDistSq = Infinity;
        for (let i = 0; i < TRACK_SEGMENTS; i++) {
          const px = TRACK_CENTERLINE_XZ[i * 2];
          const pz = TRACK_CENTERLINE_XZ[i * 2 + 1];
          const ddx = px - state.x;
          const ddz = pz - state.z;
          const dSq = ddx * ddx + ddz * ddz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            closestIdx = i;
          }
        }
        const lookIdx = (closestIdx + 10) % TRACK_SEGMENTS;
        const lx = TRACK_CENTERLINE_XZ[lookIdx * 2];
        const lz = TRACK_CENTERLINE_XZ[lookIdx * 2 + 1];
        const dx = lx - state.x;
        const dz = lz - state.z;
        const dist = Math.hypot(dx, dz) || 1;
        const fx = Math.sin(state.heading);
        const fz = Math.cos(state.heading);
        const leftCross = (dx * fz - dz * fx) / dist;

        if (leftCross > 0.22) {
          arrowGlyph = '↰';
          line1 = 'CURVA À';
          line2 = 'ESQUERDA';
        } else if (leftCross < -0.22) {
          arrowGlyph = '↱';
          line1 = 'CURVA À';
          line2 = 'DIREITA';
        }
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px sans-serif';
      ctx.fillText(arrowGlyph, rx, 44);
      ctx.fillStyle = '#E2E8F0';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(line1, rx, 86);
      ctx.fillStyle = '#FF6B00';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(line2, rx, 104);
    }

    // Rodapé fixo do GPS: SETOR X/4 + TEMPO vs META
    ctx.fillStyle = '#111827';
    ctx.fillRect(6, 134, 244, 20);
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#CBD5E1';
    const sectorLabel = hasPendingGate
      ? `SETOR ${state.nextCheckpointIndex + 1}/4`
      : 'CHEGADA';
    ctx.fillText(sectorLabel, 12, 145);

    ctx.textAlign = 'right';
    ctx.fillStyle =
      state.elapsedTime <= TARGET_TIME_SECONDS ? '#22C55E' : '#EF4444';
    ctx.fillText(
      `${state.elapsedTime.toFixed(1)}s / ${TARGET_TIME_SECONDS.toFixed(1)}s`,
      244,
      145
    );

    gpsTex.needsUpdate = true;
  };

  return {
    clusterMesh,
    gpsMesh,
    setVisible: (visible: boolean) => {
      clusterMesh.visible = visible;
      gpsMesh.visible = visible;
    },
    alignToMeshes: (carVisual, clusterTarget, gpsTarget) => {
      carVisual.updateMatrixWorld(true);
      if (clusterTarget) {
        tmpBox.setFromObject(clusterTarget);
        tmpBox.getCenter(tmpCenter);
        tmpBox.getSize(tmpSize);
        carVisual.worldToLocal(tmpCenter);
        clusterMesh.position.set(
          tmpCenter.x,
          tmpCenter.y,
          tmpCenter.z - 0.012
        );
        clusterMesh.rotation.set(-0.12, Math.PI, 0);
      }
      if (gpsTarget) {
        tmpBox.setFromObject(gpsTarget);
        tmpBox.getCenter(tmpCenter);
        tmpBox.getSize(tmpSize);
        carVisual.worldToLocal(tmpCenter);
        gpsMesh.position.set(tmpCenter.x, tmpCenter.y, tmpCenter.z - 0.012);
        gpsMesh.rotation.set(-0.06, Math.PI + 0.12, 0);
      }
    },
    update: (state, mode, nowSec) => {
      if (lastDrawSec >= 0 && nowSec - lastDrawSec < UPDATE_INTERVAL_SEC) {
        return;
      }
      if (lastDrawSec < 0) {
        lastDrawSec = nowSec;
        drawCluster(state, nowSec);
        drawGps(state, mode);
        return;
      }
      lastDrawSec = nowSec;
      if (drawClusterNext) {
        drawCluster(state, nowSec);
      } else {
        drawGps(state, mode);
      }
      drawClusterNext = !drawClusterNext;
    },
    dispose: () => {
      clusterGeo.dispose();
      clusterMat.dispose();
      clusterTex.dispose();
      gpsGeo.dispose();
      gpsMat.dispose();
      gpsTex.dispose();
    },
  };
}
