/**
 * The camera, in the browser. Frames are drawn to a small canvas, the two boxes are read
 * back as grey levels, and the frame is dropped. Nothing is recorded, stored or uploaded:
 * no MediaRecorder, no image export. Only numbers leave this module.
 */
import { toGray, WORK_WIDTH, type Box } from "./motion.ts"

export async function openCamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("camera_unavailable")
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 },
    },
  })
  try {
    video.srcObject = stream
    await video.play()
  } catch (e) {
    stopCamera(stream) // never leave the camera on behind a failed start
    throw e
  }
  return stream
}

export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop())
}

type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean }

export function torchSupported(stream: MediaStream | null): boolean {
  const track = stream?.getVideoTracks()[0]
  if (!track || typeof track.getCapabilities !== "function") return false
  return Boolean((track.getCapabilities() as TorchCapabilities).torch)
}

export async function setTorch(stream: MediaStream | null, on: boolean) {
  const track = stream?.getVideoTracks()[0]
  if (!track) return
  await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] })
}

/** Scales each frame to WORK_WIDTH, the same as extract.py, and reads boxes back as grey levels. */
export class FrameGrabber {
  readonly width: number
  readonly height: number
  private readonly video: HTMLVideoElement
  private readonly ctx: CanvasRenderingContext2D

  constructor(video: HTMLVideoElement) {
    this.video = video
    this.width = WORK_WIDTH
    this.height = Math.round((video.videoHeight * WORK_WIDTH) / video.videoWidth)
    const canvas = document.createElement("canvas")
    canvas.width = this.width
    canvas.height = this.height
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    if (!ctx) throw new Error("canvas_unavailable")
    ctx.imageSmoothingQuality = "high"
    this.ctx = ctx
  }

  /** Draw the current frame. Call once per frame, before crop(). */
  draw() {
    this.ctx.drawImage(this.video, 0, 0, this.width, this.height)
  }

  /** Grey levels of one box of the last drawn frame, row by row. */
  crop(box: Box): Float32Array {
    return toGray(this.ctx.getImageData(box.x, box.y, box.w, box.h).data)
  }
}

type FrameMeta = { mediaTime?: number }
type FrameVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: FrameMeta) => void) => number
  cancelVideoFrameCallback?: (id: number) => void
}

/**
 * Calls back once per new camera frame with its time in seconds. Uses
 * requestVideoFrameCallback where the browser has it, otherwise animation frames,
 * skipping repeats. Returns a function that stops the loop.
 */
export function onEachFrame(video: HTMLVideoElement, cb: (seconds: number) => void): () => void {
  const v = video as FrameVideo
  let stopped = false
  let last = -Infinity

  if (typeof v.requestVideoFrameCallback === "function") {
    let id = 0
    const step = (now: number, meta: FrameMeta) => {
      if (stopped) return
      const t = meta.mediaTime && meta.mediaTime > 0 ? meta.mediaTime : now / 1000
      if (t > last) {
        last = t
        cb(t)
      }
      id = v.requestVideoFrameCallback!(step)
    }
    id = v.requestVideoFrameCallback(step)
    return () => {
      stopped = true
      v.cancelVideoFrameCallback?.(id)
    }
  }

  let raf = 0
  let lastVideoTime = -1
  const tick = (now: number) => {
    if (stopped) return
    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime
      cb(now / 1000)
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
  }
}
