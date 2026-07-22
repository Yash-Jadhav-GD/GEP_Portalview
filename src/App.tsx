import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Maximize, Minimize, Settings, Bug, Eye, EyeOff, Video } from 'lucide-react';
import JSZip from 'jszip';
import FaceMeshView from './components/FaceMeshView';
import ThreeView, { ThreeViewHandle } from './components/ThreeView';
import CalibrationWizard from './components/CalibrationWizard';
import CameraPickerModal from './components/CameraPickerModal';
import ShoeControlPanel, { PanelSaveData, ParticleSettings, ContactShadowSettings, SecondaryObject, Text3DObject } from './components/ShoeControlPanel';
import { HeadPose, HeadPoseTracker } from './utils/headPose';
import { calibrationManager, CalibrationData } from './utils/calibration';

const SAVE_KEY = 'offaxis_scene_v1';
const CAMERA_KEY = 'offaxis_camera_v1';
const PRESETS_KEY = 'offaxis_presets_v1';

interface SceneSave {
  position: { x: number; y: number; z: number };
  scale: number;
  rotation: { x: number; y: number; z: number };
  ambient: number;
  directional: number;
  roomColor: string;
  bgColor: string;
  particles?: ParticleSettings;
  contactShadow?: ContactShadowSettings;
  secondaryObjects?: SecondaryObject[];
  textObjects?: Text3DObject[];
  primaryModelUrl?: string;
}

function loadSaved(): SceneSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function App() {
  const [saved] = useState<SceneSave | null>(loadSaved);

  // Camera selection — persisted across sessions
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(
    () => localStorage.getItem(CAMERA_KEY)
  );
  const [showCameraPicker, setShowCameraPicker] = useState<boolean>(
    () => !localStorage.getItem(CAMERA_KEY)
  );

  const [isCdnAvailable, setIsCdnAvailable] = useState(true);
  const [isCheckingCdn, setIsCheckingCdn] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [calibration, setCalibration] = useState<CalibrationData>(calibrationManager.getCalibration());
  const [debugMode, setDebugMode] = useState(false);
  const [hideUI, setHideUI] = useState(false);
  const [shoePosition, setShoePosition] = useState(saved?.position ?? { x: 0, y: -0.09, z: -0.03 });
  const [shoeScale, setShoeScale] = useState(saved?.scale ?? 0.071);
  const [shoeRotation, setShoeRotation] = useState(saved?.rotation ?? { x: 0, y: -0.628, z: 0 });
  const [ambient, setAmbient] = useState(saved?.ambient ?? 0.3);
  const [directional, setDirectional] = useState(saved?.directional ?? 1.2);
  const [roomColor, setRoomColor] = useState(saved?.roomColor ?? '#ff8c00');
  const [bgColor, setBgColor] = useState(saved?.bgColor ?? '#2a2a2a');
  const [particlesEnabled, setParticlesEnabled] = useState(saved?.particles?.enabled ?? false);
  const [particleCount, setParticleCount] = useState(saved?.particles?.count ?? 250);
  const [particleSpeed, setParticleSpeed] = useState(saved?.particles?.speed ?? 0.1);
  const [particleSize, setParticleSize] = useState(saved?.particles?.size ?? 0.012);
  const [particleColor, setParticleColor] = useState(saved?.particles?.color ?? '#ffffff');
  const [csEnabled, setCsEnabled] = useState(saved?.contactShadow?.enabled ?? false);
  const [csOpacity, setCsOpacity] = useState(saved?.contactShadow?.opacity ?? 0.75);
  const [csBlur, setCsBlur] = useState(saved?.contactShadow?.blur ?? 2.5);
  const [csSize, setCsSize] = useState(saved?.contactShadow?.size ?? 1.6);
  const [secondaryObjects, setSecondaryObjects] = useState<SecondaryObject[]>(saved?.secondaryObjects ?? []);
  const [textObjects, setTextObjects] = useState<Text3DObject[]>(saved?.textObjects ?? []);
  const [dofEnabled, setDofEnabled] = useState(false);
  const [dofFocus, setDofFocus] = useState(0.5);
  const [dofAperture, setDofAperture] = useState(0.005);
  const [dofMaxBlur, setDofMaxBlur] = useState(0.01);
  const [primaryModelUrl, setPrimaryModelUrl] = useState<string>('');
  const [presetNames, setPresetNames] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(PRESETS_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const headPoseTrackerRef = useRef(new HeadPoseTracker(0.7));
  const threeViewRef = useRef<ThreeViewHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const checkCdnAvailability = async () => {
      setIsCheckingCdn(true);
      try {
        const faceMeshResponse = await fetch(
          'https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/face_mesh.js',
          { method: 'HEAD' }
        );
        const cameraResponse = await fetch(
          'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js',
          { method: 'HEAD' }
        );
        const drawingResponse = await fetch(
          'https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js',
          { method: 'HEAD' }
        );
        setIsCdnAvailable(faceMeshResponse.ok && cameraResponse.ok && drawingResponse.ok);
      } catch (error) {
        console.error('Error checking CDN availability:', error);
        setIsCdnAvailable(false);
      } finally {
        setIsCheckingCdn(false);
      }
    };

    checkCdnAvailability();
    const intervalId = setInterval(checkCdnAvailability, 60000);
    return () => clearInterval(intervalId);
  }, []);



  // Keyboard shortcut: H to toggle UI
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        const tag = (e.target as HTMLElement).tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        setHideUI(v => !v);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Hot path: runs at camera FPS (≈30 Hz).
  // Uses smoothDirect() to skip the 468-object fake-landmark array that was
  // here before, and pushes the result straight to the Three.js scene manager
  // via the imperative handle — zero React re-renders on this path.
  const handleHeadPoseUpdate = useCallback((rawPose: HeadPose | null) => {
    if (rawPose) {
      const smoothed = headPoseTrackerRef.current.smoothDirect(rawPose);
      threeViewRef.current?.updateHeadPose(smoothed);
    }
  }, []);

  const handleCameraSelect = useCallback((deviceId: string) => {
    setSelectedCameraId(deviceId);
    localStorage.setItem(CAMERA_KEY, deviceId);
    setShowCameraPicker(false);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } catch (error) {
        console.error('Error entering fullscreen:', error);
      }
    } else {
      try {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } catch (error) {
        console.error('Error exiting fullscreen:', error);
      }
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (!calibrationManager.isCalibrated()) setShowCalibration(true);
  }, []);

  const handleCalibrationComplete = (newCalibration: CalibrationData) => {
    setCalibration(newCalibration);
    threeViewRef.current?.updateCalibration(newCalibration);
  };

  const toggleDebugMode = () => {
    const next = !debugMode;
    setDebugMode(next);
    threeViewRef.current?.setDebugMode(next);
  };

  const handleSpotlightChange = useCallback((enabled: boolean, intensity: number) => {
    threeViewRef.current?.setSpotlightEnabled(enabled);
    threeViewRef.current?.updateSpotlightIntensity(intensity);
  }, []);

  const applyParticles = useCallback((p: ParticleSettings) => {
    const tv = threeViewRef.current;
    if (!tv) return;
    tv.setParticleCount(p.count);
    tv.setParticleSpeed(p.speed);
    tv.setParticleSize(p.size);
    tv.setParticleColor(parseInt(p.color.replace('#', ''), 16));
    tv.setParticlesEnabled(p.enabled);
  }, []);

  const handleParticlesChange = useCallback((s: ParticleSettings) => {
    setParticlesEnabled(s.enabled);
    setParticleCount(s.count);
    setParticleSpeed(s.speed);
    setParticleSize(s.size);
    setParticleColor(s.color);
    applyParticles(s);
  }, [applyParticles]);

  const applyContactShadow = useCallback((s: ContactShadowSettings) => {
    const tv = threeViewRef.current;
    if (!tv) return;
    tv.setContactShadowOpacity(s.opacity);
    tv.setContactShadowBlur(s.blur);
    tv.setContactShadowSize(s.size);
    tv.setContactShadowEnabled(s.enabled);
  }, []);

  const handleContactShadowChange = useCallback((s: ContactShadowSettings) => {
    setCsEnabled(s.enabled);
    setCsOpacity(s.opacity);
    setCsBlur(s.blur);
    setCsSize(s.size);
    applyContactShadow(s);
  }, [applyContactShadow]);

  const handleShoePositionChange = (x: number, y: number, z: number) => {
    setShoePosition({ x, y, z });
    threeViewRef.current?.updateModelPosition(x, y, z);
  };

  const handleShoeScaleChange = (scale: number) => {
    setShoeScale(scale);
    threeViewRef.current?.updateModelScale(scale);
  };

  const handleShoeRotationChange = (x: number, y: number, z: number) => {
    setShoeRotation({ x, y, z });
    threeViewRef.current?.updateModelRotation(x, y, z);
  };

  const handleLightingChange = useCallback((a: number, d: number) => {
    setAmbient(a);
    setDirectional(d);
    threeViewRef.current?.updateLighting(a, d);
  }, []);

  const handleRoomColorChange = useCallback((color: string) => {
    setRoomColor(color);
    threeViewRef.current?.updateRoomColor(parseInt(color.replace('#', ''), 16));
  }, []);

  const handleBgColorChange = useCallback((color: string) => {
    setBgColor(color);
    threeViewRef.current?.updateBackgroundColor(parseInt(color.replace('#', ''), 16));
  }, []);

  const handleViewModeChange = useCallback((mode: 'wireframe' | 'flat') => {
    threeViewRef.current?.setViewMode(mode);
  }, []);

  // Apply saved or default scene state once the Three.js scene is ready
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!threeViewRef.current) return;
      if (saved) {
        threeViewRef.current.updateModelPosition(saved.position.x, saved.position.y, saved.position.z);
        threeViewRef.current.updateModelScale(saved.scale);
        threeViewRef.current.updateModelRotation(saved.rotation.x, saved.rotation.y, saved.rotation.z);
        threeViewRef.current.updateLighting(saved.ambient, saved.directional);
        threeViewRef.current.updateRoomColor(parseInt(saved.roomColor.replace('#', ''), 16));
        if (saved.bgColor) {
          threeViewRef.current.updateBackgroundColor(parseInt(saved.bgColor.replace('#', ''), 16));
        }
        if (saved.particles) applyParticles(saved.particles);
        if (saved.contactShadow) applyContactShadow(saved.contactShadow);
      } else {
        setShoePosition(threeViewRef.current.getModelPosition());
        setShoeScale(threeViewRef.current.getModelScale());
        setShoeRotation(threeViewRef.current.getModelRotation());
      }
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const buildSceneSave = useCallback((): SceneSave => ({
    position: shoePosition,
    scale: shoeScale,
    rotation: shoeRotation,
    ambient,
    directional,
    roomColor,
    bgColor,
    particles: {
      enabled: particlesEnabled,
      count: particleCount,
      speed: particleSpeed,
      size: particleSize,
      color: particleColor
    },
    contactShadow: {
      enabled: csEnabled,
      opacity: csOpacity,
      blur: csBlur,
      size: csSize
    },
    secondaryObjects,
    textObjects,
    primaryModelUrl
  }), [
    shoePosition, shoeScale, shoeRotation, ambient, directional, roomColor, bgColor,
    particlesEnabled, particleCount, particleSpeed, particleSize, particleColor,
    csEnabled, csOpacity, csBlur, csSize, secondaryObjects, textObjects, primaryModelUrl
  ]);

  const handleSave = useCallback((_data: PanelSaveData) => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(buildSceneSave()));
    } catch (e) {
      // Ignore quota exceeded errors silently in auto-save
    }
  }, [buildSceneSave]);

  const handleSavePreset = useCallback((name: string) => {
    const data = buildSceneSave();
    localStorage.setItem(`offaxis_preset_${name}`, JSON.stringify(data));
    setPresetNames(prev => {
      if (prev.includes(name)) return prev;
      const next = [...prev, name];
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
      return next;
    });
  }, [buildSceneSave]);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement> | string) => {
    let url: string;
    let storedPath: string = '';

    if (typeof e === 'string') {
      // Called from preset loading — e is an absolute file path
      storedPath = e;
      url = e;
      if (url.match(/^[a-zA-Z]:[\\/]/)) {
        url = 'file:///' + url.replace(/\\/g, '/');
      }
    } else {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!file.name.toLowerCase().endsWith('.glb')) {
        setModelError('Only .glb files are supported.');
        return;
      }
      
      // In Electron, File objects have a .path property with the full absolute path.
      // Use this so presets can reload the model from disk later.
      const electronPath = (file as any).path as string | undefined;
      
      if (electronPath) {
        // Running in Electron — use the real filesystem path
        storedPath = electronPath;
        url = 'file:///' + electronPath.replace(/\\/g, '/');
      } else {
        // Running in browser — fall back to blob URL (won't persist across reloads)
        if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
        url = URL.createObjectURL(file);
        blobUrlRef.current = url;
        storedPath = file.name;
      }
    }

    setPrimaryModelUrl(storedPath);

    setIsModelLoading(true);
    setModelError(null);

    threeViewRef.current?.loadModel(
      url,
      () => {
        setIsModelLoading(false);
        setShoePosition({ x: 0, y: 0, z: 0 });
        setShoeScale(0.15);
        setShoeRotation({ x: 0, y: 0, z: 0 });
      },
      (err) => {
        setIsModelLoading(false);
        setModelError(`Failed to load model: ${err.message}`);
        if (blobUrlRef.current === url) {
          URL.revokeObjectURL(url);
          blobUrlRef.current = null;
        }
      }
    );

    if (typeof e !== 'string' && e.target) {
      e.target.value = '';
    }
  }, []);

  const handleLoadPreset = useCallback((name: string) => {
    try {
      const raw = localStorage.getItem(`offaxis_preset_${name}`);
      if (!raw) return;
      const data = JSON.parse(raw) as SceneSave;
      
      setShoePosition(data.position);
      setShoeScale(data.scale);
      setShoeRotation(data.rotation);
      setAmbient(data.ambient);
      setDirectional(data.directional);
      setRoomColor(data.roomColor);
      setBgColor(data.bgColor);
      if (data.particles) {
        setParticlesEnabled(data.particles.enabled);
        setParticleCount(data.particles.count);
        setParticleSpeed(data.particles.speed);
        setParticleSize(data.particles.size);
        setParticleColor(data.particles.color);
      }
      if (data.contactShadow) {
        setCsEnabled(data.contactShadow.enabled);
        setCsOpacity(data.contactShadow.opacity);
        setCsBlur(data.contactShadow.blur);
        setCsSize(data.contactShadow.size);
      }
      
      if (data.secondaryObjects) {
        secondaryObjects.forEach(obj => {
          threeViewRef.current?.removeSecondaryModel(obj.id);
          if (obj.url.startsWith('blob:')) URL.revokeObjectURL(obj.url);
        });
        setSecondaryObjects(data.secondaryObjects);
        data.secondaryObjects.forEach(obj => {
          const type = obj.name.toLowerCase().endsWith('.js') ? 'js' : 'glb';
          threeViewRef.current?.addSecondaryModel(obj.url, obj.id, type, () => {
            threeViewRef.current?.updateSecondaryModel(obj.id, obj.position, obj.rotation, obj.scale);
          });
        });
      }

      if (data.textObjects) {
        textObjects.forEach(obj => {
          threeViewRef.current?.remove3DText(obj.id);
        });
        setTextObjects(data.textObjects);
        data.textObjects.forEach(obj => {
          threeViewRef.current?.add3DText(obj.id, obj.content, () => {
            threeViewRef.current?.update3DText(obj.id, obj.content, obj.position, obj.rotation, obj.scale, obj.depth, obj.color ?? '#ffffff', obj.opacity ?? 1);
          });
        });
      }

      if (data.primaryModelUrl) {
        handleFileUpload(data.primaryModelUrl);
      }

      threeViewRef.current?.updateModelPosition(data.position.x, data.position.y, data.position.z);
      threeViewRef.current?.updateModelScale(data.scale);
      threeViewRef.current?.updateModelRotation(data.rotation.x, data.rotation.y, data.rotation.z);
      threeViewRef.current?.updateLighting(data.ambient, data.directional);
      threeViewRef.current?.updateRoomColor(parseInt(data.roomColor.replace('#', ''), 16));
      threeViewRef.current?.updateBackgroundColor(parseInt(data.bgColor.replace('#', ''), 16));
      if (data.particles) applyParticles(data.particles);
      if (data.contactShadow) applyContactShadow(data.contactShadow);
    } catch (e) {
      console.error('Failed to load preset', e);
    }
  }, [secondaryObjects, textObjects, handleFileUpload, applyParticles, applyContactShadow]);

  const handleDeletePreset = useCallback((name: string) => {
    localStorage.removeItem(`offaxis_preset_${name}`);
    setPresetNames(prev => {
      const next = prev.filter(n => n !== name);
      localStorage.setItem(PRESETS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const handleExportPreset = useCallback(async (name: string) => {
    try {
      const dataStr = localStorage.getItem(`offaxis_preset_${name}`);
      if (!dataStr) return alert('Preset not found');
      
      const settings = JSON.parse(dataStr);
      const zip = new JSZip();
      
      zip.file('preset.json', JSON.stringify(settings, null, 2));
      
      if (settings.secondaryObjects) {
        for (const obj of settings.secondaryObjects) {
          if (obj.url) {
            try {
              const fetchUrl = obj.url.startsWith('blob:') ? obj.url : `file:///${obj.url.replace(/\\/g, '/')}`;
              const response = await fetch(fetchUrl);
              const buffer = await response.arrayBuffer();
              const ext = obj.name.includes('.') ? obj.name.split('.').pop() : 'glb';
              zip.file(`models/${obj.id}.${ext}`, buffer);
            } catch (e) {
              console.error('Failed to bundle model:', obj.url, e);
            }
          }
        }
      }
      
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.sneakerpreset`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export failed', e);
      alert('Export failed.');
    }
  }, []);

  const handleImportPreset = useCallback(async (file: File) => {
    try {
      const zip = new JSZip();
      const contents = await zip.loadAsync(file);
      
      const presetFile = contents.file('preset.json');
      if (!presetFile) throw new Error('Invalid preset file');
      
      const presetStr = await presetFile.async('string');
      const settings = JSON.parse(presetStr);
      
      if (settings.secondaryObjects) {
        for (let i = 0; i < settings.secondaryObjects.length; i++) {
          const obj = settings.secondaryObjects[i];
          const ext = obj.name.includes('.') ? obj.name.split('.').pop() : 'glb';
          const modelFile = contents.file(`models/${obj.id}.${ext}`);
          if (modelFile) {
            const buffer = await modelFile.async('arraybuffer');
            if ((window as any).electronAPI && (window as any).electronAPI.saveModel) {
               const newPath = await (window as any).electronAPI.saveModel(`${obj.id}.${ext}`, buffer);
               settings.secondaryObjects[i].url = newPath;
            } else {
               const blob = await modelFile.async('blob');
               settings.secondaryObjects[i].url = URL.createObjectURL(blob);
            }
          }
        }
      }
      
      const baseName = file.name.replace('.sneakerpreset', '');
      let finalName = baseName;
      let counter = 1;
      
      const namesStr = localStorage.getItem(PRESETS_KEY);
      const currentNames = namesStr ? JSON.parse(namesStr) : [];
      
      while (currentNames.includes(finalName)) {
        finalName = `${baseName} (${counter})`;
        counter++;
      }
      
      currentNames.push(finalName);
      localStorage.setItem(PRESETS_KEY, JSON.stringify(currentNames));
      localStorage.setItem(`offaxis_preset_${finalName}`, JSON.stringify(settings));
      
      setPresetNames(currentNames);
      handleLoadPreset(finalName);
    } catch (e) {
      console.error('Import failed', e);
      alert('Import failed. Invalid file format.');
    }
  }, [handleLoadPreset]);

  const handleAddSecondaryObject = useCallback((input: File | string) => {
    if (typeof input === 'string') {
      let url = input;
      // Convert Windows absolute paths to file:/// URLs
      if (url.match(/^[a-zA-Z]:[\\/]/)) {
        url = 'file:///' + url.replace(/\\/g, '/');
      }

      const type = url.toLowerCase().endsWith('.js') ? 'js' : 'glb';
      const name = url.split('/').pop() || 'object';
      const id = `obj_${Date.now()}`;
      const newObj: SecondaryObject = {
        id,
        name,
        url,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: 0.1
      };
      setSecondaryObjects(prev => [...prev, newObj]);
      threeViewRef.current?.addSecondaryModel(url, id, type, () => {
        threeViewRef.current?.updateSecondaryModel(id, newObj.position, newObj.rotation, newObj.scale);
      });
      return;
    }

    const file = input;
    const type = file.name.toLowerCase().endsWith('.js') ? 'js' : 'glb';
    const name = file.name;

    const reader = new FileReader();
    reader.onload = async (e) => {
      let url = e.target?.result as string;

      if (type === 'js') {
        let text = await file.text();
        // Replace any import of 'three' or "three" with the unpkg CDN link
        text = text.replace(/from\s+['"]three['"]/g, "from 'https://unpkg.com/three@0.182.0/build/three.module.js'");
        const blob = new Blob([text], { type: 'application/javascript' });
        // Create base64 of the modified text
        const modifiedReader = new FileReader();
        modifiedReader.onload = (e2) => {
          url = e2.target?.result as string;
          finishAdd(url);
        };
        modifiedReader.readAsDataURL(blob);
      } else {
        finishAdd(url);
      }
    };
    reader.readAsDataURL(file);

    const finishAdd = (dataUrl: string) => {
      const id = `obj_${Date.now()}`;
      const newObj: SecondaryObject = {
        id,
        name,
        url: dataUrl,
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: 0.1
      };
      
      setSecondaryObjects(prev => [...prev, newObj]);
      
      threeViewRef.current?.addSecondaryModel(dataUrl, id, type, () => {
        threeViewRef.current?.updateSecondaryModel(id, newObj.position, newObj.rotation, newObj.scale);
      });
    };
  }, []);

  const handleUpdateSecondaryObject = useCallback((id: string, updates: Partial<SecondaryObject>) => {
    setSecondaryObjects(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx === -1) return prev;
      
      const newObj = { ...prev[idx], ...updates };
      const next = [...prev];
      next[idx] = newObj;
      
      threeViewRef.current?.updateSecondaryModel(id, newObj.position, newObj.rotation, newObj.scale);
      return next;
    });
  }, []);

  const handleRemoveSecondaryObject = useCallback((id: string) => {
    setSecondaryObjects(prev => {
      const obj = prev.find(o => o.id === id);
      if (obj && obj.url.startsWith('blob:')) {
        URL.revokeObjectURL(obj.url);
      }
      return prev.filter(o => o.id !== id);
    });
    threeViewRef.current?.removeSecondaryModel(id);
  }, []);

  const handleDuplicateSecondaryObject = useCallback((id: string) => {
    let newObj: SecondaryObject | null = null;
    setSecondaryObjects(prev => {
      const objToDuplicate = prev.find(o => o.id === id);
      if (!objToDuplicate) return prev;

      const newId = `obj_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      newObj = {
        ...objToDuplicate,
        id: newId,
        position: { ...objToDuplicate.position, x: objToDuplicate.position.x + 0.1 }
      };
      return [...prev, newObj];
    });

    // Run side-effect outside the setState updater
    setTimeout(() => {
      if (newObj) {
        const type = newObj.name.toLowerCase().endsWith('.js') ? 'js' : 'glb';
        threeViewRef.current?.addSecondaryModel(newObj.url, newObj.id, type, () => {
          threeViewRef.current?.updateSecondaryModel(newObj!.id, newObj!.position, newObj!.rotation, newObj!.scale);
        });
      }
    }, 0);
  }, []);

  const handleAddTextObject = useCallback(() => {
    const id = `text_${Date.now()}`;
    const newObj: Text3DObject = {
      id,
      content: 'Aptos',
      position: { x: 0, y: 0.1, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: 0.1,
      depth: 0.2,
      color: '#ffffff',
      opacity: 1
    };
    
    setTextObjects(prev => [...prev, newObj]);
    
    threeViewRef.current?.add3DText(id, newObj.content, () => {
      threeViewRef.current?.update3DText(id, newObj.content, newObj.position, newObj.rotation, newObj.scale, newObj.depth, newObj.color, newObj.opacity);
    });
  }, []);

  const handleUpdateTextObject = useCallback((id: string, updates: Partial<Text3DObject>) => {
    setTextObjects(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx === -1) return prev;
      
      const newObj = { ...prev[idx], ...updates };
      const next = [...prev];
      next[idx] = newObj;
      
      threeViewRef.current?.update3DText(id, newObj.content, newObj.position, newObj.rotation, newObj.scale, newObj.depth, newObj.color ?? '#ffffff', newObj.opacity ?? 1);
      return next;
    });
  }, []);

  const handleRemoveTextObject = useCallback((id: string) => {
    setTextObjects(prev => prev.filter(o => o.id !== id));
    threeViewRef.current?.remove3DText(id);
  }, []);

  const handleDuplicateTextObject = useCallback((id: string) => {
    let newObj: Text3DObject | null = null;
    setTextObjects(prev => {
      const objToDuplicate = prev.find(o => o.id === id);
      if (!objToDuplicate) return prev;

      const newId = `text_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      newObj = {
        ...objToDuplicate,
        id: newId,
        position: { ...objToDuplicate.position, y: objToDuplicate.position.y + 0.1 }
      };
      return [...prev, newObj];
    });

    // Run side-effect outside the setState updater
    setTimeout(() => {
      if (newObj) {
        threeViewRef.current?.add3DText(newObj.id, newObj.content, () => {
          threeViewRef.current?.update3DText(newObj!.id, newObj!.content, newObj!.position, newObj!.rotation, newObj!.scale, newObj!.depth, newObj!.color, newObj!.opacity);
        });
      }
    }, 0);
  }, []);

  const handleDofChange = useCallback((enabled: boolean, focus: number, aperture: number, maxblur: number) => {
    setDofEnabled(enabled);
    setDofFocus(focus);
    setDofAperture(aperture);
    setDofMaxBlur(maxblur);
    const tv = threeViewRef.current;
    if (!tv) return;
    tv.setDofEnabled(enabled);
    tv.setDofFocus(focus);
    tv.setDofAperture(aperture);
    tv.setDofMaxBlur(maxblur);
  }, []);

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col relative">
      <main className="flex-1 relative">
        {!isCheckingCdn && !isCdnAvailable && !hideUI && (
          <div className="absolute top-4 left-4 right-4 z-30 max-w-2xl mx-auto p-3 bg-yellow-50 text-yellow-800 rounded-md">
            <p className="text-sm">
              We're having trouble connecting to the required resources. Please check your internet connection.
            </p>
          </div>
        )}


        <div className="absolute inset-0">
          <ThreeView ref={threeViewRef} />
        </div>

        {!hideUI && (
          <ShoeControlPanel
            onPositionChange={handleShoePositionChange}
            onScaleChange={handleShoeScaleChange}
            onRotationChange={handleShoeRotationChange}
            initialPosition={shoePosition}
            initialScale={shoeScale}
            initialRotation={shoeRotation}
            onLightingChange={handleLightingChange}
            onRoomColorChange={handleRoomColorChange}
            onBgColorChange={handleBgColorChange}
            onSave={handleSave}
            onViewModeChange={handleViewModeChange}
            onSpotlightChange={handleSpotlightChange}
            onParticlesChange={handleParticlesChange}
            onContactShadowChange={handleContactShadowChange}
            presetNames={presetNames}
            onSavePreset={handleSavePreset}
            onLoadPreset={handleLoadPreset}
            onDeletePreset={handleDeletePreset}
            onExportPreset={handleExportPreset}
            onImportPreset={handleImportPreset}
            initialAmbient={ambient}
            initialDirectional={directional}
            initialRoomColor={roomColor}
            initialBgColor={bgColor}
            initialParticlesEnabled={particlesEnabled}
            initialParticleCount={particleCount}
            initialParticleSpeed={particleSpeed}
            initialParticleSize={particleSize}
            initialParticleColor={particleColor}
            initialContactShadowEnabled={csEnabled}
            initialContactShadowOpacity={csOpacity}
            initialContactShadowBlur={csBlur}
            initialContactShadowSize={csSize}
            secondaryObjects={secondaryObjects}
            onAddSecondaryObject={handleAddSecondaryObject}
            onUpdateSecondaryObject={handleUpdateSecondaryObject}
            onRemoveSecondaryObject={handleRemoveSecondaryObject}
            onDuplicateSecondaryObject={handleDuplicateSecondaryObject}
            textObjects={textObjects}
            onAddTextObject={handleAddTextObject}
            onUpdateTextObject={handleUpdateTextObject}
            onRemoveTextObject={handleRemoveTextObject}
            onDuplicateTextObject={handleDuplicateTextObject}
            onDofChange={handleDofChange}
            initialDofEnabled={dofEnabled}
            initialDofFocus={dofFocus}
            initialDofAperture={dofAperture}
            initialDofMaxBlur={dofMaxBlur}
          />
        )}

        {/* Always mounted so face tracking keeps running; hidden visually when UI is off.
            key=selectedCameraId forces a full remount when the user switches cameras. */}
        {!showCameraPicker && (
          <div className={`absolute bottom-4 right-4 z-10 rounded-lg overflow-hidden shadow-2xl border-2 border-white ${hideUI ? 'invisible' : ''}`}>
            <div className="w-64 h-48">
              <FaceMeshView
                key={selectedCameraId ?? 'default'}
                deviceId={selectedCameraId ?? undefined}
                onHeadPoseUpdate={handleHeadPoseUpdate}
              />
            </div>
          </div>
        )}

        <div className="absolute bottom-4 left-4 z-10 flex flex-col gap-2">
          {!hideUI && (
            <>
              <button
                onClick={toggleFullscreen}
                className="p-1.5 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded transition-colors backdrop-blur-sm"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? <Minimize size={14} /> : <Maximize size={14} />}
              </button>

              <button
                onClick={() => setShowCalibration(true)}
                className="p-1.5 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded transition-colors backdrop-blur-sm"
                aria-label="Calibration settings"
                title="Calibration settings"
              >
                <Settings size={14} />
              </button>

              <button
                onClick={toggleDebugMode}
                className={`p-1.5 ${debugMode ? 'bg-blue-600' : 'bg-black bg-opacity-50'} hover:bg-opacity-70 text-white rounded transition-colors backdrop-blur-sm`}
                aria-label="Toggle debug mode"
                title="Toggle debug mode"
              >
                <Bug size={14} />
              </button>



              <button
                onClick={() => setShowCameraPicker(true)}
                className="p-1.5 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded transition-colors backdrop-blur-sm"
                aria-label="Switch camera"
                title="Switch camera"
              >
                <Video size={14} />
              </button>
            </>
          )}

          <button
            onClick={() => setHideUI(v => !v)}
            className="p-1.5 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded transition-colors backdrop-blur-sm"
            aria-label={hideUI ? 'Show UI' : 'Hide UI'}
            title={hideUI ? 'Show UI (H)' : 'Hide UI (H)'}
          >
            {hideUI ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
        </div>

        {modelError && !hideUI && (
          <div className="absolute bottom-20 left-4 z-10 max-w-xs p-2 bg-red-900 bg-opacity-90 text-red-200 text-xs rounded shadow-lg">
            {modelError}
            <button
              onClick={() => setModelError(null)}
              className="ml-2 text-red-300 hover:text-white font-bold"
              aria-label="Dismiss error"
            >
              x
            </button>
          </div>
        )}
      </main>

      {showCalibration && (
        <CalibrationWizard
          onComplete={handleCalibrationComplete}
          onSkip={() => setShowCalibration(false)}
          onClose={() => setShowCalibration(false)}
        />
      )}

      {showCameraPicker && (
        <CameraPickerModal
          initialDeviceId={selectedCameraId ?? undefined}
          onSelect={handleCameraSelect}
        />
      )}
    </div>
  );
}

export default App;
