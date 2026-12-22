import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  DoorOpen,
  Flag,
  Flame,
  Lightbulb,
  MessageCircle,
  Moon,
  Navigation,
  RotateCcw,
  RotateCw,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { CONTACT_INFO, TabId } from '../data/showroomData';
import {
  createInitialTestDriveState,
  resetTestDriveState,
  stepTestDrivePhysics,
  TestDriveInput,
} from '../three/testDrivePhysics';
import {
  CIRCUIT_CHECKPOINTS,
  createAsphaltTexture,
  createFinishLineTexture,
  createTrackRibbonGeometry,
  START_LINE,
  TARGET_TIME_SECONDS,
  TRACK_HALF_WIDTH,
} from '../three/trackCircuit';
import { createCockpitDisplays } from '../three/cockpitDisplays';
import { useTiltSteering } from '../hooks/useTiltSteering';

type SnapAngle = 'perfil' | 'frente' | 'traseira' | 'tresquartos';
type GameMode = 'SHOWROOM' | 'TEST_DRIVE' | 'FINISHED';
type DriveCameraMode = 'CHASE' | 'COCKPIT' | 'HOOD';

const STRAIGHTEN_WHEELS = true;

// Câmeras do Test Drive (ajuste fino em metros no espaço local de carVisual: +X esquerda, +Y cima, +Z frente)
const SHOWROOM_CAMERA_FOV = 34;
const SHOWROOM_CAMERA_NEAR = 0.1;
const COCKPIT_FOV = 80;
const COCKPIT_CAMERA_NEAR = 0.08;
// Posição da câmera 1ª Pessoa (x: deslocada sutilmente ao centro; yHeightRatio: altura no carBox; zOffset: recuada para enquadrar volante + painel + GPS)
const COCKPIT_POS = { x: 0.32, yHeightRatio: 0.81, zOffset: -0.06 };
// Deslocamento do ponto de foco (lookAt) à frente e levemente abaixo da linha do teto
const COCKPIT_LOOK_OFFSET = { xSteerFactor: 2.5, yDrop: 1.25, zAhead: 16 };
const HOOD_FOV = 68;
const HOOD_CAM_HEIGHT_RATIO = 0.86;
const HOOD_CAM_Z_OFFSET = 0.42;
const HOOD_LOOK_AHEAD_Z = 18;
const HOOD_LOOK_Y_DROP = 0.85;

/**
 * Descobre o eixo físico real de giro da roda (menor largura na projeção dos vértices)
 * testando camberZ (-12°..+12°, passo 0.25°) e toeY (-5°..+5°, passo 0.25°).
 */
function findWheelCamberAndToe(
  meshes: THREE.Mesh[],
  carRoot: THREE.Object3D,
  localCenter: THREE.Vector3
): { bestCamberZ: number; bestToeY: number } {
  const invCarRoot = new THREE.Matrix4().copy(carRoot.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const v = new THREE.Vector3();

  // Amostra até ~1.500 vértices centrados em localCenter no espaço de carRoot
  const pts: number[] = [];
  const maxSamples = 1500;
  let totalVerts = 0;
  for (let m = 0; m < meshes.length; m++) {
    const pos = meshes[m].geometry?.attributes?.position;
    if (pos) totalVerts += pos.count;
  }
  const stride = Math.max(1, Math.floor(totalVerts / maxSamples));

  for (let m = 0; m < meshes.length; m++) {
    const mesh = meshes[m];
    const pos = mesh.geometry?.attributes?.position;
    if (!pos) continue;
    relMat.multiplyMatrices(invCarRoot, mesh.matrixWorld);
    for (let i = 0; i < pos.count; i += stride) {
      v.fromBufferAttribute(pos, i).applyMatrix4(relMat);
      pts.push(v.x - localCenter.x, v.y - localCenter.y, v.z - localCenter.z);
    }
  }

  if (pts.length === 0) return { bestCamberZ: 0, bestToeY: 0 };

  let bestSpan = Infinity;
  let bestCamberDeg = 0;
  let bestToeDeg = 0;
  const DEG2RAD = Math.PI / 180;

  const evalAxis = (camberDeg: number, toeDeg: number) => {
    const cz = camberDeg * DEG2RAD;
    const ty = toeDeg * DEG2RAD;
    const sinC = Math.sin(cz);
    const cosC = Math.cos(cz);
    // (1, 0, 0) rotacionado por Euler(0, toeY, camberZ) em ordem 'XYZ'
    const ax = Math.cos(ty) * cosC;
    const ay = sinC;
    const az = -Math.sin(ty) * cosC;

    let minDot = Infinity;
    let maxDot = -Infinity;
    for (let i = 0; i < pts.length; i += 3) {
      const d = pts[i] * ax + pts[i + 1] * ay + pts[i + 2] * az;
      if (d < minDot) minDot = d;
      if (d > maxDot) maxDot = d;
    }
    return maxDot - minDot;
  };

  // Passo 1 (grosso, 1°): camberZ [-15..+15] e toeY [-45..+45] (pega rodas dianteiras esterçadas no .glb)
  for (let camberDeg = -15; camberDeg <= 15; camberDeg += 1) {
    for (let toeDeg = -45; toeDeg <= 45; toeDeg += 1) {
      const span = evalAxis(camberDeg, toeDeg);
      if (span < bestSpan) {
        bestSpan = span;
        bestCamberDeg = camberDeg;
        bestToeDeg = toeDeg;
      }
    }
  }

  // Passo 2 (fino, 0.25°): refina ±1.5° ao redor do melhor eixo encontrado
  const coarseCamber = bestCamberDeg;
  const coarseToe = bestToeDeg;
  for (let camberDeg = coarseCamber - 1.5; camberDeg <= coarseCamber + 1.5; camberDeg += 0.25) {
    for (let toeDeg = coarseToe - 1.5; toeDeg <= coarseToe + 1.5; toeDeg += 0.25) {
      const span = evalAxis(camberDeg, toeDeg);
      if (span < bestSpan) {
        bestSpan = span;
        bestCamberDeg = camberDeg;
        bestToeDeg = toeDeg;
      }
    }
  }

  return {
    bestCamberZ: bestCamberDeg * DEG2RAD,
    bestToeY: bestToeDeg * DEG2RAD,
  };
}

/**
 * Descobre o ângulo de inclinação (pitch em X) da coluna de direção
 * encontrando a normal onde a espessura projetada do volante é mínima.
 */
function findSteeringColumnPitch(
  meshes: THREE.Mesh[],
  carVisual: THREE.Object3D,
  centerLocal: THREE.Vector3
): number {
  const invVisual = new THREE.Matrix4().copy(carVisual.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const tmpV = new THREE.Vector3();
  const pts: number[] = [];

  for (let m = 0; m < meshes.length; m++) {
    const posAttr = meshes[m].geometry?.attributes?.position;
    if (!posAttr) continue;
    relMat.multiplyMatrices(invVisual, meshes[m].matrixWorld);
    const step = Math.max(1, Math.floor(posAttr.count / 400));
    for (let i = 0; i < posAttr.count; i += step) {
      tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(relMat);
      pts.push(
        tmpV.x - centerLocal.x,
        tmpV.y - centerLocal.y,
        tmpV.z - centerLocal.z
      );
    }
  }

  if (pts.length < 12) return -0.35;

  const DEG2RAD = Math.PI / 180;
  let bestPitchDeg = -20;
  let bestSpan = Infinity;
  for (let pitchDeg = -45; pitchDeg <= 45; pitchDeg += 0.5) {
    const rad = pitchDeg * DEG2RAD;
    const ay = -Math.sin(rad);
    const az = Math.cos(rad);
    let minDot = Infinity;
    let maxDot = -Infinity;
    for (let i = 0; i < pts.length; i += 3) {
      const d = pts[i + 1] * ay + pts[i + 2] * az;
      if (d < minDot) minDot = d;
      if (d > maxDot) maxDot = d;
    }
    const span = maxDot - minDot;
    if (span < bestSpan) {
      bestSpan = span;
      bestPitchDeg = pitchDeg;
    }
  }

  return bestPitchDeg * DEG2RAD;
}

interface Hero3DViewProps {
  onNavigateTab: (tab: TabId) => void;
  onTestDriveModeChange?: (active: boolean) => void;
  onOpenBooking?: () => void;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
    gradient.addColorStop(0, 'rgba(17, 19, 23, 0.34)');
    gradient.addColorStop(0.45, 'rgba(17, 19, 23, 0.14)');
    gradient.addColorStop(0.75, 'rgba(17, 19, 23, 0.04)');
    gradient.addColorStop(1, 'rgba(17, 19, 23, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createRadialHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.15)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createSmokeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.42, 'rgba(240, 242, 245, 0.45)');
    grad.addColorStop(0.75, 'rgba(220, 224, 230, 0.12)');
    grad.addColorStop(1, 'rgba(200, 204, 210, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createWheelBlurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.translate(128, 128);
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      ctx.save();
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(25, 0, 118, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(
        0.45,
        i % 2 === 0 ? 'rgba(210, 215, 222, 0.55)' : 'rgba(90, 96, 108, 0.45)'
      );
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(25, -4);
      ctx.lineTo(118, -14);
      ctx.lineTo(118, 14);
      ctx.lineTo(25, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Percorre os vértices reais de uma malha em coordenadas mundiais e divide
 * por predicado para obter Box3 exato de sub-componentes (ex: farol esq vs dir,
 * ou cada uma das 4 rodas quando fundidas em uma única malha).
 */
function splitMeshWorldBoxesX(
  mesh: THREE.Mesh,
  splitX: number,
  filterFn?: (v: THREE.Vector3) => boolean
): { leftBox: THREE.Box3; rightBox: THREE.Box3 } {
  const leftBox = new THREE.Box3();
  const rightBox = new THREE.Box3();
  const posAttr = mesh.geometry?.attributes?.position;
  if (!posAttr) return { leftBox, rightBox };

  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
    if (filterFn && !filterFn(v)) continue;
    if (v.x >= splitX) {
      leftBox.expandByPoint(v);
    } else {
      rightBox.expandByPoint(v);
    }
  }
  return { leftBox, rightBox };
}

function getWheelQuadrantBoxes(
  mesh: THREE.Mesh,
  splitX: number,
  splitZ: number
): Record<'FL' | 'FR' | 'RL' | 'RR', THREE.Box3> {
  const boxes = {
    FL: new THREE.Box3(),
    FR: new THREE.Box3(),
    RL: new THREE.Box3(),
    RR: new THREE.Box3(),
  };
  const posAttr = mesh.geometry?.attributes?.position;
  if (!posAttr) return boxes;

  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
    const isFront = v.x >= splitX;
    const isLeft = v.z >= splitZ;
    if (isFront && isLeft) boxes.FL.expandByPoint(v);
    else if (isFront && !isLeft) boxes.FR.expandByPoint(v);
    else if (!isFront && isLeft) boxes.RL.expandByPoint(v);
    else boxes.RR.expandByPoint(v);
  }
  return boxes;
}

interface SmokeParticle {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  maxOpacity: number;
  active: boolean;
  kind: 'exhaust' | 'tire';
}

interface LightMaterialRecord {
  material: THREE.MeshStandardMaterial;
  baseEmissiveIntensity: number;
  baseEmissiveHex: number;
  kind: 'headlight' | 'taillight';
}

function createTrackGridTexture(night: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = night ? '#0F1218' : '#F2F4F8';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = night ? 'rgba(255,255,255,0.06)' : 'rgba(17,19,23,0.06)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 512, 512);
    ctx.strokeStyle = night ? 'rgba(255,255,255,0.03)' : 'rgba(17,19,23,0.03)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const p = i * 128;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  return tex;
}

export function Hero3DView({
  onNavigateTab,
  onTestDriveModeChange,
  onOpenBooking,
}: Hero3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSnap, setActiveSnap] = useState<SnapAngle>('perfil');
  const [lightsOn, setLightsOn] = useState<boolean>(false);
  const [nightMode, setNightMode] = useState<boolean>(false);
  const [doorsOpen, setDoorsOpen] = useState<boolean>(false);
  const [hasDoors, setHasDoors] = useState<boolean>(false);
  const [isAcceleratingUI, setIsAcceleratingUI] = useState<boolean>(false);

  // Mini-game Test Drive state (apenas eventos pontuais, zero setState a 60fps)
  const [gameMode, setGameMode] = useState<GameMode>('SHOWROOM');
  const [cameraMode, setCameraMode] = useState<DriveCameraMode>('CHASE');
  const [activeGateIndex, setActiveGateIndex] = useState<number>(0);
  const [gateFlashText, setGateFlashText] = useState<string | null>(null);
  const [finalTime, setFinalTime] = useState<number>(0);
  const [finalOffTrackCount, setFinalOffTrackCount] = useState<number>(0);
  const [couponCopied, setCouponCopied] = useState<boolean>(false);
  const [discountUnlocked, setDiscountUnlocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('strong_discount_unlocked') === 'true';
    } catch {
      return false;
    }
  });
  const [bestTime, setBestTime] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem('strong_best_time');
      return saved ? parseFloat(saved) : null;
    } catch {
      return null;
    }
  });

  // Direção por inclinação do celular (somente mobile/touch)
  const [isTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window
    );
  });
  const {
    steeringMode,
    tiltSteerRef,
    indicatorRef: tiltIndicatorRef,
    enableTilt,
    disableTilt,
    calibrateZero,
  } = useTiltSteering();
  const steeringModeRef = useRef(steeringMode);
  steeringModeRef.current = steeringMode;

  // Refs diretos do HUD para 60 FPS sem re-render React
  const timerHudRef = useRef<HTMLSpanElement | null>(null);
  const speedHudRef = useRef<HTMLSpanElement | null>(null);
  const rpmBarHudRef = useRef<HTMLDivElement | null>(null);
  const arrowHudRef = useRef<HTMLDivElement | null>(null);
  const countdownHudRef = useRef<HTMLDivElement | null>(null);
  const countdownNumRef = useRef<HTMLSpanElement | null>(null);
  const offTrackHudRef = useRef<HTMLDivElement | null>(null);
  const tdInputRef = useRef<TestDriveInput>({
    throttle: false,
    brake: false,
    left: false,
    right: false,
    drift: false,
  });

  const snapCallbackRef = useRef<((angle: SnapAngle) => void) | null>(null);
  const lightsCallbackRef = useRef<((on: boolean) => void) | null>(null);
  const nightCallbackRef = useRef<((night: boolean) => void) | null>(null);
  const doorsCallbackRef = useRef<((open: boolean) => void) | null>(null);
  const accelStartRef = useRef<(() => void) | null>(null);
  const accelStopRef = useRef<((tap?: boolean) => void) | null>(null);
  const startTestDriveRef = useRef<(() => void) | null>(null);
  const restartTestDriveRef = useRef<(() => void) | null>(null);
  const exitTestDriveRef = useRef<(() => void) | null>(null);
  const cycleCameraModeRef = useRef<(() => void) | null>(null);
  const pointerDownTimeRef = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId: number | null = null;
    let isInteracting = false;
    let lastFrameTime = performance.now();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.touchAction = 'pan-y';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd8dde6, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(5, 8, 4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef2f7, 0.7);
    fillLight.position.set(-5, 4, -4);
    scene.add(fillLight);

    const camera = new THREE.PerspectiveCamera(
      SHOWROOM_CAMERA_FOV,
      width / height,
      SHOWROOM_CAMERA_NEAR,
      100
    );
    camera.position.set(0, 1.05, 5.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = 1.15;
    controls.maxPolarAngle = 1.48;
    controls.autoRotate = false;
    controls.target.set(0, 0.42, 0);
    controls.update();

    // Sombra de contato estática
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(5.2, 2.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    // carRoot: raiz física em (0,0,0) com frente em +Z, cima +Y, largura X
    const carRoot = new THREE.Group();
    scene.add(carRoot);

    // carVisual: recebe apenas body roll / pitch da suspensão
    const carVisual = new THREE.Group();
    carRoot.add(carVisual);

    // modelWrapper: contém o .glb centralizado em X/Z e apoiado em y=0
    const modelWrapper = new THREE.Group();
    carVisual.add(modelWrapper);

    const haloTex = createRadialHaloTexture();
    const smokeTex = createSmokeTexture();
    const blurTex = createWheelBlurTexture();

    // Halos de faróis e lanternas (filhos diretos de carRoot)
    const frontHaloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xe8f4ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rearHaloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xff2438,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const frontHaloL = new THREE.Sprite(frontHaloMat);
    const frontHaloR = new THREE.Sprite(frontHaloMat);
    const rearHaloL = new THREE.Sprite(rearHaloMat);
    const rearHaloR = new THREE.Sprite(rearHaloMat);
    frontHaloL.visible = false;
    frontHaloR.visible = false;
    rearHaloL.visible = false;
    rearHaloR.visible = false;
    carRoot.add(frontHaloL, frontHaloR, rearHaloL, rearHaloR);

    const floorBeamGeo = new THREE.PlaneGeometry(2.2, 1.5);
    const frontFloorMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xdbeeff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rearFloorMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xff2438,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const frontFloorBeam = new THREE.Mesh(floorBeamGeo, frontFloorMat);
    frontFloorBeam.rotation.x = -Math.PI / 2;
    frontFloorBeam.visible = false;

    const rearFloorBeam = new THREE.Mesh(floorBeamGeo, rearFloorMat);
    rearFloorBeam.rotation.x = -Math.PI / 2;
    rearFloorBeam.visible = false;
    carRoot.add(frontFloorBeam, rearFloorBeam);

    // Discos de motion blur para rodas traseiras (fallback quando malha é única)
    const blurGeo = new THREE.CircleGeometry(1, 28);
    const blurMat = new THREE.MeshBasicMaterial({
      map: blurTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rearBlurL = new THREE.Mesh(blurGeo, blurMat);
    const rearBlurR = new THREE.Mesh(blurGeo, blurMat);
    rearBlurL.rotation.y = Math.PI / 2;
    rearBlurR.rotation.y = Math.PI / 2;
    rearBlurL.visible = false;
    rearBlurR.visible = false;
    carRoot.add(rearBlurL, rearBlurR);

    // Object Pool fixo para fumaça (16 escape + 28 pneus traseiros = 44 sprites)
    const smokePool: SmokeParticle[] = [];
    const totalExhaust = 16;
    const totalTire = 28;
    for (let i = 0; i < totalExhaust + totalTire; i++) {
      const kind = i < totalExhaust ? 'exhaust' : 'tire';
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0x6b7280,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      smokePool.push({
        sprite,
        material: mat,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        life: 1,
        startScale: 0.2,
        endScale: 0.9,
        maxOpacity: 0.4,
        active: false,
        kind,
      });
    }

    let loadedModel: THREE.Object3D | null = null;
    interface WheelSpinRecord {
      spinGroup: THREE.Group;
      radius: number;
    }
    const rearWheelSpins: WheelSpinRecord[] = [];
    const allWheelSpins: WheelSpinRecord[] = [];
    const frontSteerGroups: THREE.Group[] = [];
    let useMergedWheelBlur = false;
    const lightMaterialRecords: LightMaterialRecord[] = [];
    const clonedLightMaterials: THREE.MeshStandardMaterial[] = [];
    let leftDoorPivot: THREE.Group | null = null;
    let rightDoorPivot: THREE.Group | null = null;
    let doorCurrentAngle = 0;
    let doorTargetAngle = 0;
    let baseCamDist = width < 640 ? 6.6 : 5.3;
    let baseTargetY = 0.55;

    // Pista Fechada Procedural + Pórtico Largada/Chegada + 4 Setores (visíveis apenas em TEST_DRIVE / FINISHED)
    const trackGroup = new THREE.Group();
    trackGroup.visible = false;
    scene.add(trackGroup);

    const gridTexLight = createTrackGridTexture(false);
    const gridTexDark = createTrackGridTexture(true);
    const trackFloorGeo = new THREE.PlaneGeometry(340, 340);
    const trackFloorMat = new THREE.MeshBasicMaterial({
      map: gridTexLight,
      depthWrite: true,
    });
    const trackFloor = new THREE.Mesh(trackFloorGeo, trackFloorMat);
    trackFloor.rotation.x = -Math.PI / 2;
    trackFloor.position.y = -0.002;
    trackGroup.add(trackFloor);

    // Faixa de asfalto + zebras (#FF6B00 / branco) em 1 BufferGeometry
    const asphaltTex = createAsphaltTexture();
    const trackRibbonGeo = createTrackRibbonGeometry();
    const trackRibbonMat = new THREE.MeshBasicMaterial({
      map: asphaltTex,
      side: THREE.DoubleSide,
    });
    const trackRibbon = new THREE.Mesh(trackRibbonGeo, trackRibbonMat);
    trackGroup.add(trackRibbon);

    // Linha quadriculada de Largada / Chegada + Pórtico minimalista
    const finishTex = createFinishLineTexture();
    const finishLineGeo = new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 2, 1.9);
    const finishLineMat = new THREE.MeshBasicMaterial({
      map: finishTex,
      transparent: true,
    });
    const finishLineMesh = new THREE.Mesh(finishLineGeo, finishLineMat);
    finishLineMesh.rotation.x = -Math.PI / 2;
    finishLineMesh.rotation.z = -START_LINE.heading;
    finishLineMesh.position.set(START_LINE.x, 0.028, START_LINE.z);
    trackGroup.add(finishLineMesh);

    const gantryGroup = new THREE.Group();
    gantryGroup.position.set(START_LINE.x, 0, START_LINE.z);
    gantryGroup.rotation.y = START_LINE.heading;
    const gantryPillarGeo = new THREE.BoxGeometry(0.32, 3.6, 0.32);
    const gantryBarGeo = new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 0.8, 0.45, 0.36);
    const gantryMat = new THREE.MeshBasicMaterial({ color: 0x111317 });
    const gantryAccentMat = new THREE.MeshBasicMaterial({ color: 0xff6b00 });
    const gPillarL = new THREE.Mesh(gantryPillarGeo, gantryMat);
    gPillarL.position.set(TRACK_HALF_WIDTH + 0.2, 1.8, 0);
    const gPillarR = new THREE.Mesh(gantryPillarGeo, gantryMat);
    gPillarR.position.set(-(TRACK_HALF_WIDTH + 0.2), 1.8, 0);
    const gTopBar = new THREE.Mesh(gantryBarGeo, gantryAccentMat);
    gTopBar.position.set(0, 3.6, 0);
    gantryGroup.add(gPillarL, gPillarR, gTopBar);
    trackGroup.add(gantryGroup);

    // 4 Setores Obrigatórios Sequenciais
    const gateRingGeo = new THREE.RingGeometry(4.2, 4.9, 28);
    const gatePillarGeo = new THREE.BoxGeometry(0.28, 3.0, 0.28);
    const gateArchGeo = new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2, 0.26, 0.28);
    const gateObjects: { group: THREE.Group; mat: THREE.MeshBasicMaterial }[] = [];

    for (let i = 0; i < CIRCUIT_CHECKPOINTS.length; i++) {
      const cp = CIRCUIT_CHECKPOINTS[i];
      const gateGroup = new THREE.Group();
      gateGroup.position.set(cp.x, 0, cp.z);
      gateGroup.rotation.y = cp.rotY;

      const mat = new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xff6b00 : 0x94a3b8,
        transparent: true,
        opacity: i === 0 ? 0.92 : 0.38,
        side: THREE.DoubleSide,
      });

      const ring = new THREE.Mesh(gateRingGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;

      const pillarL = new THREE.Mesh(gatePillarGeo, mat);
      pillarL.position.set(TRACK_HALF_WIDTH, 1.5, 0);
      const pillarR = new THREE.Mesh(gatePillarGeo, mat);
      pillarR.position.set(-TRACK_HALF_WIDTH, 1.5, 0);
      const arch = new THREE.Mesh(gateArchGeo, mat);
      arch.position.set(0, 3.0, 0);

      gateGroup.add(ring, pillarL, pillarR, arch);
      trackGroup.add(gateGroup);
      gateObjects.push({ group: gateGroup, mat });
    }

    let tdMode: GameMode = 'SHOWROOM';
    const tdState = createInitialTestDriveState();
    const chaseTargetPos = new THREE.Vector3();
    const chaseLookAt = new THREE.Vector3();
    const _camLocalPos = new THREE.Vector3();
    const _camWorldPos = new THREE.Vector3();
    const _lookLocalPos = new THREE.Vector3();
    const _lookWorldPos = new THREE.Vector3();
    const cockpitCamLocal = new THREE.Vector3(
      COCKPIT_POS.x,
      0.88,
      COCKPIT_POS.zOffset
    );
    const hoodCamLocal = new THREE.Vector3(0, 0.78, HOOD_CAM_Z_OFFSET);
    let tdCameraMode: DriveCameraMode = 'CHASE';
    const windshieldMeshes: THREE.Mesh[] = [];
    const seatMeshes: THREE.Mesh[] = [];
    let steeringSpinGroup: THREE.Group | null = null;
    const cockpitDisplays = createCockpitDisplays();
    carVisual.add(cockpitDisplays.clusterMesh, cockpitDisplays.gpsMesh);
    let gateFlashTimer: number | null = null;
    let lastBrakingLightState = false;
    let prevOffTrackState = false;
    let lastVibrateAt = 0;

    let snapAnimating = false;
    const snapTargetPos = new THREE.Vector3();

    let isHoldingAccel = false;
    let autoPeakTimer = 0;
    let accelLevel = 0;
    let exhaustSpawnAccum = 0;
    let tireSpawnAccum = 0;
    let isNight = false;
    let areLightsOn = false;

    // Emissores ancorados em coordenadas locais de carRoot (calculados por Box3 real)
    const exhaustEmitterL = new THREE.Vector3(-1.75, 0.22, 0.4);
    const exhaustEmitterR = new THREE.Vector3(-1.75, 0.22, -0.4);
    const tireEmitterL = new THREE.Vector3(-1.2, 0.07, 0.72);
    const tireEmitterR = new THREE.Vector3(-1.2, 0.07, -0.72);
    const tempWorldVec = new THREE.Vector3();

    const prevCamPos = new THREE.Vector3();
    const prevCamQuat = new THREE.Quaternion();

    const spawnSmoke = (kind: 'exhaust' | 'tire') => {
      for (let i = 0; i < smokePool.length; i++) {
        const p = smokePool[i];
        if (!p.active && p.kind === kind) {
          p.active = true;
          p.age = 0;
          const isLeft = Math.random() > 0.5;
          const rearDirX = -Math.sin(tdState.heading);
          const rearDirZ = -Math.cos(tdState.heading);
          if (kind === 'exhaust') {
            tempWorldVec
              .copy(isLeft ? exhaustEmitterL : exhaustEmitterR)
              .applyMatrix4(carRoot.matrixWorld);
            p.life = 0.7 + Math.random() * 0.45;
            p.sprite.position.set(
              tempWorldVec.x + (Math.random() - 0.5) * 0.04,
              tempWorldVec.y + (Math.random() - 0.5) * 0.03,
              tempWorldVec.z
            );
            p.vx = rearDirX * (1.2 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.18;
            p.vy = 0.2 + Math.random() * 0.18;
            p.vz = rearDirZ * (1.2 + Math.random() * 0.8);
            p.startScale = 0.14;
            p.endScale = 0.62 + Math.random() * 0.22;
            p.maxOpacity = isNight ? 0.34 : 0.42;
          } else {
            tempWorldVec
              .copy(isLeft ? tireEmitterL : tireEmitterR)
              .applyMatrix4(carRoot.matrixWorld);
            p.life = 0.95 + Math.random() * 0.5;
            p.sprite.position.set(
              tempWorldVec.x + (Math.random() - 0.5) * 0.1,
              tempWorldVec.y + Math.random() * 0.06,
              tempWorldVec.z + (Math.random() - 0.5) * 0.12
            );
            p.vx = rearDirX * (0.9 + Math.random() * 0.7) + (isLeft ? 1 : -1) * (0.08 + Math.random() * 0.16);
            p.vy = 0.34 + Math.random() * 0.28;
            p.vz = rearDirZ * (0.9 + Math.random() * 0.7);
            p.startScale = 0.22;
            p.endScale = 0.95 + Math.random() * 0.35;
            p.maxOpacity = isNight ? 0.42 : 0.52;
          }
          p.sprite.scale.setScalar(p.startScale);
          p.material.opacity = 0;
          p.material.color.setHex(isNight ? 0xd1d5db : 0x6b7280);
          p.sprite.visible = true;
          return;
        }
      }
    };

    const renderFrame = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      if (disposed || document.hidden) {
        rafId = null;
        return;
      }

      const delta = Math.min((now - lastFrameTime) / 1000, 0.05);
      lastFrameTime = now;

      prevCamPos.copy(camera.position);
      prevCamQuat.copy(camera.quaternion);

      let doorsAnimating = false;
      let accelerating = false;

      if (tdMode === 'SHOWROOM') {
        if (snapAnimating) {
          camera.position.lerp(snapTargetPos, Math.min(1, delta * 7.5));
          if (camera.position.distanceToSquared(snapTargetPos) < 0.0008) {
            camera.position.copy(snapTargetPos);
            snapAnimating = false;
          }
        }

        controls.update();

        if (autoPeakTimer > 0) {
          autoPeakTimer = Math.max(0, autoPeakTimer - delta);
        }

        // Animação suave das portas (sobe/desce sob demanda)
        if (Math.abs(doorCurrentAngle - doorTargetAngle) >= 0.001) {
          doorCurrentAngle +=
            (doorTargetAngle - doorCurrentAngle) * Math.min(1, delta * 7.5);
          doorsAnimating = true;
        } else {
          doorCurrentAngle = doorTargetAngle;
        }
        if (leftDoorPivot) leftDoorPivot.rotation.y = -doorCurrentAngle;
        if (rightDoorPivot) rightDoorPivot.rotation.y = doorCurrentAngle;

        accelerating = isHoldingAccel || autoPeakTimer > 0;
        const targetAccel = accelerating ? 1 : 0;
        const accelRate = accelerating ? 3.8 : 1.75;
        accelLevel += (targetAccel - accelLevel) * Math.min(1, delta * accelRate);
        if (!accelerating && accelLevel < 0.002) {
          accelLevel = 0;
        }

        const wheelSpeed = accelLevel * 9.5;
        if (wheelSpeed > 0.02) {
          if (useMergedWheelBlur) {
            blurMat.opacity = Math.min(0.72, accelLevel * 0.72);
            rearBlurL.visible = true;
            rearBlurR.visible = true;
            rearBlurL.rotation.x += wheelSpeed * delta;
            rearBlurR.rotation.x += wheelSpeed * delta;
          } else {
            for (let i = 0; i < rearWheelSpins.length; i++) {
              const rec = rearWheelSpins[i];
              rec.spinGroup.rotation.x += (wheelSpeed * delta) / rec.radius;
            }
          }

          const vib = Math.sin(now * 0.065) * 0.002 * accelLevel;
          carVisual.position.y = -0.01 * accelLevel + vib;
          carVisual.rotation.x = -0.012 * accelLevel;
          carRoot.updateMatrixWorld(true);
        } else {
          if (useMergedWheelBlur) {
            blurMat.opacity = 0;
            rearBlurL.visible = false;
            rearBlurR.visible = false;
          }
          carVisual.position.y = 0;
          carVisual.rotation.x = 0;
          carRoot.updateMatrixWorld(true);
        }

        if (accelLevel > 0.2) {
          exhaustSpawnAccum += delta * (12 * accelLevel);
          tireSpawnAccum += delta * (20 * accelLevel);
          while (exhaustSpawnAccum >= 1) {
            exhaustSpawnAccum -= 1;
            spawnSmoke('exhaust');
          }
          while (tireSpawnAccum >= 1) {
            tireSpawnAccum -= 1;
            spawnSmoke('tire');
          }
        }
      } else {
        // Modo TEST_DRIVE ou FINISHED: física arcade leve + chase cam + HUD via DOM refs
        tdInputRef.current.analogSteer =
          steeringModeRef.current === 'tilt' ? tiltSteerRef.current : 0;
        const { checkpointPassed, justFinished, enteredOffTrack } =
          stepTestDrivePhysics(
            tdState,
            tdInputRef.current,
            delta,
            tdMode === 'FINISHED'
          );

        // Contagem regressiva via DOM ref (3 -> 2 -> 1 -> VAI!)
        if (countdownHudRef.current && countdownNumRef.current) {
          if (tdState.countdownRemaining > 0 && tdMode === 'TEST_DRIVE') {
            countdownHudRef.current.style.display = 'flex';
            const sec = Math.ceil(tdState.countdownRemaining);
            countdownNumRef.current.textContent = sec >= 1 ? `${sec}` : 'VAI!';
          } else {
            countdownHudRef.current.style.display = 'none';
          }
        }

        // Aviso FORA DA PISTA via DOM ref (só altera quando booleano muda)
        if (tdState.isOffTrack !== prevOffTrackState) {
          prevOffTrackState = tdState.isOffTrack;
          if (offTrackHudRef.current) {
            offTrackHudRef.current.style.display = tdState.isOffTrack ? 'flex' : 'none';
          }
        }
        if (enteredOffTrack && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          if (now - lastVibrateAt > 1500) {
            lastVibrateAt = now;
            navigator.vibrate(20);
          }
        }

        const offTrackShake =
          tdState.isOffTrack && Math.abs(tdState.speed) > 1.5
            ? Math.sin(now * 0.08) * 0.012
            : 0;

        carRoot.position.set(tdState.x, offTrackShake * 0.5, tdState.z);
        carRoot.rotation.set(0, tdState.heading + tdState.driftSlip, 0);
        carVisual.rotation.set(tdState.bodyPitch, 0, tdState.bodyRoll);
        carRoot.updateMatrixWorld(true);

        shadowPlane.position.set(tdState.x, 0.005, tdState.z);
        shadowPlane.rotation.y = tdState.heading;

        // Esterço visual das rodas dianteiras (somente eixo Y)
        for (let i = 0; i < frontSteerGroups.length; i++) {
          frontSteerGroups[i].rotation.y = tdState.visualSteer;
        }
        if (steeringSpinGroup) {
          steeringSpinGroup.rotation.z = -tdState.visualSteer * 3.8;
        }
        if (tdCameraMode === 'COCKPIT') {
          cockpitDisplays.update(tdState, tdMode, now * 0.001);
        }

        // Rolamento das 4 rodas (somente eixo X: topo gira para +Z ao avançar)
        for (let i = 0; i < allWheelSpins.length; i++) {
          const rec = allWheelSpins[i];
          rec.spinGroup.rotation.x += (tdState.speed * delta) / rec.radius;
        }

        // Luzes de freio automáticas nas lanternas traseiras
        const brakeActive = tdState.isBraking || areLightsOn;
        if (brakeActive !== lastBrakingLightState) {
          lastBrakingLightState = brakeActive;
          rearHaloL.visible = brakeActive;
          rearHaloR.visible = brakeActive;
          rearHaloMat.opacity = brakeActive ? (isNight ? 0.72 : 0.55) : 0;
          for (let i = 0; i < lightMaterialRecords.length; i++) {
            const rec = lightMaterialRecords[i];
            if (rec.kind === 'taillight') {
              rec.material.emissive.setHex(brakeActive ? 0xff1a1a : rec.baseEmissiveHex);
              rec.material.emissiveIntensity = brakeActive
                ? tdState.isBraking
                  ? 3.5
                  : 2.8
                : rec.baseEmissiveIntensity;
              rec.material.toneMapped = !brakeActive;
              rec.material.needsUpdate = true;
            }
          }
        }

        // Fumaça/poeira nos pneus ao fazer drift, arrancada ou sair da pista
        if (
          tdState.isDrifting ||
          (tdState.isOffTrack && Math.abs(tdState.speed) > 2) ||
          (tdInputRef.current.throttle && tdState.countdownRemaining <= 0 && Math.abs(tdState.speed) < 6)
        ) {
          tireSpawnAccum += delta * (tdState.isDrifting ? 26 : 14);
          while (tireSpawnAccum >= 1) {
            tireSpawnAccum -= 1;
            spawnSmoke('tire');
          }
        }

        // Pulso sutil no setor ativo
        for (let i = 0; i < gateObjects.length; i++) {
          if (i === tdState.nextCheckpointIndex && tdMode === 'TEST_DRIVE') {
            const pulse = 1 + Math.sin(now * 0.006) * 0.04;
            gateObjects[i].group.scale.setScalar(pulse);
          } else {
            gateObjects[i].group.scale.setScalar(1);
          }
        }

        // Câmera do Test Drive: 3ª Pessoa (Chase), 1ª Pessoa (Cockpit) ou Capô (Hood)
        if (tdCameraMode === 'COCKPIT') {
          _camLocalPos.set(
            cockpitCamLocal.x,
            cockpitCamLocal.y + offTrackShake * 0.5,
            cockpitCamLocal.z
          );
          _lookLocalPos.set(
            cockpitCamLocal.x + tdState.steerAngle * COCKPIT_LOOK_OFFSET.xSteerFactor,
            cockpitCamLocal.y - COCKPIT_LOOK_OFFSET.yDrop,
            cockpitCamLocal.z + COCKPIT_LOOK_OFFSET.zAhead
          );
          carVisual.localToWorld(_camWorldPos.copy(_camLocalPos));
          carVisual.localToWorld(_lookWorldPos.copy(_lookLocalPos));
          camera.position.copy(_camWorldPos);
          camera.lookAt(_lookWorldPos);
        } else if (tdCameraMode === 'HOOD') {
          _camLocalPos.set(
            hoodCamLocal.x,
            hoodCamLocal.y + offTrackShake * 0.4,
            hoodCamLocal.z
          );
          _lookLocalPos.set(
            hoodCamLocal.x + tdState.steerAngle * 1.8,
            hoodCamLocal.y - HOOD_LOOK_Y_DROP,
            hoodCamLocal.z + HOOD_LOOK_AHEAD_Z
          );
          carVisual.localToWorld(_camWorldPos.copy(_camLocalPos));
          carVisual.localToWorld(_lookWorldPos.copy(_lookLocalPos));
          camera.position.copy(_camWorldPos);
          camera.lookAt(_lookWorldPos);
        } else {
          // Chase Cam FPS-independente atrás do carro (-Z relativo a heading)
          const camLerp = 1 - Math.exp(-6 * delta);
          const forwardX = Math.sin(tdState.heading);
          const forwardZ = Math.cos(tdState.heading);
          chaseTargetPos.set(
            tdState.x - forwardX * 6.4,
            Math.max(1.2, 2.35 + offTrackShake),
            tdState.z - forwardZ * 6.4
          );
          camera.position.lerp(chaseTargetPos, camLerp);
          if (camera.position.y < 1.2) camera.position.y = 1.2;

          chaseLookAt.set(
            tdState.x + forwardX * 3.2,
            0.75,
            tdState.z + forwardZ * 3.2
          );
          camera.lookAt(chaseLookAt);
        }

        // Atualiza HUD via DOM refs (ZERO setState a 60 FPS)
        if (timerHudRef.current) {
          timerHudRef.current.textContent = `${tdState.elapsedTime.toFixed(2)}s`;
          timerHudRef.current.style.color =
            tdState.elapsedTime <= TARGET_TIME_SECONDS ? '#16A34A' : '#FF6B00';
        }
        const kmh = Math.round(Math.abs(tdState.speed) * 6.9);
        if (speedHudRef.current) {
          speedHudRef.current.textContent = `${kmh}`;
        }
        if (rpmBarHudRef.current) {
          const rpmNorm = Math.min(1, Math.max(0.08, Math.abs(tdState.speed) / 26));
          rpmBarHudRef.current.style.transform = `scaleX(${rpmNorm.toFixed(3)})`;
        }
        if (arrowHudRef.current) {
          const targetX =
            tdState.nextCheckpointIndex < CIRCUIT_CHECKPOINTS.length
              ? CIRCUIT_CHECKPOINTS[tdState.nextCheckpointIndex].x
              : START_LINE.x;
          const targetZ =
            tdState.nextCheckpointIndex < CIRCUIT_CHECKPOINTS.length
              ? CIRCUIT_CHECKPOINTS[tdState.nextCheckpointIndex].z
              : START_LINE.z;
          const dx = targetX - tdState.x;
          const dz = targetZ - tdState.z;
          const worldAngle = Math.atan2(dx, dz);
          const relDeg = THREE.MathUtils.radToDeg(tdState.heading - worldAngle);
          arrowHudRef.current.style.transform = `rotate(${relDeg.toFixed(1)}deg)`;
        }

        if (checkpointPassed) {
          const gIdx = CIRCUIT_CHECKPOINTS.findIndex((g) => g.id === checkpointPassed.id);
          if (gIdx >= 0 && gateObjects[gIdx]) {
            gateObjects[gIdx].mat.color.setHex(0x16a34a);
            gateObjects[gIdx].mat.opacity = 0.45;
          }
          if (gIdx + 1 < gateObjects.length) {
            gateObjects[gIdx + 1].mat.color.setHex(0xff6b00);
            gateObjects[gIdx + 1].mat.opacity = 0.92;
          }
          setActiveGateIndex(tdState.nextCheckpointIndex);
          setGateFlashText(
            tdState.nextCheckpointIndex >= CIRCUIT_CHECKPOINTS.length
              ? `✓ ${checkpointPassed.systemName} • SIGA PARA A CHEGADA!`
              : `✓ SETOR ${checkpointPassed.indexLabel} • ${checkpointPassed.systemName}`
          );
          if (gateFlashTimer !== null) window.clearTimeout(gateFlashTimer);
          gateFlashTimer = window.setTimeout(() => {
            setGateFlashText(null);
          }, 1200);
        }

        if (justFinished) {
          tdMode = 'FINISHED';
          if (offTrackHudRef.current) offTrackHudRef.current.style.display = 'none';
          const finalSec = Number(tdState.elapsedTime.toFixed(2));
          setFinalTime(finalSec);
          setFinalOffTrackCount(tdState.offTrackCount);
          setGameMode('FINISHED');
          try {
            if (finalSec <= TARGET_TIME_SECONDS) {
              localStorage.setItem('strong_discount_unlocked', 'true');
              setDiscountUnlocked(true);
            }
            const prevBest = localStorage.getItem('strong_best_time');
            const prevVal = prevBest ? parseFloat(prevBest) : Infinity;
            if (finalSec < prevVal) {
              localStorage.setItem('strong_best_time', finalSec.toFixed(2));
              setBestTime(finalSec);
            }
          } catch {
            // localStorage indisponível
          }
        }
      }

      let activeSmokeCount = 0;
      for (let i = 0; i < smokePool.length; i++) {
        const p = smokePool[i];
        if (!p.active) continue;
        p.age += delta;
        if (p.age >= p.life) {
          p.active = false;
          p.sprite.visible = false;
          p.material.opacity = 0;
          continue;
        }
        activeSmokeCount++;
        const t = p.age / p.life;
        p.sprite.position.x += p.vx * delta * (1 - t * 0.45);
        p.sprite.position.y += p.vy * delta;
        p.sprite.position.z += p.vz * delta;
        const scale = p.startScale + (p.endScale - p.startScale) * t;
        p.sprite.scale.setScalar(scale);
        const fade = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
        p.material.opacity = p.maxOpacity * Math.max(0, fade);
      }

      renderFrame();

      const camMoved =
        prevCamPos.distanceToSquared(camera.position) > 1e-7 ||
        1 - Math.abs(prevCamQuat.dot(camera.quaternion)) > 1e-7;

      if (
        tdMode === 'TEST_DRIVE' ||
        (tdMode === 'FINISHED' && Math.abs(tdState.speed) > 0.02) ||
        isInteracting ||
        camMoved ||
        snapAnimating ||
        doorsAnimating ||
        accelerating ||
        accelLevel > 0.002 ||
        activeSmokeCount > 0
      ) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const requestRender = () => {
      if (disposed || document.hidden) return;
      if (rafId === null) {
        lastFrameTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    snapCallbackRef.current = (angle: SnapAngle) => {
      const dist = baseCamDist;
      if (angle === 'perfil') {
        snapTargetPos.set(dist, baseTargetY + 0.45, 0.01);
      } else if (angle === 'frente') {
        snapTargetPos.set(0.01, baseTargetY + 0.35, dist);
      } else if (angle === 'traseira') {
        snapTargetPos.set(0.01, baseTargetY + 0.38, -dist);
      } else {
        snapTargetPos.set(
          dist * 0.72,
          baseTargetY + 0.55,
          dist * 0.72
        );
      }
      snapAnimating = true;
      requestRender();
    };

    lightsCallbackRef.current = (on: boolean) => {
      areLightsOn = on;
      frontHaloL.visible = on;
      frontHaloR.visible = on;
      rearHaloL.visible = on;
      rearHaloR.visible = on;
      frontFloorBeam.visible = on;
      rearFloorBeam.visible = on;

      frontHaloMat.opacity = on ? (isNight ? 0.62 : 0.45) : 0;
      rearHaloMat.opacity = on ? (isNight ? 0.65 : 0.48) : 0;
      frontFloorMat.opacity = on ? (isNight ? 0.28 : 0.1) : 0;
      rearFloorMat.opacity = on ? (isNight ? 0.24 : 0.09) : 0;

      for (let i = 0; i < lightMaterialRecords.length; i++) {
        const rec = lightMaterialRecords[i];
        if (on) {
          rec.material.emissive.setHex(
            rec.kind === 'headlight' ? 0xe6f2ff : 0xff1a1a
          );
          rec.material.emissiveIntensity = rec.kind === 'headlight' ? 3.0 : 2.8;
          rec.material.toneMapped = false;
        } else {
          rec.material.emissive.setHex(rec.baseEmissiveHex);
          rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
          rec.material.toneMapped = true;
        }
        rec.material.needsUpdate = true;
      }
      requestRender();
    };

    doorsCallbackRef.current = (open: boolean) => {
      doorTargetAngle = open ? THREE.MathUtils.degToRad(58) : 0;
      requestRender();
    };

    nightCallbackRef.current = (night: boolean) => {
      isNight = night;
      hemiLight.intensity = night ? 0.62 : 1.15;
      keyLight.intensity = night ? 1.15 : 1.45;
      fillLight.intensity = night ? 0.45 : 0.7;
      renderer.toneMappingExposure = night ? 0.96 : 1.08;
      trackFloorMat.map = night ? gridTexDark : gridTexLight;
      trackFloorMat.needsUpdate = true;
      if (tdMode !== 'SHOWROOM') {
        scene.fog = new THREE.Fog(night ? 0x0f1218 : 0xf7f8fa, 36, 92);
      }
      if (areLightsOn) {
        frontHaloMat.opacity = night ? 0.62 : 0.45;
        rearHaloMat.opacity = night ? 0.65 : 0.48;
        frontFloorMat.opacity = night ? 0.28 : 0.1;
        rearFloorMat.opacity = night ? 0.24 : 0.09;
      }
      for (let i = 0; i < smokePool.length; i++) {
        smokePool[i].material.color.setHex(night ? 0xd1d5db : 0x6b7280);
      }
      requestRender();
    };

    const resetGateVisuals = () => {
      for (let i = 0; i < gateObjects.length; i++) {
        gateObjects[i].mat.color.setHex(i === 0 ? 0xff6b00 : 0x94a3b8);
        gateObjects[i].mat.opacity = i === 0 ? 0.92 : 0.4;
        gateObjects[i].group.scale.setScalar(1);
      }
    };

    const resetInputFlags = () => {
      tdInputRef.current.throttle = false;
      tdInputRef.current.brake = false;
      tdInputRef.current.left = false;
      tdInputRef.current.right = false;
      tdInputRef.current.drift = false;
    };

    const applyCameraMode = (mode: DriveCameraMode) => {
      tdCameraMode = mode;
      const isCockpit = mode === 'COCKPIT';
      const isHood = mode === 'HOOD';
      camera.fov = isCockpit
        ? COCKPIT_FOV
        : isHood
        ? HOOD_FOV
        : SHOWROOM_CAMERA_FOV;
      camera.near = isCockpit ? COCKPIT_CAMERA_NEAR : SHOWROOM_CAMERA_NEAR;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio, isCockpit ? 1.15 : 1.5)
      );
      for (let i = 0; i < windshieldMeshes.length; i++) {
        windshieldMeshes[i].visible = !isCockpit;
      }
      for (let i = 0; i < seatMeshes.length; i++) {
        seatMeshes[i].visible = !isCockpit;
      }
      cockpitDisplays.setVisible(isCockpit);
      setCameraMode(mode);
    };

    cycleCameraModeRef.current = () => {
      if (tdMode !== 'TEST_DRIVE') return;
      const next: DriveCameraMode =
        tdCameraMode === 'CHASE'
          ? 'COCKPIT'
          : tdCameraMode === 'COCKPIT'
          ? 'HOOD'
          : 'CHASE';
      applyCameraMode(next);
      requestRender();
    };

    const placeCarAtStartLine = () => {
      carRoot.position.set(tdState.x, 0, tdState.z);
      carRoot.rotation.set(0, tdState.heading, 0);
      carVisual.position.set(0, 0, 0);
      carVisual.rotation.set(0, 0, 0);
      carRoot.updateMatrixWorld(true);
      shadowPlane.position.set(tdState.x, 0.005, tdState.z);
      shadowPlane.rotation.y = tdState.heading;
      const fx = Math.sin(tdState.heading);
      const fz = Math.cos(tdState.heading);
      camera.position.set(tdState.x - fx * 6.4, 2.35, tdState.z - fz * 6.4);
      camera.lookAt(tdState.x + fx * 3.2, 0.75, tdState.z + fz * 3.2);
    };

    startTestDriveRef.current = () => {
      tdMode = 'TEST_DRIVE';
      resetTestDriveState(tdState);
      resetInputFlags();
      resetGateVisuals();
      prevOffTrackState = false;
      if (offTrackHudRef.current) offTrackHudRef.current.style.display = 'none';
      doorTargetAngle = 0;
      doorCurrentAngle = 0;
      if (leftDoorPivot) leftDoorPivot.rotation.y = 0;
      if (rightDoorPivot) rightDoorPivot.rotation.y = 0;
      setDoorsOpen(false);
      controls.enabled = false;
      snapAnimating = false;
      trackGroup.visible = true;
      scene.fog = new THREE.Fog(isNight ? 0x0f1218 : 0xf7f8fa, 36, 92);
      applyCameraMode('CHASE');
      placeCarAtStartLine();
      setActiveGateIndex(0);
      setGateFlashText(null);
      setCouponCopied(false);
      setGameMode('TEST_DRIVE');
      onTestDriveModeChange?.(true);
      requestRender();
    };

    restartTestDriveRef.current = () => {
      tdMode = 'TEST_DRIVE';
      resetTestDriveState(tdState);
      resetInputFlags();
      resetGateVisuals();
      prevOffTrackState = false;
      if (offTrackHudRef.current) offTrackHudRef.current.style.display = 'none';
      for (let i = 0; i < frontSteerGroups.length; i++) {
        frontSteerGroups[i].rotation.y = 0;
      }
      placeCarAtStartLine();
      setActiveGateIndex(0);
      setGateFlashText(null);
      setCouponCopied(false);
      setGameMode('TEST_DRIVE');
      requestRender();
    };

    exitTestDriveRef.current = () => {
      tdMode = 'SHOWROOM';
      disableTilt();
      resetTestDriveState(tdState);
      resetInputFlags();
      trackGroup.visible = false;
      scene.fog = null;
      for (let i = 0; i < frontSteerGroups.length; i++) {
        frontSteerGroups[i].rotation.y = 0;
      }
      if (steeringSpinGroup) steeringSpinGroup.rotation.z = 0;
      applyCameraMode('CHASE');
      carVisual.position.set(0, 0, 0);
      carVisual.rotation.set(0, 0, 0);
      carRoot.position.set(0, 0, 0);
      carRoot.rotation.set(0, 0, 0);
      carRoot.updateMatrixWorld(true);
      shadowPlane.position.set(0, 0.005, 0);
      shadowPlane.rotation.y = 0;
      controls.enabled = true;
      controls.target.set(0, baseTargetY, 0);
      camera.position.set(baseCamDist, baseTargetY + 0.45, 0.01);
      controls.update();
      lastBrakingLightState = false;
      if (!areLightsOn) {
        rearHaloL.visible = false;
        rearHaloR.visible = false;
        rearHaloMat.opacity = 0;
        for (let i = 0; i < lightMaterialRecords.length; i++) {
          const rec = lightMaterialRecords[i];
          if (rec.kind === 'taillight') {
            rec.material.emissive.setHex(rec.baseEmissiveHex);
            rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
            rec.material.toneMapped = true;
            rec.material.needsUpdate = true;
          }
        }
      }
      setActiveSnap('perfil');
      setGameMode('SHOWROOM');
      onTestDriveModeChange?.(false);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      renderFrame();
    };

    const handleTestDriveKeyDown = (e: KeyboardEvent) => {
      if (tdMode === 'SHOWROOM') return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'w' || e.key === 'ArrowUp') {
        e.preventDefault();
        tdInputRef.current.throttle = true;
      } else if (key === 's' || e.key === 'ArrowDown') {
        e.preventDefault();
        tdInputRef.current.brake = true;
      } else if (key === 'a' || e.key === 'ArrowLeft') {
        e.preventDefault();
        tdInputRef.current.left = true;
      } else if (key === 'd' || e.key === 'ArrowRight') {
        e.preventDefault();
        tdInputRef.current.right = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        tdInputRef.current.drift = true;
      } else if (key === 'c') {
        e.preventDefault();
        cycleCameraModeRef.current?.();
      } else if (key === 'r') {
        e.preventDefault();
        restartTestDriveRef.current?.();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        exitTestDriveRef.current?.();
      }
    };

    const handleTestDriveKeyUp = (e: KeyboardEvent) => {
      if (tdMode === 'SHOWROOM') return;
      const key = e.key.toLowerCase();
      if (key === 'w' || e.key === 'ArrowUp') tdInputRef.current.throttle = false;
      else if (key === 's' || e.key === 'ArrowDown') tdInputRef.current.brake = false;
      else if (key === 'a' || e.key === 'ArrowLeft') tdInputRef.current.left = false;
      else if (key === 'd' || e.key === 'ArrowRight') tdInputRef.current.right = false;
      else if (e.code === 'Space') tdInputRef.current.drift = false;
    };

    window.addEventListener('keydown', handleTestDriveKeyDown);
    window.addEventListener('keyup', handleTestDriveKeyUp);

    accelStartRef.current = () => {
      isHoldingAccel = true;
      autoPeakTimer = 0;
      setIsAcceleratingUI(true);
      requestRender();
    };

    accelStopRef.current = (wasQuickTap?: boolean) => {
      isHoldingAccel = false;
      if (wasQuickTap) {
        autoPeakTimer = 2.5;
        window.setTimeout(() => {
          if (!disposed && !isHoldingAccel) {
            setIsAcceleratingUI(false);
          }
        }, 2500);
      } else {
        setIsAcceleratingUI(false);
      }
      requestRender();
    };

    const onControlStart = () => {
      isInteracting = true;
      snapAnimating = false;
      requestRender();
    };
    const onControlEnd = () => {
      isInteracting = false;
      requestRender();
    };
    const onControlChange = () => {
      requestRender();
    };
    const onVisibilityChange = () => {
      if (!document.hidden && (isHoldingAccel || autoPeakTimer > 0)) {
        requestRender();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);
    controls.addEventListener('change', onControlChange);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      baseCamDist = w < 640 ? 6.6 : 5.3;
      renderFrame();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/gltf/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      '/assets/bmw_m4.glb',
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        loadedModel = model;

        // 1. Escala normalizada e orientação: frente EXATAMENTE em +Z, largura em X
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
        model.scale.setScalar(3.9 / maxDim);
        if (rawSize.x > rawSize.z) {
          model.rotation.y = Math.PI / 2;
        }
        model.updateMatrixWorld(true);

        const orientedBox = new THREE.Box3().setFromObject(model);
        const orientedCenter = new THREE.Vector3();
        orientedBox.getCenter(orientedCenter);

        model.position.x -= orientedCenter.x;
        model.position.z -= orientedCenter.z;
        modelWrapper.add(model);
        carRoot.updateMatrixWorld(true);

        // 2. Localiza malhas reais de rodas, pinças (dianteiras vs traseiras), faróis, lanternas e escapes
        type Quadrant = 'FL' | 'FR' | 'RL' | 'RR';
        const tireRegex = /^tire/i;
        const rotatingWheelRegex = /^(tire|Rim|brake disc)/i;
        const caliperRegex = /^Brake/i;

        const allTireMeshes: THREE.Mesh[] = [];
        const rotatingWheelMeshes: THREE.Mesh[] = [];
        const caliperMeshes: THREE.Mesh[] = [];
        const driverDoorMeshes: THREE.Mesh[] = [];
        const passengerDoorMeshes: THREE.Mesh[] = [];
        const steeringWheelMeshes: THREE.Mesh[] = [];
        let bodyMesh: THREE.Mesh | null = null;
        let headlightMesh: THREE.Mesh | null = null;
        let taillightMesh: THREE.Mesh | null = null;
        let exhaustMesh: THREE.Mesh | null = null;
        let clusterTargetMesh: THREE.Mesh | null = null;
        let gpsTargetMesh: THREE.Mesh | null = null;

        // Helper para clonar material antes de aplicar emissivo (nunca vaza para outras peças!)
        const registerLightMaterial = (
          obj: THREE.Mesh,
          kind: 'headlight' | 'taillight'
        ) => {
          const cloneAndTrack = (m: THREE.Material) => {
            if (!(m instanceof THREE.MeshStandardMaterial)) return m;
            const cloned = m.clone();
            clonedLightMaterials.push(cloned);
            lightMaterialRecords.push({
              material: cloned,
              baseEmissiveIntensity: cloned.emissiveIntensity,
              baseEmissiveHex: cloned.emissive.getHex(),
              kind,
            });
            return cloned;
          };
          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(cloneAndTrack);
          } else if (obj.material) {
            obj.material = cloneAndTrack(obj.material);
          }
        };

        model.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const name = obj.name || '';

          if (tireRegex.test(name)) allTireMeshes.push(obj);
          if (rotatingWheelRegex.test(name) && !caliperRegex.test(name)) {
            rotatingWheelMeshes.push(obj);
          } else if (caliperRegex.test(name)) {
            caliperMeshes.push(obj);
          }
          if (/^Driver_Door/i.test(name)) driverDoorMeshes.push(obj);
          if (/^Passenger_Door/i.test(name)) passengerDoorMeshes.push(obj);
          if (/^Steering Wheel/i.test(name)) steeringWheelMeshes.push(obj);
          if (/^glass_Material/i.test(name)) windshieldMeshes.push(obj);
          if (/^seats/i.test(name)) seatMeshes.push(obj);
          if (name.startsWith('Dashboard_Material #1548')) clusterTargetMesh = obj;
          if (name.startsWith('Dashboard_Material #1522')) gpsTargetMesh = obj;

          if (name.startsWith('Body_Material #692')) bodyMesh = obj;

          if (
            name.startsWith('glsslight_Material #161') ||
            name.startsWith('glsslight_Material #718') ||
            name.startsWith('glsslight001_Material #161') ||
            name.startsWith('glsslight001_Material #718') ||
            name.startsWith('headlight_Material #701') ||
            name.startsWith('headlight_Material #707') ||
            name.startsWith('headlight_Material #708')
          ) {
            if (name.startsWith('glsslight_Material #161') || !headlightMesh) {
              headlightMesh = obj;
            }
            registerLightMaterial(obj, 'headlight');
          }

          if (
            name.startsWith('tail_Material #279') ||
            name.startsWith('tailpiece_Material #739') ||
            name.startsWith('tailpiece_Material #740')
          ) {
            if (name.startsWith('tail_Material #279')) taillightMesh = obj;
            registerLightMaterial(obj, 'taillight');
          }

          if (name.startsWith('exhausts_Material #698')) exhaustMesh = obj;
        });

        // 3. Apoia os pneus exatamente em y = 0
        if (allTireMeshes.length > 0) {
          const allTiresBox = new THREE.Box3();
          allTireMeshes.forEach((m) => allTiresBox.expandByObject(m));
          model.position.y -= allTiresBox.min.y;
        } else {
          const fallbackBox = new THREE.Box3().setFromObject(model);
          model.position.y -= fallbackBox.min.y;
        }
        carRoot.updateMatrixWorld(true);

        // Centro e dimensões reais do chassi
        const carBox = new THREE.Box3().setFromObject(bodyMesh ?? model);
        const carCenter = new THREE.Vector3();
        const carSize = new THREE.Vector3();
        carBox.getCenter(carCenter);
        carBox.getSize(carSize);

        // Coordenadas locais das câmeras 1ª Pessoa (Cabine) e Capô calculadas do Box3 real
        cockpitCamLocal.set(
          COCKPIT_POS.x,
          carBox.min.y + carSize.y * COCKPIT_POS.yHeightRatio,
          carCenter.z + COCKPIT_POS.zOffset
        );
        hoodCamLocal.set(
          carCenter.x,
          carBox.min.y + carSize.y * HOOD_CAM_HEIGHT_RATIO,
          carCenter.z + HOOD_CAM_Z_OFFSET
        );

        // Alinha painel digital e GPS central no visor real do Dashboard
        cockpitDisplays.alignToMeshes(carVisual, clusterTargetMesh, gpsTargetMesh);

        // Pivô do volante separado em 1ª pessoa com inclinação real da coluna de direção
        if (steeringWheelMeshes.length > 0) {
          const swBox = new THREE.Box3();
          steeringWheelMeshes.forEach((m) => swBox.expandByObject(m));
          const swCenter = new THREE.Vector3();
          swBox.getCenter(swCenter);
          const swLocal = carVisual.worldToLocal(swCenter.clone());
          const columnPitchX = findSteeringColumnPitch(
            steeringWheelMeshes,
            carVisual,
            swLocal
          );

          const steeringMountGroup = new THREE.Group();
          steeringMountGroup.position.copy(swLocal);
          steeringMountGroup.rotation.x = columnPitchX;
          carVisual.add(steeringMountGroup);

          steeringSpinGroup = new THREE.Group();
          steeringMountGroup.add(steeringSpinGroup);
          carVisual.updateMatrixWorld(true);
          steeringWheelMeshes.forEach((m) => steeringSpinGroup!.attach(m));
        }

        // 4. Pivô duplo nas dianteiras (steerGroup + spinGroup) e spinGroup nas traseiras
        const quadMeshes: Record<Quadrant, THREE.Mesh[]> = {
          FL: [],
          FR: [],
          RL: [],
          RR: [],
        };
        const quadCalipers: Record<'FL' | 'FR', THREE.Mesh[]> = {
          FL: [],
          FR: [],
        };
        const quadTireBoxes: Record<Quadrant, THREE.Box3> = {
          FL: new THREE.Box3(),
          FR: new THREE.Box3(),
          RL: new THREE.Box3(),
          RR: new THREE.Box3(),
        };

        rotatingWheelMeshes.forEach((mesh) => {
          const mb = new THREE.Box3().setFromObject(mesh);
          const mc = new THREE.Vector3();
          const ms = new THREE.Vector3();
          mb.getCenter(mc);
          mb.getSize(ms);
          if (ms.x > 1.2 || ms.z > 1.2) return;

          // Frente = +Z, Esquerda = +X
          const q: Quadrant =
            mc.z >= carCenter.z
              ? mc.x >= carCenter.x
                ? 'FL'
                : 'FR'
              : mc.x >= carCenter.x
              ? 'RL'
              : 'RR';
          quadMeshes[q].push(mesh);
          if (tireRegex.test(mesh.name || '')) {
            quadTireBoxes[q].union(mb);
          }
        });

        caliperMeshes.forEach((mesh) => {
          const mb = new THREE.Box3().setFromObject(mesh);
          const mc = new THREE.Vector3();
          const ms = new THREE.Vector3();
          mb.getCenter(mc);
          mb.getSize(ms);
          if (ms.x > 1.2 || ms.z > 1.2) return;
          if (mc.z >= carCenter.z) {
            if (mc.x >= carCenter.x) quadCalipers.FL.push(mesh);
            else quadCalipers.FR.push(mesh);
          }
        });

        const hasSeparate4Wheels =
          quadMeshes.RL.length > 0 &&
          quadMeshes.RR.length > 0 &&
          !quadTireBoxes.RL.isEmpty() &&
          !quadTireBoxes.RR.isEmpty();

        if (hasSeparate4Wheels) {
          useMergedWheelBlur = false;
          const wheelRootGroups: THREE.Group[] = [];
          const camberDebug: Record<string, { camberDeg: number; toeDeg: number }> = {};

          (['FL', 'FR', 'RL', 'RR'] as Quadrant[]).forEach((q) => {
            if (quadMeshes[q].length === 0 || quadTireBoxes[q].isEmpty()) return;
            const wheelBox = new THREE.Box3();
            quadMeshes[q].forEach((m) => wheelBox.expandByObject(m));
            const worldCenter = new THREE.Vector3();
            const wheelSize = new THREE.Vector3();
            wheelBox.getCenter(worldCenter);
            wheelBox.getSize(wheelSize);
            const wheelRadius = Math.max(wheelSize.y * 0.5, 0.22);
            const localCenter = carRoot.worldToLocal(worldCenter.clone());

            const { bestCamberZ, bestToeY } = findWheelCamberAndToe(
              quadMeshes[q],
              carRoot,
              localCenter
            );
            camberDebug[q] = {
              camberDeg: +THREE.MathUtils.radToDeg(bestCamberZ).toFixed(2),
              toeDeg: +THREE.MathUtils.radToDeg(bestToeY).toFixed(2),
            };

            const camberGroup = new THREE.Group();
            camberGroup.name = `camberGroup_${q}`;

            const spinGroup = new THREE.Group();
            spinGroup.name = `spinGroup_${q}`;

            if (q === 'FL' || q === 'FR') {
              const steerGroup = new THREE.Group();
              steerGroup.name = `steerGroup_${q}`;
              steerGroup.position.copy(localCenter);
              carRoot.add(steerGroup);

              camberGroup.rotation.set(0, bestToeY, bestCamberZ);
              steerGroup.add(camberGroup);
              camberGroup.add(spinGroup);
              carRoot.updateMatrixWorld(true);

              quadMeshes[q].forEach((m) => spinGroup.attach(m));
              quadCalipers[q].forEach((c) => camberGroup.attach(c));
              if (STRAIGHTEN_WHEELS) {
                camberGroup.rotation.set(0, 0, 0);
              }
              frontSteerGroups.push(steerGroup);
              wheelRootGroups.push(steerGroup);
              allWheelSpins.push({ spinGroup, radius: wheelRadius });
            } else {
              camberGroup.position.copy(localCenter);
              camberGroup.rotation.set(0, bestToeY, bestCamberZ);
              carRoot.add(camberGroup);
              camberGroup.add(spinGroup);
              carRoot.updateMatrixWorld(true);

              quadMeshes[q].forEach((m) => spinGroup.attach(m));
              if (STRAIGHTEN_WHEELS) {
                camberGroup.rotation.set(0, 0, 0);
              }
              wheelRootGroups.push(camberGroup);
              allWheelSpins.push({ spinGroup, radius: wheelRadius });
              rearWheelSpins.push({ spinGroup, radius: wheelRadius });
            }
          });

          if (STRAIGHTEN_WHEELS && allTireMeshes.length > 0) {
            carRoot.updateMatrixWorld(true);
            const straightenedTiresBox = new THREE.Box3();
            allTireMeshes.forEach((m) => straightenedTiresBox.expandByObject(m));
            const deltaY = straightenedTiresBox.min.y;
            if (Math.abs(deltaY) > 1e-5) {
              modelWrapper.position.y -= deltaY;
              for (let i = 0; i < wheelRootGroups.length; i++) {
                wheelRootGroups[i].position.y -= deltaY;
              }
              carRoot.updateMatrixWorld(true);
            }
          }

          if (import.meta.env.DEV) {
            console.info('[Strong3D Wheel Camber/Toe]', camberDebug);
          }

          const rlC = new THREE.Vector3();
          const rrC = new THREE.Vector3();
          const rlS = new THREE.Vector3();
          const rrS = new THREE.Vector3();
          quadTireBoxes.RL.getCenter(rlC);
          quadTireBoxes.RR.getCenter(rrC);
          quadTireBoxes.RL.getSize(rlS);
          quadTireBoxes.RR.getSize(rrS);
          const rlRadius = rlS.y * 0.5;
          const rrRadius = rrS.y * 0.5;

          tireEmitterL.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rlC.x, quadTireBoxes.RL.min.y + 0.06, rlC.z - rlRadius * 0.65)
            )
          );
          tireEmitterR.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rrC.x, quadTireBoxes.RR.min.y + 0.06, rrC.z - rrRadius * 0.65)
            )
          );
        } else if (allTireMeshes.length > 0) {
          useMergedWheelBlur = true;
          const quads = getWheelQuadrantBoxes(allTireMeshes[0], carCenter.x, carCenter.z);
          const rlC = new THREE.Vector3();
          const rrC = new THREE.Vector3();
          const rlS = new THREE.Vector3();
          const rrS = new THREE.Vector3();
          quads.RL.getCenter(rlC);
          quads.RR.getCenter(rrC);
          quads.RL.getSize(rlS);
          quads.RR.getSize(rrS);
          const rlRadius = Math.max(rlS.y * 0.44, 0.22);
          const rrRadius = Math.max(rrS.y * 0.44, 0.22);

          rearBlurL.rotation.set(0, Math.PI / 2, 0);
          rearBlurR.rotation.set(0, Math.PI / 2, 0);
          rearBlurL.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(quads.RL.max.x + 0.005, rlC.y, rlC.z))
          );
          rearBlurL.scale.setScalar(rlRadius);
          rearBlurR.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(quads.RR.min.x - 0.005, rrC.y, rrC.z))
          );
          rearBlurR.scale.setScalar(rrRadius);

          tireEmitterL.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rlC.x, quads.RL.min.y + 0.06, rlC.z - rlRadius * 0.6)
            )
          );
          tireEmitterR.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rrC.x, quads.RR.min.y + 0.06, rrC.z - rrRadius * 0.6)
            )
          );
        }

        // Box3 completo apenas do modelo (frente = +Z, largura = X)
        carRoot.updateMatrixWorld(true);
        const fullCarBox = new THREE.Box3().setFromObject(model);
        const fullCarCenter = new THREE.Vector3();
        const fullCarSize = new THREE.Vector3();
        fullCarBox.getCenter(fullCarCenter);
        fullCarBox.getSize(fullCarSize);
        const minLenThreshold = fullCarSize.z * 0.35;

        // 5. Ancora Faróis Dianteiros simétricos (+Z) com trava anti-centro
        {
          let frontZ = fullCarBox.max.z - 0.14;
          let frontY = fullCarBox.min.y + fullCarSize.y * 0.50;
          let frontLat = fullCarSize.x * 0.34;
          let frontMidX = fullCarCenter.x;

          if (headlightMesh) {
            const hlAllBox = new THREE.Box3().setFromObject(headlightMesh);
            const hlAllCenter = new THREE.Vector3();
            hlAllBox.getCenter(hlAllCenter);
            const { leftBox, rightBox } = splitMeshWorldBoxesX(
              headlightMesh,
              hlAllCenter.x
            );
            if (!leftBox.isEmpty() && !rightBox.isEmpty()) {
              const lC = new THREE.Vector3();
              const rC = new THREE.Vector3();
              leftBox.getCenter(lC);
              rightBox.getCenter(rC);
              const candidateZ = Math.max(leftBox.max.z, rightBox.max.z) + 0.015;
              const candidateY = (lC.y + rC.y) * 0.5;
              if (
                Math.abs(candidateZ - fullCarCenter.z) > minLenThreshold &&
                candidateY >= fullCarBox.min.y + fullCarSize.y * 0.42
              ) {
                frontZ = candidateZ;
                frontY = candidateY;
                frontMidX = (lC.x + rC.x) * 0.5;
                frontLat = Math.max(
                  0.2,
                  (Math.abs(lC.x - frontMidX) + Math.abs(rC.x - frontMidX)) * 0.5
                );
              }
            }
          }

          frontHaloL.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(frontMidX + frontLat, frontY, frontZ))
          );
          frontHaloR.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(frontMidX - frontLat, frontY, frontZ))
          );
          frontHaloL.scale.set(0.24, 0.14, 1);
          frontHaloR.scale.set(0.24, 0.14, 1);

          frontFloorBeam.position.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(frontMidX, 0.01, fullCarBox.max.z + 0.95)
            )
          );
        }

        // 6. Ancora Lanternas Traseiras simétricas (-Z) com trava anti-centro
        {
          let rearZ = fullCarBox.min.z - 0.025;
          let rearY = fullCarBox.min.y + fullCarSize.y * 0.46;
          let rearLat = fullCarSize.x * 0.34;
          let rearMidX = fullCarCenter.x;

          if (taillightMesh) {
            const tlAllBox = new THREE.Box3().setFromObject(taillightMesh);
            const tlAllCenter = new THREE.Vector3();
            tlAllBox.getCenter(tlAllCenter);
            const { leftBox, rightBox } = splitMeshWorldBoxesX(
              taillightMesh,
              tlAllCenter.x
            );
            if (!leftBox.isEmpty() && !rightBox.isEmpty()) {
              const lC = new THREE.Vector3();
              const rC = new THREE.Vector3();
              leftBox.getCenter(lC);
              rightBox.getCenter(rC);
              const candidateZ = Math.min(leftBox.min.z, rightBox.min.z) - 0.025;
              if (Math.abs(candidateZ - fullCarCenter.z) > minLenThreshold) {
                rearZ = candidateZ;
                rearY = (lC.y + rC.y) * 0.5;
                rearMidX = (lC.x + rC.x) * 0.5;
                rearLat = Math.max(
                  0.2,
                  (Math.abs(lC.x - rearMidX) + Math.abs(rC.x - rearMidX)) * 0.5
                );
              }
            }
          }

          rearHaloL.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(rearMidX + rearLat, rearY, rearZ))
          );
          rearHaloR.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(rearMidX - rearLat, rearY, rearZ))
          );
          rearHaloL.scale.set(0.22, 0.14, 1);
          rearHaloR.scale.set(0.22, 0.14, 1);

          rearFloorBeam.position.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rearMidX, 0.01, fullCarBox.min.z - 0.85)
            )
          );
        }

        // 6b. Pivôs das Portas na Dobradiça Dianteira (+Z)
        const setupDoorPivot = (meshes: THREE.Mesh[], side: 'left' | 'right') => {
          if (meshes.length === 0) return null;
          const doorBox = new THREE.Box3();
          meshes.forEach((m) => doorBox.expandByObject(m));
          const doorCenter = new THREE.Vector3();
          doorBox.getCenter(doorCenter);

          const hingeWorld = new THREE.Vector3(
            side === 'left' ? doorBox.max.x - 0.02 : doorBox.min.x + 0.02,
            doorCenter.y,
            doorBox.max.z - 0.04
          );
          const pivot = new THREE.Group();
          pivot.name = side === 'left' ? 'leftDoorPivot' : 'rightDoorPivot';
          pivot.position.copy(carRoot.worldToLocal(hingeWorld));
          carRoot.add(pivot);
          pivot.updateMatrixWorld(true);
          meshes.forEach((m) => pivot.attach(m));
          return pivot;
        };

        if (driverDoorMeshes.length > 0 || passengerDoorMeshes.length > 0) {
          const d1Box = new THREE.Box3();
          driverDoorMeshes.forEach((m) => d1Box.expandByObject(m));
          const d1Center = new THREE.Vector3();
          if (!d1Box.isEmpty()) d1Box.getCenter(d1Center);

          const isDriverLeft = d1Center.x >= carCenter.x;
          leftDoorPivot = setupDoorPivot(
            isDriverLeft ? driverDoorMeshes : passengerDoorMeshes,
            'left'
          );
          rightDoorPivot = setupDoorPivot(
            isDriverLeft ? passengerDoorMeshes : driverDoorMeshes,
            'right'
          );
          if (leftDoorPivot || rightDoorPivot) {
            setHasDoors(true);
          }
        }

        // 7. Ancora Emissores de Escape na região inferior traseira real (-Z)
        if (exhaustMesh) {
          const { leftBox, rightBox } = splitMeshWorldBoxesX(
            exhaustMesh,
            carCenter.x,
            (v) => v.z < carCenter.z - 1.2 && v.y < 0.55
          );
          if (!leftBox.isEmpty() && !rightBox.isEmpty()) {
            const lC = new THREE.Vector3();
            const rC = new THREE.Vector3();
            leftBox.getCenter(lC);
            rightBox.getCenter(rC);
            exhaustEmitterL.copy(
              carRoot.worldToLocal(new THREE.Vector3(lC.x, lC.y, leftBox.min.z - 0.03))
            );
            exhaustEmitterR.copy(
              carRoot.worldToLocal(new THREE.Vector3(rC.x, rC.y, rightBox.min.z - 0.03))
            );
          }
        }

        // Sombra estática proporcional ao corpo do carro (comprimento Z, largura X)
        shadowPlane.position.set(carCenter.x, 0.005, carCenter.z);
        shadowPlane.scale.set(carSize.x / 1.85, carSize.z / 4.1, 1);

        baseTargetY = carCenter.y * 0.88;
        controls.target.set(carCenter.x, baseTargetY, carCenter.z);
        baseCamDist = width < 640 ? 6.6 : 5.3;
        camera.position.set(baseCamDist, baseTargetY + 0.45, carCenter.z);
        controls.update();

        renderer.compile(scene, camera);
        renderFrame();

        setProgress(100);
        setIsReady(true);
      },
      (xhr) => {
        if (disposed) return;
        if (xhr.lengthComputable && xhr.total > 0) {
          const pct = Math.min(99, Math.round((xhr.loaded / xhr.total) * 100));
          setProgress(pct);
        } else {
          setProgress((prev) => (prev < 90 ? prev + 5 : prev));
        }
      },
      (err) => {
        if (disposed) return;
        console.error('Erro ao carregar modelo 3D:', err);
        setLoadError('Não foi possível carregar o modelo 3D.');
        setIsReady(true);
      }
    );

    return () => {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (gateFlashTimer !== null) window.clearTimeout(gateFlashTimer);
      window.removeEventListener('keydown', handleTestDriveKeyDown);
      window.removeEventListener('keyup', handleTestDriveKeyUp);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      dracoLoader.dispose();
      rearWheelSpins.length = 0;
      allWheelSpins.length = 0;
      frontSteerGroups.length = 0;

      trackFloorGeo.dispose();
      trackFloorMat.dispose();
      gridTexLight.dispose();
      gridTexDark.dispose();
      trackRibbonGeo.dispose();
      trackRibbonMat.dispose();
      asphaltTex.dispose();
      finishLineGeo.dispose();
      finishLineMat.dispose();
      finishTex.dispose();
      gantryPillarGeo.dispose();
      gantryBarGeo.dispose();
      gantryMat.dispose();
      gantryAccentMat.dispose();
      gateRingGeo.dispose();
      gatePillarGeo.dispose();
      gateArchGeo.dispose();
      for (let i = 0; i < gateObjects.length; i++) {
        gateObjects[i].mat.dispose();
      }

      if (loadedModel) {
        loadedModel.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (!m) return;
              Object.values(m).forEach((val) => {
                if (val && typeof val === 'object' && 'isTexture' in val) {
                  (val as THREE.Texture).dispose();
                }
              });
              m.dispose();
            });
          }
        });
      }

      for (let i = 0; i < clonedLightMaterials.length; i++) {
        clonedLightMaterials[i].dispose();
      }
      for (let i = 0; i < smokePool.length; i++) {
        smokePool[i].material.dispose();
      }

      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      cockpitDisplays.dispose();
      floorBeamGeo.dispose();
      frontFloorMat.dispose();
      rearFloorMat.dispose();
      frontHaloMat.dispose();
      rearHaloMat.dispose();
      haloTex.dispose();
      smokeTex.dispose();
      blurGeo.dispose();
      blurMat.dispose();
      blurTex.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handleSnapClick = (angle: SnapAngle) => {
    setActiveSnap(angle);
    snapCallbackRef.current?.(angle);
  };

  const handleToggleLights = () => {
    const next = !lightsOn;
    setLightsOn(next);
    lightsCallbackRef.current?.(next);
  };

  const handleToggleNight = () => {
    const next = !nightMode;
    setNightMode(next);
    nightCallbackRef.current?.(next);
  };

  const handleToggleDoors = () => {
    const next = !doorsOpen;
    setDoorsOpen(next);
    doorsCallbackRef.current?.(next);
  };

  const playOptionalAudio = () => {
    try {
      if (!audioRef.current) {
        const audio = new Audio('/audio/aceleracao.mp3');
        audio.preload = 'none';
        audio.volume = 0.45;
        audioRef.current = audio;
      }
      audioRef.current.currentTime = 0;
      void audioRef.current.play().catch(() => {});
    } catch {
      // Áudio opcional silencioso
    }
  };

  const handleAccelDown = () => {
    pointerDownTimeRef.current = performance.now();
    playOptionalAudio();
    accelStartRef.current?.();
  };

  const handleAccelUp = () => {
    const elapsed = performance.now() - pointerDownTimeRef.current;
    const isQuickTap = elapsed > 0 && elapsed < 300;
    accelStopRef.current?.(isQuickTap);
  };

  const isDriving = gameMode !== 'SHOWROOM';
  const currentSectorLabel =
    activeGateIndex < CIRCUIT_CHECKPOINTS.length
      ? `${CIRCUIT_CHECKPOINTS[activeGateIndex].indexLabel} • ${CIRCUIT_CHECKPOINTS[activeGateIndex].systemName}`
      : 'CHEGADA';
  const wonDiscount = finalTime > 0 && finalTime <= TARGET_TIME_SECONDS;

  const handleCopyCoupon = async () => {
    try {
      await navigator.clipboard.writeText('STRONG5');
      setCouponCopied(true);
      window.setTimeout(() => setCouponCopied(false), 2000);
    } catch {
      // Clipboard indisponível
    }
  };

  const whatsappRewardUrl = `https://wa.me/${CONTACT_INFO.whatsappNumber}?text=${encodeURIComponent(
    `Olá! Completei o Desafio da Pista no site da Strong Performance em ${finalTime.toFixed(
      2
    )}s e desbloqueei meu cupom de 5% OFF (STRONG5). Gostaria de agendar minha revisão!`
  )}`;

  return (
    <section
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden transition-colors duration-300 ${
        isDriving ? 'h-[calc(100dvh-76px)] pt-0 pb-0' : 'min-h-[calc(100dvh-80px)] pt-4 pb-24'
      } ${nightMode ? 'bg-[#0F1218]' : 'studio-spotlight'}`}
    >
      {/* Letreiro gigante atrás/acima do carro (oculto no Test Drive) */}
      {!isDriving && (
        <div className="pointer-events-none relative z-10 flex w-full flex-col items-center justify-center text-center select-none mt-2 sm:mt-4">
          <div
            className={`mb-2 sm:mb-3 inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-[10px] sm:text-xs font-extrabold tracking-[0.1em] uppercase shadow-sm transition-colors ${
              nightMode
                ? 'border-[#FF6B00]/45 bg-[#141821]/95 text-white'
                : 'border-[#FF6B00]/35 bg-white/95 text-[#111317]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-[#FF6B00]" />
            <span>Feliz 2027 • Boas Festas e Excelentes Quilômetros!</span>
          </div>
          <h1
            className={`font-display font-extrabold uppercase tracking-[-0.03em] text-center break-words transition-colors duration-300 ${
              nightMode ? 'text-white/90' : 'text-[#1D222B]'
            }`}
            style={{
              fontSize: 'clamp(2rem, 6.5vw, 5.8rem)',
              lineHeight: 1,
              paddingInline: '1.5rem',
              maxWidth: '100%',
            }}
          >
            STRONG
            <br />
            PERFORMANCE
          </h1>
        </div>
      )}

      {/* Área do Canvas 3D */}
      <div
        data-no-swipe="true"
        className={`relative z-20 w-full ${
          isDriving
            ? 'h-full px-0'
            : '-mt-6 sm:-mt-12 md:-mt-16 h-[300px] sm:h-[380px] md:h-[420px] max-w-[1160px] px-2 sm:px-8'
        }`}
      >
        <div
          ref={containerRef}
          className={`h-full w-full ${
            isDriving ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
          } transition-opacity duration-500 ${
            isReady ? 'opacity-100' : 'opacity-0'
          }`}
          aria-label="Modelo 3D interativo BMW M4"
        />

        {!isReady && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div
              className={`flex items-center gap-2 text-xs font-semibold tracking-[0.14em] ${
                nightMode ? 'text-white' : 'text-[#111317]'
              }`}
            >
              <span>CARREGANDO ESTÚDIO 3D</span>
              <span className="font-mono text-[#FF6B00]">{progress}%</span>
            </div>
            <div className="h-1 w-48 overflow-hidden rounded-full bg-[#E4E7EC]">
              <div
                className="h-full bg-[#FF6B00] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-[#5C6470]">
            {loadError}
          </div>
        )}

        {/* HUD Ultraleve do TEST DRIVE (sem backdrop-filter, atualização via refs a 60 FPS) */}
        {gameMode === 'TEST_DRIVE' && (
          <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-5 select-none">
            {/* Barra Superior: Cronômetro, Seta Guia, Portal Ativo e Ações */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className={`pointer-events-auto flex items-center gap-3 rounded-xl border px-3.5 py-2 shadow-sm ${
                  nightMode
                    ? 'border-white/15 bg-[#141821]/95 text-white'
                    : 'border-[#E4E7EC] bg-white/95 text-[#111317]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="block text-[9px] font-bold tracking-[0.1em] text-[#5C6470] uppercase">
                      Tempo
                    </span>
                    <span className="rounded bg-[#FF6B00]/15 px-1.5 py-0.5 text-[9px] font-extrabold text-[#FF6B00] tabular-nums">
                      META: {TARGET_TIME_SECONDS.toFixed(1)}s
                    </span>
                  </div>
                  <span
                    ref={timerHudRef}
                    className="font-mono text-base sm:text-lg font-extrabold tabular-nums text-[#16A34A]"
                  >
                    0.00s
                  </span>
                </div>
                <div className="h-7 w-px bg-[#E4E7EC]/60" />
                <div className="flex items-center gap-2">
                  <div
                    ref={arrowHudRef}
                    aria-hidden="true"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF6B00]/15 text-[#FF6B00]"
                  >
                    <Navigation className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="block text-[9px] font-bold tracking-[0.1em] text-[#5C6470] uppercase">
                      Setor {Math.min(activeGateIndex + 1, CIRCUIT_CHECKPOINTS.length)}/{CIRCUIT_CHECKPOINTS.length}
                    </span>
                    <span className="text-xs font-extrabold tracking-[0.04em]">
                      {currentSectorLabel}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                {isTouchDevice && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (steeringMode === 'tilt') disableTilt();
                        else void enableTilt();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-[10px] font-extrabold tracking-[0.04em] shadow-sm cursor-pointer ${
                        steeringMode === 'tilt'
                          ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-[#FF6B00]'
                          : nightMode
                          ? 'border-white/15 bg-[#141821]/95 text-white'
                          : 'border-[#E4E7EC] bg-white/95 text-[#111317]'
                      }`}
                    >
                      <span>
                        {steeringMode === 'tilt'
                          ? 'VOLANTE: INCLINAÇÃO'
                          : 'VOLANTE: BOTÕES'}
                      </span>
                    </button>

                    {steeringMode === 'tilt' && (
                      <div className="flex items-center gap-1.5 rounded-xl border border-[#E4E7EC] bg-white/95 px-2 py-1.5 shadow-sm">
                        <div className="relative h-2 w-16 overflow-hidden rounded-full bg-[#E4E7EC]">
                          <div
                            ref={tiltIndicatorRef}
                            className="absolute left-1/2 top-0 h-2 w-2.5 -ml-[5px] rounded-full bg-[#FF6B00]"
                            style={{ transform: 'translateX(0px)' }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={calibrateZero}
                          className="rounded-md bg-[#111317] px-2 py-0.5 text-[9.5px] font-bold text-white cursor-pointer"
                        >
                          ZERAR
                        </button>
                      </div>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => cycleCameraModeRef.current?.()}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-bold shadow-sm cursor-pointer ${
                    cameraMode !== 'CHASE'
                      ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-[#FF6B00]'
                      : nightMode
                      ? 'border-white/15 bg-[#141821]/95 text-white hover:border-[#FF6B00]'
                      : 'border-[#E4E7EC] bg-white/95 text-[#111317] hover:border-[#FF6B00]'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>
                    {cameraMode === 'CHASE'
                      ? '3ª PESSOA'
                      : cameraMode === 'COCKPIT'
                      ? '1ª PESSOA'
                      : 'CAPÔ'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => restartTestDriveRef.current?.()}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-bold shadow-sm cursor-pointer ${
                    nightMode
                      ? 'border-white/15 bg-[#141821]/95 text-white hover:border-[#FF6B00]'
                      : 'border-[#E4E7EC] bg-white/95 text-[#111317] hover:border-[#FF6B00]'
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">REINICIAR (R)</span>
                </button>
                <button
                  type="button"
                  onClick={() => exitTestDriveRef.current?.()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111317] px-3.5 py-2 text-[11px] font-bold text-white shadow-sm hover:bg-[#FF6B00] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>SAIR</span>
                </button>
              </div>
            </div>

            {/* Contagem Regressiva (3 -> 2 -> 1 -> VAI!) via DOM ref */}
            <div
              ref={countdownHudRef}
              style={{ display: 'flex' }}
              className="mx-auto flex-col items-center gap-1.5 rounded-2xl border border-[#FF6B00]/40 bg-[#111317]/95 px-7 py-4 text-center text-white shadow-xl"
            >
              <span
                ref={countdownNumRef}
                className="font-display text-4xl sm:text-5xl font-extrabold text-[#FF6B00]"
              >
                3
              </span>
              <span className="text-[11px] font-semibold tracking-[0.04em] text-white/90">
                Fique no asfalto • Meta: ≤ {TARGET_TIME_SECONDS.toFixed(1)}s = 5% OFF
              </span>
            </div>

            {/* Aviso FORA DA PISTA controlado via DOM ref (zero setState) */}
            <div
              ref={offTrackHudRef}
              style={{ display: 'none' }}
              className="mx-auto items-center gap-2 rounded-full bg-red-600 px-4 py-1.5 text-[11px] font-extrabold tracking-[0.06em] text-white shadow-lg"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>FORA DA PISTA — VELOCIDADE REDUZIDA</span>
            </div>

            {/* Flash de Sistema Calibrado */}
            {gateFlashText && (
              <div className="mx-auto rounded-full bg-[#16A34A] px-4 py-1.5 text-xs font-extrabold tracking-[0.08em] text-white shadow-md">
                {gateFlashText}
              </div>
            )}

            {/* Base: Velocímetro + Controles Multi-Toque Mobile + Legenda Desktop */}
            <div className="flex items-end justify-between gap-3">
              {/* Esquerda Mobile: FREIO/DRIFT (modo inclinação) OU ◄ ► (modo botões) */}
              {isTouchDevice && steeringMode === 'tilt' ? (
                <div
                  className="pointer-events-auto flex md:hidden items-center touch-none select-none"
                  style={{ touchAction: 'none' }}
                >
                  <button
                    type="button"
                    onPointerDown={() => {
                      tdInputRef.current.brake = true;
                      tdInputRef.current.drift = true;
                    }}
                    onPointerUp={() => {
                      tdInputRef.current.brake = false;
                      tdInputRef.current.drift = false;
                    }}
                    onPointerLeave={() => {
                      tdInputRef.current.brake = false;
                      tdInputRef.current.drift = false;
                    }}
                    onPointerCancel={() => {
                      tdInputRef.current.brake = false;
                      tdInputRef.current.drift = false;
                    }}
                    className="flex h-16 px-5 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white/95 text-xs font-extrabold tracking-[0.04em] text-[#111317] shadow-md active:bg-red-600 active:text-white"
                  >
                    FREIO / DRIFT
                  </button>
                </div>
              ) : (
                <div
                  className="pointer-events-auto flex md:hidden items-center gap-2 touch-none select-none"
                  style={{ touchAction: 'none' }}
                >
                  <button
                    type="button"
                    onPointerDown={() => {
                      tdInputRef.current.left = true;
                    }}
                    onPointerUp={() => {
                      tdInputRef.current.left = false;
                    }}
                    onPointerLeave={() => {
                      tdInputRef.current.left = false;
                    }}
                    onPointerCancel={() => {
                      tdInputRef.current.left = false;
                    }}
                    aria-label="Virar à esquerda"
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white/95 text-lg font-extrabold text-[#111317] shadow-md active:bg-[#FF6B00] active:text-white"
                  >
                    ◄
                  </button>
                  <button
                    type="button"
                    onPointerDown={() => {
                      tdInputRef.current.right = true;
                    }}
                    onPointerUp={() => {
                      tdInputRef.current.right = false;
                    }}
                    onPointerLeave={() => {
                      tdInputRef.current.right = false;
                    }}
                    onPointerCancel={() => {
                      tdInputRef.current.right = false;
                    }}
                    aria-label="Virar à direita"
                    className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white/95 text-lg font-extrabold text-[#111317] shadow-md active:bg-[#FF6B00] active:text-white"
                  >
                    ►
                  </button>
                </div>
              )}

              {/* Centro/Esquerda Desktop: Velocímetro + Barra RPM + Legenda Teclas */}
              <div className="hidden md:flex items-center gap-3">
                {cameraMode !== 'COCKPIT' && (
                  <div
                    className={`rounded-xl border px-4 py-2.5 shadow-sm ${
                      nightMode
                        ? 'border-white/15 bg-[#141821]/95 text-white'
                        : 'border-[#E4E7EC] bg-white/95 text-[#111317]'
                    }`}
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span
                        ref={speedHudRef}
                        className="font-mono text-2xl font-extrabold tabular-nums"
                      >
                        0
                      </span>
                      <span className="text-[10px] font-bold text-[#5C6470]">KM/H</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-[#E4E7EC]/40">
                      <div
                        ref={rpmBarHudRef}
                        className="h-full origin-left rounded-full bg-[#FF6B00]"
                        style={{ transform: 'scaleX(0.08)' }}
                      />
                    </div>
                  </div>
                )}
                <div
                  className={`rounded-xl border px-3.5 py-2 text-[11px] font-medium shadow-sm ${
                    nightMode
                      ? 'border-white/15 bg-[#141821]/95 text-white/80'
                      : 'border-[#E4E7EC] bg-white/95 text-[#5C6470]'
                  }`}
                >
                  <span className="font-bold text-[#FF6B00]">W/A/S/D</span> ou{' '}
                  <span className="font-bold text-[#FF6B00]">Setas</span> •{' '}
                  <span className="font-bold">Espaço</span>: Drift •{' '}
                  <span className="font-bold">ESC</span>: Sair
                </div>
              </div>

              {/* Direita: Botões Pedais Mobile */}
              <div
                className="pointer-events-auto flex md:hidden items-center gap-2 touch-none select-none"
                style={{ touchAction: 'none' }}
              >
                {!(isTouchDevice && steeringMode === 'tilt') && (
                  <>
                    <button
                      type="button"
                      onPointerDown={() => {
                        tdInputRef.current.drift = true;
                      }}
                      onPointerUp={() => {
                        tdInputRef.current.drift = false;
                      }}
                      onPointerLeave={() => {
                        tdInputRef.current.drift = false;
                      }}
                      onPointerCancel={() => {
                        tdInputRef.current.drift = false;
                      }}
                      className="flex h-12 px-3 items-center justify-center rounded-xl border border-[#E4E7EC] bg-white/95 text-[11px] font-extrabold text-[#111317] shadow-md active:bg-[#111317] active:text-white"
                    >
                      DRIFT
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => {
                        tdInputRef.current.brake = true;
                      }}
                      onPointerUp={() => {
                        tdInputRef.current.brake = false;
                      }}
                      onPointerLeave={() => {
                        tdInputRef.current.brake = false;
                      }}
                      onPointerCancel={() => {
                        tdInputRef.current.brake = false;
                      }}
                      className="flex h-14 px-3.5 items-center justify-center rounded-2xl border border-[#E4E7EC] bg-white/95 text-[11px] font-extrabold text-[#111317] shadow-md active:bg-red-600 active:text-white"
                    >
                      FREIO
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onPointerDown={() => {
                    tdInputRef.current.throttle = true;
                  }}
                  onPointerUp={() => {
                    tdInputRef.current.throttle = false;
                  }}
                  onPointerLeave={() => {
                    tdInputRef.current.throttle = false;
                  }}
                  onPointerCancel={() => {
                    tdInputRef.current.throttle = false;
                  }}
                  className={`${
                    isTouchDevice && steeringMode === 'tilt' ? 'h-16 px-6 text-xs' : 'h-14 px-4 text-[11px]'
                  } flex items-center justify-center rounded-2xl bg-[#FF6B00] font-extrabold tracking-[0.04em] text-white shadow-md active:bg-[#e05e00]`}
                >
                  ACELERAR
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Card de Resultado FINISHED (sem backdrop-filter) */}
        {gameMode === 'FINISHED' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4">
            <div
              className={`w-full max-w-md rounded-2xl border p-6 shadow-[0_24px_60px_rgba(17,19,23,0.22)] ${
                nightMode
                  ? 'border-white/15 bg-[#141821]/95 text-white'
                  : 'border-[#E4E7EC] bg-white/95 text-[#111317]'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-extrabold tracking-[0.1em] text-[#FF6B00] uppercase">
                <Trophy className="h-4 w-4" />
                <span>
                  {wonDiscount
                    ? 'VOLTA PERFEITA! VOCÊ GANHOU 5% OFF'
                    : `QUASE LÁ! Faltaram +${(finalTime - TARGET_TIME_SECONDS).toFixed(2)}s`}
                </span>
              </div>

              {!wonDiscount && (
                <p className="mt-1.5 text-xs text-[#5C6470]">
                  {finalOffTrackCount > 0
                    ? `Você saiu da pista ${finalOffTrackCount}x. Fique no asfalto para manter a velocidade máxima!`
                    : `Faça as curvas limpas para baixar de ${TARGET_TIME_SECONDS.toFixed(1)}s e liberar 5% OFF.`}
                </p>
              )}

              <div className="mt-3 flex items-baseline justify-between">
                <div>
                  <span className="block text-[11px] text-[#5C6470]">
                    Seu Tempo (Meta: {TARGET_TIME_SECONDS.toFixed(2)}s)
                  </span>
                  <span
                    className={`font-mono text-3xl font-extrabold ${
                      wonDiscount ? 'text-[#16A34A]' : 'text-[#FF6B00]'
                    }`}
                  >
                    {finalTime.toFixed(2)}s
                  </span>
                </div>
                <div className="text-right">
                  {bestTime !== null && (
                    <>
                      <span className="block text-[11px] text-[#5C6470]">Recorde</span>
                      <span className="font-mono text-base font-bold">
                        {bestTime.toFixed(2)}s
                      </span>
                    </>
                  )}
                  <span className="block text-[10px] text-[#5C6470]">
                    Saídas de pista: {finalOffTrackCount}
                  </span>
                </div>
              </div>

              {wonDiscount && (
                <div className="mt-4 flex items-center justify-between rounded-xl border border-[#FF6B00]/40 bg-[#FF6B00]/10 px-4 py-2.5">
                  <div>
                    <span className="block text-[10px] font-bold tracking-[0.08em] text-[#FF6B00] uppercase">
                      Cupom Desbloqueado
                    </span>
                    <span className="font-mono text-lg font-extrabold tracking-[0.08em]">
                      STRONG5
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCoupon}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#111317] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#FF6B00] transition-colors cursor-pointer"
                  >
                    {couponCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2">
                {wonDiscount ? (
                  <a
                    href={whatsappRewardUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#16A34A] px-4 py-3 text-xs font-extrabold tracking-[0.06em] text-white hover:bg-[#15803D] transition-colors"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>RESGATAR 5% OFF NO WHATSAPP</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => restartTestDriveRef.current?.()}
                    className="w-full rounded-xl bg-[#FF6B00] px-4 py-3 text-xs font-extrabold tracking-[0.06em] text-white hover:bg-[#e05e00] transition-colors cursor-pointer"
                  >
                    TENTAR NOVAMENTE
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {wonDiscount ? (
                    <button
                      type="button"
                      onClick={() => restartTestDriveRef.current?.()}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                        nightMode
                          ? 'border-white/20 hover:border-[#FF6B00]'
                          : 'border-[#E4E7EC] hover:border-[#FF6B00]'
                      }`}
                    >
                      CORRER NOVAMENTE
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenBooking?.()}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                        nightMode
                          ? 'border-white/20 hover:border-[#FF6B00]'
                          : 'border-[#E4E7EC] hover:border-[#FF6B00]'
                      }`}
                    >
                      AGENDAR REVISÃO
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => exitTestDriveRef.current?.()}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      nightMode
                        ? 'border-white/20 hover:border-white'
                        : 'border-[#E4E7EC] hover:border-[#111317]'
                    }`}
                  >
                    VOLTAR AO SHOWROOM
                  </button>
                </div>
              </div>

              {wonDiscount && (
                <p className="mt-3 text-[10px] leading-snug text-[#5C6470]">
                  *Desconto de 5% válido mediante agendamento pelo site e apresentação do cupom na recepção. Não cumulativo.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controles Interativos Leves abaixo do carro (apenas no SHOWROOM) */}
      {!isDriving && (
        <div className="relative z-20 -mt-2 flex w-full max-w-3xl flex-col items-center gap-3 px-4">
          <div
            className={`flex items-center gap-1.5 text-xs font-medium ${
              nightMode ? 'text-white/70' : 'text-[#5C6470]'
            }`}
          >
            <RotateCw className="h-3.5 w-3.5 text-[#FF6B00]" />
            <span className="md:hidden">Toque e arraste para girar 360°</span>
            <span className="hidden md:inline">Arraste para girar em 360°</span>
          </div>

          {/* Snap Views + Faróis/Noturno + Portas + Acelerar + TEST DRIVE */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              className={`inline-flex items-center rounded-full border p-1 ${
                nightMode
                  ? 'border-white/15 bg-white/5'
                  : 'border-[#E4E7EC] bg-white shadow-sm'
              }`}
            >
              {(
                [
                  { id: 'perfil', label: 'Perfil' },
                  { id: 'frente', label: 'Frente' },
                  { id: 'traseira', label: 'Traseira' },
                  { id: 'tresquartos', label: '3/4' },
                ] as const
              ).map((snap) => {
                const active = activeSnap === snap.id;
                return (
                  <button
                    key={snap.id}
                    type="button"
                    onClick={() => handleSnapClick(snap.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FF6B00] text-white'
                        : nightMode
                        ? 'text-white/80 hover:text-white'
                        : 'text-[#5C6470] hover:text-[#111317]'
                    }`}
                  >
                    {snap.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleToggleLights}
              aria-pressed={lightsOn}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                lightsOn
                  ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-[#FF6B00]'
                  : nightMode
                  ? 'border-white/15 bg-white/5 text-white/85 hover:border-white/30'
                  : 'border-[#E4E7EC] bg-white text-[#111317] shadow-sm hover:border-[#FF6B00]'
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Faróis</span>
            </button>

            <button
              type="button"
              onClick={handleToggleNight}
              aria-pressed={nightMode}
              title="Alternar Estúdio Claro / Showroom Noturno"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                nightMode
                  ? 'border-white/25 bg-white/10 text-white'
                  : 'border-[#E4E7EC] bg-white text-[#111317] shadow-sm hover:border-[#111317]'
              }`}
            >
              {nightMode ? (
                <Sun className="h-3.5 w-3.5 text-[#FF6B00]" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
              <span>{nightMode ? 'Claro' : 'Noturno'}</span>
            </button>

            {hasDoors && (
              <button
                type="button"
                onClick={handleToggleDoors}
                aria-pressed={doorsOpen}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  doorsOpen
                    ? 'border-[#FF6B00] bg-[#FF6B00]/15 text-[#FF6B00]'
                    : nightMode
                    ? 'border-white/15 bg-white/5 text-white/85 hover:border-white/30'
                    : 'border-[#E4E7EC] bg-white text-[#111317] shadow-sm hover:border-[#FF6B00]'
                }`}
              >
                <DoorOpen className="h-3.5 w-3.5" />
                <span>{doorsOpen ? 'FECHAR PORTAS' : 'ABRIR PORTAS'}</span>
              </button>
            )}

            <button
              type="button"
              onPointerDown={handleAccelDown}
              onPointerUp={handleAccelUp}
              onPointerLeave={() => accelStopRef.current?.()}
              onPointerCancel={() => accelStopRef.current?.()}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[11px] font-extrabold tracking-[0.06em] text-white transition-transform select-none cursor-pointer ${
                isAcceleratingUI
                  ? 'scale-95 bg-[#e05e00] shadow-[0_0_20px_rgba(255,107,0,0.6)]'
                  : 'bg-[#FF6B00] shadow-[0_4px_14px_rgba(255,107,0,0.3)] hover:bg-[#e05e00]'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              <span>ACELERAR</span>
            </button>

            <button
              type="button"
              onClick={() => {
                startTestDriveRef.current?.();
                if (isTouchDevice) {
                  void enableTilt();
                }
              }}
              disabled={!isReady}
              className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#FF6B00] px-4 py-1.5 text-[11px] font-extrabold tracking-[0.06em] transition-colors cursor-pointer disabled:opacity-50 ${
                nightMode
                  ? 'bg-[#FF6B00]/15 text-white hover:bg-[#FF6B00]'
                  : 'bg-white text-[#111317] shadow-sm hover:bg-[#FF6B00] hover:text-white'
              }`}
            >
              <Flag className="h-3.5 w-3.5 text-[#FF6B00] group-hover:text-white" />
              <span>TEST DRIVE</span>
            </button>
          </div>

          {/* Card/Banner Interativo de Desafio da Pista (5% OFF) */}
          <div
            className={`mt-1 w-full rounded-2xl border p-3.5 sm:p-4 transition-transform duration-200 hover:-translate-y-0.5 ${
              nightMode
                ? 'border-white/15 bg-[#141821]/95 text-white'
                : 'border-[#E4E7EC] bg-white/95 text-[#111317] shadow-[0_6px_22px_rgba(17,19,23,0.06)]'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF6B00] px-2.5 py-0.5 text-[10px] font-extrabold tracking-[0.08em] text-white uppercase animate-pulse">
                    <Flag className="h-3 w-3" />
                    <span>DESAFIO DA PISTA • 5% OFF</span>
                  </span>
                  {discountUnlocked && (
                    <button
                      type="button"
                      onClick={() => onOpenBooking?.()}
                      className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-600 hover:bg-emerald-500/20 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>5% OFF DESBLOQUEADO (STRONG5)</span>
                    </button>
                  )}
                </div>

                <p
                  className={`mt-2 text-xs leading-relaxed ${
                    nightMode ? 'text-white/80' : 'text-[#5C6470]'
                  }`}
                >
                  Assuma o volante da BMW M4: complete a volta abaixo de{' '}
                  <strong className={nightMode ? 'text-white' : 'text-[#111317]'}>
                    {TARGET_TIME_SECONDS.toFixed(1)}s
                  </strong>{' '}
                  sem sair do asfalto e desbloqueie{' '}
                  <strong className="text-[#FF6B00]">5% de desconto</strong> na sua revisão.
                </p>

                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 ${
                      nightMode
                        ? 'border-white/15 bg-white/5 text-white/80'
                        : 'border-[#E4E7EC] bg-[#F7F8FA] text-[#5C6470]'
                    }`}
                  >
                    1 Volta Cronometrada
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 ${
                      nightMode
                        ? 'border-white/15 bg-white/5 text-white/80'
                        : 'border-[#E4E7EC] bg-[#F7F8FA] text-[#5C6470]'
                    }`}
                  >
                    Sair da pista desacelera
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 ${
                      nightMode
                        ? 'border-white/15 bg-white/5 text-white/80'
                        : 'border-[#E4E7EC] bg-[#F7F8FA] text-[#5C6470]'
                    }`}
                  >
                    Meta = 5% OFF
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  startTestDriveRef.current?.();
                  if (isTouchDevice) {
                    void enableTilt();
                  }
                }}
                disabled={!isReady}
                className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6B00] px-5 py-3 text-xs font-extrabold tracking-[0.06em] text-white shadow-[0_6px_18px_rgba(255,107,0,0.28)] transition-colors hover:bg-[#e05e00] disabled:opacity-50 cursor-pointer"
              >
                <Trophy className="h-4 w-4" />
                <span>ACEITAR DESAFIO</span>
              </button>
            </div>
          </div>

          {/* Atalhos de Sistemas */}
          <div className="flex items-center justify-center gap-2 pt-0.5">
            <span
              className={`text-[10.5px] font-semibold tracking-[0.08em] uppercase ${
                nightMode ? 'text-white/50' : 'text-[#5C6470]'
              }`}
            >
              Sistemas:
            </span>
            {(
              [
                { id: 'motor', label: 'Motor' },
                { id: 'suspensao', label: 'Suspensão' },
                { id: 'eletrica', label: 'Elétrica' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onNavigateTab(chip.id)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  nightMode
                    ? 'border-white/15 bg-white/5 text-white/85 hover:border-[#FF6B00] hover:text-[#FF6B00]'
                    : 'border-[#E4E7EC] bg-white text-[#111317] hover:border-[#FF6B00] hover:text-[#FF6B00]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
