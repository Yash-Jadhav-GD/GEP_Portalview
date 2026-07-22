import React, { useRef, useState, useEffect } from 'react';
import Webcam from 'react-webcam';
import { HeadPose } from '../utils/headPose';

declare global {
  interface Window {
    FaceMesh: any;
    drawConnectors: any;
    drawLandmarks: any;
    Camera: any;
    FACEMESH_TESSELATION: any;
    FACEMESH_RIGHT_EYE: any;
    FACEMESH_LEFT_EYE: any;
    FACEMESH_RIGHT_EYEBROW: any;
    FACEMESH_LEFT_EYEBROW: any;
    FACEMESH_FACE_OVAL: any;
    FACEMESH_LIPS: any;
  }
}

interface FaceMeshViewProps {
  onHeadPoseUpdate?: (headPose: HeadPose | null) => void;
  /** Specific camera deviceId to use. When omitted falls back to facingMode:'user'. */
  deviceId?: string;
}

const FaceMeshView: React.FC<FaceMeshViewProps> = ({ onHeadPoseUpdate, deviceId }) => {
  const webcamRef = useRef<Webcam | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const faceMeshRef = useRef<any>(null);
  // rAF-based frame pump — replaces window.Camera which calls getUserMedia
  // internally and silently overwrites the stream chosen by react-webcam.
  const rafIdRef = useRef<number | null>(null);
  const sendingRef = useRef(false); // prevents overlapping async sends

  const [isLoading, setIsLoading] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [cdnAvailable, setCdnAvailable] = useState(true);

  // Check if MediaPipe is available
  useEffect(() => {
    const checkMediaPipeAvailability = () => {
      // Check if MediaPipe libraries are loaded
      const isAvailable = 
        typeof window.FaceMesh !== 'undefined' && 
        typeof window.Camera !== 'undefined' && 
        typeof window.drawConnectors !== 'undefined';
      
      setCdnAvailable(isAvailable);
      return isAvailable;
    };
    
    // Initial check
    checkMediaPipeAvailability();
    
    // Set up a periodic check
    const intervalId = setInterval(checkMediaPipeAvailability, 1000);
    
    // Wait a bit and retry if not available initially
    const timeoutId = setTimeout(() => {
      if (!checkMediaPipeAvailability()) {
        console.log("MediaPipe not available after timeout, reloading scripts");
        // Reload scripts if not available after delay
        const head = document.getElementsByTagName('head')[0];
        
        ['camera_utils', 'drawing_utils', 'face_mesh'].forEach(lib => {
          const script = document.createElement('script');
          script.src = `https://cdn.jsdelivr.net/npm/@mediapipe/${lib}/${lib}.js`;
          script.crossOrigin = 'anonymous';
          head.appendChild(script);
        });
      }
    }, 3000);
    
    return () => {
      clearInterval(intervalId);
      clearTimeout(timeoutId);
    };
  }, []);

  const handleWebcamLoad = () => {
    console.log("Webcam loaded");
    setCameraReady(true);
    setIsLoading(false);
  };

  const handleWebcamError = (error: string | DOMException) => {
    console.error("Webcam error:", error);
    const errorMessage = error instanceof DOMException
      ? error.message
      : (typeof error === 'string' ? error : 'Error accessing camera');

    setLastError(errorMessage);
    setIsLoading(false);
  };

  const onResults = (results: any) => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(-1, 1);
    ctx.translate(-canvas.width, 0);

    if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
      if (onHeadPoseUpdate) {
        const landmarks = results.multiFaceLandmarks[0];
        if (landmarks && landmarks.length >= 468) {
          const leftEyeInner  = landmarks[133];
          const rightEyeInner = landmarks[362];
          const noseTip       = landmarks[1];

          const faceX = (leftEyeInner.x + rightEyeInner.x + noseTip.x) / 3;
          const faceY = (leftEyeInner.y + rightEyeInner.y + noseTip.y) / 3;

          onHeadPoseUpdate({ x: faceX, y: faceY });
        }
      }

      for (const landmarks of results.multiFaceLandmarks) {
        // FACEMESH_TESSELATION omitted — 778 connector pairs is the costliest
        // canvas draw call and adds no value to the small tracking preview.
        window.drawConnectors(ctx, landmarks, window.FACEMESH_RIGHT_EYE,
          { color: 'rgba(255, 255, 255, 0.8)', lineWidth: 1.5 });

        window.drawConnectors(ctx, landmarks, window.FACEMESH_LEFT_EYE,
          { color: 'rgba(255, 255, 255, 0.8)', lineWidth: 1.5 });

        window.drawConnectors(ctx, landmarks, window.FACEMESH_RIGHT_EYEBROW,
          { color: 'rgba(255, 255, 255, 0.8)', lineWidth: 1.5 });

        window.drawConnectors(ctx, landmarks, window.FACEMESH_LEFT_EYEBROW,
          { color: 'rgba(255, 255, 255, 0.8)', lineWidth: 1.5 });

        window.drawConnectors(ctx, landmarks, window.FACEMESH_FACE_OVAL,
          { color: 'rgba(255, 255, 255, 0.8)', lineWidth: 1.5 });

        window.drawConnectors(ctx, landmarks, window.FACEMESH_LIPS,
          { color: 'rgba(255, 255, 255, 0.8)', lineWidth: 1.5 });

        window.drawLandmarks(ctx, landmarks,
          { color: 'rgba(255, 255, 255, 0.6)', lineWidth: 0.8, radius: 1.2 });
      }
    } else if (onHeadPoseUpdate) {
      onHeadPoseUpdate(null);
    }

    ctx.restore();
  };

  // Initialize and start FaceMesh
  const startFaceMesh = () => {
    if (!webcamRef.current || !webcamRef.current.video || !canvasRef.current || isRunning) return;

    try {
      setIsLoading(true);

      if (!cdnAvailable) {
        throw new Error('MediaPipe libraries are not available. Please check your internet connection and try again.');
      }

      console.log("Initializing FaceMesh");

      faceMeshRef.current = new window.FaceMesh({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
      });

      faceMeshRef.current.setOptions({
        maxNumFaces: 1,
        refineLandmarks: false,  // iris tracking not needed — saves significant CPU/GPU
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      faceMeshRef.current.onResults(onResults);

      // Drive frames via rAF against the video element that react-webcam already
      // opened with the correct deviceId.  window.Camera is intentionally NOT used
      // here because it calls getUserMedia() internally when .start() runs, which
      // silently replaces the stream with a new one from the default (built-in)
      // camera, ignoring whatever deviceId was passed to react-webcam.
      const video = webcamRef.current.video;

      const tick = async () => {
        if (
          faceMeshRef.current &&
          video.readyState >= 2 &&   // HAVE_CURRENT_DATA — safe to read pixels
          !sendingRef.current
        ) {
          sendingRef.current = true;
          try {
            await faceMeshRef.current.send({ image: video });
          } catch (err) {
            console.error('FaceMesh send error:', err);
          }
          sendingRef.current = false;
        }
        rafIdRef.current = requestAnimationFrame(tick);
      };

      rafIdRef.current = requestAnimationFrame(tick);
      setIsRunning(true);
      setLastError(null);
      setIsLoading(false);
      console.log("FaceMesh rAF loop started");
    } catch (error: any) {
      console.error("Error in startFaceMesh:", error);
      setLastError(error.message || "Failed to initialize face mesh");
      setIsLoading(false);
    }
  };

  // Stop FaceMesh
  const stopFaceMesh = () => {
    try {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      sendingRef.current = false;

      if (faceMeshRef.current) {
        faceMeshRef.current.close();
        faceMeshRef.current = null;
      }

      setIsRunning(false);
    } catch (error) {
      console.error("Error stopping face mesh:", error);
    }
  };

  // Clean up when component unmounts
  useEffect(() => {
    return () => {
      stopFaceMesh();
    };
  }, []);

  useEffect(() => {
    if (cameraReady && !isRunning && webcamRef.current?.video) {
      console.log("Starting face detection");
      startFaceMesh();
    }
  }, [cameraReady, isRunning]);

  // Handle retry when there's an error
  const handleRetry = () => {
    setLastError(null);
    if (isRunning) {
      stopFaceMesh();
    }
    
    // Small delay to ensure everything is cleaned up
    setTimeout(() => {
      startFaceMesh();
    }, 500);
  };

  // Handle refresh page
  const handleRefreshPage = () => {
    window.location.reload();
  };

  return (
    <div className="relative w-full h-full">
      <>
          {isLoading && !cameraReady && (
            <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-50 z-30 text-white">
              <div className="text-center">
                <p className="text-sm">Loading camera...</p>
              </div>
            </div>
          )}

          {lastError && (
            <div className="absolute inset-0 flex items-center justify-center bg-red-500 bg-opacity-80 z-40 text-white p-2">
              <div className="text-center">
                <p className="text-sm font-medium mb-2">Error</p>
                <p className="text-xs">{lastError}</p>
                <div className="mt-2 flex gap-2 justify-center">
                  <button
                    className="px-2 py-1 text-xs bg-white text-red-600 font-medium rounded hover:bg-gray-100"
                    onClick={handleRetry}
                  >
                    Retry
                  </button>
                  <button
                    className="px-2 py-1 text-xs bg-white text-red-600 font-medium rounded hover:bg-gray-100"
                    onClick={handleRefreshPage}
                  >
                    Reload
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="absolute top-0 left-0 w-full h-full overflow-hidden bg-black">
            <Webcam
              ref={webcamRef}
              width={320}
              height={240}
              mirrored={true}
              audio={false}
              screenshotFormat="image/jpeg"
              onUserMedia={handleWebcamLoad}
              onUserMediaError={handleWebcamError}
              className="w-full h-full object-cover"
              videoConstraints={
                deviceId
                  ? { deviceId: { exact: deviceId }, width: 320, height: 240 }
                  : { facingMode: 'user', width: 320, height: 240 }
              }
            />

            <canvas
              ref={canvasRef}
              width={320}
              height={240}
              className="absolute top-0 left-0 w-full h-full"
            />
          </div>
        </>
    </div>
  );
};

export default FaceMeshView;