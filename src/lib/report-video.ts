import {
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  MP4,
  QTFF,
  WEBM,
  Mp4OutputFormat,
  Output,
  Quality,
} from "mediabunny";

const audioBitrate = 64_000;

/** Returns the original if a smaller compatible copy cannot be made without dropping audio. */
export async function compactReportVideo(
  file: File,
  reportVideoTargetBytes: number,
  signal: AbortSignal,
): Promise<File> {
  if (file.size <= reportVideoTargetBytes || signal.aborted) return file;
  const input = new Input({ formats: [MP4, QTFF, WEBM], source: new BlobSource(file) });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    if (!video || signal.aborted) return file;
    const tracks = audio ? [video, audio] : [video];
    const duration =
      (await input.computeDuration(tracks)) - (await input.getFirstTimestamp(tracks));
    if (!Number.isFinite(duration) || duration <= 0 || duration > 60 || signal.aborted) return file;
    // Keep compatible AAC audio as-is even on browsers without an AAC encoder.
    const keepAudio = (await audio?.getCodec()) === "aac";
    const audioBudget = keepAudio ? 192_000 : audioBitrate;
    // Reserve room for the MP4 index and encoder variance. Keep the whole clip.
    const bitrate = Math.min(
      1_000_000,
      Math.floor((0.85 * reportVideoTargetBytes * 8) / duration) - (audio ? audioBudget : 0),
    );
    if (bitrate < 170_000) return file;
    const w = await video.getDisplayWidth();
    const h = await video.getDisplayHeight();
    const scale = Math.min(1, 854 / Math.max(w, h), 480 / Math.min(w, h));
    const width = Math.max(2, 2 * Math.floor((w * scale) / 2));
    const height = Math.max(2, 2 * Math.floor((h * scale) / 2));
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      tags: {},
      showWarnings: false,
      video: {
        codec: "avc",
        width,
        height,
        fit: "contain",
        quality: new Quality({ bitrate }),
        allowTransformationMetadata: false,
      },
      audio: keepAudio
        ? { codec: "aac" }
        : { codec: "aac", quality: new Quality({ bitrate: audioBitrate }) },
    });
    if (
      signal.aborted ||
      !conversion.isValid ||
      !tracks.every((track) => conversion.utilizedTracks.includes(track))
    )
      return file;
    const cancel = () => {
      void conversion.cancel().catch(() => {});
    };
    signal.addEventListener("abort", cancel, { once: true });
    try {
      await conversion.execute();
    } finally {
      signal.removeEventListener("abort", cancel);
    }
    const bytes = target.buffer;
    if (signal.aborted || !bytes || !bytes.byteLength || bytes.byteLength > reportVideoTargetBytes)
      return file;
    return new File([bytes], file.name.replace(/\.[^.]+$/, "") + ".mp4", { type: "video/mp4" });
  } catch {
    return file;
  } finally {
    input.dispose();
  }
}
