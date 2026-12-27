import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import loaderUrl from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url";
import wasmUrl from "../../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url";

// Google's body tracking model (Apache 2.0). It downloads once, about 6 MB, then runs on the device.
// Keep @mediapipe/tasks-vision at 0.10.21: later versions send usage logs to Google.
const modelUrl = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const cacheName = "pose-model-1";

async function modelData() {
  const cache = await globalThis.caches?.open(cacheName).catch(() => null);
  const saved = await cache?.match(modelUrl).catch(() => null);
  if (saved) return new Uint8Array(await saved.arrayBuffer());
  const response = await fetch(modelUrl);
  if (!response.ok) throw new Error("Model download failed");
  await cache?.put(modelUrl, response.clone()).catch(() => {});
  return new Uint8Array(await response.arrayBuffer());
}

export async function loadPoseModel() {
  const [data, simd] = await Promise.all([modelData(), FilesetResolver.isSimdSupported()]);
  if (!simd) throw new Error("This device is too old for body tracking");
  const create = (delegate) => PoseLandmarker.createFromOptions({ wasmLoaderPath: loaderUrl, wasmBinaryPath: wasmUrl }, {
    baseOptions: { modelAssetBuffer: data.slice(), delegate }, runningMode: "VIDEO", numPoses: 1,
  });
  return create("GPU").catch(() => create("CPU"));
}
