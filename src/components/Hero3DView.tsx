import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Flame, Lightbulb, Moon, RotateCw, Sun } from 'lucide-react';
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
      grad.addColorStop(0.45, i % 2 === 0 ? 'rgba(210, 215, 222, 0.55)' : 'rgba(90, 96, 108, 0.45)');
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
  const [isAcceleratingUI, setIsAcceleratingUI] = useState<boolean>(false);

  // Refs para ponte React -> Three.js sem recriar cena
  const snapCallbackRef = useRef<((angle: SnapAngle) => void) | null>(null);
  const lightsCallbackRef = useRef<((on: boolean) => void) | null>(null);
  const nightCallbackRef = useRef<((night: boolean) => void) | null>(null);
  const accelStartRef = useRef<(() => void) | null>(null);
  const accelStopRef = useRef<(() => void) | null>(null);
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
    const height = container.clientHeight || 440;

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

    // Grupo principal do carro para micro-vibração e squat
    const carRig = new THREE.Group();
    scene.add(carRig);

    // Texturas compartilhadas leves para luzes, blur e fumaça
    const haloTex = createRadialHaloTexture();
    const smokeTex = createSmokeTexture();
    const blurTex = createWheelBlurTexture();

    // Halos de faróis e lanternas + reflexo no piso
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
    frontHaloL.scale.set(0.62, 0.42, 1);
    frontHaloR.scale.set(0.62, 0.42, 1);
    rearHaloL.scale.set(0.55, 0.35, 1);
    rearHaloR.scale.set(0.55, 0.35, 1);
    frontHaloL.visible = false;
    frontHaloR.visible = false;
    rearHaloL.visible = false;
    rearHaloR.visible = false;
    carRig.add(frontHaloL, frontHaloR, rearHaloL, rearHaloR);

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
    frontFloorBeam.position.set(2.4, 0.01, 0);
    frontFloorBeam.visible = false;

    const rearFloorBeam = new THREE.Mesh(floorBeamGeo, rearFloorMat);
    rearFloorBeam.rotation.x = -Math.PI / 2;
    rearFloorBeam.position.set(-2.2, 0.01, 0);
    rearFloorBeam.visible = false;
    scene.add(frontFloorBeam, rearFloorBeam);

    // Discos de fallback para motion blur das rodas traseiras
    const blurGeo = new THREE.CircleGeometry(0.32, 24);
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
    carRig.add(rearBlurL, rearBlurR);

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

    // Estado de animação
    let loadedModel: THREE.Object3D | null = null;
    const rearWheelPivots: THREE.Group[] = [];
    let useFallbackWheelBlur = false;
    const lightMaterialRecords: LightMaterialRecord[] = [];
    let carFrontSign = 1; // +1 = frente em +X, -1 = frente em -X
    let baseCamDist = width < 640 ? 6.6 : 5.3;
    let baseTargetY = 0.42;

    // Snap camera glide state
    let snapAnimating = false;
    const snapTargetPos = new THREE.Vector3();

    // Acceleration & smoke state
    let isHoldingAccel = false;
    let autoPeakTimer = 0;
    let accelLevel = 0; // 0..1
    let wheelSpeed = 0;
    let exhaustSpawnAccum = 0;
    let tireSpawnAccum = 0;
    let exhaustOrigin = new THREE.Vector3(-1.85, 0.24, 0.42);
    let rearTireLOrigin = new THREE.Vector3(-1.25, 0.1, 0.78);
    let rearTireROrigin = new THREE.Vector3(-1.25, 0.1, -0.78);
    let isNight = false;
    let areLightsOn = false;

    const prevCamPos = new THREE.Vector3();
    const prevCamQuat = new THREE.Quaternion();

    const spawnSmoke = (kind: 'exhaust' | 'tire') => {
      for (let i = 0; i < smokePool.length; i++) {
        const p = smokePool[i];
        if (!p.active && p.kind === kind) {
          p.active = true;
          p.age = 0;
          const sideSign = Math.random() > 0.5 ? 1 : -1;
          if (kind === 'exhaust') {
            p.life = 0.7 + Math.random() * 0.45;
            p.sprite.position.set(
              exhaustOrigin.x,
              exhaustOrigin.y + (Math.random() - 0.5) * 0.04,
              exhaustOrigin.z * sideSign + (Math.random() - 0.5) * 0.06
            );
            p.vx = -carFrontSign * (1.2 + Math.random() * 0.8);
            p.vy = 0.22 + Math.random() * 0.2;
            p.vz = (Math.random() - 0.5) * 0.22;
            p.startScale = 0.16;
            p.endScale = 0.68 + Math.random() * 0.25;
            p.maxOpacity = isNight ? 0.34 : 0.42;
          } else {
            const origin = sideSign > 0 ? rearTireLOrigin : rearTireROrigin;
            p.life = 0.95 + Math.random() * 0.55;
            p.sprite.position.set(
              origin.x + (Math.random() - 0.5) * 0.16,
              origin.y + Math.random() * 0.08,
              origin.z + (Math.random() - 0.5) * 0.14
            );
            p.vx = -carFrontSign * (0.9 + Math.random() * 0.75);
            p.vy = 0.38 + Math.random() * 0.32;
            p.vz = sideSign * (0.12 + Math.random() * 0.22);
            p.startScale = 0.24;
            p.endScale = 1.05 + Math.random() * 0.4;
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

      // Atualiza aceleração
      if (autoPeakTimer > 0) {
        autoPeakTimer = Math.max(0, autoPeakTimer - delta);
      }
      const accelerating = isHoldingAccel || autoPeakTimer > 0;
      const targetAccel = accelerating ? 1 : 0;
      const accelRate = accelerating ? 3.8 : 1.75;
      accelLevel += (targetAccel - accelLevel) * Math.min(1, delta * accelRate);
      if (!accelerating && accelLevel < 0.002) {
        accelLevel = 0;
      }

      wheelSpeed = accelLevel * 28;
      if (wheelSpeed > 0.02) {
        if (useFallbackWheelBlur) {
          blurMat.opacity = Math.min(0.7, accelLevel * 0.7);
          rearBlurL.visible = true;
          rearBlurR.visible = true;
          rearBlurL.rotation.z -= carFrontSign * wheelSpeed * delta;
          rearBlurR.rotation.z -= carFrontSign * wheelSpeed * delta;
        } else {
          for (let i = 0; i < rearWheelPivots.length; i++) {
            rearWheelPivots[i].rotation.z -= carFrontSign * wheelSpeed * delta;
          }
        }

        // Micro-vibração e leve agachada traseira (squat)
        const vib = Math.sin(now * 0.065) * 0.0022 * accelLevel;
        carRig.position.y = -0.012 * accelLevel + vib;
        carRig.rotation.z = carFrontSign * 0.014 * accelLevel;
      } else {
        if (useFallbackWheelBlur) {
          blurMat.opacity = 0;
          rearBlurL.visible = false;
          rearBlurR.visible = false;
        }
        carRig.position.y = 0;
        carRig.rotation.z = 0;
      }

      // Emissão de fumaça quando acelerando acima de 20%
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

      // Atualiza pool de fumaça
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

    // Callbacks para controles UI
    snapCallbackRef.current = (angle: SnapAngle) => {
      const dist = baseCamDist;
      if (angle === 'perfil') {
        snapTargetPos.set(0, baseTargetY + 0.55, dist);
      } else if (angle === 'frente') {
        snapTargetPos.set(carFrontSign * dist, baseTargetY + 0.42, 0.01);
      } else if (angle === 'traseira') {
        snapTargetPos.set(-carFrontSign * dist, baseTargetY + 0.45, 0.01);
      } else {
        snapTargetPos.set(
          carFrontSign * dist * 0.72,
          baseTargetY + 0.65,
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

      frontHaloMat.opacity = on ? (isNight ? 0.92 : 0.62) : 0;
      rearHaloMat.opacity = on ? (isNight ? 0.92 : 0.65) : 0;
      frontFloorMat.opacity = on ? (isNight ? 0.34 : 0.12) : 0;
      rearFloorMat.opacity = on ? (isNight ? 0.28 : 0.1) : 0;

      for (let i = 0; i < lightMaterialRecords.length; i++) {
        const rec = lightMaterialRecords[i];
        if (on) {
          rec.material.emissive.setHex(
            rec.kind === 'headlight' ? 0xe8f4ff : 0xff1e33
          );
          rec.material.emissiveIntensity = rec.kind === 'headlight' ? 3.2 : 2.8;
        } else {
          rec.material.emissive.setHex(rec.baseEmissiveHex);
          rec.material.emissiveIntensity = rec.baseEmissiveIntensity;
        }
      }
      requestRender();
    };

    nightCallbackRef.current = (night: boolean) => {
      isNight = night;
      hemiLight.intensity = night ? 0.62 : 1.15;
      keyLight.intensity = night ? 1.15 : 1.45;
      fillLight.intensity = night ? 0.45 : 0.7;
      renderer.toneMappingExposure = night ? 0.96 : 1.08;
      if (areLightsOn) {
        frontHaloMat.opacity = night ? 0.92 : 0.62;
        rearHaloMat.opacity = night ? 0.92 : 0.65;
        frontFloorMat.opacity = night ? 0.34 : 0.12;
        rearFloorMat.opacity = night ? 0.28 : 0.1;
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

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetLength = 3.9;
        const scale = targetLength / maxDim;
        model.scale.setScalar(scale);

        box.setFromObject(model);
        box.getCenter(center);
        box.getSize(size);

        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;

        // Garante perfil lateral (comprimento ao longo do eixo X)
        if (size.z > size.x) {
          model.rotation.y = Math.PI / 2;
        }

        carRig.add(model);
        model.updateMatrixWorld(true);

        const finalBox = new THREE.Box3().setFromObject(model);
        const finalSize = new THREE.Vector3();
        finalBox.getSize(finalSize);
        carFrontSign = 1;

        const halfLen = finalSize.x * 0.5;
        const halfWid = finalSize.z * 0.5;

        // Posiciona halos e feixes no piso proporcionalmente ao chassi
        frontHaloL.position.set(carFrontSign * (halfLen - 0.08), 0.56, halfWid * 0.62);
        frontHaloR.position.set(carFrontSign * (halfLen - 0.08), 0.56, -halfWid * 0.62);
        rearHaloL.position.set(-carFrontSign * (halfLen - 0.06), 0.64, halfWid * 0.62);
        rearHaloR.position.set(-carFrontSign * (halfLen - 0.06), 0.64, -halfWid * 0.62);

        frontFloorBeam.position.set(carFrontSign * (halfLen + 0.7), 0.01, 0);
        rearFloorBeam.position.set(-carFrontSign * (halfLen + 0.55), 0.01, 0);

        exhaustOrigin.set(-carFrontSign * (halfLen - 0.05), 0.24, halfWid * 0.44);
        rearTireLOrigin.set(-carFrontSign * (halfLen * 0.58), 0.08, halfWid * 0.86);
        rearTireROrigin.set(-carFrontSign * (halfLen * 0.58), 0.08, -halfWid * 0.86);

        // Detecção automática de rodas e faróis/lanternas
        const candidateWheels: THREE.Object3D[] = [];
        const wheelRegex = /(wheel|tire|pneu|roda|rim)/i;
        const caliperRegex = /(caliper|pinca|pinça|brake|disc|disco)/i;
        const headlightRegex = /(headlight|farol|head_light|front_light|drl)/i;
        const taillightRegex = /(taillight|lanterna|tail_light|rear_light|brake_light)/i;

        model.traverse((obj) => {
          const name = obj.name || '';
          if (
            obj instanceof THREE.Mesh &&
            wheelRegex.test(name) &&
            !caliperRegex.test(name)
          ) {
            candidateWheels.push(obj);
          }

          if (obj instanceof THREE.Mesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => {
              if (m instanceof THREE.MeshStandardMaterial) {
                if (headlightRegex.test(name) || headlightRegex.test(m.name)) {
                  lightMaterialRecords.push({
                    material: m,
                    baseEmissiveIntensity: m.emissiveIntensity,
                    baseEmissiveHex: m.emissive.getHex(),
                    kind: 'headlight',
                  });
                } else if (taillightRegex.test(name) || taillightRegex.test(m.name)) {
                  lightMaterialRecords.push({
                    material: m,
                    baseEmissiveIntensity: m.emissiveIntensity,
                    baseEmissiveHex: m.emissive.getHex(),
                    kind: 'taillight',
                  });
                }
              }
            });
          }
        });

        // Separa rodas traseiras e ajusta pivô real via Box3 + Group.attach()
        const rearCandidates = candidateWheels.filter((w) => {
          const wBox = new THREE.Box3().setFromObject(w);
          const wCenter = new THREE.Vector3();
          wBox.getCenter(wCenter);
          return carFrontSign > 0 ? wCenter.x < 0 : wCenter.x > 0;
        });

        if (rearCandidates.length >= 2) {
          rearCandidates.forEach((w) => {
            const parent = w.parent;
            if (!parent) return;
            const wBox = new THREE.Box3().setFromObject(w);
            const wCenter = new THREE.Vector3();
            wBox.getCenter(wCenter);

            const pivot = new THREE.Group();
            pivot.position.copy(wCenter);
            carRig.add(pivot);
            pivot.attach(w);
            rearWheelPivots.push(pivot);
          });
        } else {
          // Fallback automático: discos circulares rente à face externa das rodas traseiras
          useFallbackWheelBlur = true;
          const wheelX = -carFrontSign * (halfLen * 0.575);
          const wheelY = finalSize.y * 0.27;
          const wheelZ = halfWid * 0.92;
          rearBlurL.position.set(wheelX, wheelY, wheelZ);
          rearBlurR.position.set(wheelX, wheelY, -wheelZ);
        }

        // Sombra estática proporcional
        const finalWidth = Math.max(finalSize.x, finalSize.z);
        const finalDepth = Math.min(finalSize.x, finalSize.z);
        shadowPlane.scale.set(finalWidth / 4.2, finalDepth / 1.9, 1);

        baseTargetY = finalSize.y * 0.45;
        controls.target.set(0, baseTargetY, 0);
        baseCamDist = width < 640 ? 6.6 : 5.3;
        camera.position.set(0, baseTargetY + 0.55, baseCamDist);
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
    (accelStopRef.current as ((tap?: boolean) => void) | null)?.(isQuickTap);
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
          {/* 4 Snap Views */}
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

          {/* Faróis & Lanternas */}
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

          {/* Modo Showroom Noturno */}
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
            {nightMode ? <Sun className="h-3.5 w-3.5 text-[#FF6B00]" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{nightMode ? 'Claro' : 'Noturno'}</span>
          </button>

          {/* Botão ACELERAR */}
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
