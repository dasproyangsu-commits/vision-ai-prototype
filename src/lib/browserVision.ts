type CocoPrediction = { class: string; score: number; bbox: [number, number, number, number] };
type CocoModel = { detect: (image: HTMLCanvasElement, maxNumBoxes?: number, minScore?: number) => Promise<CocoPrediction[]> };
type TensorLike = { dataSync: () => Float32Array; dispose: () => void };
type MobileNetModel = { infer: (image: HTMLCanvasElement, embedding: boolean) => TensorLike };
type TesseractResult = { data?: { text?: string } };
type VisionWindow = Window & {
  cocoSsd?: { load: (options?: { base: string }) => Promise<CocoModel> };
  mobilenet?: { load: (options?: { version: number; alpha: number }) => Promise<MobileNetModel> };
  Tesseract?: { recognize: (image: HTMLCanvasElement, language: string) => Promise<TesseractResult> };
};

let modelPromise: Promise<CocoModel> | null = null;
let embeddingModelPromise: Promise<MobileNetModel> | null = null;
let ocrScriptPromise: Promise<void> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing?.dataset.loaded === 'true') return resolve();
    const script = existing ?? document.createElement('script');
    const onLoad = () => { script.dataset.loaded = 'true'; resolve(); };
    const onError = () => reject(new Error(`Could not download an AI model from ${new URL(src).hostname}. Check your internet connection.`));
    script.addEventListener('load', onLoad, { once: true });
    script.addEventListener('error', onError, { once: true });
    if (!existing) {
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

export async function loadObjectModel(): Promise<CocoModel> {
  if (!modelPromise) {
    modelPromise = (async () => {
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      const cocoSsd = (window as VisionWindow).cocoSsd;
      if (!cocoSsd) throw new Error('The object detection model did not load.');
      return cocoSsd.load({ base: 'lite_mobilenet_v2' });
    })().catch((error) => { modelPromise = null; throw error; });
  }
  return modelPromise;
}

export async function detectObjects(canvas: HTMLCanvasElement): Promise<CocoPrediction[]> {
  const model = await loadObjectModel();
  return model.detect(canvas, 12, 0.48);
}

async function loadEmbeddingModel(): Promise<MobileNetModel> {
  if (!embeddingModelPromise) {
    embeddingModelPromise = (async () => {
      await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js');
      const mobilenet = (window as VisionWindow).mobilenet;
      if (!mobilenet) throw new Error('The visual matching model did not load.');
      return mobilenet.load({ version: 2, alpha: 0.5 });
    })().catch((error) => { embeddingModelPromise = null; throw error; });
  }
  return embeddingModelPromise;
}

export async function imageEmbedding(canvas: HTMLCanvasElement): Promise<number[]> {
  const model = await loadEmbeddingModel();
  const tensor = model.infer(canvas, true);
  try { return Array.from(tensor.dataSync()); } finally { tensor.dispose(); }
}

export function cosineSimilarity(left: number[], right: number[]): number {
  if (!left.length || left.length !== right.length) return 0;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index];
    leftNorm += left[index] * left[index];
    rightNorm += right[index] * right[index];
  }
  return leftNorm && rightNorm ? dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm)) : 0;
}

export async function canvasFromImageData(imageData: string): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = imageData;
  await image.decode();
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 320 / Math.max(image.naturalWidth, image.naturalHeight));
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not prepare a saved image for matching.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function readText(canvas: HTMLCanvasElement): Promise<string> {
  if (!ocrScriptPromise) {
    ocrScriptPromise = loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js').catch((error) => { ocrScriptPromise = null; throw error; });
  }
  await ocrScriptPromise;
  const tesseract = (window as VisionWindow).Tesseract;
  if (!tesseract) throw new Error('The text recognition model did not load.');
  const result = await tesseract.recognize(canvas, 'eng');
  return result.data?.text?.trim() ?? '';
}

export function captureCameraCanvas(video: HTMLVideoElement, maxWidth = 720): HTMLCanvasElement | null {
  if (!video.videoWidth || !video.videoHeight) return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.min(maxWidth, video.videoWidth);
  canvas.height = Math.round((video.videoHeight / video.videoWidth) * canvas.width);
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function cropDetection(frame: HTMLCanvasElement, box: [number, number, number, number]): HTMLCanvasElement {
  const [x, y, width, height] = box;
  const padding = 0.08;
  const left = Math.max(0, Math.floor(x - width * padding));
  const top = Math.max(0, Math.floor(y - height * padding));
  const right = Math.min(frame.width, Math.ceil(x + width * (1 + padding)));
  const bottom = Math.min(frame.height, Math.ceil(y + height * (1 + padding)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, right - left);
  canvas.height = Math.max(1, bottom - top);
  canvas.getContext('2d')?.drawImage(frame, left, top, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function positionForBox(box: [number, number, number, number], frameWidth: number): string {
  const centerX = box[0] + box[2] / 2;
  if (centerX < frameWidth / 3) return 'left';
  if (centerX > (frameWidth * 2) / 3) return 'right';
  return 'center';
}
