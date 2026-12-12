import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";

let ffmpegPromise;

export function loadFFmpeg() {
  if (!ffmpegPromise) {
    const ffmpeg = new FFmpeg();
    ffmpegPromise = Promise.all([
      toBlobURL(coreURL, "text/javascript"),
      toBlobURL(wasmURL, "application/wasm"),
    ])
      .then(([core, wasm]) => ffmpeg.load({ coreURL: core, wasmURL: wasm }))
      .then(() => ffmpeg)
      .catch((error) => {
        ffmpegPromise = undefined;
        throw error;
      });
  }
  return ffmpegPromise;
}
