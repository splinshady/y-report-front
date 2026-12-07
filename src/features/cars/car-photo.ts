import { type CarPhotoFile } from "./api";

export async function readCarPhotoFile(file: File): Promise<CarPhotoFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return { contentType: file.type, data: btoa(binary) };
}
