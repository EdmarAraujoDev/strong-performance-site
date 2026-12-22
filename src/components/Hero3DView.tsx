import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { DoorOpen, Flame, Lightbulb, Moon, RotateCw, Sun } from 'lucide-react';
import { TabId } from '../data/showroomData';

type SnapAngle = 'perfil' | 'frente' | 'traseira' | 'tresquartos';

interface Hero3DViewProps {
  onNavigateTab: (tab: TabId) => void;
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
function splitMeshWorldBoxes(
  mesh: THREE.Mesh,
  splitZ: number,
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
    if (v.z >= splitZ) {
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

export function Hero3DView({ onNavigateTab }: Hero3DViewProps) {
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

  const snapCallbackRef = useRef<((angle: SnapAngle) => void) | null>(null);
  const lightsCallbackRef = useRef<((on: boolean) => void) | null>(null);
  const nightCallbackRef = useRef<((night: boolean) => void) | null>(null);
  const doorsCallbackRef = useRef<((open: boolean) => void) | null>(null);
  const accelStartRef = useRef<(() => void) | null>(null);
  const accelStopRef = useRef<((tap?: boolean) => void) | null>(null);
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

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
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

    // carRoot: raiz física do veículo (inclui chassi, faróis, lanternas, discos e pivôs)
    const carRoot = new THREE.Group();
    scene.add(carRoot);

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
    const wheelPivots: THREE.Group[] = [];
    let useMergedWheelBlur = false;
    const lightMaterialRecords: LightMaterialRecord[] = [];
    const clonedLightMaterials: THREE.MeshStandardMaterial[] = [];
    let leftDoorPivot: THREE.Group | null = null;
    let rightDoorPivot: THREE.Group | null = null;
    let doorCurrentAngle = 0;
    let doorTargetAngle = 0;
    const carFrontSign = 1; // Auditoria confirmou: frente em +X, traseira em -X, largura em Z
    let baseCamDist = width < 640 ? 6.6 : 5.3;
    let baseTargetY = 0.55;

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
          if (kind === 'exhaust') {
            tempWorldVec
              .copy(isLeft ? exhaustEmitterL : exhaustEmitterR)
              .applyMatrix4(carRoot.matrixWorld);
            p.life = 0.7 + Math.random() * 0.45;
            p.sprite.position.set(
              tempWorldVec.x,
              tempWorldVec.y + (Math.random() - 0.5) * 0.03,
              tempWorldVec.z + (Math.random() - 0.5) * 0.04
            );
            p.vx = -carFrontSign * (1.2 + Math.random() * 0.8);
            p.vy = 0.2 + Math.random() * 0.18;
            p.vz = (Math.random() - 0.5) * 0.18;
            p.startScale = 0.14;
            p.endScale = 0.62 + Math.random() * 0.22;
            p.maxOpacity = isNight ? 0.34 : 0.42;
          } else {
            tempWorldVec
              .copy(isLeft ? tireEmitterL : tireEmitterR)
              .applyMatrix4(carRoot.matrixWorld);
            p.life = 0.95 + Math.random() * 0.5;
            p.sprite.position.set(
              tempWorldVec.x + (Math.random() - 0.5) * 0.12,
              tempWorldVec.y + Math.random() * 0.06,
              tempWorldVec.z + (Math.random() - 0.5) * 0.1
            );
            p.vx = -carFrontSign * (0.9 + Math.random() * 0.7);
            p.vy = 0.34 + Math.random() * 0.28;
            p.vz = (isLeft ? 1 : -1) * (0.08 + Math.random() * 0.16);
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
      let doorsAnimating = false;
      if (Math.abs(doorCurrentAngle - doorTargetAngle) >= 0.001) {
        doorCurrentAngle +=
          (doorTargetAngle - doorCurrentAngle) * Math.min(1, delta * 7.5);
        doorsAnimating = true;
      } else {
        doorCurrentAngle = doorTargetAngle;
      }
      if (leftDoorPivot) leftDoorPivot.rotation.y = doorCurrentAngle;
      if (rightDoorPivot) rightDoorPivot.rotation.y = -doorCurrentAngle;
      const accelerating = isHoldingAccel || autoPeakTimer > 0;
      const targetAccel = accelerating ? 1 : 0;
      const accelRate = accelerating ? 3.8 : 1.75;
      accelLevel += (targetAccel - accelLevel) * Math.min(1, delta * accelRate);
      if (!accelerating && accelLevel < 0.002) {
        accelLevel = 0;
      }

      const wheelSpeed = accelLevel * 28;
      if (wheelSpeed > 0.02) {
        if (useMergedWheelBlur) {
          blurMat.opacity = Math.min(0.72, accelLevel * 0.72);
          rearBlurL.visible = true;
          rearBlurR.visible = true;
          rearBlurL.rotation.z -= carFrontSign * wheelSpeed * delta;
          rearBlurR.rotation.z -= carFrontSign * wheelSpeed * delta;
        } else {
          for (let i = 0; i < wheelPivots.length; i++) {
            wheelPivots[i].rotation.z -= carFrontSign * wheelSpeed * delta;
          }
        }

        const vib = Math.sin(now * 0.065) * 0.002 * accelLevel;
        carRoot.position.y = -0.01 * accelLevel + vib;
        carRoot.rotation.z = carFrontSign * 0.012 * accelLevel;
        carRoot.updateMatrixWorld(true);
      } else {
        if (useMergedWheelBlur) {
          blurMat.opacity = 0;
          rearBlurL.visible = false;
          rearBlurR.visible = false;
        }
        carRoot.position.y = 0;
        carRoot.rotation.z = 0;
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
        snapTargetPos.set(0, baseTargetY + 0.45, dist);
      } else if (angle === 'frente') {
        snapTargetPos.set(carFrontSign * dist, baseTargetY + 0.35, 0.01);
      } else if (angle === 'traseira') {
        snapTargetPos.set(-carFrontSign * dist, baseTargetY + 0.38, 0.01);
      } else {
        snapTargetPos.set(
          carFrontSign * dist * 0.72,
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

        // 1. Escala normalizada e orientação lateral (rotaciona ANTES de centralizar!)
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
        model.scale.setScalar(3.9 / maxDim);
        if (rawSize.z > rawSize.x) {
          model.rotation.y = Math.PI / 2;
        }
        model.updateMatrixWorld(true);

        const orientedBox = new THREE.Box3().setFromObject(model);
        const orientedCenter = new THREE.Vector3();
        orientedBox.getCenter(orientedCenter);

        model.position.x -= orientedCenter.x;
        model.position.z -= orientedCenter.z;
        carRoot.add(model);
        carRoot.updateMatrixWorld(true);

        // 2. Localiza malhas reais de rodas, pinças (fixas), faróis, lanternas e escapes
        type Quadrant = 'FL' | 'FR' | 'RL' | 'RR';
        const tireRegex = /^tire/i;
        const rotatingWheelRegex = /^(tire|Rim|brake disc)/i;
        const caliperRegex = /^Brake/i;

        const allTireMeshes: THREE.Mesh[] = [];
        const rotatingWheelMeshes: THREE.Mesh[] = [];
        const driverDoorMeshes: THREE.Mesh[] = [];
        const passengerDoorMeshes: THREE.Mesh[] = [];
        let bodyMesh: THREE.Mesh | null = null;
        let headlightMesh: THREE.Mesh | null = null;
        let taillightMesh: THREE.Mesh | null = null;
        let exhaustMesh: THREE.Mesh | null = null;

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
          }
          if (/^Driver_Door/i.test(name)) driverDoorMeshes.push(obj);
          if (/^Passenger_Door/i.test(name)) passengerDoorMeshes.push(obj);

          if (name.startsWith('Body_Material #692')) bodyMesh = obj;

          if (
            name.startsWith('headlight_Material #701') ||
            name.startsWith('headlight_Material #707') ||
            name.startsWith('headlight_Material #708') ||
            name.startsWith('glsslight_Material #161') ||
            name.startsWith('glsslight_Material #718') ||
            name.startsWith('glsslight001_Material #161') ||
            name.startsWith('glsslight001_Material #718')
          ) {
            if (name.startsWith('headlight_Material #701') || !headlightMesh) {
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

        // 4. Reparenting seguro das 4 rodas (FL, FR, RL, RR) com wheelPivot.attach()
        const quadMeshes: Record<Quadrant, THREE.Mesh[]> = {
          FL: [],
          FR: [],
          RL: [],
          RR: [],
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
          // Ignora se for malha única gigante abrangendo todo o carro
          if (ms.x > 1.2 || ms.z > 1.2) return;

          const q: Quadrant =
            mc.x >= carCenter.x
              ? mc.z >= carCenter.z
                ? 'FL'
                : 'FR'
              : mc.z >= carCenter.z
              ? 'RL'
              : 'RR';
          quadMeshes[q].push(mesh);
          if (tireRegex.test(mesh.name || '')) {
            quadTireBoxes[q].union(mb);
          }
        });

        const hasSeparate4Wheels =
          quadMeshes.RL.length > 0 &&
          quadMeshes.RR.length > 0 &&
          !quadTireBoxes.RL.isEmpty() &&
          !quadTireBoxes.RR.isEmpty();

        if (hasSeparate4Wheels) {
          useMergedWheelBlur = false;
          (['FL', 'FR', 'RL', 'RR'] as Quadrant[]).forEach((q) => {
            if (quadMeshes[q].length === 0 || quadTireBoxes[q].isEmpty()) return;
            const worldCenter = new THREE.Vector3();
            quadTireBoxes[q].getCenter(worldCenter);
            const localCenter = carRoot.worldToLocal(worldCenter.clone());

            const wheelPivot = new THREE.Group();
            wheelPivot.name = `wheelPivot_${q}`;
            wheelPivot.position.copy(localCenter);
            carRoot.add(wheelPivot);
            wheelPivot.updateMatrixWorld(true);

            quadMeshes[q].forEach((m) => wheelPivot.attach(m));
            // Gira fortemente as rodas traseiras (e acompanha nas dianteiras)
            if (q === 'RL' || q === 'RR') {
              wheelPivots.push(wheelPivot);
            }
          });

          // Ancora emissores de fumaça na base traseira real dos pneus RL e RR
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
              new THREE.Vector3(rlC.x - rlRadius * 0.65, quadTireBoxes.RL.min.y + 0.06, rlC.z)
            )
          );
          tireEmitterR.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rrC.x - rrRadius * 0.65, quadTireBoxes.RR.min.y + 0.06, rrC.z)
            )
          );
        } else if (allTireMeshes.length > 0) {
          // Fallback automático apenas se rodas estiverem fundidas em uma única malha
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

          rearBlurL.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(rlC.x, rlC.y, quads.RL.max.z + 0.005))
          );
          rearBlurL.scale.setScalar(rlRadius);
          rearBlurR.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(rrC.x, rrC.y, quads.RR.min.z - 0.005))
          );
          rearBlurR.scale.setScalar(rrRadius);

          tireEmitterL.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rlC.x - rlRadius * 0.6, quads.RL.min.y + 0.06, rlC.z)
            )
          );
          tireEmitterR.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(rrC.x - rrRadius * 0.6, quads.RR.min.y + 0.06, rrC.z)
            )
          );
        }

        // Box3 completo do carro inteiro para trava anti-centro e planos de chão
        carRoot.updateMatrixWorld(true);
        const fullCarBox = new THREE.Box3().setFromObject(carRoot);
        const fullCarCenter = new THREE.Vector3();
        const fullCarSize = new THREE.Vector3();
        fullCarBox.getCenter(fullCarCenter);
        fullCarBox.getSize(fullCarSize);
        const minLenThreshold = fullCarSize.x * 0.35;

        // 5. Ancora Faróis Dianteiros simétricos com trava anti-centro (> 35% do comprimento)
        {
          let frontX = fullCarBox.max.x + 0.025;
          let frontY = fullCarBox.min.y + fullCarSize.y * 0.42;
          let frontLat = fullCarSize.z * 0.34;
          let frontMidZ = fullCarCenter.z;

          if (headlightMesh) {
            const hlAllBox = new THREE.Box3().setFromObject(headlightMesh);
            const hlAllCenter = new THREE.Vector3();
            hlAllBox.getCenter(hlAllCenter);
            const { leftBox, rightBox } = splitMeshWorldBoxes(
              headlightMesh,
              hlAllCenter.z
            );
            if (!leftBox.isEmpty() && !rightBox.isEmpty()) {
              const lC = new THREE.Vector3();
              const rC = new THREE.Vector3();
              leftBox.getCenter(lC);
              rightBox.getCenter(rC);
              const candidateX = Math.max(leftBox.max.x, rightBox.max.x) + 0.025;
              if (Math.abs(candidateX - fullCarCenter.x) > minLenThreshold) {
                frontX = candidateX;
                frontY = (lC.y + rC.y) * 0.5;
                frontMidZ = (lC.z + rC.z) * 0.5;
                frontLat = Math.max(
                  0.2,
                  (Math.abs(lC.z - frontMidZ) + Math.abs(rC.z - frontMidZ)) * 0.5
                );
              }
            }
          }

          frontHaloL.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(frontX, frontY, frontMidZ + frontLat))
          );
          frontHaloR.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(frontX, frontY, frontMidZ - frontLat))
          );
          frontHaloL.scale.set(0.24, 0.16, 1);
          frontHaloR.scale.set(0.24, 0.16, 1);

          // Plano horizontal à frente do para-choque dianteiro (fora do carBox)
          frontFloorBeam.position.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(fullCarBox.max.x + 0.95, 0.01, frontMidZ)
            )
          );
        }

        // 6. Ancora Lanternas Traseiras simétricas com trava anti-centro (> 35% do comprimento)
        {
          let rearX = fullCarBox.min.x - 0.025;
          let rearY = fullCarBox.min.y + fullCarSize.y * 0.46;
          let rearLat = fullCarSize.z * 0.34;
          let rearMidZ = fullCarCenter.z;

          if (taillightMesh) {
            const tlAllBox = new THREE.Box3().setFromObject(taillightMesh);
            const tlAllCenter = new THREE.Vector3();
            tlAllBox.getCenter(tlAllCenter);
            const { leftBox, rightBox } = splitMeshWorldBoxes(
              taillightMesh,
              tlAllCenter.z
            );
            if (!leftBox.isEmpty() && !rightBox.isEmpty()) {
              const lC = new THREE.Vector3();
              const rC = new THREE.Vector3();
              leftBox.getCenter(lC);
              rightBox.getCenter(rC);
              const candidateX = Math.min(leftBox.min.x, rightBox.min.x) - 0.025;
              if (Math.abs(candidateX - fullCarCenter.x) > minLenThreshold) {
                rearX = candidateX;
                rearY = (lC.y + rC.y) * 0.5;
                rearMidZ = (lC.z + rC.z) * 0.5;
                rearLat = Math.max(
                  0.2,
                  (Math.abs(lC.z - rearMidZ) + Math.abs(rC.z - rearMidZ)) * 0.5
                );
              }
            }
          }

          rearHaloL.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(rearX, rearY, rearMidZ + rearLat))
          );
          rearHaloR.position.copy(
            carRoot.worldToLocal(new THREE.Vector3(rearX, rearY, rearMidZ - rearLat))
          );
          rearHaloL.scale.set(0.22, 0.14, 1);
          rearHaloR.scale.set(0.22, 0.14, 1);

          // Plano horizontal atrás do para-choque traseiro (fora do carBox)
          rearFloorBeam.position.copy(
            carRoot.worldToLocal(
              new THREE.Vector3(fullCarBox.min.x - 0.85, 0.01, rearMidZ)
            )
          );
        }

        if (import.meta.env.DEV) {
          console.info('[Strong3D Lights Check]', {
            carBoxMin: fullCarBox.min.toArray().map((n) => +n.toFixed(3)),
            carBoxMax: fullCarBox.max.toArray().map((n) => +n.toFixed(3)),
            frontHaloL: frontHaloL.position.toArray().map((n) => +n.toFixed(3)),
            frontHaloR: frontHaloR.position.toArray().map((n) => +n.toFixed(3)),
            rearHaloL: rearHaloL.position.toArray().map((n) => +n.toFixed(3)),
            rearHaloR: rearHaloR.position.toArray().map((n) => +n.toFixed(3)),
            frontFloorBeam: frontFloorBeam.position.toArray().map((n) => +n.toFixed(3)),
            rearFloorBeam: rearFloorBeam.position.toArray().map((n) => +n.toFixed(3)),
          });
        }

        // 6b. Pivôs das Portas na Dobradiça Dianteira (Coluna A)
        const setupDoorPivot = (meshes: THREE.Mesh[], side: 'left' | 'right') => {
          if (meshes.length === 0) return null;
          const doorBox = new THREE.Box3();
          meshes.forEach((m) => doorBox.expandByObject(m));
          const doorCenter = new THREE.Vector3();
          doorBox.getCenter(doorCenter);

          const hingeWorld = new THREE.Vector3(
            doorBox.max.x - 0.04,
            doorCenter.y,
            side === 'left' ? doorBox.max.z - 0.02 : doorBox.min.z + 0.02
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

          const isDriverLeft = d1Center.z >= carCenter.z;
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

        // 7. Ancora Emissores de Escape na região inferior traseira real
        if (exhaustMesh) {
          const { leftBox, rightBox } = splitMeshWorldBoxes(
            exhaustMesh,
            carCenter.z,
            (v) => v.x < carCenter.x - 1.2 && v.y < 0.55
          );
          if (!leftBox.isEmpty() && !rightBox.isEmpty()) {
            const lC = new THREE.Vector3();
            const rC = new THREE.Vector3();
            leftBox.getCenter(lC);
            rightBox.getCenter(rC);
            exhaustEmitterL.copy(
              carRoot.worldToLocal(new THREE.Vector3(leftBox.min.x - 0.03, lC.y, lC.z))
            );
            exhaustEmitterR.copy(
              carRoot.worldToLocal(new THREE.Vector3(rightBox.min.x - 0.03, rC.y, rC.z))
            );
          }
        }

        // Sombra estática proporcional ao corpo do carro
        shadowPlane.position.set(carCenter.x, 0.005, carCenter.z);
        shadowPlane.scale.set(carSize.x / 4.1, carSize.z / 1.85, 1);

        baseTargetY = carCenter.y * 0.88;
        controls.target.set(carCenter.x, baseTargetY, carCenter.z);
        baseCamDist = width < 640 ? 6.6 : 5.3;
        camera.position.set(carCenter.x, baseTargetY + 0.45, baseCamDist);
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
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      dracoLoader.dispose();
      wheelPivots.length = 0;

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

  return (
    <section
      className={`relative flex min-h-[calc(100dvh-80px)] w-full flex-col items-center justify-center overflow-hidden pt-4 pb-24 transition-colors duration-300 ${
        nightMode ? 'bg-[#0F1218]' : 'studio-spotlight'
      }`}
    >
      {/* Letreiro gigante atrás/acima do carro */}
      <div className="pointer-events-none relative z-10 flex w-full flex-col items-center justify-center text-center select-none mt-2 sm:mt-4">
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

      {/* Área do Canvas 3D */}
      <div
        data-no-swipe="true"
        className="relative z-20 -mt-6 sm:-mt-12 md:-mt-16 h-[300px] sm:h-[380px] md:h-[420px] w-full max-w-[1160px] px-2 sm:px-8"
      >
        <div
          ref={containerRef}
          className={`h-full w-full cursor-grab active:cursor-grabbing transition-opacity duration-500 ${
            isReady ? 'opacity-100' : 'opacity-0'
          }`}
          aria-label="Modelo 3D interativo BMW M4 - Arraste para girar em 360 graus"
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
      </div>

      {/* Controles Interativos Leves abaixo do carro */}
      <div className="relative z-20 -mt-2 flex w-full max-w-2xl flex-col items-center gap-3 px-4">
        <div
          className={`flex items-center gap-1.5 text-xs font-medium ${
            nightMode ? 'text-white/70' : 'text-[#5C6470]'
          }`}
        >
          <RotateCw className="h-3.5 w-3.5 text-[#FF6B00]" />
          <span className="md:hidden">Toque e arraste para girar 360°</span>
          <span className="hidden md:inline">Arraste para girar em 360°</span>
        </div>

        {/* Snap Views + Faróis/Noturno + Acelerar */}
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
    </section>
  );
}
