type CocoPrediction = { class: string; score: number; bbox: [number, number, number, number] };
type CocoModel = { detect: (image: HTMLCanvasElement, maxNumBoxes?: number, minScore?: number) => Promise<CocoPrediction[]> };
type TesseractResult = { data?: { text?: string } };
type VisionWindow = Window & { cocoSsd?: { load: () => Promise<CocoModel> }; Tesseract?: { recognize: (image: HTMLCanvasElement, language: string) => Promise<TesseractResult> } };

let modelPromise: Promise<CocoModel> | null = null;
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
    })().catch((error) => {
      modelPromise = null;
      throw error;
    });
  }
  return modelPromise;
}

export async function detectObjects(canvas: HTMLCanvasElement): Promise<CocoPrediction[]> {
  const model = await loadObjectModel();
  return model.detect(canvas, 12, 0.48);
}

export async function readText(canvas: HTMLCanvasElement): Promise<string> {
  if (!ocrScriptPromise) {
    ocrScriptPromise = loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js').catch((error) => {
      ocrScriptPromise = null;
      throw error;
    });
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

export function positionForBox(box: [number, number, number, number], frameWidth: number): string {
  const centerX = box[0] + box[2] / 2;
  if (centerX < frameWidth / 3) return 'left';
  if (centerX > (frameWidth * 2) / 3) return 'right';
  return 'center';
}
