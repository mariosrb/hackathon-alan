// Lire un code-barres produit (EAN/UPC, celui des emballages) ou un QR code dans l'image de la caméra.
// Décodeur zxing-cpp compilé en WebAssembly, embarqué dans l'app : marche hors ligne, dans Safari et dans
// l'app iOS (l'API BarcodeDetector n'existe pas sur iPhone).
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });

const canvas = document.createElement('canvas');

// Cherche un code dans la bande centrale de la vidéo (là où la personne vise). Renvoie les chiffres du produit.
export async function scanVideoFrame(video: HTMLVideoElement): Promise<string | null> {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const sw = Math.round(vw * 0.9), sh = Math.round(vh * 0.5);
  const scale = Math.min(1, 1000 / sw); // assez de pixels pour les barres fines, pas trop pour rester rapide
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  const results = await readBarcodes(ctx.getImageData(0, 0, canvas.width, canvas.height), {
    formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'QRCode'],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  });
  return results.length ? productCode(results[0].text) : null;
}

// Les chiffres d'un code produit (8 à 14), y compris dans un QR code GS1 (…/01/03017620422003/…)
export function productCode(text: string): string | null {
  const digits = text.match(/\d{8,14}/g);
  if (!digits) return null;
  const gs1 = text.match(/\/01\/(\d{14})/);
  const code = gs1 ? gs1[1] : digits[0];
  return code.length === 14 && code.startsWith('0') ? code.slice(1) : code;
}
