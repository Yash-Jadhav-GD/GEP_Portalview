import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { HeadPose } from './headPose';
import { OffAxisCamera } from './offAxisCamera';
import { calibrationManager, CalibrationData } from './calibration';

export interface ThreeSceneOptions {
  container: HTMLElement;
  width?: number;
  height?: number;
}

export class ThreeSceneManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private offAxisCamera: OffAxisCamera;
  private model: THREE.Object3D | null = null;
  private animationFrameId: number | null = null;
  private isRunning = false;
  private currentHeadPose: HeadPose = { x: 0.5, y: 0.5, z: 1 };
  private debugMode: boolean = false;
  private debugHelpers: THREE.Object3D[] = [];
  private roomObjects: THREE.Object3D[] = [];
  private roomColor: number = 0xff8c00;

  // Animation state
  private mixer: THREE.AnimationMixer | null = null;
  private clock: THREE.Clock = new THREE.Clock();

  // Secondary models state
  private secondaryModels: Map<string, THREE.Object3D> = new Map();
  private secondaryMixers: Map<string, THREE.AnimationMixer> = new Map();

  // 3D Text state
  private textObjects: Map<string, THREE.Mesh> = new Map();
  private loadedFont: any = null;

  // Lighting state
  private ambientLight: THREE.AmbientLight | null = null;
  private dirLight1: THREE.DirectionalLight | null = null;
  private dirLight2: THREE.DirectionalLight | null = null;
  private spotlight: THREE.SpotLight | null = null;

  // Particle state
  private particles: THREE.Points | null = null;
  private particleCount: number = 250;
  private particleSpeed: number = 0.1;
  private particleSize: number = 0.012;
  private particleColor: number = 0xffffff;
  private particlesEnabled: boolean = false;

  // Depth of Field state
  private composer: EffectComposer | null = null;
  private bokehPass: BokehPass | null = null;
  private dofEnabled: boolean = false;
  private currentFocus: number = 0.5;

  // Contact Shadow state
  private shadowMesh: THREE.Mesh | null = null;
  private shadowMaterial: THREE.MeshBasicMaterial | null = null;
  private shadowTexture: THREE.CanvasTexture | null = null;
  private csEnabled: boolean = false;
  private csOpacity: number = 0.75;
  private csBlur: number = 2.5;
  private csSize: number = 1.6;

  constructor(options: ThreeSceneOptions) {
    const width = options.width ?? options.container.clientWidth;
    const height = options.height ?? options.container.clientHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a1a);

    this.camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    this.camera.position.z = 5;

    const calibration = calibrationManager.getCalibration();
    calibration.pixelWidth = width;
    calibration.pixelHeight = height;
    calibrationManager.updatePixelDimensions(width, height);

    this.offAxisCamera = new OffAxisCamera(this.camera, calibration);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    options.container.appendChild(this.renderer.domElement);

    this.setupPostProcessing(width, height);
    this.setupLights();
    // No default model — user adds models via 3D Objects panel
    this.createWireframeRoom();
    this.createDebugHelpers();
  }

  private setupPostProcessing(width: number, height: number): void {
    this.composer = new EffectComposer(this.renderer);
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 0.5,
      aperture: 0.005,
      maxblur: 0.01,
    });
    this.bokehPass.enabled = false;
    this.composer.addPass(this.bokehPass);
  }

  private setupLights(): void {
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    this.scene.add(this.ambientLight);

    this.dirLight1 = new THREE.DirectionalLight(0xffffff, 0.8);
    this.dirLight1.position.set(1, 1, 1);
    this.scene.add(this.dirLight1);

    this.dirLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
    this.dirLight2.position.set(-1, -1, 0.5);
    this.scene.add(this.dirLight2);
  }

  private loadShoeModel(): void {

    this.loadModelFromUrl('/models/shoe.glb', () => {
      if (this.model) {
        this.model.position.set(0, -0.09, -0.03);
        this.model.rotation.set(0, -0.628, 0);
        this.model.scale.set(0.071, 0.071, 0.071);
      }
    });
  }

  loadModelFromUrl(url: string, onLoad?: () => void, onError?: (err: Error) => void): void {
    if (this.model) {
      this.scene.remove(this.model);
      this.model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (child.material instanceof THREE.Material) {
            child.material.dispose();
          }
        }
      });
      this.model = null;
    }
    
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    dracoLoader.setDecoderConfig({ type: 'js' });

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      url,
      (gltf) => {
        this.model = gltf.scene;
        
        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(this.model);
          gltf.animations.forEach((clip) => {
            this.mixer!.clipAction(clip).play();
          });
        }
        
        this.scene.add(this.model);
        if (onLoad) onLoad();
      },
      undefined,
      (error) => {
        console.error('Error loading model:', error);
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
      }
    );
  }

  addSecondaryModel(url: string, id: string, type: 'glb' | 'js' = 'glb', onLoad?: () => void, onError?: (err: Error) => void): void {
    if (type === 'js') {
      import(/* @vite-ignore */ url).then(module => {
        if (module && typeof module.createObject === 'function') {
          const model = module.createObject(THREE);
          this.secondaryModels.set(id, model);
          this.scene.add(model);
          if (onLoad) onLoad();
        } else {
          throw new Error('JS module must export a function named "createObject"');
        }
      }).catch(err => {
        console.error('Error loading JS module:', err);
        if (onError) onError(err instanceof Error ? err : new Error(String(err)));
      });
      return;
    }

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    dracoLoader.setDecoderConfig({ type: 'js' });

    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        this.secondaryModels.set(id, model);
        
        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(model);
          this.secondaryMixers.set(id, mixer);
          gltf.animations.forEach((clip) => {
            mixer.clipAction(clip).play();
          });
        }
        
        this.scene.add(model);
        if (onLoad) onLoad();
      },
      undefined,
      (error) => {
        console.error('Error loading secondary model:', error);
        if (onError) onError(error instanceof Error ? error : new Error(String(error)));
      }
    );
  }

  updateSecondaryModel(id: string, position: {x: number, y: number, z: number}, rotation: {x: number, y: number, z: number}, scale: number): void {
    const model = this.secondaryModels.get(id);
    if (model) {
      model.position.set(position.x, position.y, position.z);
      model.rotation.set(rotation.x, rotation.y, rotation.z);
      model.scale.set(scale, scale, scale);
    }
  }

  removeSecondaryModel(id: string): void {
    const model = this.secondaryModels.get(id);
    if (model) {
      this.scene.remove(model);
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (child.material instanceof THREE.Material) {
            child.material.dispose();
          }
        }
      });
      this.secondaryModels.delete(id);
    }
    
    const mixer = this.secondaryMixers.get(id);
    if (mixer) {
      mixer.stopAllAction();
      this.secondaryMixers.delete(id);
    }
  }

  // --- 3D Text Methods ---

  add3DText(id: string, text: string, onLoad?: () => void, onError?: (err: Error) => void): void {
    if (this.loadedFont) {
      this.createTextMesh(id, text, this.loadedFont);
      if (onLoad) onLoad();
      return;
    }

    const loader = new FontLoader();
    loader.load(
      '/fonts/aptos.json',
      (font) => {
        this.loadedFont = font;
        this.createTextMesh(id, text, font);
        if (onLoad) onLoad();
      },
      undefined,
      (err) => {
        console.error('Error loading font:', err);
        if (onError) onError(err instanceof Error ? err : new Error(String(err)));
      }
    );
  }

  private createTextMesh(id: string, text: string, font: any): void {
    // If it already exists, remove the old one first
    this.remove3DText(id);

    const geometry = new TextGeometry(text || ' ', {
      font: font,
      size: 1,
      depth: 0.2, // Default depth, modified by scale.z
      curveSegments: 12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelOffset: 0,
      bevelSegments: 5
    });

    geometry.center(); // Center the geometry

    const material = new THREE.MeshStandardMaterial({ 
      color: 0xffffff,
      roughness: 0.3,
      metalness: 0.2
    });

    const mesh = new THREE.Mesh(geometry, material);
    this.textObjects.set(id, mesh);
    this.scene.add(mesh);
  }

  update3DText(id: string, text: string, position: {x: number, y: number, z: number}, rotation: {x: number, y: number, z: number}, scale: number, depth: number, color?: string, opacity?: number): void {
    const mesh = this.textObjects.get(id);
    if (!mesh) return;

    // Check if text content changed and needs geometry regeneration
    // We can store the current text in userData
    if (mesh.userData.text !== text && this.loadedFont) {
      mesh.userData.text = text;
      const oldGeom = mesh.geometry;
      const newGeom = new TextGeometry(text || ' ', {
        font: this.loadedFont,
        size: 1,
        depth: 0.2,
        curveSegments: 12,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.02,
        bevelOffset: 0,
        bevelSegments: 5
      });
      newGeom.center();
      mesh.geometry = newGeom;
      oldGeom.dispose();
    }

    mesh.position.set(position.x, position.y, position.z);
    mesh.rotation.set(rotation.x, rotation.y, rotation.z);
    // Use scale for uniform sizing, but modify scale.z for depth
    mesh.scale.set(scale, scale, scale * depth);

    if (mesh.material instanceof THREE.MeshStandardMaterial) {
      if (color) {
        mesh.material.color.set(color);
      }
      if (opacity !== undefined) {
        mesh.material.opacity = opacity;
        mesh.material.transparent = opacity < 1;
        mesh.material.needsUpdate = true;
      }
    }
  }

  remove3DText(id: string): void {
    const mesh = this.textObjects.get(id);
    if (mesh) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach(m => m.dispose());
      } else {
        mesh.material.dispose();
      }
      this.textObjects.delete(id);
    }
  }

  private createWireframeRoom(): void {
    this.removeWireframeRoom();

    const screenDims = this.offAxisCamera.getScreenDimensions();
    const roomWidth = screenDims.width;
    const roomHeight = screenDims.height;
    const roomDepth = this.currentFocus; // Extended to focus point
    const gridDivisions = 8;
    const gridColor = this.roomColor;

    // Calculate camera distance to correctly offset the fog
    const dummyPose = { x: 0.5, y: 0.5, z: 0 };
    const headZ = this.offAxisCamera.headPoseToWorldPosition(dummyPose).z;

    // Fade the ending
    if (this.scene.background instanceof THREE.Color) {
      this.scene.fog = new THREE.Fog(this.scene.background, headZ + roomDepth * 0.2, headZ + roomDepth);
    }

    const wallMaterial = new THREE.LineBasicMaterial({
      color: gridColor,
      transparent: true,
      opacity: 0.8,
      depthTest: true,
      depthWrite: true,
      linewidth: 8
    });

    const createGridWall = (width: number, height: number): THREE.LineSegments => {
      const geometry = new THREE.BufferGeometry();
      const vertices: number[] = [];

      for (let i = 0; i <= gridDivisions; i++) {
        const t = i / gridDivisions;
        vertices.push(-width / 2 + t * width, -height / 2, 0);
        vertices.push(-width / 2 + t * width, height / 2, 0);
      }

      for (let i = 0; i <= gridDivisions; i++) {
        const t = i / gridDivisions;
        vertices.push(-width / 2, -height / 2 + t * height, 0);
        vertices.push(width / 2, -height / 2 + t * height, 0);
      }

      geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      return new THREE.LineSegments(geometry, wallMaterial.clone());
    };


    const leftWall = createGridWall(roomDepth, roomHeight);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.x = -roomWidth / 2;
    leftWall.position.z = -roomDepth / 2;
    this.scene.add(leftWall);
    this.roomObjects.push(leftWall);

    const rightWall = createGridWall(roomDepth, roomHeight);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.x = roomWidth / 2;
    rightWall.position.z = -roomDepth / 2;
    this.scene.add(rightWall);
    this.roomObjects.push(rightWall);

    const floor = createGridWall(roomWidth, roomDepth);
    floor.rotation.x = Math.PI / 2;
    floor.position.y = -roomHeight / 2;
    floor.position.z = -roomDepth / 2;
    this.scene.add(floor);
    this.roomObjects.push(floor);

    const ceiling = createGridWall(roomWidth, roomDepth);
    ceiling.rotation.x = -Math.PI / 2;
    ceiling.position.y = roomHeight / 2 - 0.001;
    ceiling.position.z = -roomDepth / 2;
    this.scene.add(ceiling);
    this.roomObjects.push(ceiling);

    const screenFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(roomWidth, roomHeight)),
      new THREE.LineBasicMaterial({
        color: 0xff0000,
        linewidth: 4,
        depthTest: true,
        depthWrite: true
      })
    );
    screenFrame.position.z = 0.001;
    this.scene.add(screenFrame);
    this.roomObjects.push(screenFrame);
  }

  private removeWireframeRoom(): void {
    this.roomObjects.forEach(obj => {
      this.scene.remove(obj);
      if (obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (obj.material instanceof THREE.Material) {
          obj.material.dispose();
        }
      }
    });
    this.roomObjects = [];
  }

  private createDebugHelpers(): void {
    const axesHelper = new THREE.AxesHelper(0.1);
    axesHelper.visible = false;
    this.debugHelpers.push(axesHelper);
    this.scene.add(axesHelper);

    const headPositionMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.02, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff00ff })
    );
    headPositionMarker.visible = false;
    this.debugHelpers.push(headPositionMarker);
    this.scene.add(headPositionMarker);
  }

  updateHeadPose(headPose: HeadPose): void {
    this.currentHeadPose = headPose;
  }

  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
    this.debugHelpers.forEach(helper => {
      helper.visible = enabled;
    });
  }

  updateCalibration(calibration: CalibrationData): void {
    this.offAxisCamera.updateCalibration(calibration);
    this.createWireframeRoom();
  }

  updateModelPosition(x: number, y: number, z: number): void {
    if (this.model) {
      this.model.position.set(x, y, z);
    }
  }

  updateModelScale(scale: number): void {
    if (this.model) {
      this.model.scale.set(scale, scale, scale);
    }
  }

  getModelPosition(): { x: number; y: number; z: number } {
    if (this.model) {
      return {
        x: this.model.position.x,
        y: this.model.position.y,
        z: this.model.position.z
      };
    }
    return { x: 0, y: -0.09, z: -0.03 };
  }

  getModelScale(): number {
    if (this.model) {
      return this.model.scale.x;
    }
    return 0.071;
  }

  updateModelRotation(x: number, y: number, z: number): void {
    if (this.model) {
      this.model.rotation.set(x, y, z);
    }
  }

  getModelRotation(): { x: number; y: number; z: number } {
    if (this.model) {
      return {
        x: this.model.rotation.x,
        y: this.model.rotation.y,
        z: this.model.rotation.z
      };
    }
    return { x: 0, y: -0.628, z: 0 };
  }

  updateRoomColor(hexColor: number): void {
    this.roomColor = hexColor;
    this.roomObjects.forEach(obj => {
      if (obj instanceof THREE.LineSegments) {
        (obj.material as THREE.LineBasicMaterial).color.setHex(hexColor);
      }
    });
  }

  setParticlesEnabled(enabled: boolean): void {
    this.particlesEnabled = enabled;
    if (enabled && !this.particles) {
      this.createParticles();
    } else if (!enabled && this.particles) {
      this.scene.remove(this.particles);
      this.particles.geometry.dispose();
      (this.particles.material as THREE.Material).dispose();
      this.particles = null;
    }
  }

  setParticleCount(count: number): void {
    if (this.particleCount !== count) {
      this.particleCount = count;
      if (this.particlesEnabled) {
        this.setParticlesEnabled(false);
        this.setParticlesEnabled(true);
      }
    }
  }

  setParticleSpeed(speed: number): void {
    this.particleSpeed = speed;
  }

  setParticleSize(size: number): void {
    this.particleSize = size;
    if (this.particles) {
      (this.particles.material as THREE.PointsMaterial).size = size;
    }
  }

  setParticleColor(hexColor: number): void {
    this.particleColor = hexColor;
    if (this.particles) {
      (this.particles.material as THREE.PointsMaterial).color.setHex(hexColor);
    }
  }

  private createParticles(): void {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(this.particleCount * 3);
    const velocities = new Float32Array(this.particleCount * 3);
    
    for (let i = 0; i < this.particleCount * 3; i+=3) {
      positions[i] = (Math.random() - 0.5) * 2;
      positions[i+1] = (Math.random() - 0.5) * 2;
      positions[i+2] = (Math.random() - 0.5) * 2;
      
      velocities[i] = (Math.random() - 0.5) * 0.05;
      velocities[i+1] = (Math.random() - 0.5) * 0.05;
      velocities[i+2] = (Math.random() - 0.5) * 0.05;
    }
    
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
    
    const material = new THREE.PointsMaterial({
      color: this.particleColor,
      size: this.particleSize,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    
    this.particles = new THREE.Points(geometry, material);
    this.scene.add(this.particles);
  }

  // Stubs for other missing methods
  updateLighting(ambient: number, directional: number): void {
    if (this.ambientLight) this.ambientLight.intensity = ambient;
    if (this.dirLight1) this.dirLight1.intensity = directional;
    if (this.dirLight2) this.dirLight2.intensity = directional * 0.625;
  }

  setSpotlightEnabled(enabled: boolean): void {
    if (enabled && !this.spotlight) {
      this.spotlight = new THREE.SpotLight(0xffffff, 2);
      this.spotlight.position.set(0, 2, 0);
      this.spotlight.angle = Math.PI / 6;
      this.spotlight.penumbra = 0.5;
      this.scene.add(this.spotlight);
    } else if (!enabled && this.spotlight) {
      this.scene.remove(this.spotlight);
      this.spotlight = null;
    }
  }

  updateSpotlightIntensity(intensity: number): void {
    if (this.spotlight) {
      this.spotlight.intensity = intensity;
    }
  }

  updateBackgroundColor(hexColor: number): void {
    const color = new THREE.Color(hexColor);
    this.scene.background = color;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color = color;
    }
  }
  setViewMode(mode: 'wireframe' | 'flat'): void {}

  private updateContactShadow(): void {
    if (!this.csEnabled) {
      if (this.shadowMesh) {
        this.scene.remove(this.shadowMesh);
        this.shadowMesh = null;
      }
      return;
    }

    if (!this.shadowMesh) {
      // Create radial gradient texture using a hidden canvas
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const context = canvas.getContext('2d')!;
      const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      
      context.fillStyle = gradient;
      context.fillRect(0, 0, 256, 256);

      this.shadowTexture = new THREE.CanvasTexture(canvas);
      
      this.shadowMaterial = new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        opacity: this.csOpacity,
        depthWrite: false,
        blending: THREE.MultiplyBlending,
        color: 0x000000
      });

      const planeGeom = new THREE.PlaneGeometry(1, 1);
      this.shadowMesh = new THREE.Mesh(planeGeom, this.shadowMaterial);
      this.shadowMesh.rotation.x = -Math.PI / 2;
      
      // Position just above the floor grid (assuming floor is at y = -roomHeight / 2)
      // Since roomHeight depends on screen dims, let's attach the shadow to the model's Y, 
      // or a bit below it. The main model is at 0, -0.09, -0.03 by default. Let's fix it at -0.1 to be safe, 
      // or we can update it in the render loop to track the primary model.
      // We will place it at Y=-0.1 for now, and rely on `csSize` for scaling.
      this.shadowMesh.position.y = -0.15;
      
      this.scene.add(this.shadowMesh);
    }

    // Update material opacity and blur
    if (this.shadowMaterial) {
      this.shadowMaterial.opacity = this.csOpacity;
    }

    // Apply scale mapping
    // We map csSize (0.5 to 4) directly to mesh scale
    // Blur can just scale the texture or we can generate a new canvas. 
    // An easy way to simulate blur is to scale the mesh up but reduce its opacity, 
    // or just let the gradient naturally look blurry. For simplicity, we just use csSize.
    if (this.shadowMesh) {
      this.shadowMesh.scale.set(this.csSize, this.csSize, 1);
      
      // Simulate blur by adjusting opacity slightly based on blur value
      // A higher blur makes the shadow spread out and lighter
      const adjustedOpacity = this.csOpacity * (1 - (this.csBlur / 20));
      this.shadowMaterial!.opacity = Math.max(0, adjustedOpacity);
    }
  }

  setContactShadowEnabled(enabled: boolean): void {
    this.csEnabled = enabled;
    this.updateContactShadow();
  }
  
  setContactShadowOpacity(opacity: number): void {
    this.csOpacity = opacity;
    this.updateContactShadow();
  }
  
  setContactShadowBlur(blur: number): void {
    this.csBlur = blur;
    this.updateContactShadow();
  }
  
  setContactShadowSize(size: number): void {
    this.csSize = size;
    this.updateContactShadow();
  }

  setDofEnabled(enabled: boolean): void {
    this.dofEnabled = enabled;
    if (this.bokehPass) {
      this.bokehPass.enabled = enabled;
    }
  }

  setDofFocus(focus: number): void {
    this.currentFocus = focus;
    if (this.bokehPass) {
      this.bokehPass.uniforms['focus'].value = focus;
    }
    // Recreate room to extend to the new focus point
    this.createWireframeRoom();
  }

  setDofAperture(aperture: number): void {
    if (this.bokehPass) {
      this.bokehPass.uniforms['aperture'].value = aperture;
    }
  }

  setDofMaxBlur(maxblur: number): void {
    if (this.bokehPass) {
      this.bokehPass.uniforms['maxblur'].value = maxblur;
    }
  }

  private animate = (): void => {
    if (!this.isRunning) return;
    
    const delta = this.clock.getDelta();
    if (this.mixer) {
      this.mixer.update(delta);
    }
    this.secondaryMixers.forEach(mixer => mixer.update(delta));

    this.animationFrameId = requestAnimationFrame(this.animate);

    this.offAxisCamera.updateFromHeadPose(this.currentHeadPose);

    if (this.debugMode && this.debugHelpers.length > 1) {
      const worldPos = this.offAxisCamera.headPoseToWorldPosition(this.currentHeadPose);
      this.debugHelpers[1].position.set(worldPos.x, worldPos.y, worldPos.z);
    }

    if (this.roomObjects.length >= 5) {
      const leftWall = this.roomObjects[1];
      const rightWall = this.roomObjects[2];
      const floor = this.roomObjects[3];
      const ceiling = this.roomObjects[4];

      const baseOpacity = 0.8;
      const minOpacity = 0.2;
      const edgeThreshold = 0.35; // increased from 0.2 to 0.35 so it triggers earlier
      
      const getOpacity = (val: number, isMinEdge: boolean) => {
        if (isMinEdge) {
           return val < edgeThreshold 
             ? minOpacity + (baseOpacity - minOpacity) * (val / edgeThreshold) 
             : baseOpacity;
        } else {
           return val > 1 - edgeThreshold 
             ? minOpacity + (baseOpacity - minOpacity) * ((1 - val) / edgeThreshold) 
             : baseOpacity;
        }
      };

      // X: 0 = left edge, 1 = right edge
      // Y: 0 = top edge (ceiling), 1 = bottom edge (floor)
      const leftMat = leftWall.material as THREE.LineBasicMaterial;
      const rightMat = rightWall.material as THREE.LineBasicMaterial;
      const ceilingMat = ceiling.material as THREE.LineBasicMaterial;
      const floorMat = floor.material as THREE.LineBasicMaterial;

      leftMat.opacity = getOpacity(this.currentHeadPose.x, true);
      rightMat.opacity = getOpacity(this.currentHeadPose.x, false);
      ceilingMat.opacity = getOpacity(this.currentHeadPose.y, true);
      floorMat.opacity = getOpacity(this.currentHeadPose.y, false);
    }

    if (this.particlesEnabled && this.particles) {
      const positions = this.particles.geometry.attributes.position.array as Float32Array;
      const velocities = this.particles.geometry.attributes.velocity.array as Float32Array;
      
      for (let i = 0; i < this.particleCount * 3; i+=3) {
        positions[i] += velocities[i] * this.particleSpeed;
        positions[i+1] += velocities[i+1] * this.particleSpeed;
        positions[i+2] += velocities[i+2] * this.particleSpeed;
        
        if (positions[i] > 1 || positions[i] < -1) velocities[i] *= -1;
        if (positions[i+1] > 1 || positions[i+1] < -1) velocities[i+1] *= -1;
        if (positions[i+2] > 1 || positions[i+2] < -1) velocities[i+2] *= -1;
      }
      this.particles.geometry.attributes.position.needsUpdate = true;
    }

    if (this.composer && this.dofEnabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  start(): void {
    if (!this.isRunning) {
      this.isRunning = true;
      this.animate();
    }
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    this.stop();

    if (this.model) {
      this.model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (child.material instanceof THREE.Material) {
            child.material.dispose();
          }
        }
      });
    }

    this.renderer.dispose();

    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}
