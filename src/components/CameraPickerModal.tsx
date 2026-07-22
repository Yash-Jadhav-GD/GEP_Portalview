import React, { useState, useEffect, useRef } from 'react';
import { Video, ChevronDown, Check } from 'lucide-react';

interface CameraDevice {
  deviceId: string;
  label: string;
}

interface CameraPickerModalProps {
  /** deviceId previously saved to localStorage, or undefined on first launch */
  initialDeviceId?: string;
  onSelect: (deviceId: string, label: string) => void;
}

const CameraPickerModal: React.FC<CameraPickerModalProps> = ({ initialDeviceId, onSelect }) => {
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialDeviceId ?? '');
  const [permissionState, setPermissionState] = useState<'requesting' | 'granted' | 'denied'>('requesting');
  const previewRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // 1. Request permission (needed to get device labels), then enumerate cameras
  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        // A brief getUserMedia call unlocks full device labels in enumerateDevices
        const permStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        permStream.getTracks().forEach(t => t.stop());

        if (!active) return;

        const all = await navigator.mediaDevices.enumerateDevices();
        const videoDevices: CameraDevice[] = all
          .filter(d => d.kind === 'videoinput')
          .map((d, i) => ({
            deviceId: d.deviceId,
            label: d.label || `Camera ${i + 1}`,
          }));

        if (!active) return;
        setDevices(videoDevices);
        setPermissionState('granted');

        // Pre-select saved camera if still present, otherwise default to first
        const preselect =
          videoDevices.find(d => d.deviceId === initialDeviceId)?.deviceId ??
          videoDevices[0]?.deviceId ??
          '';
        setSelectedId(preselect);
      } catch {
        if (active) setPermissionState('denied');
      }
    };

    init();
    return () => { active = false; };
  }, [initialDeviceId]);

  // 2. Show a live preview of the currently selected camera
  useEffect(() => {
    if (!selectedId || permissionState !== 'granted') return;

    let active = true;

    const startPreview = async () => {
      // Tear down previous preview stream first
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: selectedId }, width: 320, height: 240 },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        streamRef.current = stream;
        if (previewRef.current) {
          previewRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error('Camera preview error:', err);
      }
    };

    startPreview();

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
        streamRef.current = null;
      }
    };
  }, [selectedId, permissionState]);

  const handleConfirm = () => {
    if (!selectedId) return;
    // Release the preview stream before handing control to FaceMeshView
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    const label = devices.find(d => d.deviceId === selectedId)?.label ?? 'Camera';
    onSelect(selectedId, label);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-85 backdrop-blur-sm">
      <div className="bg-gray-900 text-white rounded-2xl shadow-2xl w-80 overflow-hidden border border-gray-700">

        {/* Header */}
        <div className="px-6 pt-6 pb-4 text-center border-b border-gray-800">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white bg-opacity-10 mb-3">
            <Video size={22} />
          </div>
          <h2 className="text-base font-semibold">Select Camera</h2>
          <p className="text-xs text-gray-400 mt-1">
            Choose which camera to use for head tracking
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">

          {/* Requesting permission */}
          {permissionState === 'requesting' && (
            <div className="flex flex-col items-center py-6 gap-3 text-sm text-gray-400">
              <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Requesting camera access…
            </div>
          )}

          {/* Permission denied */}
          {permissionState === 'denied' && (
            <div className="text-center py-4 space-y-2">
              <p className="text-sm text-red-400 font-medium">Camera access denied</p>
              <p className="text-xs text-gray-400">
                Allow camera access in your browser settings and reload the page.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="mt-2 w-full py-2 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-medium transition-colors"
              >
                Reload page
              </button>
            </div>
          )}

          {/* Camera available */}
          {permissionState === 'granted' && (
            <>
              {/* Live preview */}
              <div className="relative w-full rounded-xl overflow-hidden bg-black" style={{ aspectRatio: '4/3' }}>
                <video
                  ref={previewRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                  style={{ transform: 'scaleX(-1)' }}
                />
                {devices.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-500">
                    No cameras found
                  </div>
                )}
              </div>

              {/* Camera dropdown (only shown when more than one camera) */}
              {devices.length > 1 && (
                <div className="relative">
                  <select
                    value={selectedId}
                    onChange={e => setSelectedId(e.target.value)}
                    className="w-full appearance-none bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-xs pr-8 focus:outline-none focus:border-gray-400 text-white"
                  >
                    {devices.map(d => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400"
                  />
                </div>
              )}

              {/* Single camera — just show its name */}
              {devices.length === 1 && (
                <p className="text-xs text-gray-400 text-center truncate">{devices[0].label}</p>
              )}

              {/* Confirm button */}
              <button
                onClick={handleConfirm}
                disabled={!selectedId || devices.length === 0}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white text-black text-sm font-semibold hover:bg-gray-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Check size={15} />
                Start Tracking
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CameraPickerModal;
