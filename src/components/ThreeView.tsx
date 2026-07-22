import React, { useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { ThreeSceneManager } from '../utils/threeScene';
import { HeadPose } from '../utils/headPose';
import { CalibrationData } from '../utils/calibration';

interface ThreeViewProps {
  // headPose is intentionally omitted — use the imperative handle's
  // updateHeadPose() to push pose updates directly to the scene manager
  // without going through React state → re-render → prop → useEffect.
}

export interface ThreeViewHandle {
  updateCalibration: (calibration: CalibrationData) => void;
  setDebugMode: (enabled: boolean) => void;
  updateModelPosition: (x: number, y: number, z: number) => void;
  updateModelScale: (scale: number) => void;
  updateModelRotation: (x: number, y: number, z: number) => void;
  getModelPosition: () => { x: number; y: number; z: number };
  getModelScale: () => number;
  getModelRotation: () => { x: number; y: number; z: number };
  loadModel: (url: string, onLoad?: () => void, onError?: (err: Error) => void) => void;
  updateLighting: (ambient: number, directional: number) => void;
  updateRoomColor: (hexColor: number) => void;
  updateBackgroundColor: (hexColor: number) => void;
  setViewMode: (mode: 'wireframe' | 'flat') => void;
  setSpotlightEnabled: (enabled: boolean) => void;
  updateSpotlightIntensity: (intensity: number) => void;
  setParticlesEnabled: (enabled: boolean) => void;
  setParticleCount: (count: number) => void;
  setParticleSpeed: (speed: number) => void;
  setParticleSize: (size: number) => void;
  setParticleColor: (hexColor: number) => void;
  setContactShadowEnabled: (enabled: boolean) => void;
  setContactShadowOpacity: (opacity: number) => void;
  setContactShadowBlur: (blur: number) => void;
  setContactShadowSize: (size: number) => void;
  /** Push a new head pose directly to the scene manager — no React round-trip. */
  updateHeadPose: (pose: HeadPose) => void;
  
  // Secondary models
  addSecondaryModel: (url: string, id: string, type: 'glb' | 'js', onLoad?: () => void, onError?: (err: Error) => void) => void;
  updateSecondaryModel: (id: string, position: {x: number, y: number, z: number}, rotation: {x: number, y: number, z: number}, scale: number) => void;
  removeSecondaryModel: (id: string) => void;
  
  // 3D Text
  add3DText: (id: string, text: string, onLoad?: () => void, onError?: (err: Error) => void) => void;
  update3DText: (id: string, text: string, position: {x: number, y: number, z: number}, rotation: {x: number, y: number, z: number}, scale: number, depth: number, color?: string, opacity?: number) => void;
  remove3DText: (id: string) => void;
  
  // Depth of Field
  setDofEnabled: (enabled: boolean) => void;
  setDofFocus: (focus: number) => void;
  setDofAperture: (aperture: number) => void;
  setDofMaxBlur: (maxblur: number) => void;
}

const ThreeView = forwardRef<ThreeViewHandle, ThreeViewProps>((_props, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneManagerRef = useRef<ThreeSceneManager | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    sceneManagerRef.current = new ThreeSceneManager({
      container: containerRef.current,
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight
    });

    sceneManagerRef.current.start();

    const handleResize = () => {
      if (containerRef.current && sceneManagerRef.current) {
        sceneManagerRef.current.resize(
          containerRef.current.clientWidth,
          containerRef.current.clientHeight
        );
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (sceneManagerRef.current) {
        sceneManagerRef.current.dispose();
      }
    };
  }, []);

  useImperativeHandle(ref, () => ({
    updateHeadPose: (pose: HeadPose) => {
      sceneManagerRef.current?.updateHeadPose(pose);
    },
    updateCalibration: (calibration: CalibrationData) => {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.updateCalibration(calibration);
      }
    },
    setDebugMode: (enabled: boolean) => {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.setDebugMode(enabled);
      }
    },
    updateModelPosition: (x: number, y: number, z: number) => {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.updateModelPosition(x, y, z);
      }
    },
    updateModelScale: (scale: number) => {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.updateModelScale(scale);
      }
    },
    getModelPosition: () => {
      if (sceneManagerRef.current) {
        return sceneManagerRef.current.getModelPosition();
      }
      return { x: 0, y: -0.09, z: -0.03 };
    },
    getModelScale: () => {
      if (sceneManagerRef.current) {
        return sceneManagerRef.current.getModelScale();
      }
      return 0.071;
    },
    updateModelRotation: (x: number, y: number, z: number) => {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.updateModelRotation(x, y, z);
      }
    },
    getModelRotation: () => {
      if (sceneManagerRef.current) {
        return sceneManagerRef.current.getModelRotation();
      }
      return { x: 0, y: -0.628, z: 0 };
    },
    loadModel: (url: string, onLoad?: () => void, onError?: (err: Error) => void) => {
      if (sceneManagerRef.current) {
        sceneManagerRef.current.loadModelFromUrl(url, onLoad, onError);
      }
    },
    updateLighting: (ambient: number, directional: number) => {
      sceneManagerRef.current?.updateLighting(ambient, directional);
    },
    updateRoomColor: (hexColor: number) => {
      sceneManagerRef.current?.updateRoomColor(hexColor);
    },
    updateBackgroundColor: (hexColor: number) => {
      sceneManagerRef.current?.updateBackgroundColor(hexColor);
    },
    setViewMode: (mode: 'wireframe' | 'flat') => {
      sceneManagerRef.current?.setViewMode(mode);
    },
    setSpotlightEnabled: (enabled: boolean) => {
      sceneManagerRef.current?.setSpotlightEnabled(enabled);
    },
    updateSpotlightIntensity: (intensity: number) => {
      sceneManagerRef.current?.updateSpotlightIntensity(intensity);
    },
    setParticlesEnabled: (enabled: boolean) => {
      sceneManagerRef.current?.setParticlesEnabled(enabled);
    },
    setParticleCount: (count: number) => {
      sceneManagerRef.current?.setParticleCount(count);
    },
    setParticleSpeed: (speed: number) => {
      sceneManagerRef.current?.setParticleSpeed(speed);
    },
    setParticleSize: (size: number) => {
      sceneManagerRef.current?.setParticleSize(size);
    },
    setParticleColor: (hexColor: number) => {
      sceneManagerRef.current?.setParticleColor(hexColor);
    },
    setContactShadowEnabled: (enabled: boolean) => {
      sceneManagerRef.current?.setContactShadowEnabled(enabled);
    },
    setContactShadowOpacity: (opacity: number) => {
      sceneManagerRef.current?.setContactShadowOpacity(opacity);
    },
    setContactShadowBlur: (blur: number) => {
      sceneManagerRef.current?.setContactShadowBlur(blur);
    },
    setContactShadowSize: (size: number) => {
      sceneManagerRef.current?.setContactShadowSize(size);
    },
    addSecondaryModel: (url: string, id: string, type: 'glb' | 'js', onLoad?: () => void, onError?: (err: Error) => void) => {
      sceneManagerRef.current?.addSecondaryModel(url, id, type, onLoad, onError);
    },
    updateSecondaryModel: (id: string, position: {x: number, y: number, z: number}, rotation: {x: number, y: number, z: number}, scale: number) => {
      sceneManagerRef.current?.updateSecondaryModel(id, position, rotation, scale);
    },
    removeSecondaryModel: (id: string) => {
      sceneManagerRef.current?.removeSecondaryModel(id);
    },
    add3DText: (id: string, text: string, onLoad?: () => void, onError?: (err: Error) => void) => {
      sceneManagerRef.current?.add3DText(id, text, onLoad, onError);
    },
    update3DText: (id: string, text: string, position: {x: number, y: number, z: number}, rotation: {x: number, y: number, z: number}, scale: number, depth: number, color?: string, opacity?: number) => {
      sceneManagerRef.current?.update3DText(id, text, position, rotation, scale, depth, color, opacity);
    },
    remove3DText: (id: string) => {
      sceneManagerRef.current?.remove3DText(id);
    },
    setDofEnabled: (enabled: boolean) => {
      sceneManagerRef.current?.setDofEnabled(enabled);
    },
    setDofFocus: (focus: number) => {
      sceneManagerRef.current?.setDofFocus(focus);
    },
    setDofAperture: (aperture: number) => {
      sceneManagerRef.current?.setDofAperture(aperture);
    },
    setDofMaxBlur: (maxblur: number) => {
      sceneManagerRef.current?.setDofMaxBlur(maxblur);
    }
  }));

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-black"
      style={{ touchAction: 'none' }}
    />
  );
});

ThreeView.displayName = 'ThreeView';

export default ThreeView;
