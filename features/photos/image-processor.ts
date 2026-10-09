const MAX_DIMENSION = 512;
const WEBP_QUALITY = 0.78;
const MAX_SOURCE_BYTES = 30 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface PreparedImage {
  blob: Blob;
  width: number;
  height: number;
  sha256: string;
}

export async function prepareProductImage(file: Blob): Promise<PreparedImage> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("Choose an image smaller than 30 MB.");
  let source: CanvasImageSource;
  let sourceWidth: number;
  let sourceHeight: number;
  let cleanup: () => void = () => {};
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    source = bitmap;
    sourceWidth = bitmap.width;
    sourceHeight = bitmap.height;
    cleanup = () => bitmap.close();
  } catch {
    const url = URL.createObjectURL(file);
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("This photo format is not supported.")); };
      image.src = url;
    });
    source = image;
    sourceWidth = image.naturalWidth;
    sourceHeight = image.naturalHeight;
    cleanup = () => URL.revokeObjectURL(url);
  }
  const scale = Math.min(1, MAX_DIMENSION / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare image.");
  context.drawImage(source, 0, 0, width, height);
  cleanup();
  let blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not prepare image.")), "image/webp", WEBP_QUALITY),
  );
  // Safari (including every iOS browser) silently falls back to PNG, so encode with WASM instead.
  if (blob.type !== "image/webp") blob = await encodeWebpWasm(context.getImageData(0, 0, width, height));
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error("The prepared photo is still too large to upload.");
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  const sha256 = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return { blob, width, height, sha256 };
}

async function encodeWebpWasm(imageData: ImageData) {
  try {
    const { encode } = await import("@jsquash/webp");
    const buffer = await encode(imageData, { quality: WEBP_QUALITY * 100 });
    return new Blob([buffer], { type: "image/webp" });
  } catch {
    throw new Error("This browser cannot convert the photo to WebP.");
  }
}
