import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CameraOff, Mic, MicOff, Footprints, AlertTriangle, Volume2, Loader2, ScanLine, Globe2, Search, ScanText } from 'lucide-react';
import type { DetectedObject } from '@/types';
import { supabase, type KnownObject } from '@/lib/supabase';
import { canvasFromImageData, captureCameraCanvas, cosineSimilarity, cropDetection, detectObjects, imageEmbedding, positionForBox, readText } from '@/lib/browserVision';

type Props = { onBack: () => void };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: any) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type SavedFeature = { item: KnownObject; embedding: number[] };
type LiveObject = DetectedObject & { known?: boolean };

function searchQueryFrom(text: string): string | null {
  const match = text.match(/(?:search (?:the )?web for|google|look up|find online|search for)\s+(.+)/i);
  return match?.[1]?.trim() || null;
}

export function LiveGuidanceScreen({ onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const busyRef = useRef(false);
  const lastAlertRef = useRef('');
  const savedFeaturesRef = useRef<SavedFeature[]>([]);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [objects, setObjects] = useState<LiveObject[]>([]);
  const [sceneStatus, setSceneStatus] = useState('Loading free on-device vision models…');
  const [knownStatus, setKnownStatus] = useState('Loading your saved known objects…');
  const [recognizedText, setRecognizedText] = useState('');
  const [reading, setReading] = useState(false);
  const [listening, setListening] = useState(false);
  const [walkingMode, setWalkingMode] = useState(false);
  const [question, setQuestion] = useState('');
  const [message, setMessage] = useState('');
  const [searchUrl, setSearchUrl] = useState<string | null>(null);

  const speak = useCallback((text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadKnownObjects = async () => {
      const { data, error } = await supabase.from('known_objects').select('*').order('created_at', { ascending: false });
      if (!mounted) return;
      if (error) {
        setKnownStatus('Could not load saved objects. Sign in and check Supabase access.');
        return;
      }
      const items = (data ?? []) as KnownObject[];
      if (!items.length) {
        savedFeaturesRef.current = [];
        setKnownStatus('No saved known objects yet. Add photos in Manage Known Objects.');
        return;
      }
      setKnownStatus(`Preparing ${items.length} saved reference image${items.length === 1 ? '' : 's'} on this device…`);
      try {
        const features: SavedFeature[] = [];
        for (const item of items) {
          try {
            const canvas = await canvasFromImageData(item.image_data);
            features.push({ item, embedding: await imageEmbedding(canvas) });
          } catch (error) {
            console.warn(`Could not prepare known object ${item.id}`, error);
          }
        }
        if (mounted) {
          savedFeaturesRef.current = features;
          setKnownStatus(features.length ? `${features.length} saved reference image${features.length === 1 ? '' : 's'} ready for visual matching.` : 'Saved objects could not be prepared for visual matching.');
        }
      } catch {
        if (mounted) setKnownStatus('Visual matching model unavailable. General object detection can still run.');
      }
    };
    void loadKnownObjects();
    return () => { mounted = false; };
  }, []);

  const startCamera = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost and a supported browser.');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setCameraError(null);
      setSceneStatus('Camera ready. Loading free on-device models…');
    } catch (error) {
      const err = error as DOMException;
      setCameraError(err.name === 'NotAllowedError' ? 'Camera permission denied. Allow camera access in your browser settings.' : err.message || 'Could not start the camera.');
    }
  }, []);

  useEffect(() => {
    void startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, [startCamera]);

  const analyzeFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || busyRef.current || video.readyState < 2) return;
    const canvas = captureCameraCanvas(video);
    if (!canvas) return;
    busyRef.current = true;
    try {
      const predictions = await detectObjects(canvas);
      const detected: LiveObject[] = [];
      for (const prediction of predictions) {
        let match: SavedFeature | undefined;
        let matchScore = 0;
        if (savedFeaturesRef.current.length) {
          try {
            const crop = cropDetection(canvas, prediction.bbox);
            const embedding = await imageEmbedding(crop);
            for (const saved of savedFeaturesRef.current) {
              const similarity = cosineSimilarity(embedding, saved.embedding);
              if (similarity > matchScore) { matchScore = similarity; match = saved; }
            }
          } catch (error) {
            console.warn('Known-object matching skipped for this detection', error);
          }
        }
        // Conservative visual similarity threshold: ambiguous matches retain the general model label.
        const isKnownMatch = Boolean(match && matchScore >= 0.82);
        detected.push({
          label: isKnownMatch && match ? match.item.tag_name : prediction.class,
          confidence: isKnownMatch ? matchScore : prediction.score,
          position: positionForBox(prediction.bbox, canvas.width),
          hazard: ['car', 'truck', 'bus', 'bicycle', 'motorcycle', 'stairs', 'knife'].includes(prediction.class),
          known: isKnownMatch,
        });
      }
      setObjects(detected);
      setSceneStatus(detected.length ? `Object detector + saved-image matching · ${detected.length} objects · refreshed every 2.5 seconds` : 'No recognizable objects in view. Adjust camera position or lighting.');
      if (walkingMode) {
        const hazard = detected.find((item) => item.hazard);
        if (hazard) {
          const alert = `${hazard.label}:${hazard.position}`;
          if (lastAlertRef.current !== alert) speak(`Possible obstacle: ${hazard.label}, ${hazard.position}. Please use your own judgement and mobility aid.`);
          lastAlertRef.current = alert;
        } else lastAlertRef.current = '';
      }
    } catch (error) {
      setSceneStatus(error instanceof Error ? error.message : 'Could not load the free vision model.');
    } finally {
      busyRef.current = false;
    }
  }, [walkingMode, speak]);

  useEffect(() => {
    if (!cameraReady) return;
    void analyzeFrame();
    const timer = window.setInterval(() => void analyzeFrame(), 2500);
    return () => window.clearInterval(timer);
  }, [cameraReady, analyzeFrame]);

  const handleQuestion = useCallback((text: string) => {
    const query = searchQueryFrom(text);
    if (query) {
      setSearchUrl(`https://www.google.com/search?q=${encodeURIComponent(query)}`);
      setMessage(`Ready to search Google for: ${query}. Tap the search link to open results.`);
      return;
    }
    const lower = text.toLowerCase();
    if (/read|text|sign|label/.test(lower)) {
      setMessage('Tap “Read text in view” to run OCR on the camera frame.');
      speak('Tap Read text in view to read visible text.');
    } else if (/what.*see|describe|objects|around me/.test(lower)) {
      const description = objects.length ? `I can see ${objects.map((item) => `${item.label}${item.known ? ', a saved known object' : ''} on your ${item.position}`).join(', ')}.` : 'I do not currently recognize any objects in the camera view.';
      setMessage(description);
      speak(description);
    } else {
      const help = 'I can identify common objects, compare objects with your saved known-object photos, read visible text, or open Google Search.';
      setMessage(help);
      speak(help);
    }
  }, [objects, speak]);

  const toggleListening = useCallback(() => {
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setMessage('Speech recognition is not available in this browser. You can type a command instead.'); return; }
    const recognition = new SpeechRecognition() as Recognition;
    recognition.lang = navigator.language || 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = String(event.results?.[0]?.[0]?.transcript ?? '').trim();
      if (transcript) { setQuestion(transcript); handleQuestion(transcript); }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [handleQuestion, listening]);

  const readCurrentText = useCallback(async () => {
    const video = videoRef.current;
    const canvas = video && captureCameraCanvas(video, 1200);
    if (!canvas) { setMessage('Camera is not ready yet.'); return; }
    setReading(true);
    setMessage('Loading OCR and reading the current frame…');
    try {
      const text = await readText(canvas);
      setRecognizedText(text || 'No readable text found. Try moving closer, improving the light, and holding the camera steady.');
      if (text) speak(text);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Text recognition could not load. Check your internet connection.'); }
    finally { setReading(false); }
  }, [speak]);

  const openGoogleLens = useCallback(() => {
    const lensTab = window.open('https://lens.google.com/', '_blank', 'noopener,noreferrer');
    const canvas = videoRef.current && captureCameraCanvas(videoRef.current, 1600);
    if (canvas) {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `visionaid-camera-${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`;
        link.click();
        URL.revokeObjectURL(url);
      }, 'image/jpeg', 0.9);
      setMessage('Camera snapshot downloaded and Google Lens opened. Upload the image in Lens.');
    } else setMessage(lensTab ? 'Google Lens opened. Camera is not ready for a snapshot.' : 'Allow pop-ups to open Google Lens.');
  }, []);

  return (
    <main className="relative min-h-screen flex flex-col pb-6">
      <header className="flex items-center justify-between px-5 py-4"><button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white"><ArrowLeft size={14} /> Back</button><h1 className="font-display text-sm font-semibold text-white tracking-wide">LIVE VISION AID</h1><span className={`h-2 w-2 rounded-full ${cameraReady ? 'bg-success animate-pulse' : 'bg-error'}`} aria-label={cameraReady ? 'Camera active' : 'Camera off'} /></header>
      <section className="relative mx-4 min-h-[40vh] rounded-3xl overflow-hidden glass scanline" aria-label="Live camera and object detection">
        {cameraError ? <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"><CameraOff className="text-gold-300 mb-3" size={32} /><p className="text-sm text-royal-100/80">{cameraError}</p><button onClick={() => void startCamera()} className="mt-4 glass rounded-full px-4 py-2 text-xs">Retry camera</button></div> : <><video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted aria-label="Camera preview" /><div className="absolute top-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none">{objects.map((object, index) => <span key={`${object.label}-${index}`} className={`glass rounded-lg px-2.5 py-1.5 text-xs text-white ${object.known ? 'border border-gold-300/70' : ''}`}>{object.known && <span className="text-gold-300">KNOWN · </span>}{object.label} · {object.position} · {Math.round(object.confidence * 100)}%</span>)}</div>{!objects.length && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><ScanLine className="text-accent-cyan/70" size={38} /></div>}{walkingMode && <span className="absolute bottom-3 left-3 glass rounded-lg px-3 py-1.5 text-xs text-accent-cyan"><Footprints size={13} className="inline mr-1" />Walking alerts on</span>}</>}
      </section>
      <section className="mx-4 mt-3 glass rounded-2xl p-4 space-y-3"><p className="text-[11px] text-royal-200/70 flex items-center gap-2"><Camera size={13} />{sceneStatus}</p><p className="text-[11px] text-gold-300/80">{knownStatus}</p><p className="text-[10px] text-royal-200/50">Detection and saved-image comparison run locally. Saved images never leave this device for matching. Similarity is approximate and may misidentify objects or people.</p>
        <div className="grid grid-cols-2 gap-2"><button onClick={() => void readCurrentText()} disabled={reading || !cameraReady} className="flex items-center justify-center gap-2 rounded-xl bg-royal-500 px-3 py-2.5 text-xs text-white disabled:opacity-50">{reading ? <Loader2 className="animate-spin" size={14} /> : <ScanText size={14} />}Read text in view</button><button onClick={openGoogleLens} disabled={!cameraReady} className="flex items-center justify-center gap-2 rounded-xl glass px-3 py-2.5 text-xs text-white disabled:opacity-50"><Search size={14} />Open Google Lens</button></div>
        {recognizedText && <div className="rounded-xl bg-galaxy-900/60 border border-gold-400/20 px-3 py-2"><p className="text-[10px] text-gold-300 mb-1">RECOGNIZED TEXT</p><p className="whitespace-pre-wrap text-xs text-white">{recognizedText}</p></div>}
        <div className="flex items-center justify-between gap-3"><button onClick={() => setWalkingMode((value) => !value)} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${walkingMode ? 'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/50' : 'glass text-white'}`}><Footprints size={14} />{walkingMode ? 'Disable alerts' : 'Enable walking alerts'}</button><span className="text-[10px] text-royal-200/50">Not a mobility aid</span></div>
      </section>
      <section className="mx-4 mt-3 glass rounded-2xl p-4"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><Mic className="text-gold-300" size={16} /><span className="text-xs font-display tracking-wide text-white">FREE VOICE ASSISTANT</span></div><button onClick={toggleListening} className={`flex items-center gap-1.5 text-xs rounded-full px-3 py-1.5 ${listening ? 'bg-error/20 text-red-200' : 'glass text-white'}`}>{listening ? <MicOff size={12} /> : <Mic size={12} />}{listening ? 'Stop' : 'Speak'}</button></div><p className="mt-2 text-[10px] text-royal-200/50">Voice recognition is provided by your browser. Try “what do you see” or “search the web for…”</p><form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); handleQuestion(question); }}><input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask what it sees or search the web…" className="min-w-0 flex-1 rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2 text-xs text-white placeholder:text-royal-300/40 focus:outline-none focus:border-gold-400/60" /><button type="submit" disabled={!question.trim()} className="rounded-xl bg-royal-500 px-3 py-2 text-xs text-white flex items-center gap-1 disabled:opacity-50"><Volume2 size={13} />Go</button></form>{message && <p className="mt-3 rounded-xl bg-galaxy-900/60 border border-gold-400/20 px-3 py-2 text-xs text-royal-100/90">{message}</p>}{searchUrl && <a href={searchUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 rounded-xl bg-accent-cyan/15 px-3 py-2 text-xs text-accent-cyan"><Globe2 size={14} />Open Google search results</a>}</section>
      <p className="mx-5 mt-3 text-center text-[10px] text-royal-200/40"><AlertTriangle size={11} className="inline mr-1" />Free AI models can miss objects and signs. Do not rely on this app for safe navigation.</p>
    </main>
  );
}
