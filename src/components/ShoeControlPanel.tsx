import React, { useState, useEffect, useRef } from 'react';
import { Sliders, Save, Check, Download, Upload, Trash2, FolderOpen, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import NumberSlider from './NumberSlider';

export interface PanelSaveData {
  ambient: number;
  directional: number;
  roomColor: string;
  bgColor: string;
}

export interface ParticleSettings {
  enabled: boolean;
  count: number;
  speed: number;
  size: number;
  color: string;
}

export interface ContactShadowSettings {
  enabled: boolean;
  opacity: number;
  blur: number;
  size: number;
}

export interface SecondaryObject {
  id: string;
  name: string;
  url: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: number;
}

export interface Text3DObject {
  id: string;
  content: string;
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: number;
  depth: number;
  color?: string;
  opacity?: number;
}

interface ShoeControlPanelProps {
  onPositionChange: (x: number, y: number, z: number) => void;
  onScaleChange: (scale: number) => void;
  onRotationChange: (x: number, y: number, z: number) => void;
  initialPosition: { x: number; y: number; z: number };
  initialScale: number;
  initialRotation: { x: number; y: number; z: number };
  onLightingChange: (ambient: number, directional: number) => void;
  onRoomColorChange: (color: string) => void;
  onBgColorChange: (color: string) => void;
  onSave: (data: PanelSaveData) => void;
  onViewModeChange: (mode: 'wireframe' | 'flat') => void;
  onSpotlightChange: (enabled: boolean, intensity: number) => void;
  onParticlesChange: (settings: ParticleSettings) => void;
  onContactShadowChange: (settings: ContactShadowSettings) => void;
  presetNames: string[];
  onSavePreset: (name: string) => void;
  onLoadPreset: (name: string) => void;
  onDeletePreset: (name: string) => void;
  onExportPreset?: (name: string) => void;
  onImportPreset?: (file: File) => void;
  initialAmbient?: number;
  initialDirectional?: number;
  initialRoomColor?: string;
  initialBgColor?: string;
  initialSpotlightEnabled?: boolean;
  initialSpotlightIntensity?: number;
  initialParticlesEnabled?: boolean;
  initialParticleCount?: number;
  initialParticleSpeed?: number;
  initialParticleSize?: number;
  initialParticleColor?: string;
  initialContactShadowEnabled?: boolean;
  initialContactShadowOpacity?: number;
  initialContactShadowBlur?: number;
  initialContactShadowSize?: number;
  secondaryObjects?: SecondaryObject[];
  onAddSecondaryObject?: (input: File | string) => void;
  onUpdateSecondaryObject?: (id: string, updates: Partial<SecondaryObject>) => void;
  onRemoveSecondaryObject?: (id: string) => void;
  onDuplicateSecondaryObject?: (id: string) => void;
  textObjects?: Text3DObject[];
  onAddTextObject?: () => void;
  onUpdateTextObject?: (id: string, updates: Partial<Text3DObject>) => void;
  onRemoveTextObject?: (id: string) => void;
  onDuplicateTextObject?: (id: string) => void;
  onDofChange?: (enabled: boolean, focus: number, aperture: number, maxblur: number) => void;
  initialDofEnabled?: boolean;
  initialDofFocus?: number;
  initialDofAperture?: number;
  initialDofMaxBlur?: number;
}

const ShoeControlPanel: React.FC<ShoeControlPanelProps> = ({
  onPositionChange,
  onScaleChange,
  onRotationChange,
  initialPosition,
  initialScale,
  initialRotation,
  onLightingChange,
  onRoomColorChange,
  onBgColorChange,
  onSave,
  onViewModeChange,
  onSpotlightChange,
  onParticlesChange,
  onContactShadowChange,
  presetNames,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
  onExportPreset,
  onImportPreset,
  initialAmbient = 0.3,
  initialDirectional = 1.2,
  initialRoomColor = '#ff8c00',
  initialBgColor = '#2a2a2a',
  initialSpotlightEnabled = false,
  initialSpotlightIntensity = 1.5,
  initialParticlesEnabled = false,
  initialParticleCount = 250,
  initialParticleSpeed = 0.1,
  initialParticleSize = 0.012,
  initialParticleColor = '#ffffff',
  initialContactShadowEnabled = false,
  initialContactShadowOpacity = 0.75,
  initialContactShadowBlur = 2.5,
  initialContactShadowSize = 1.6,
  secondaryObjects = [],
  onAddSecondaryObject,
  onUpdateSecondaryObject,
  onRemoveSecondaryObject,
  onDuplicateSecondaryObject,
  textObjects = [],
  onAddTextObject,
  onUpdateTextObject,
  onRemoveTextObject,
  onDuplicateTextObject,
  onDofChange = () => {},
  initialDofEnabled = false,
  initialDofFocus = 0.5,
  initialDofAperture = 0.005,
  initialDofMaxBlur = 0.01,
}) => {
  const [position, setPosition] = useState(initialPosition);
  const [scale, setScale] = useState(initialScale);
  const [rotation, setRotation] = useState(initialRotation);
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [ambient, setAmbient] = useState(initialAmbient);
  const [directional, setDirectional] = useState(initialDirectional);
  const [roomColor, setRoomColor] = useState(initialRoomColor);
  const [bgColor, setBgColor] = useState(initialBgColor);
  const [savedFlash, setSavedFlash] = useState(false);
  const [viewMode, setViewMode] = useState<'wireframe' | 'flat'>('wireframe');
  const [spotlightEnabled, setSpotlightEnabled] = useState(initialSpotlightEnabled);
  const [spotlightIntensity, setSpotlightIntensity] = useState(initialSpotlightIntensity);
  const [particlesEnabled, setParticlesEnabled] = useState(initialParticlesEnabled);
  const [particleCount, setParticleCount] = useState(initialParticleCount);
  const [particleSpeed, setParticleSpeed] = useState(initialParticleSpeed);
  const [particleSize, setParticleSize] = useState(initialParticleSize);
  const [particleColor, setParticleColor] = useState(initialParticleColor);
  const [csEnabled, setCsEnabled] = useState(initialContactShadowEnabled);
  const [csOpacity, setCsOpacity] = useState(initialContactShadowOpacity);
  const [csBlur, setCsBlur] = useState(initialContactShadowBlur);
  const [csSize, setCsSize] = useState(initialContactShadowSize);
  const [dofEnabled, setDofEnabled] = useState(initialDofEnabled);
  const [dofFocus, setDofFocus] = useState(initialDofFocus);
  const [dofAperture, setDofAperture] = useState(initialDofAperture);
  const [dofMaxBlur, setDofMaxBlur] = useState(initialDofMaxBlur);

  const [showPresetModal, setShowPresetModal] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [selectedPreset, setSelectedPreset] = useState('');
  const [secondaryUrlInput, setSecondaryUrlInput] = useState('');
  const [collapsedObjects, setCollapsedObjects] = useState<Record<string, boolean>>({});
  
  const secondaryFileInputRef = useRef<HTMLInputElement>(null);

  const handleViewModeChange = (mode: 'wireframe' | 'flat') => {
    setViewMode(mode);
    onViewModeChange(mode);
  };

  useEffect(() => {
    setPosition(initialPosition);
    setScale(initialScale);
    setRotation(initialRotation);
  }, [initialPosition, initialScale, initialRotation]);

  useEffect(() => { setAmbient(initialAmbient); }, [initialAmbient]);
  useEffect(() => { setDirectional(initialDirectional); }, [initialDirectional]);
  useEffect(() => { setRoomColor(initialRoomColor); }, [initialRoomColor]);
  useEffect(() => { setBgColor(initialBgColor); }, [initialBgColor]);
  useEffect(() => { setParticlesEnabled(initialParticlesEnabled); }, [initialParticlesEnabled]);
  useEffect(() => { setParticleCount(initialParticleCount); }, [initialParticleCount]);
  useEffect(() => { setParticleSpeed(initialParticleSpeed); }, [initialParticleSpeed]);
  useEffect(() => { setParticleSize(initialParticleSize); }, [initialParticleSize]);
  useEffect(() => { setParticleColor(initialParticleColor); }, [initialParticleColor]);
  useEffect(() => { setCsEnabled(initialContactShadowEnabled); }, [initialContactShadowEnabled]);
  useEffect(() => { setCsOpacity(initialContactShadowOpacity); }, [initialContactShadowOpacity]);
  useEffect(() => { setCsBlur(initialContactShadowBlur); }, [initialContactShadowBlur]);
  useEffect(() => { setCsSize(initialContactShadowSize); }, [initialContactShadowSize]);

  const handlePositionChange = (axis: 'x' | 'y' | 'z', value: number) => {
    const newPosition = { ...position, [axis]: value };
    setPosition(newPosition);
    onPositionChange(newPosition.x, newPosition.y, newPosition.z);
  };

  const handleScaleChange = (value: number) => {
    setScale(value);
    onScaleChange(value);
  };

  const handleRotationChange = (axis: 'x' | 'y' | 'z', value: number) => {
    const newRotation = { ...rotation, [axis]: value };
    setRotation(newRotation);
    onRotationChange(newRotation.x, newRotation.y, newRotation.z);
  };

  const handleAmbientChange = (value: number) => {
    setAmbient(value);
    onLightingChange(value, directional);
  };

  const handleDirectionalChange = (value: number) => {
    setDirectional(value);
    onLightingChange(ambient, value);
  };

  const handleRoomColorChange = (value: string) => {
    setRoomColor(value);
    onRoomColorChange(value);
  };

  const handleBgColorChange = (value: string) => {
    setBgColor(value);
    onBgColorChange(value);
  };

  const handleSpotlightToggle = () => {
    const next = !spotlightEnabled;
    setSpotlightEnabled(next);
    onSpotlightChange(next, spotlightIntensity);
  };

  const handleSpotlightIntensity = (value: number) => {
    setSpotlightIntensity(value);
    onSpotlightChange(spotlightEnabled, value);
  };

  const emitParticles = (next: Partial<ParticleSettings>) => {
    const settings: ParticleSettings = {
      enabled: particlesEnabled,
      count: particleCount,
      speed: particleSpeed,
      size: particleSize,
      color: particleColor,
      ...next,
    };
    if (next.enabled !== undefined) setParticlesEnabled(next.enabled);
    if (next.count   !== undefined) setParticleCount(next.count);
    if (next.speed   !== undefined) setParticleSpeed(next.speed);
    if (next.size    !== undefined) setParticleSize(next.size);
    if (next.color   !== undefined) setParticleColor(next.color);
    onParticlesChange(settings);
  };

  const emitContactShadow = (next: Partial<ContactShadowSettings>) => {
    const settings: ContactShadowSettings = {
      enabled: csEnabled,
      opacity: csOpacity,
      blur: csBlur,
      size: csSize,
      ...next,
    };
    if (next.enabled !== undefined) setCsEnabled(next.enabled);
    if (next.opacity !== undefined) setCsOpacity(next.opacity);
    if (next.blur    !== undefined) setCsBlur(next.blur);
    if (next.size    !== undefined) setCsSize(next.size);
    onContactShadowChange(settings);
  };



  const handleSecondaryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onAddSecondaryObject) {
      onAddSecondaryObject(file);
    }
    e.target.value = '';
  };

  const handleSecondaryAdd = () => {
    if (secondaryUrlInput.trim() && onAddSecondaryObject) {
      onAddSecondaryObject(secondaryUrlInput.trim());
      setSecondaryUrlInput('');
    }
  };

  const handleSave = () => {
    onSave({ ambient, directional, roomColor, bgColor });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 2000);
  };

  return (
    <div className={`absolute top-4 left-4 z-20 ${isCollapsed ? '' : 'w-80'}`}>
      {isCollapsed ? (
        <button
          onClick={() => setIsCollapsed(false)}
          className="p-1.5 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded transition-colors backdrop-blur-sm"
          aria-label="Open shoe controls"
          title="Shoe controls"
        >
          <Sliders size={14} />
        </button>
      ) : (
        <div className="bg-black bg-opacity-70 backdrop-blur-sm text-white rounded-lg shadow-lg max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <span className="text-xs font-semibold text-gray-300 uppercase tracking-wide">Controls</span>
            <button
              onClick={() => setIsCollapsed(true)}
              className="p-1.5 hover:bg-white hover:bg-opacity-10 rounded transition-colors"
              aria-label="Close controls"
            >
              <Sliders size={14} />
            </button>
          </div>

          <div className="space-y-3 px-4 pb-4">
            <div className="flex rounded overflow-hidden border border-gray-600">
              <button
                onClick={() => handleViewModeChange('wireframe')}
                className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'wireframe'
                    ? 'bg-white text-black'
                    : 'bg-transparent text-gray-400 hover:text-white'
                }`}
              >
                Wireframe
              </button>
              <button
                onClick={() => handleViewModeChange('flat')}
                className={`flex-1 py-1.5 text-xs font-medium transition-colors ${
                  viewMode === 'flat'
                    ? 'bg-white text-black'
                    : 'bg-transparent text-gray-400 hover:text-white'
                }`}
              >
                Flat
              </button>
            </div>

            <div className="space-y-2">
              <NumberSlider label="Position X" value={position.x} min={-1} max={1} step={0.005} decimals={3}
                onChange={(v) => handlePositionChange('x', v)} />
              <NumberSlider label="Position Y" value={position.y} min={-1} max={1} step={0.005} decimals={3}
                onChange={(v) => handlePositionChange('y', v)} />
              <NumberSlider label="Position Z" value={position.z} min={-2} max={1} step={0.005} decimals={3}
                onChange={(v) => handlePositionChange('z', v)} />
            </div>

            <div className="pt-2 border-t border-gray-600">
              <NumberSlider label="Scale" value={scale} min={0.01} max={0.9} step={0.001} decimals={3}
                onChange={handleScaleChange} />
            </div>

            <div className="pt-2 border-t border-gray-600 space-y-2">
              <NumberSlider label="Rotation X" value={rotation.x * 180 / Math.PI} min={-180} max={180} step={0.5} decimals={1} suffix="°"
                onChange={(deg) => handleRotationChange('x', deg * Math.PI / 180)} />
              <NumberSlider label="Rotation Y" value={rotation.y * 180 / Math.PI} min={-180} max={180} step={0.5} decimals={1} suffix="°"
                onChange={(deg) => handleRotationChange('y', deg * Math.PI / 180)} />
              <NumberSlider label="Rotation Z" value={rotation.z * 180 / Math.PI} min={-180} max={180} step={0.5} decimals={1} suffix="°"
                onChange={(deg) => handleRotationChange('z', deg * Math.PI / 180)} />
            </div>

            <div className="pt-2 border-t border-gray-600 space-y-2">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Lighting</p>
              <NumberSlider label="Ambient" value={ambient} min={0} max={2} step={0.01} decimals={2} accent="accent-yellow-400"
                onChange={handleAmbientChange} />
              <NumberSlider label="Directional" value={directional} min={0} max={3} step={0.01} decimals={2} accent="accent-yellow-400"
                onChange={handleDirectionalChange} />
            </div>

            <div className="pt-2 border-t border-gray-600">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Colors</p>
              {viewMode === 'flat' ? (
                <>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs">Walls</label>
                    <input type="color" value={roomColor}
                      onChange={(e) => handleRoomColorChange(e.target.value)}
                      className="h-6 w-10 cursor-pointer rounded border-0 bg-transparent" />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs">Background</label>
                    <input type="color" value={bgColor}
                      onChange={(e) => handleBgColorChange(e.target.value)}
                      className="h-6 w-10 cursor-pointer rounded border-0 bg-transparent" />
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between">
                  <label className="text-xs">Grid</label>
                  <input type="color" value={roomColor}
                    onChange={(e) => handleRoomColorChange(e.target.value)}
                    className="h-6 w-10 cursor-pointer rounded border-0 bg-transparent" />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-600">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Spotlight</p>
                <button
                  onClick={handleSpotlightToggle}
                  className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                    spotlightEnabled ? 'bg-yellow-500 text-black' : 'bg-gray-700 text-gray-400'
                  }`}
                >
                  {spotlightEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {spotlightEnabled && (
                <NumberSlider label="Intensity" value={spotlightIntensity} min={0.1} max={5} step={0.05} decimals={2} accent="accent-yellow-400"
                  onChange={handleSpotlightIntensity} />
              )}
            </div>

            <div className="pt-2 border-t border-gray-600">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Contact Shadow</p>
                <button
                  onClick={() => emitContactShadow({ enabled: !csEnabled })}
                  className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                    csEnabled ? 'bg-white text-black' : 'bg-gray-700 text-gray-400'
                  }`}
                >
                  {csEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {csEnabled && (
                <div className="space-y-2">
                  <NumberSlider label="Opacity" value={csOpacity} min={0} max={1} step={0.01} decimals={2}
                    onChange={(v) => emitContactShadow({ opacity: v })} />
                  <NumberSlider label="Blur" value={csBlur} min={0} max={10} step={0.1} decimals={1}
                    onChange={(v) => emitContactShadow({ blur: v })} />
                  <NumberSlider label="Size" value={csSize} min={0.5} max={4} step={0.05} decimals={2}
                    onChange={(v) => emitContactShadow({ size: v })} />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-600">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Particles</p>
                <button
                  onClick={() => emitParticles({ enabled: !particlesEnabled })}
                  className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                    particlesEnabled ? 'bg-cyan-500 text-black' : 'bg-gray-700 text-gray-400'
                  }`}
                >
                  {particlesEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {particlesEnabled && (
                <div className="space-y-2">
                  <NumberSlider label="Count" value={particleCount} min={0} max={2000} step={1} decimals={0} accent="accent-cyan-400"
                    onChange={(v) => emitParticles({ count: Math.round(v) })} />
                  <NumberSlider label="Speed" value={particleSpeed} min={0} max={1} step={0.01} decimals={2} accent="accent-cyan-400"
                    onChange={(v) => emitParticles({ speed: v })} />
                  <NumberSlider label="Size" value={particleSize} min={0.002} max={0.05} step={0.001} decimals={3} accent="accent-cyan-400"
                    onChange={(v) => emitParticles({ size: v })} />
                  <div className="flex items-center justify-between">
                    <label className="text-xs text-gray-300">Color</label>
                    <input type="color" value={particleColor}
                      onChange={(e) => emitParticles({ color: e.target.value })}
                      className="h-6 w-10 cursor-pointer rounded border-0 bg-transparent" />
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-600">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Depth of Field</p>
                <button
                  onClick={() => {
                    const next = !dofEnabled;
                    setDofEnabled(next);
                    onDofChange(next, dofFocus, dofAperture, dofMaxBlur);
                  }}
                  className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                    dofEnabled ? 'bg-violet-500 text-white' : 'bg-gray-700 text-gray-400'
                  }`}
                >
                  {dofEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              {dofEnabled && (
                <div className="space-y-2">
                  <NumberSlider label="Focus" value={dofFocus} min={0} max={3} step={0.01} decimals={2} accent="accent-violet-400"
                    onChange={(v) => { setDofFocus(v); onDofChange(dofEnabled, v, dofAperture, dofMaxBlur); }} />
                  <NumberSlider label="Aperture" value={dofAperture} min={0} max={0.1} step={0.0005} decimals={4} accent="accent-violet-400"
                    onChange={(v) => { setDofAperture(v); onDofChange(dofEnabled, dofFocus, v, dofMaxBlur); }} />
                  <NumberSlider label="Max Blur" value={dofMaxBlur} min={0} max={0.05} step={0.0005} decimals={4} accent="accent-violet-400"
                    onChange={(v) => { setDofMaxBlur(v); onDofChange(dofEnabled, dofFocus, dofAperture, v); }} />
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-600 space-y-4">
              <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                  <h3 className="font-semibold text-gray-300 border-b border-gray-700 pb-2 flex-1 text-xs uppercase tracking-wide">3D Objects</h3>
                  <button
                    onClick={() => secondaryFileInputRef.current?.click()}
                    className="ml-2 bg-blue-600 hover:bg-blue-700 text-white rounded p-1"
                    title="Upload Secondary Object File"
                  >
                    <Upload size={14} />
                  </button>
                  <input
                    type="file"
                    accept=".glb,.js"
                    ref={secondaryFileInputRef}
                    className="hidden"
                    onChange={handleSecondaryUpload}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={secondaryUrlInput}
                    onChange={(e) => setSecondaryUrlInput(e.target.value)}
                    placeholder="Or paste URL (e.g. /model.glb)"
                    className="flex-1 bg-gray-700 text-white text-xs rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    onClick={handleSecondaryAdd}
                    className="bg-blue-600 hover:bg-blue-700 text-white rounded px-3 py-1 text-xs font-medium"
                    title="Add Secondary Object from URL"
                  >
                    Add
                  </button>
                </div>
              </div>
              
              {secondaryObjects.length === 0 ? (
                <p className="text-xs text-gray-500 italic">No 3D objects.</p>
              ) : (
                <div className="space-y-4">
                  {secondaryObjects.map(obj => (
                    <div key={obj.id} className="p-3 bg-gray-800 rounded relative">
                      <div className="flex justify-between items-center">
                        <button
                          onClick={() => setCollapsedObjects(prev => ({ ...prev, [obj.id]: !prev[obj.id] }))}
                          className="flex items-center gap-1 text-xs font-medium truncate text-gray-200 hover:text-white transition-colors"
                          title={obj.name}
                        >
                          {collapsedObjects[obj.id] ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                          <span className="truncate max-w-[120px]">{obj.name}</span>
                        </button>
                        <div className="flex gap-1">
                          <button onClick={() => onDuplicateSecondaryObject?.(obj.id)} className="text-blue-400 hover:text-blue-300 text-[10px] bg-blue-400/10 px-1.5 py-0.5 rounded flex items-center gap-1" title="Duplicate"><Copy size={10} /></button>
                          <button onClick={() => onRemoveSecondaryObject?.(obj.id)} className="text-red-400 hover:text-red-300 text-[10px] bg-red-400/10 px-1.5 py-0.5 rounded">Remove</button>
                        </div>
                      </div>
                      {!collapsedObjects[obj.id] && (
                      <div className="space-y-1 mt-2">
                        <NumberSlider label="Pos X" value={obj.position.x} min={-2} max={2} step={0.01} onChange={(v) => onUpdateSecondaryObject(obj.id, { position: { ...obj.position, x: v } })} />
                        <NumberSlider label="Pos Y" value={obj.position.y} min={-2} max={2} step={0.01} onChange={(v) => onUpdateSecondaryObject(obj.id, { position: { ...obj.position, y: v } })} />
                        <NumberSlider label="Pos Z" value={obj.position.z} min={-2} max={2} step={0.01} onChange={(v) => onUpdateSecondaryObject(obj.id, { position: { ...obj.position, z: v } })} />
                        <NumberSlider label="Rot X" value={obj.rotation.x * 180 / Math.PI} min={-180} max={180} step={0.5} suffix="°" onChange={(deg) => onUpdateSecondaryObject(obj.id, { rotation: { ...obj.rotation, x: deg * Math.PI / 180 } })} />
                        <NumberSlider label="Rot Y" value={obj.rotation.y * 180 / Math.PI} min={-180} max={180} step={0.5} suffix="°" onChange={(deg) => onUpdateSecondaryObject(obj.id, { rotation: { ...obj.rotation, y: deg * Math.PI / 180 } })} />
                        <NumberSlider label="Rot Z" value={obj.rotation.z * 180 / Math.PI} min={-180} max={180} step={0.5} suffix="°" onChange={(deg) => onUpdateSecondaryObject(obj.id, { rotation: { ...obj.rotation, z: deg * Math.PI / 180 } })} />
                        <NumberSlider label="Scale" value={obj.scale} min={0.01} max={0.5} step={0.005} onChange={(v) => onUpdateSecondaryObject(obj.id, { scale: v })} />
                      </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="pt-2 border-t border-gray-600 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-semibold text-gray-300 border-b border-gray-700 pb-2 flex-1 text-xs uppercase tracking-wide">3D Text</h3>
                <button
                  onClick={onAddTextObject}
                  className="ml-2 bg-purple-600 hover:bg-purple-700 text-white rounded p-1 text-[10px] font-medium px-2"
                >
                  Add Text
                </button>
              </div>
              
              {textObjects.length === 0 ? (
                <p className="text-xs text-gray-500 italic">No 3D text objects.</p>
              ) : (
                <div className="space-y-4">
                  {textObjects.map(obj => (
                    <div key={obj.id} className="p-3 bg-gray-800 rounded relative">
                      <div className="flex justify-between items-center mb-2">
                        <input
                          type="text"
                          value={obj.content}
                          onChange={(e) => onUpdateTextObject?.(obj.id, { content: e.target.value })}
                          className="bg-gray-700 text-white text-xs rounded px-1.5 py-0.5 w-32 focus:outline-none focus:ring-1 focus:ring-purple-500"
                          placeholder="Text..."
                        />
                        <div className="flex gap-1">
                          <button onClick={() => onDuplicateTextObject?.(obj.id)} className="text-blue-400 hover:text-blue-300 text-[10px] bg-blue-400/10 px-1.5 py-0.5 rounded flex items-center gap-1" title="Duplicate"><Copy size={10} /></button>
                          <button onClick={() => onRemoveTextObject?.(obj.id)} className="text-red-400 hover:text-red-300 text-[10px] bg-red-400/10 px-1.5 py-0.5 rounded">Remove</button>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <NumberSlider label="Pos X" value={obj.position.x} min={-2} max={2} step={0.01} onChange={(v) => onUpdateTextObject?.(obj.id, { position: { ...obj.position, x: v } })} />
                        <NumberSlider label="Pos Y" value={obj.position.y} min={-2} max={2} step={0.01} onChange={(v) => onUpdateTextObject?.(obj.id, { position: { ...obj.position, y: v } })} />
                        <NumberSlider label="Pos Z" value={obj.position.z} min={-2} max={2} step={0.01} onChange={(v) => onUpdateTextObject?.(obj.id, { position: { ...obj.position, z: v } })} />
                        <NumberSlider label="Rot X" value={obj.rotation.x * 180 / Math.PI} min={-180} max={180} step={0.5} suffix="°" onChange={(deg) => onUpdateTextObject?.(obj.id, { rotation: { ...obj.rotation, x: deg * Math.PI / 180 } })} />
                        <NumberSlider label="Rot Y" value={obj.rotation.y * 180 / Math.PI} min={-180} max={180} step={0.5} suffix="°" onChange={(deg) => onUpdateTextObject?.(obj.id, { rotation: { ...obj.rotation, y: deg * Math.PI / 180 } })} />
                        <NumberSlider label="Rot Z" value={obj.rotation.z * 180 / Math.PI} min={-180} max={180} step={0.5} suffix="°" onChange={(deg) => onUpdateTextObject?.(obj.id, { rotation: { ...obj.rotation, z: deg * Math.PI / 180 } })} />
                        <NumberSlider label="Scale" value={obj.scale} min={0.01} max={0.5} step={0.005} onChange={(v) => onUpdateTextObject?.(obj.id, { scale: v })} />
                        <NumberSlider label="Depth" value={obj.depth} min={0.01} max={5} step={0.01} onChange={(v) => onUpdateTextObject?.(obj.id, { depth: v })} />
                        <div className="flex justify-between items-center px-1 py-1">
                          <label className="text-[10px] text-gray-400 font-medium">Color</label>
                          <input 
                            type="color" 
                            value={obj.color ?? '#ffffff'} 
                            onChange={(e) => onUpdateTextObject?.(obj.id, { color: e.target.value })}
                            className="w-16 h-6 rounded bg-gray-800 cursor-pointer border border-gray-600"
                          />
                        </div>
                        <NumberSlider label="Opacity" value={obj.opacity ?? 1} min={0} max={1} step={0.05} onChange={(v) => onUpdateTextObject?.(obj.id, { opacity: v })} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-gray-600 space-y-2">
              <h3 className="font-semibold text-gray-300 border-b border-gray-700 pb-2 text-xs uppercase tracking-wide">Presets</h3>
              <div className="flex gap-2">
                <select
                  value={selectedPreset}
                  onChange={(e) => setSelectedPreset(e.target.value)}
                  className="flex-1 bg-gray-700 text-white text-xs rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Select preset...</option>
                  {presetNames.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
                <button
                  onClick={() => selectedPreset && onLoadPreset(selectedPreset)}
                  disabled={!selectedPreset}
                  className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded px-3 py-1.5 text-xs font-medium flex items-center justify-center gap-1"
                >
                  <FolderOpen size={12} /> Load
                </button>
              </div>

              {showPresetModal ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="Preset name"
                    className="flex-1 bg-gray-700 text-white text-xs rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && presetNameInput.trim()) {
                        onSavePreset(presetNameInput.trim());
                        setPresetNameInput('');
                        setShowPresetModal(false);
                      } else if (e.key === 'Escape') {
                        setShowPresetModal(false);
                      }
                    }}
                  />
                  <button
                    onClick={() => {
                      if (presetNameInput.trim()) {
                        onSavePreset(presetNameInput.trim());
                        setPresetNameInput('');
                        setShowPresetModal(false);
                      }
                    }}
                    disabled={!presetNameInput.trim()}
                    className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded px-3 py-1.5 text-xs font-medium"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setShowPresetModal(false)}
                    className="bg-gray-600 hover:bg-gray-500 text-white rounded px-2 py-1.5 text-xs font-medium"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowPresetModal(true)}
                    className="flex-1 bg-white bg-opacity-10 hover:bg-opacity-20 text-white rounded px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Save size={12} /> Save As
                  </button>
                  {selectedPreset && (
                    <button
                      onClick={() => {
                        onDeletePreset(selectedPreset);
                        setSelectedPreset('');
                      }}
                      className="bg-red-900/50 hover:bg-red-800 text-red-200 rounded px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  )}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => selectedPreset && onExportPreset?.(selectedPreset)}
                  disabled={!selectedPreset}
                  className="flex-1 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded py-1.5 text-xs font-medium flex items-center justify-center gap-1"
                  title="Export this preset to a file"
                >
                  <Download size={12} /> Export
                </button>
                <label className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded py-1.5 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer">
                  <Upload size={12} /> Import
                  <input
                    type="file"
                    accept=".sneakerpreset"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file && onImportPreset) onImportPreset(file);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleSave}
                  className={`w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded text-xs font-medium transition-all duration-200 ${
                    savedFlash
                      ? 'bg-green-600 text-white'
                      : 'bg-white bg-opacity-10 hover:bg-opacity-20 text-white'
                  }`}
                >
                  {savedFlash ? (
                    <><Check size={12} /> Saved</>
                  ) : (
                    <><Save size={12} /> Save Settings</>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShoeControlPanel;
