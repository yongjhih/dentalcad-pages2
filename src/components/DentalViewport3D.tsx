import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  buildEditedArchMesh,
  computeMandibularTransform,
  sampleIncisalTrajectory,
  type ArchSegmentationResult,
  type ArticulatorParams,
  type CaliperMeasurement,
  type CameraPreset,
  type ClinicalPhoto,
  type DiffDisplayMode,
  type Locale,
  type ModelDiffResult,
  type OcclusogramResult,
  type RawMeshData,
  type ShadingMode,
  type ThemeMode,
  type ToothEditState,
  type Vec3,
} from '@/core';
import { t } from '@/core/i18n';
import { buildThreeGeometry } from '@/lib/three/meshBuilder';
import {
  createPentaPhotoProjectionMaterial,
  loadClinicalPhotoTextures,
} from '@/lib/three/photoProjectionMaterial';
import { Upload } from 'lucide-react';

export interface ClippingState {
  enabled: boolean;
  x: number; // -1..1
  y: number; // -1..1
  z: number; // -1..1
}

export interface DentalViewport3DProps {
  upperMesh: RawMeshData | null;
  lowerMesh: RawMeshData | null;
  upperSeg: ArchSegmentationResult | null;
  lowerSeg: ArchSegmentationResult | null;
  photos: ClinicalPhoto[];
  cameraPreset: CameraPreset;
  cameraNonce: number;
  shadingMode: ShadingMode;
  photoProjection: boolean;
  showUpper: boolean;
  showLower: boolean;
  archTint: boolean;
  wireOverlay: boolean;
  autoRotate: boolean;
  lightIntensity: number;
  clipping: ClippingState;
  articulator: ArticulatorParams;
  occlusogramEnabled: boolean;
  occlusogram: OcclusogramResult | null;
  diffEnabled: boolean;
  diffMode: DiffDisplayMode;
  diffGhostOpacity: number;
  diffResult: ModelDiffResult | null;
  diffCompareMesh: RawMeshData | null;
  diffManualOffset: Vec3;
  editMode: boolean;
  editState: ToothEditState;
  selectedFdi: number | null;
  caliperActive: boolean;
  calipers: CaliperMeasurement[];
  theme: ThemeMode;
  locale: Locale;
  onSelectFdi: (fdi: number) => void;
  onPickCaliperPoint: (point: Vec3) => void;
  onQuickOpenChange: (stroke: number) => void;
  onJoystickChange: (lateral: number, protrusion: number) => void;
  onDropFiles: (files: FileList) => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number]; up: [number, number, number] }> = {
  front: { pos: [0, 2, 118], target: [0, 0, 0], up: [0, 1, 0] },
  upper: { pos: [0, -112, 6], target: [0, 6, 4], up: [0, 0, 1] },
  lower: { pos: [0, 112, 6], target: [0, -6, 4], up: [0, 0, -1] },
  right: { pos: [-118, 2, 4], target: [0, 0, 2], up: [0, 1, 0] },
  left: { pos: [118, 2, 4], target: [0, 0, 2], up: [0, 1, 0] },
  iso: { pos: [78, 44, 88], target: [0, 0, 2], up: [0, 1, 0] },
};

function createMaterialForMode(
  shadingMode: ShadingMode,
  photoProjection: boolean,
  textures: Record<'front' | 'upper' | 'lower' | 'right' | 'left', THREE.Texture>,
  meshBounds: RawMeshData['bounds'],
  isUpper: boolean,
  lightIntensity: number,
  clippingPlanes: THREE.Plane[],
  occlusogramEnabled: boolean,
  diffActive: boolean,
): THREE.Material {
  if (!diffActive && (shadingMode === 'photo' || photoProjection)) {
    return createPentaPhotoProjectionMaterial(textures, meshBounds, {
      isUpper,
      lightIntensity,
      clippingPlanes,
      occlusogramEnabled,
    });
  }
  if (shadingMode === 'normals') {
    return new THREE.MeshNormalMaterial({
      side: THREE.DoubleSide,
      clippingPlanes,
    });
  }
  if (shadingMode === 'wireframe') {
    return new THREE.MeshBasicMaterial({
      vertexColors: true,
      wireframe: true,
      clippingPlanes,
    });
  }
  if (shadingMode === 'translucent') {
    return new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.44,
      roughness: 0.25,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
      clippingPlanes,
    });
  }
  if (shadingMode === 'plaster') {
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
      clippingPlanes,
    });
  }
  // Clinical enamel default
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.48,
    clearcoatRoughness: 0.2,
    side: THREE.DoubleSide,
    clippingPlanes,
  });
}

export const DentalViewport3D: React.FC<DentalViewport3DProps> = (props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fps, setFps] = useState(60);
  const [dragOver, setDragOver] = useState(false);
  const [joyPos, setJoyPos] = useState({ x: 0, y: 0 });
  const joyDragging = useRef(false);

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    upperGroup: THREE.Group;
    mandibleGroup: THREE.Group;
    diffGroup: THREE.Group;
    guidesGroup: THREE.Group;
    caliperGroup: THREE.Group;
    keyLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    ambientLight: THREE.AmbientLight;
    clipPlanes: [THREE.Plane, THREE.Plane, THREE.Plane];
    targetCamPos: THREE.Vector3 | null;
    targetCamLook: THREE.Vector3 | null;
    targetCamUp: THREE.Vector3 | null;
    texturesDispose: () => void;
    textures: Record<'front' | 'upper' | 'lower' | 'right' | 'left', THREE.Texture>;
  } | null>(null);

  const propsRef = useRef(props);
  propsRef.current = props;

  // Initialize WebGLRenderer, Scene, Camera, Controls once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(props.theme === 'dark' ? 0x0b0e13 : 0x181c22);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(34, aspect, 0.5, 1000);
    const initScale = aspect < 0.85 ? Math.min(1.85, 0.92 / Math.max(aspect, 0.4)) : 1;
    camera.position.set(0, 2, 118 * initScale);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.localClippingEnabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 28;
    controls.maxDistance = 280;

    // Clinical 3-point studio lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.58);
    const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.35);
    keyLight.position.set(48, 72, 96);
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    fillLight.position.set(-70, -28, 64);
    const rimLight = new THREE.DirectionalLight(0xffffff, 0.45);
    rimLight.position.set(0, 42, -95);
    scene.add(ambientLight, keyLight, fillLight, rimLight);

    // Subtle anatomical millimeter reference grid seated safely below maximum mandibular opening
    const grid = new THREE.GridHelper(110, 22, 0x3b4452, 0x262d38);
    grid.position.y = -38;
    scene.add(grid);

    const upperGroup = new THREE.Group();
    const mandibleGroup = new THREE.Group();
    mandibleGroup.matrixAutoUpdate = false;
    const diffGroup = new THREE.Group();
    const guidesGroup = new THREE.Group();
    const caliperGroup = new THREE.Group();
    scene.add(upperGroup, mandibleGroup, diffGroup, guidesGroup, caliperGroup);

    const clipPlanes: [THREE.Plane, THREE.Plane, THREE.Plane] = [
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), 200),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), 200),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), 200),
    ];

    const loaded = loadClinicalPhotoTextures(props.photos);

    sceneRef.current = {
      renderer,
      scene,
      camera,
      controls,
      upperGroup,
      mandibleGroup,
      diffGroup,
      guidesGroup,
      caliperGroup,
      keyLight,
      fillLight,
      ambientLight,
      clipPlanes,
      targetCamPos: null,
      targetCamLook: null,
      targetCamUp: null,
      textures: loaded.textures,
      texturesDispose: loaded.dispose,
    };

    // Raycast click handler for 28-FDI tooth picking & 3D digital caliper
    const raycaster = new THREE.Raycaster();
    const pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos.x = e.clientX;
      pointerDownPos.y = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (distMoved > 5) return; // Ignore orbit drags
      const rect = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);

      const targets: THREE.Object3D[] = [];
      upperGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) targets.push(o);
      });
      mandibleGroup.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) targets.push(o);
      });

      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return;

      const hit = hits[0];
      const latest = propsRef.current;

      if (latest.caliperActive) {
        latest.onPickCaliperPoint({
          x: Number(hit.point.x.toFixed(2)),
          y: Number(hit.point.y.toFixed(2)),
          z: Number(hit.point.z.toFixed(2)),
        });
        return;
      }

      // Check direct tooth mesh userData first (edit mode split crowns)
      const directFdi = hit.object.userData?.fdi as number | undefined;
      if (directFdi && directFdi > 0) {
        latest.onSelectFdi(directFdi);
        return;
      }

      // Otherwise look up triangle owner in segmentation
      const arch = hit.object.userData?.arch as 'upper' | 'lower' | undefined;
      const seg = arch === 'upper' ? latest.upperSeg : latest.lowerSeg;
      if (seg && hit.faceIndex !== undefined && hit.faceIndex !== null) {
        const ownerFdi = seg.triangleOwner[hit.faceIndex];
        if (ownerFdi && ownerFdi > 0) {
          latest.onSelectFdi(ownerFdi);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive viewport sizing
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, Math.floor(entry.contentRect.width));
        const h = Math.max(100, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    // Animation loop
    let animId = 0;
    let frames = 0;
    let lastFpsTime = performance.now();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const st = sceneRef.current;
      if (!st) return;

      // Smooth exponential camera preset transition
      if (st.targetCamPos && st.targetCamLook && st.targetCamUp) {
        camera.position.lerp(st.targetCamPos, 0.14);
        controls.target.lerp(st.targetCamLook, 0.14);
        camera.up.lerp(st.targetCamUp, 0.14).normalize();
        if (
          camera.position.distanceTo(st.targetCamPos) < 0.25 &&
          controls.target.distanceTo(st.targetCamLook) < 0.25
        ) {
          camera.position.copy(st.targetCamPos);
          controls.target.copy(st.targetCamLook);
          camera.up.copy(st.targetCamUp);
          st.targetCamPos = null;
          st.targetCamLook = null;
          st.targetCamUp = null;
        }
      }

      controls.autoRotate = propsRef.current.autoRotate;
      controls.autoRotateSpeed = 1.6;
      controls.update();
      renderer.render(scene, camera);

      frames++;
      const now = performance.now();
      if (now - lastFpsTime >= 600) {
        setFps(Math.round((frames * 1000) / (now - lastFpsTime)));
        frames = 0;
        lastFpsTime = now;
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      loaded.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
    };
  }, []);

  // Reload textures when case photos change
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    st.texturesDispose();
    const loaded = loadClinicalPhotoTextures(props.photos);
    st.textures = loaded.textures;
    st.texturesDispose = loaded.dispose;
  }, [props.photos]);

  // Update background on theme change
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    st.scene.background = new THREE.Color(props.theme === 'dark' ? 0x090c10 : 0x171b21);
  }, [props.theme]);

  // Update lighting intensity
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    st.ambientLight.intensity = 0.56 * props.lightIntensity;
    st.keyLight.intensity = 1.35 * props.lightIntensity;
    st.fillLight.intensity = 0.65 * props.lightIntensity;
  }, [props.lightIntensity]);

  // Camera preset trigger (automatically adapts distance on portrait mobile viewports so full arch fits)
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    const p = CAMERA_PRESETS[props.cameraPreset];
    const aspect = st.camera.aspect || 1;
    const distScale = aspect < 0.85 ? Math.min(1.85, 0.92 / Math.max(aspect, 0.4)) : 1;
    st.targetCamPos = new THREE.Vector3(
      p.pos[0] * distScale,
      p.pos[1] * distScale,
      p.pos[2] * distScale,
    );
    st.targetCamLook = new THREE.Vector3(...p.target);
    st.targetCamUp = new THREE.Vector3(...p.up);
  }, [props.cameraPreset, props.cameraNonce]);

  // Update 3-axis global clipping planes
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    const { enabled, x, y, z } = props.clipping;
    if (!enabled) {
      st.clipPlanes[0].constant = 200;
      st.clipPlanes[1].constant = 200;
      st.clipPlanes[2].constant = 200;
    } else {
      st.clipPlanes[0].constant = x * 42;
      st.clipPlanes[1].constant = y * 28;
      st.clipPlanes[2].constant = z * 42;
    }
  }, [props.clipping]);

  // Apply 6-DOF mandibular transform matrix & optional TMJ guides
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    const tf = computeMandibularTransform(props.articulator);
    st.mandibleGroup.matrix.fromArray(tf.matrix);
    st.mandibleGroup.matrixWorldNeedsUpdate = true;

    // Rebuild guides group
    while (st.guidesGroup.children.length > 0) {
      const child = st.guidesGroup.children.pop()!;
      if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
    }

    if (props.articulator.showGuides) {
      const origin = tf.hingeAxisOriginMm;
      // TMJ Hinge Axis Bar
      const axisGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-48, origin.y, origin.z),
        new THREE.Vector3(48, origin.y, origin.z),
      ]);
      const axisLine = new THREE.Line(
        axisGeom,
        new THREE.LineBasicMaterial({ color: 0xe60012 }),
      );
      st.guidesGroup.add(axisLine);

      // Condylar spheres
      const condGeom = new THREE.SphereGeometry(2.6, 16, 12);
      const condMat = new THREE.MeshBasicMaterial({ color: 0xe60012 });
      const leftC = new THREE.Mesh(condGeom, condMat);
      leftC.position.set(42, origin.y, origin.z);
      const rightC = new THREE.Mesh(condGeom, condMat);
      rightC.position.set(-42, origin.y, origin.z);
      st.guidesGroup.add(leftC, rightC);

      // Incisal 3D motion trajectory curve
      const trajPts = sampleIncisalTrajectory(props.articulator, 32).map(
        (p) => new THREE.Vector3(p.x, p.y, p.z),
      );
      const trajGeom = new THREE.BufferGeometry().setFromPoints(trajPts);
      const trajLine = new THREE.Line(
        trajGeom,
        new THREE.LineBasicMaterial({ color: 0x38bdf8 }),
      );
      st.guidesGroup.add(trajLine);
    }
  }, [props.articulator]);

  // Rebuild upper & lower arch geometries (syncing edits, occlusogram, diff, shading)
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;

    const clearGroup = (group: THREE.Group) => {
      while (group.children.length > 0) {
        const obj = group.children.pop()!;
        obj.traverse((child) => {
          const m = child as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
            else m.material.dispose();
          }
        });
      }
    };

    clearGroup(st.upperGroup);
    clearGroup(st.mandibleGroup);
    clearGroup(st.diffGroup);

    const hasEdits =
      props.editMode ||
      props.editState.deletedFdis.length > 0 ||
      props.editState.prosthetics.length > 0 ||
      Object.keys(props.editState.transforms).length > 0;

    const renderArch = (
      arch: 'upper' | 'lower',
      mesh: RawMeshData | null,
      seg: ArchSegmentationResult | null,
      group: THREE.Group,
      visible: boolean,
    ) => {
      if (!mesh || !visible) return;
      const isUpper = arch === 'upper';
      const diffHeatmapOn =
        props.diffEnabled &&
        isUpper &&
        (props.diffMode === 'heatmap' || props.diffMode === 'both') &&
        props.diffResult != null;

      if (hasEdits && seg && !diffHeatmapOn) {
        const { gingivaWithHealing, toothMeshes } = buildEditedArchMesh(
          mesh,
          seg,
          props.editState,
        );

        // Gingiva + healed alveolar ridge base
        const gGeom = buildThreeGeometry(gingivaWithHealing, {
          arch,
          archTint: props.archTint,
          plasterMode: props.shadingMode === 'plaster',
        });
        const gMat = createMaterialForMode(
          props.shadingMode,
          props.photoProjection,
          st.textures,
          mesh.bounds,
          isUpper,
          props.lightIntensity,
          st.clipPlanes,
          false,
          false,
        );
        const gMesh = new THREE.Mesh(gGeom, gMat);
        gMesh.userData = { arch, fdi: 0 };
        group.add(gMesh);

        // Individual intact crowns + prosthetic teeth
        for (const item of toothMeshes) {
          const tGeom = buildThreeGeometry(item.mesh, {
            arch,
            archTint: props.archTint,
            highlightSelected: props.selectedFdi === item.fdi,
            isProsthetic: item.isProsthetic,
            plasterMode: props.shadingMode === 'plaster',
          });
          const tMat = createMaterialForMode(
            props.shadingMode,
            props.photoProjection && props.selectedFdi !== item.fdi,
            st.textures,
            mesh.bounds,
            isUpper,
            props.lightIntensity,
            st.clipPlanes,
            false,
            false,
          );
          const tMesh = new THREE.Mesh(tGeom, tMat);
          tMesh.userData = { arch, fdi: item.fdi, isProsthetic: item.isProsthetic };
          group.add(tMesh);

          if (props.wireOverlay && props.shadingMode !== 'wireframe') {
            const wMat = new THREE.MeshBasicMaterial({
              color: 0x0f172a,
              wireframe: true,
              transparent: true,
              opacity: 0.22,
              clippingPlanes: st.clipPlanes,
            });
            group.add(new THREE.Mesh(tGeom, wMat));
          }
        }
        return;
      }

      // Standard unified arch mesh (supports occlusogram & model diff vertex colors directly)
      const geom = buildThreeGeometry(mesh, {
        arch,
        archTint: props.archTint,
        selectedFdi: props.selectedFdi,
        occlusogramColors:
          props.occlusogramEnabled && props.occlusogram
            ? isUpper
              ? props.occlusogram.upperColors
              : props.occlusogram.lowerColors
            : null,
        occlusogramMask:
          props.occlusogramEnabled && props.occlusogram
            ? isUpper
              ? props.occlusogram.upperMask
              : props.occlusogram.lowerMask
            : null,
        diffColors: diffHeatmapOn ? props.diffResult?.vertexColors : null,
        plasterMode: props.shadingMode === 'plaster',
      });

      const mat = createMaterialForMode(
        props.shadingMode,
        props.photoProjection,
        st.textures,
        mesh.bounds,
        isUpper,
        props.lightIntensity,
        st.clipPlanes,
        props.occlusogramEnabled,
        diffHeatmapOn,
      );
      const threeMesh = new THREE.Mesh(geom, mat);
      threeMesh.userData = { arch };
      group.add(threeMesh);

      if (props.wireOverlay && props.shadingMode !== 'wireframe') {
        const wMat = new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          wireframe: true,
          transparent: true,
          opacity: 0.2,
          clippingPlanes: st.clipPlanes,
        });
        group.add(new THREE.Mesh(geom, wMat));
      }
    };

    // Auto-isolate target occlusal arch when strictly in Upper Occlusal or Lower Occlusal preset
    // so the opposing jaw never blocks inspection of the occlusal surface
    const effectiveShowUpper = props.showUpper && props.cameraPreset !== 'lower';
    const effectiveShowLower = props.showLower && props.cameraPreset !== 'upper';

    renderArch('upper', props.upperMesh, props.upperSeg, st.upperGroup, effectiveShowUpper);
    renderArch('lower', props.lowerMesh, props.lowerSeg, st.mandibleGroup, effectiveShowLower);

    // Optional Model Diff Ghost Overlay
    if (
      props.diffEnabled &&
      props.diffCompareMesh &&
      (props.diffMode === 'ghost' || props.diffMode === 'both')
    ) {
      const ghostGeom = new THREE.BufferGeometry();
      ghostGeom.setAttribute('position', new THREE.BufferAttribute(props.diffCompareMesh.positions, 3));
      ghostGeom.setAttribute('normal', new THREE.BufferAttribute(props.diffCompareMesh.normals, 3));
      const ghostMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: props.diffGhostOpacity,
        wireframe: props.diffMode === 'both',
        side: THREE.DoubleSide,
        depthWrite: false,
        clippingPlanes: st.clipPlanes,
      });
      const ghostMesh = new THREE.Mesh(ghostGeom, ghostMat);
      const autoOff = props.diffResult?.autoOffsetMm ?? { x: 0, y: 0, z: 0 };
      ghostMesh.position.set(
        autoOff.x + props.diffManualOffset.x,
        autoOff.y + props.diffManualOffset.y,
        autoOff.z + props.diffManualOffset.z,
      );
      st.diffGroup.add(ghostMesh);
    }
  }, [
    props.upperMesh,
    props.lowerMesh,
    props.upperSeg,
    props.lowerSeg,
    props.cameraPreset,
    props.showUpper,
    props.showLower,
    props.shadingMode,
    props.photoProjection,
    props.archTint,
    props.wireOverlay,
    props.lightIntensity,
    props.occlusogramEnabled,
    props.occlusogram,
    props.diffEnabled,
    props.diffMode,
    props.diffGhostOpacity,
    props.diffResult,
    props.diffCompareMesh,
    props.diffManualOffset,
    props.editMode,
    props.editState,
    props.selectedFdi,
    props.photos,
  ]);

  // Render 3D Digital Caliper segments
  useEffect(() => {
    const st = sceneRef.current;
    if (!st) return;
    while (st.caliperGroup.children.length > 0) {
      const child = st.caliperGroup.children.pop()!;
      if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
    }
    const sphereGeom = new THREE.SphereGeometry(0.95, 12, 10);
    const sphereMat = new THREE.MeshBasicMaterial({ color: 0xe60012 });
    const lineMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });

    for (const c of props.calipers) {
      const s1 = new THREE.Mesh(sphereGeom, sphereMat);
      s1.position.set(c.start.x, c.start.y, c.start.z);
      const s2 = new THREE.Mesh(sphereGeom, sphereMat);
      s2.position.set(c.end.x, c.end.y, c.end.z);
      const lineGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(c.start.x, c.start.y, c.start.z),
        new THREE.Vector3(c.end.x, c.end.y, c.end.z),
      ]);
      st.caliperGroup.add(s1, s2, new THREE.Line(lineGeom, lineMat));
    }
  }, [props.calipers]);

  // Spring-return 2D Excursion Joystick handlers
  const handleJoyMove = (clientX: number, clientY: number, el: HTMLDivElement) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const r = rect.width / 2 - 8;
    const dx = Math.max(-r, Math.min(r, clientX - cx));
    const dy = Math.max(-r, Math.min(r, clientY - cy));
    const nx = dx / r; // -1 left .. +1 right
    const ny = Math.max(0, -dy / r); // push up = protrusion 0..1
    setJoyPos({ x: dx, y: dy });
    props.onJoystickChange(nx, ny);
  };

  const totalTriangles =
    (props.upperMesh?.triangleCount ?? 0) + (props.lowerMesh?.triangleCount ?? 0);
  const bbox = props.upperMesh?.bounds ?? props.lowerMesh?.bounds;
  const openStroke =
    props.articulator.mode === 'compound'
      ? props.articulator.compoundOpen
      : props.articulator.stroke;

  const camPills: Array<{ id: CameraPreset; label: string }> = [
    { id: 'front', label: t(props.locale, 'camFront') },
    { id: 'upper', label: t(props.locale, 'camUpper') },
    { id: 'lower', label: t(props.locale, 'camLower') },
    { id: 'right', label: t(props.locale, 'camRight') },
    { id: 'left', label: t(props.locale, 'camLeft') },
    { id: 'iso', label: t(props.locale, 'camIso') },
  ];

  return (
    <div
      className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--surface-viewport)] select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files?.length) {
          props.onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Top Viewport Strip: Single-Row Camera Presets + Compact Active Mode Indicators */}
      <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex flex-nowrap items-center justify-between gap-1.5 overflow-x-auto">
        <div className="pointer-events-auto flex shrink-0 items-center border border-white/15 bg-black/80 p-0.5">
          {camPills.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => props.onSelectCameraPreset(c.id)}
              className={`px-1.5 py-1 text-[10px] font-semibold tracking-wider whitespace-nowrap uppercase transition-colors sm:px-2 ${
                props.cameraPreset === c.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="pointer-events-none flex shrink-0 items-center gap-1 font-mono text-[10px] tabular-nums">
          {props.photoProjection && (
            <span className="border border-white/20 bg-black/80 px-1.5 py-0.5 font-semibold whitespace-nowrap text-white">
              <span className="hidden sm:inline">5-PHOTO PROJECTION</span>
              <span className="sm:hidden">5P</span>
            </span>
          )}
          {props.occlusogramEnabled && (
            <span className="bg-primary px-1.5 py-0.5 font-bold whitespace-nowrap text-primary-foreground">
              <span className="hidden sm:inline">OCCLUSOGRAM LIVE</span>
              <span className="sm:hidden">OCC</span>
            </span>
          )}
          {props.diffEnabled && (
            <span className="border border-sky-400/50 bg-sky-950/90 px-1.5 py-0.5 font-semibold whitespace-nowrap text-sky-200">
              <span className="hidden sm:inline">MODEL DIFF</span>
              <span className="sm:hidden">DIFF</span>
            </span>
          )}
          {props.caliperActive && (
            <span className="bg-amber-500 px-1.5 py-0.5 font-bold whitespace-nowrap text-black">
              {t(props.locale, 'caliperOn')}
            </span>
          )}
        </div>
      </div>

      {/* Three.js Canvas Mount */}
      <div ref={containerRef} className="h-full w-full flex-1" data-testid="dental-3d-canvas" />

      {/* Desktop Left Edge: Vertical Open-Bite Seekbar */}
      <div className="absolute top-1/2 left-2 z-10 hidden -translate-y-1/2 flex-col items-center gap-1.5 border border-white/15 bg-black/80 px-1.5 py-2 text-white sm:flex">
        <span className="font-mono text-[9px] font-bold tracking-wider text-white/70">
          {t(props.locale, 'openBiteRail')}
        </span>
        <input
          type="range"
          aria-label="Open-bite vertical seekbar"
          min={0}
          max={1}
          step={0.01}
          value={openStroke}
          onChange={(e) => props.onQuickOpenChange(Number.parseFloat(e.target.value))}
          className="h-28 w-4 cursor-pointer accent-[#e60012]"
          style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
        />
        <span className="font-mono text-[10px] font-bold tabular-nums text-[#ff6b6b]">
          {(openStroke * props.articulator.maxOpeningDeg).toFixed(1)}°
        </span>
      </div>

      {/* Mobile Compact Horizontal Open-Bite Control (clear of teeth) */}
      <div className="absolute bottom-[74px] left-2 z-10 flex items-center gap-2 border border-white/15 bg-black/80 px-2 py-1 text-white sm:hidden">
        <span className="font-mono text-[9px] font-bold text-white/70">
          {t(props.locale, 'openBiteRail')}
        </span>
        <input
          type="range"
          aria-label="Open-bite seekbar"
          min={0}
          max={1}
          step={0.01}
          value={openStroke}
          onChange={(e) => props.onQuickOpenChange(Number.parseFloat(e.target.value))}
          className="h-3 w-24 cursor-pointer accent-[#e60012]"
        />
        <span className="font-mono text-[10px] font-bold tabular-nums text-[#ff6b6b]">
          {(openStroke * props.articulator.maxOpeningDeg).toFixed(1)}°
        </span>
      </div>

      {/* Bottom-Right Overlay: Spring-Return 2D Excursion Joystick */}
      <div className="absolute right-2.5 bottom-10 z-10 flex flex-col items-center gap-1 border border-white/15 bg-black/75 p-1.5 text-white">
        <span className="font-mono text-[9px] font-semibold tracking-wider text-white/70">
          {t(props.locale, 'joystickLabel')}
        </span>
        <div
          role="application"
          aria-label="2D mandibular excursion joystick"
          className="relative flex size-16 cursor-grab items-center justify-center rounded-full border border-white/25 bg-white/5 active:cursor-grabbing"
          onPointerDown={(e) => {
            joyDragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            handleJoyMove(e.clientX, e.clientY, e.currentTarget);
          }}
          onPointerMove={(e) => {
            if (!joyDragging.current) return;
            handleJoyMove(e.clientX, e.clientY, e.currentTarget);
          }}
          onPointerUp={() => {
            joyDragging.current = false;
            setJoyPos({ x: 0, y: 0 });
            props.onJoystickChange(0, 0);
          }}
          onPointerCancel={() => {
            joyDragging.current = false;
            setJoyPos({ x: 0, y: 0 });
            props.onJoystickChange(0, 0);
          }}
        >
          <div className="pointer-events-none absolute h-px w-full bg-white/15" />
          <div className="pointer-events-none absolute h-full w-px bg-white/15" />
          <div
            className="pointer-events-none size-4 rounded-full border border-white bg-primary"
            style={{
              transform: `translate(${joyPos.x}px, ${joyPos.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Color Scale Legend for Occlusogram or Model Diff */}
      {(props.occlusogramEnabled || props.diffEnabled) && (
        <div className="pointer-events-none absolute bottom-10 left-2 z-10 border border-white/15 bg-black/80 px-2 py-1.5 font-mono text-[10px] text-white">
          {props.diffEnabled ? (
            <div className="flex flex-col gap-1">
              <div className="flex justify-between gap-4 text-[9px] text-white/75">
                <span>−{props.diffResult?.stats.scaleMaxMm.toFixed(1) ?? '2.0'} mm</span>
                <span>±{props.diffResult?.stats.toleranceMm.toFixed(2) ?? '0.20'}</span>
                <span>+{props.diffResult?.stats.scaleMaxMm.toFixed(1) ?? '2.0'} mm</span>
              </div>
              <div
                className="h-2 w-40"
                style={{
                  background:
                    'linear-gradient(90deg, #1d4ed8 0%, #06b6d4 28%, #22c55e 50%, #f59e0b 74%, #e60012 100%)',
                }}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <div className="flex justify-between gap-3 text-[9px] text-white/75">
                <span>0.00</span>
                <span>0.15</span>
                <span>0.35</span>
                <span>0.70</span>
                <span>{props.occlusogram?.stats.rangeMaxMm.toFixed(1) ?? '2.0'} mm</span>
              </div>
              <div
                className="h-2 w-44"
                style={{
                  background:
                    'linear-gradient(90deg, #e60012 0%, #f97316 25%, #eab308 50%, #22c55e 75%, #06b6d4 100%)',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Bottom Clinical Telemetry Strip */}
      <div className="z-10 flex items-center justify-between border-t border-white/15 bg-[#101318] px-2.5 py-1 font-mono text-[10px] tabular-nums text-white/80">
        <div className="flex items-center gap-3">
          <span>
            <span className="text-white/50">{t(props.locale, 'triangles')}: </span>
            <strong className="text-white">{totalTriangles.toLocaleString()}</strong>
          </span>
          {bbox && (
            <span className="hidden sm:inline">
              <span className="text-white/50">{t(props.locale, 'bbox')}: </span>
              <strong className="text-white">
                {bbox.size.x.toFixed(1)} × {bbox.size.y.toFixed(1)} × {bbox.size.z.toFixed(1)}
              </strong>
            </span>
          )}
          {props.selectedFdi && (
            <span className="bg-primary px-1.5 py-0.5 font-bold text-primary-foreground">
              FDI #{props.selectedFdi}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {props.occlusogramEnabled && props.occlusogram && (
            <span className="text-[#ff7878]">
              MIN {props.occlusogram.stats.minClearanceMm.toFixed(2)} mm
            </span>
          )}
          <span>
            <strong className="text-white">{fps}</strong>{' '}
            <span className="text-white/50">{t(props.locale, 'fps')}</span>
          </span>
        </div>
      </div>

      {/* Drag & Drop Local STL / ZIP Overlay */}
      {dragOver && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary bg-black/80 text-white">
          <Upload className="size-8 text-primary" />
          <p className="text-sm font-bold">{t(props.locale, 'dropHint')}</p>
        </div>
      )}
    </div>
  );
};
