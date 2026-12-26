import * as THREE from 'three';
import type { BoundingBox3, ClinicalPhoto, ClinicalViewAngle } from '@/core/types';

function createFallbackTexture(): THREE.DataTexture {
  const data = new Uint8Array([242, 236, 224, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function loadClinicalPhotoTextures(
  photos: ClinicalPhoto[],
  onLoaded?: () => void,
): {
  textures: Record<ClinicalViewAngle, THREE.Texture>;
  dispose: () => void;
} {
  const loader = new THREE.TextureLoader();
  const views: ClinicalViewAngle[] = ['front', 'upper', 'lower', 'right', 'left'];
  const textures = {} as Record<ClinicalViewAngle, THREE.Texture>;
  const disposable: THREE.Texture[] = [];

  for (const view of views) {
    const match = photos.find((p) => p.view === view);
    if (match?.dataUrl) {
      const tex = loader.load(match.dataUrl, () => onLoaded?.());
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      textures[view] = tex;
      disposable.push(tex);
    } else {
      const fb = createFallbackTexture();
      textures[view] = fb;
      disposable.push(fb);
    }
  }

  return {
    textures,
    dispose: () => {
      for (const tex of disposable) tex.dispose();
    },
  };
}

/**
 * Unobstructed 5-View Orthographic Clinical Photo Projection Shader.
 * - Projects Front, Upper Occlusal, Lower Occlusal, Right Buccal, and Left Buccal photos
 *   according to anatomical surface normal weights in local arch space.
 * - Automatically strips neutral white/gray/black photo border backgrounds instead of darkening crowns.
 * - Supports concurrent Occlusogram contact heatmap overlay and global Three.js clipping planes.
 */
export function createPentaPhotoProjectionMaterial(
  textures: Record<ClinicalViewAngle, THREE.Texture>,
  bounds: BoundingBox3,
  options: {
    isUpper: boolean;
    lightIntensity: number;
    clippingPlanes: THREE.Plane[];
    occlusogramEnabled: boolean;
  },
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    clipping: true,
    clippingPlanes: options.clippingPlanes,
    side: THREE.DoubleSide,
    uniforms: {
      uTexFront: { value: textures.front },
      uTexUpper: { value: textures.upper },
      uTexLower: { value: textures.lower },
      uTexRight: { value: textures.right },
      uTexLeft: { value: textures.left },
      uBoundsMin: { value: new THREE.Vector3(bounds.min.x, bounds.min.y, bounds.min.z) },
      uBoundsMax: { value: new THREE.Vector3(bounds.max.x, bounds.max.y, bounds.max.z) },
      uIsUpper: { value: options.isUpper ? 1.0 : 0.0 },
      uLightIntensity: { value: options.lightIntensity },
      uOccEnabled: { value: options.occlusogramEnabled ? 1.0 : 0.0 },
    },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute vec3 color;
      attribute float aOccMask;
      attribute vec3 aOccColor;

      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      varying vec3 vWorldNormal;
      varying vec3 vViewPos;
      varying vec3 vBaseColor;
      varying float vOccMask;
      varying vec3 vOccColor;

      void main() {
        vLocalPos = position;
        vLocalNormal = normalize(normal);
        vWorldNormal = normalize(normalMatrix * normal);
        vBaseColor = color;
        vOccMask = aOccMask;
        vOccColor = aOccColor;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform sampler2D uTexFront;
      uniform sampler2D uTexUpper;
      uniform sampler2D uTexLower;
      uniform sampler2D uTexRight;
      uniform sampler2D uTexLeft;
      uniform vec3 uBoundsMin;
      uniform vec3 uBoundsMax;
      uniform float uIsUpper;
      uniform float uLightIntensity;
      uniform float uOccEnabled;

      varying vec3 vLocalPos;
      varying vec3 vLocalNormal;
      varying vec3 vWorldNormal;
      varying vec3 vViewPos;
      varying vec3 vBaseColor;
      varying float vOccMask;
      varying vec3 vOccColor;

      // Smoothly feather studio white/dark borders so there are zero hard triangle seams
      float validPhotoWeight(vec3 c, vec2 uv) {
        float edgeX = smoothstep(0.04, 0.11, uv.x) * smoothstep(0.04, 0.11, 1.0 - uv.x);
        float edgeY = smoothstep(0.06, 0.13, uv.y) * smoothstep(0.06, 0.13, 1.0 - uv.y);
        float edgeMask = edgeX * edgeY;
        float maxC = max(c.r, max(c.g, c.b));
        float minC = min(c.r, min(c.g, c.b));
        float sat = maxC - minC;
        float notStudioWhite = 1.0 - smoothstep(0.92, 0.98, maxC) * (1.0 - smoothstep(0.02, 0.06, sat));
        float notDarkFrame = smoothstep(0.14, 0.28, maxC);
        return edgeMask * notStudioWhite * notDarkFrame;
      }

      void main() {
        #include <clipping_planes_fragment>

        vec3 span = max(uBoundsMax - uBoundsMin, vec3(1.0));
        vec3 nPos = (vLocalPos - uBoundsMin) / span;
        vec3 n = normalize(vLocalNormal);

        // Orthographic UVs split cleanly into upper vs lower half of dual-arch clinical photos
        float vBand = uIsUpper > 0.5
          ? (0.50 + nPos.y * 0.38)
          : (0.12 + nPos.y * 0.38);
        vec2 uvFront = vec2(nPos.x * 0.76 + 0.12, vBand);
        vec2 uvOccl = vec2(nPos.x * 0.76 + 0.12, 1.0 - (nPos.z * 0.72 + 0.14));
        vec2 uvRight = vec2((1.0 - nPos.z) * 0.76 + 0.12, vBand);
        vec2 uvLeft  = vec2(nPos.z * 0.76 + 0.12, vBand);

        vec3 cFront = texture2D(uTexFront, clamp(uvFront, 0.0, 1.0)).rgb;
        vec3 cOccl = uIsUpper > 0.5
          ? texture2D(uTexUpper, clamp(uvOccl, 0.0, 1.0)).rgb
          : texture2D(uTexLower, clamp(uvOccl, 0.0, 1.0)).rgb;
        vec3 cRight = texture2D(uTexRight, clamp(uvRight, 0.0, 1.0)).rgb;
        vec3 cLeft = texture2D(uTexLeft, clamp(uvLeft, 0.0, 1.0)).rgb;

        // Smooth normal-weighted blending across anterior, buccal, and occlusal surfaces
        float wFront = pow(max(0.0, n.z), 1.4) * validPhotoWeight(cFront, uvFront);
        float occlDir = uIsUpper > 0.5 ? -n.y : n.y;
        float wOccl = pow(max(0.0, occlDir), 1.2) * validPhotoWeight(cOccl, uvOccl);
        float wRight = pow(max(0.0, -n.x), 1.5) * validPhotoWeight(cRight, uvRight);
        float wLeft  = pow(max(0.0, n.x), 1.5) * validPhotoWeight(cLeft, uvLeft);

        float wSum = wFront + wOccl + wRight + wLeft;
        vec3 projected = vBaseColor;
        if (wSum > 0.01) {
          vec3 photoRgb = (cFront * wFront + cOccl * wOccl + cRight * wRight + cLeft * wLeft) / wSum;
          float blendStrength = smoothstep(0.01, 0.35, wSum);
          // Preserve enamel brightness on tooth crowns so dark oral-cavity background pixels in photos never stain crowns
          float baseLuma = dot(vBaseColor, vec3(0.299, 0.587, 0.114));
          float photoLuma = dot(photoRgb, vec3(0.299, 0.587, 0.114));
          float isCrownBase = smoothstep(0.72, 0.86, baseLuma);
          float safeBlend = blendStrength * mix(0.65, 0.62 * smoothstep(0.45, 0.78, photoLuma), isCrownBase);
          projected = mix(vBaseColor, photoRgb, safeBlend);
        }

        // Concurrent Occlusogram contact heatmap overlay
        if (uOccEnabled > 0.5 && vOccMask > 0.5) {
          projected = mix(projected, vOccColor, 0.82);
        }

        // Clinical dual-key + rim illumination with subtle wet enamel specular
        vec3 N = normalize(vWorldNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vViewPos);
        vec3 L1 = normalize(vec3(0.45, 0.65, 0.75));
        vec3 L2 = normalize(vec3(-0.6, -0.25, 0.55));
        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0) * 0.42;
        vec3 H = normalize(L1 + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.24;

        float lum = (0.48 + 0.50 * diff1 + diff2) * uLightIntensity;
        vec3 finalRgb = projected * lum + vec3(spec * uLightIntensity);

        gl_FragColor = vec4(finalRgb, 1.0);
      }
    `,
  });
  return mat;
}
