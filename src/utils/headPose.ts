export interface HeadPose {
  x: number;
  y: number;
}

export interface SmoothedHeadPose extends HeadPose {
  rawX: number;
  rawY: number;
}

export class HeadPoseTracker {
  private smoothedPose: HeadPose = { x: 0, y: 0 };
  private smoothingFactor = 0.3;

  constructor(smoothingFactor: number = 0.3) {
    this.smoothingFactor = Math.max(0.1, Math.min(0.9, smoothingFactor));
  }

  extractHeadPoseFromLandmarks(landmarks: any[]): HeadPose | null {
    if (!landmarks || landmarks.length === 0) {
      return null;
    }

    const firstFace = landmarks[0];

    if (!firstFace || firstFace.length < 468) {
      return null;
    }

    const leftEyeInner  = firstFace[133];
    const rightEyeInner = firstFace[362];
    const noseTip       = firstFace[1];

    const faceX = (leftEyeInner.x + rightEyeInner.x + noseTip.x) / 3;
    const faceY = (leftEyeInner.y + rightEyeInner.y + noseTip.y) / 3;

    const clampedX = Math.max(0.2, Math.min(0.8, faceX));
    const clampedY = Math.max(0.2, Math.min(0.8, faceY));

    this.smoothedPose.x = this.smoothedPose.x + this.smoothingFactor * (clampedX - this.smoothedPose.x);
    this.smoothedPose.y = this.smoothedPose.y + this.smoothingFactor * (clampedY - this.smoothedPose.y);

    return { ...this.smoothedPose };
  }

  /**
   * Lightweight path: apply EMA smoothing to an already-computed raw HeadPose
   * without allocating a fake 468-element landmark array.
   * Returns a new object each call (safe for React state / useEffect deps).
   */
  smoothDirect(raw: HeadPose): HeadPose {
    const alpha = this.smoothingFactor;
    const cx = Math.max(0.2, Math.min(0.8, raw.x));
    const cy = Math.max(0.2, Math.min(0.8, raw.y));
    this.smoothedPose.x += alpha * (cx - this.smoothedPose.x);
    this.smoothedPose.y += alpha * (cy - this.smoothedPose.y);
    return { x: this.smoothedPose.x, y: this.smoothedPose.y };
  }

  getSmoothedPose(): HeadPose {
    return { ...this.smoothedPose };
  }

  reset(): void {
    this.smoothedPose = { x: 0.5, y: 0.5 };
  }
}
