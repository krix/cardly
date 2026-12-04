export interface PreparedImage {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  blurScore: number;
  blurWarning: boolean;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality = 0.84): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Bild konnte nicht komprimiert werden.'));
      },
      'image/jpeg',
      quality,
    );
  });
}

async function decodeBlob(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch {
      // Safari unterstützt die Option nicht immer – Fallback über <img>.
    }
  }

  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  URL.revokeObjectURL(url);
  return image;
}

function measureBlur(canvas: HTMLCanvasElement): number {
  const targetWidth = Math.min(320, canvas.width);
  const scale = targetWidth / canvas.width;
  const targetHeight = Math.max(1, Math.round(canvas.height * scale));
  const sample = document.createElement('canvas');
  sample.width = targetWidth;
  sample.height = targetHeight;
  const context = sample.getContext('2d', { willReadFrequently: true });
  if (!context) return 0;

  context.drawImage(canvas, 0, 0, targetWidth, targetHeight);
  const { data } = context.getImageData(0, 0, targetWidth, targetHeight);
  const luminance = new Float32Array(targetWidth * targetHeight);

  for (let index = 0; index < data.length; index += 4) {
    luminance[index / 4] =
      0.2126 * data[index]! + 0.7152 * data[index + 1]! + 0.0722 * data[index + 2]!;
  }

  let sum = 0;
  let sumSquares = 0;
  let count = 0;

  for (let y = 1; y < targetHeight - 1; y += 1) {
    for (let x = 1; x < targetWidth - 1; x += 1) {
      const center = luminance[y * targetWidth + x]!;
      const laplacian =
        4 * center -
        luminance[y * targetWidth + x - 1]! -
        luminance[y * targetWidth + x + 1]! -
        luminance[(y - 1) * targetWidth + x]! -
        luminance[(y + 1) * targetWidth + x]!;
      sum += laplacian;
      sumSquares += laplacian * laplacian;
      count += 1;
    }
  }

  if (count === 0) return 0;
  const mean = sum / count;
  return sumSquares / count - mean * mean;
}

export async function prepareImage(blob: Blob): Promise<PreparedImage> {
  const source = await decodeBlob(blob);
  const sourceWidth = source.width;
  const sourceHeight = source.height;

  if (!sourceWidth || !sourceHeight) {
    throw new Error('Das Bild hat keine lesbaren Abmessungen.');
  }

  const maxSide = 1_600;
  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas ist nicht verfügbar.');

  // JPEG kennt keine Transparenz; weißer Hintergrund verhindert schwarze Ränder.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);

  if ('close' in source && typeof source.close === 'function') {
    source.close();
  }

  const blurScore = measureBlur(canvas);
  const compressed = await canvasToBlob(canvas, 0.84);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.84);

  return {
    blob: compressed,
    dataUrl,
    width,
    height,
    blurScore,
    blurWarning: blurScore > 0 && blurScore < 38,
  };
}

export async function captureVideoFrame(video: HTMLVideoElement): Promise<Blob> {
  const rect = video.getBoundingClientRect();
  if (!rect.width || !rect.height || !video.videoWidth || !video.videoHeight) {
    throw new Error('Die Kamera liefert noch kein Bild.');
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas ist nicht verfügbar.');

  // object-fit: cover nachbilden, damit der Ausschnitt dem Vorschau-Bild entspricht.
  const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
  const drawWidth = video.videoWidth * scale;
  const drawHeight = video.videoHeight * scale;
  const offsetX = (canvas.width - drawWidth) / 2;
  const offsetY = (canvas.height - drawHeight) / 2;

  context.drawImage(video, offsetX, offsetY, drawWidth, drawHeight);
  return canvasToBlob(canvas, 0.92);
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const response = await fetch(dataUrl);
  return response.blob();
}
