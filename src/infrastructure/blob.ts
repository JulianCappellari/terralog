/** Blob <-> data URL helpers used by the photo-inclusive backup. Only raster image types are accepted back. */
const IMAGE_URL = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/;

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error ?? new Error("read failed"));
    r.readAsDataURL(blob);
  });
}

export const isImageDataUrl = (s: string) => IMAGE_URL.test(s);

export function dataUrlToBlob(url: string): Blob {
  if (!isImageDataUrl(url)) throw new Error("invalid image data");
  const [head, b64] = url.split(",");
  const mime = head.slice(5, head.indexOf(";"));
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
