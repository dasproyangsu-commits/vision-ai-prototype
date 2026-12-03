import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, CameraOff, Mic, MicOff, Footprints, AlertTriangle, Volume2, Loader2, ScanLine, Globe2 } from 'lucide-react';
import type { DetectedObject } from '@/types';
import { analyzeScene, finishGuidanceSession, requestAiGuidance, saveGuidanceObservation, startGuidanceSession } from '@/lib/guidanceBackend';

type Props = { onBack: () => void };

export function LiveGuidanceScreen({ onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const analyzingRef = useRef(false);
  const lastAlertRef = useRef('');
  const sessionRef = useRef<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [objects, setObjects] = useState<DetectedObject[]>([]);
  const [recognizedText, setRecognizedText] = useState('');
  const [recognizedSigns, setRecognizedSigns] = useState<string[]>([]);
  const [sceneSummary, setSceneSummary] = useState('Point the camera at a scene to begin.');
  const [listening, setListening] = useState(false);
  const [walkingMode, setWalkingMode] = useState(false);
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [thinking, setThinking] = useState(false);
  const [aiStatus, setAiStatus] = useState('Waiting for camera');
  const [sessionId, setSessionId] = useState<string | null>(null);

  const speak = useCallback((text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }, []);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setCameraError(null);
      setAiStatus('Camera ready · starting scene analysis');
    } catch (error) {
      const err = error as DOMException;
      setCameraError(err.name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in your browser settings.' : `Could not start the camera: ${err.message}`);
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

  useEffect(() => {
    if (!cameraReady) return;
    let mounted = true;
    void startGuidanceSession(walkingMode ? 'walking' : 'guidance').then((id) => {
      if (mounted) {
        sessionRef.current = id;
        setSessionId(id);
      } else if (id) void finishGuidanceSession(id);
    });
    return () => {
      mounted = false;
      if (sessionRef.current) void finishGuidanceSession(sessionRef.current);
      sessionRef.current = null;
    };
  }, [cameraReady, walkingMode]);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return null;
    const canvas = document.createElement('canvas');
    const width = Math.min(960, video.videoWidth);
    canvas.width = width;
    canvas.height = Math.round((video.videoHeight / video.videoWidth) * width);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.7);
  }, []);

  useEffect(() => {
    if (!cameraReady) return;
    const analyze = async () => {
      if (analyzingRef.current) return;
      const imageData = captureFrame();
      if (!imageData) return;
      analyzingRef.current = true;
      setAiStatus('Analyzing camera image…');
      try {
        const result = await analyzeScene(imageData);
        setObjects(result.objects);
        setRecognizedText(result.text);
        setRecognizedSigns(result.signs);
        setSceneSummary(result.summary || 'Scene analyzed.');
        setAiStatus('Live AI analysis · updates every few seconds');
        const hazard = result.objects.find((object) => object.hazard);
        if (walkingMode && hazard) {
          const alert = `${hazard.label}:${hazard.position ?? ''}`;
          if (lastAlertRef.current !== alert) speak(`Caution. ${hazard.label}${hazard.position ? `, ${hazard.position}` : ''}. ${result.summary}`);
          lastAlertRef.current = alert;
        } else {
          lastAlertRef.current = '';
        }
        if (sessionRef.current) {
          for (const object of result.objects.slice(0, 8)) {
            void saveGuidanceObservation({ sessionId: sessionRef.current, source: 'ai', label: object.label, confidence: object.confidence, hazard: object.hazard, description: [object.position, object.color, object.shape].filter(Boolean).join(', ') });
          }
        }
      } catch (error) {
        setAiStatus(error instanceof Error ? error.message : 'AI analysis unavailable. Check your connection and server setup.');
      } finally {
        analyzingRef.current = false;
      }
    };
    void analyze();
    const timer = window.setInterval(() => void analyze(), 5000);
    return () => window.clearInterval(timer);
  }, [cameraReady, captureFrame, walkingMode, speak]);

  const answerQuestion = useCallback(async (rawQuestion: string) => {
    const prompt = rawQuestion.trim();
    if (!prompt || thinking) return;
    setQuestion(prompt);
    setThinking(true);
    setReply('');
    try {
      const answer = await requestAiGuidance(prompt, captureFrame());
      setReply(answer);
      setAiStatus(/web search/i.test(prompt) || /search (the )?web|look up|latest|news|weather/i.test(prompt) ? 'AI assistant · web search enabled' : 'AI assistant connected');
      speak(answer);
      if (sessionRef.current) void saveGuidanceObservation({ sessionId: sessionRef.current, source: 'ai', label: 'assistant', description: answer });
    } catch (error) {
      setReply(error instanceof Error ? error.message : 'The AI assistant could not answer. Check your connection and configuration.');
    } finally {
      setThinking(false);
    }
  }, [captureFrame, speak, thinking]);

  const toggleListening = useCallback(() => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setReply('Speech recognition is not supported in this browser. You can type your question instead.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (typeof transcript === 'string') void answerQuestion(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }, [answerQuestion, listening]);

  return (
    <main className="relative min-h-screen flex flex-col pb-6">
      <header className="flex items-center justify-between px-5 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white"><ArrowLeft size={14} /> Back</button>
        <h1 className="font-display text-sm font-semibold text-white tracking-wide">LIVE VISION AID</h1>
        <span className={`h-2 w-2 rounded-full ${cameraReady ? 'bg-success animate-pulse' : 'bg-error'}`} aria-label={cameraReady ? 'Camera active' : 'Camera off'} />
      </header>

      <section className="relative mx-4 min-h-[42vh] rounded-3xl overflow-hidden glass scanline" aria-label="Live camera and AI analysis">
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"><CameraOff className="text-gold-300 mb-3" size={32} /><p className="text-sm text-royal-100/80">{cameraError}</p><button onClick={() => void startCamera()} className="mt-4 glass rounded-full px-4 py-2 text-xs">Retry camera</button></div>
        ) : (
          <>
            <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted aria-label="Camera preview" />
            {!objects.length && <div className="absolute inset-0 flex items-center justify-center pointer-events-none"><ScanLine className="text-accent-cyan/70" size={38} /></div>}
            <div className="absolute top-3 left-3 right-3 flex flex-wrap gap-2 pointer-events-none">
              {objects.map((object, index) => <span key={`${object.label}-${index}`} className={`glass rounded-lg px-2.5 py-1.5 text-xs text-white ${object.hazard ? 'border border-error/70' : ''}`}>{object.hazard && <AlertTriangle size={12} className="inline mr-1 text-red-300" />}{object.label}{object.position ? ` · ${object.position}` : ''} · {Math.round(object.confidence * 100)}%</span>)}
            </div>
            <p className="absolute bottom-3 left-3 right-3 glass rounded-xl px-3 py-2 text-xs text-white">{sceneSummary}</p>
          </>
        )}
      </section>

      <section className="mx-4 mt-3 glass rounded-2xl p-4 space-y-3">
        <p className="text-[11px] text-royal-200/70 flex items-center gap-2"><Camera size={13} /> {aiStatus}. Camera images are sent to the configured AI service for analysis.</p>
        {(recognizedText || recognizedSigns.length > 0) && <div className="text-xs text-white space-y-1"><p className="font-display text-gold-300">READING & SIGNS</p>{recognizedText && <p className="whitespace-pre-wrap">{recognizedText}</p>}{recognizedSigns.map((sign, index) => <p key={`${sign}-${index}`}>Sign: {sign}</p>)}</div>}
        <div className="flex items-center justify-between gap-3">
          <button onClick={() => setWalkingMode((value) => !value)} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs ${walkingMode ? 'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/50' : 'glass text-white'}`}><Footprints size={14} />{walkingMode ? 'Walking alerts on' : 'Enable walking alerts'}</button>
          <span className="text-[10px] text-royal-200/50">AI results can be delayed or incorrect</span>
        </div>
      </section>

      <section className="mx-4 mt-3 glass rounded-2xl p-4">
        <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Mic className="text-gold-300" size={16} /><span className="text-xs font-display tracking-wide text-white">VOICE AI ASSISTANT</span></div><button onClick={toggleListening} className={`flex items-center gap-1.5 text-xs rounded-full px-3 py-1.5 ${listening ? 'bg-error/20 text-red-200' : 'glass text-white'}`}>{listening ? <MicOff size={12} /> : <Mic size={12} />}{listening ? 'Stop listening' : 'Speak'}</button></div>
        <p className="mt-2 text-[10px] text-royal-200/50">Ask what the camera sees, ask it to read a sign, or request a web search. Microphone starts only when you tap Speak.</p>
        <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void answerQuestion(question); }}>
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a question or say 'search the web for…'" className="min-w-0 flex-1 rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2 text-xs text-white placeholder:text-royal-300/40 focus:outline-none focus:border-gold-400/60" />
          <button type="submit" disabled={thinking || !question.trim()} className="rounded-xl bg-royal-500 px-3 py-2 text-xs text-white flex items-center gap-1 disabled:opacity-50">{thinking ? <Loader2 className="animate-spin" size={13} /> : /search|web|latest|news|weather/i.test(question) ? <Globe2 size={13} /> : <Volume2 size={13} />}Ask</button>
        </form>
        {reply && <p className="mt-3 rounded-xl bg-galaxy-900/60 border border-gold-400/20 px-3 py-2 text-xs text-royal-100/90">{reply}</p>}
      </section>
      <p className="mx-5 mt-3 text-center text-[10px] text-royal-200/40">Not a substitute for a mobility aid or emergency services. Confirm hazards independently where possible.</p>
      {sessionId && <span className="sr-only">Guidance session active</span>}
    </main>
  );
}
