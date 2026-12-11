import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { uploadReportMedia } from "./reports";
import { compactReportVideo } from "./report-video";

vi.mock("./report-video", () => ({ compactReportVideo: vi.fn() }));
const compact = vi.mocked(compactReportVideo);
const MiB = 1024 * 1024;
const fetchMock = vi.fn<typeof fetch>();
const makeFile = (size: number, type = "video/quicktime") =>
  new File([new ArrayBuffer(size)], "clip", { type });

beforeEach(() => {
  localStorage.setItem(
    "alertajf-community-session-v1",
    JSON.stringify({ access_token: "test", expires_at: Date.now() / 1000 + 600 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("VideoEncoder", class {});
  fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe("uploads de mídia dos relatos", () => {
  it("envia a versão mais leve como MP4 e reaproveita o arquivo nas tentativas", async () => {
    const source = makeFile(6 * MiB);
    const mp4 = makeFile(MiB, "video/mp4");
    compact.mockResolvedValue(mp4);
    const preparing = vi.fn();
    const uploading = vi.fn();
    expect(await uploadReportMedia(source, "test", preparing, uploading)).toEqual({
      path: "r/test-1.mp4",
      kind: "video",
    });
    expect(preparing).toHaveBeenCalledBefore(uploading);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      body: mp4,
      headers: { "Content-Type": "video/mp4" },
    });
    await uploadReportMedia(source, "test");
    expect(compact).toHaveBeenCalledTimes(1);
  });

  it("não reprocessa fotos nem vídeos pequenos ou de navegadores sem codificador", async () => {
    await uploadReportMedia(makeFile(6 * MiB, "image/jpeg"), "photo");
    await uploadReportMedia(makeFile(MiB), "small");
    vi.stubGlobal("VideoEncoder", undefined);
    const source = makeFile(6 * MiB);
    expect(await uploadReportMedia(source, "original")).toMatchObject({ path: "r/original-1.mov" });
    expect(fetchMock.mock.calls[2]?.[1]?.body).toBe(source);
    expect(compact).not.toHaveBeenCalled();
  });

  it("não bloqueia o envio se a compressão recusar o arquivo", async () => {
    const source = makeFile(6 * MiB);
    compact.mockRejectedValue(new Error("codec sem suporte"));
    expect(await uploadReportMedia(source, "fallback")).toMatchObject({ path: "r/fallback-1.mov" });
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(source);
  });

  it("usa o original se o processamento demorar mais de 15 segundos", async () => {
    vi.useFakeTimers();
    const source = makeFile(6 * MiB);
    compact.mockReturnValue(new Promise(() => {}));
    const result = uploadReportMedia(source, "timeout");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(await result).toMatchObject({ path: "r/timeout-1.mov" });
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe(source);
  });

  it("mantém a validação do limite anterior de 7 MB", async () => {
    await expect(uploadReportMedia(makeFile(8 * MiB), "oversized")).rejects.toThrow("7 MB");
    expect(compact).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
