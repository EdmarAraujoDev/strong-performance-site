import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCw } from 'lucide-react';

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(256, 256, 20, 256, 256, 240);
    gradient.addColorStop(0, 'rgba(17, 19, 23, 0.32)');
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

export function Hero3DView() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId: number | null = null;
    let isInteracting = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 520;

    // Renderer leve (sem sombras dinâmicas pesadas, pixelRatio limitado a 1.5)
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

    // Iluminação de estúdio clara e leve (RoomEnvironment + luz direcional suave)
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
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.minPolarAngle = 1.15;
    controls.maxPolarAngle = 1.48;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
    controls.target.set(0, 0.42, 0);
    controls.update();

    // Sombra de contato estática (zero custo de shadow map)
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

    // On-Demand Rendering: 0% GPU quando parado
    const prevCamPos = new THREE.Vector3();
    const prevCamQuat = new THREE.Quaternion();

    const renderFrame = () => {
      if (disposed) return;
      renderer.render(scene, camera);
    };

    let idleTimer: number | null = null;

    const tickDamping = () => {
      if (disposed || document.hidden) {
        rafId = null;
        return;
      }
      prevCamPos.copy(camera.position);
      prevCamQuat.copy(camera.quaternion);

      controls.update();
      renderFrame();

      const moved =
        prevCamPos.distanceToSquared(camera.position) > 1e-7 ||
        1 - Math.abs(prevCamQuat.dot(camera.quaternion)) > 1e-7;

      if (isInteracting || moved || controls.autoRotate) {
        rafId = requestAnimationFrame(tickDamping);
      } else {
        rafId = null;
      }
    };

    const requestRender = () => {
      if (disposed || document.hidden) return;
      if (rafId === null) {
        rafId = requestAnimationFrame(tickDamping);
      }
    };

    const onControlStart = () => {
      isInteracting = true;
      controls.autoRotate = false;
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
        idleTimer = null;
      }
      requestRender();
    };
    const onControlEnd = () => {
      isInteracting = false;
      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }
      idleTimer = window.setTimeout(() => {
        if (disposed) return;
        controls.autoRotate = true;
        requestRender();
      }, 1500);
      requestRender();
    };
    const onControlChange = () => {
      requestRender();
    };
    const onVisibilityChange = () => {
      if (!document.hidden && controls.autoRotate) {
        requestRender();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);
    controls.addEventListener('change', onControlChange);

    // ResizeObserver para responsividade sem lag
    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderFrame();
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Carregamento do modelo .glb com GLTFLoader + DRACOLoader + MeshoptDecoder
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('/draco/gltf/');

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);

    let loadedModel: THREE.Object3D | null = null;

    loader.load(
      '/assets/bmw_m4.glb',
      (gltf) => {
        if (disposed) return;
        const model = gltf.scene;
        loadedModel = model;

        // Centralização automática via BoundingBox
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const targetLength = 3.9;
        const scale = targetLength / maxDim;
        model.scale.setScalar(scale);

        // Recalcula bounding box após escala
        box.setFromObject(model);
        box.getCenter(center);
        box.getSize(size);

        // Posiciona o carro apoiado no chão (y = 0) e centralizado
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;

        // Garante que o carro inicie em perfil lateral (de lado)
        if (size.z > size.x) {
          model.rotation.y = Math.PI / 2;
        }

        // Ajusta sombra estática proporcional ao carro
        const finalWidth = Math.max(size.x, size.z);
        const finalDepth = Math.min(size.x, size.z);
        shadowPlane.scale.set(finalWidth / 4.2, finalDepth / 1.9, 1);

        // Ajusta alvo da câmera para o centro vertical do carro
        const targetY = size.y * 0.45;
        controls.target.set(0, targetY, 0);
        const camDist = width < 640 ? 6.6 : 5.3;
        camera.position.set(0, targetY + 0.55, camDist);
        controls.update();

        scene.add(model);

        // Pre-compila shaders antes de exibir o carro (zero engasgo no 1º frame)
        renderer.compile(scene, camera);
        renderFrame();
        requestRender();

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
      if (idleTimer !== null) window.clearTimeout(idleTimer);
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

      shadowGeo.dispose();
      shadowMat.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section className="relative flex min-h-[calc(100dvh-76px)] w-full flex-col items-center justify-center overflow-hidden studio-spotlight pt-4 pb-16">
      {/* Letreiro gigante atrás/acima do carro */}
      <div className="pointer-events-none relative z-10 flex w-full flex-col items-center justify-center text-center select-none mt-2 sm:mt-4">
        <h1
          className="font-display font-extrabold uppercase tracking-[-0.03em] text-[#1D222B] text-center break-words"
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

      {/* Área do Canvas 3D (sem backdrop-filter: blur por cima!) */}
      <div className="relative z-20 -mt-6 sm:-mt-12 md:-mt-16 h-[320px] sm:h-[400px] md:h-[440px] w-full max-w-[1160px] px-2 sm:px-8">
        <div
          ref={containerRef}
          className={`h-full w-full cursor-grab active:cursor-grabbing transition-opacity duration-500 ${
            isReady ? 'opacity-100' : 'opacity-0'
          }`}
          aria-label="Modelo 3D interativo BMW M4 - Arraste para girar em 360 graus"
        />

        {/* Preloader limpo (0% a 100%) */}
        {!isReady && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-[#111317]">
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

      {/* Legenda discreta abaixo do carro */}
      <div className="relative z-20 -mt-2 flex flex-col items-center gap-1 text-center">
        <div className="flex items-center gap-1.5 text-xs font-bold tracking-[0.08em] text-[#5C6470]">
          <RotateCw className="h-4 w-4 text-[#FF6B00]" />
          <span>360°</span>
        </div>
        <p className="text-xs sm:text-[13px] font-medium text-[#5C6470]">
          <span className="md:hidden">Toque e arraste para girar 360°</span>
          <span className="hidden md:inline">Arraste para girar em 360°</span>
        </p>
      </div>
    </section>
  );
}
