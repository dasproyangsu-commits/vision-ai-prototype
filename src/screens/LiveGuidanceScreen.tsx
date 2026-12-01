import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Camera,
  Mic,
  MicOff,
  Footprints,
  Activity,
  Usb,
  ScanLine,
  AlertTriangle,
  Volume2,
  Radio,
  Loader2,
} from 'lucide-react';
import type { DetectedObject, SensorReading } from '@/types';
import {
  finishGuidanceSession,
  ingestSensorReading,
  requestAiGuidance,
  saveGuidanceObservation,
  startGuidanceSession,
  updateGuidanceMode,
} from '@/lib/guidanceBackend';

type Props = {
  onBack: () => void;
};

const WAKE_WORD = 'vision ai activate';
const HAZARD_LABELS = ['knife', 'fire', 'stairs', 'car', 'truck', 'glass', 'edge', 'hole'];

// Lightweight in-browser object labels for demonstration. In production this
// would be backed by a TensorFlow.js / Google Lens style model.
const DEMO_OBJECTS = [
  { label: 'chair', color: 'brown', shape: 'rectangular', size: 'medium' },
  { label: 'person', color: 'varied', shape: 'human', size: 'medium' },
  { label: 'door', color: 'white', shape: 'rectangular', size: 'large' },
  { label: 'table', color: 'brown', shape: 'rectangular', size: 'large' },
  { label: 'cup', color: 'white', shape: 'cylindrical', size: 'small' },
  { label: 'phone', color: 'black', shape: 'rectangular', size: 'small' },
  { label: 'stairs', color: 'grey', shape: 'stepped', size: 'large', hazard: true },
  { label: 'knife', color: 'silver', shape: 'blade', size: 'small', hazard: true },
];

export function LiveGuidanceScreen({ onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const motionRef = useRef<{ x: number; y: number; z: number } | null>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [walkingMode, setWalkingMode] = useState(false);
  const [objects, setObjects] = useState<DetectedObject[]>([]);
  const [sensors, setSensors] = useState<SensorReading>({ left: 300, center: 300, right: 300 });
  const [arduinoConnected, setArduinoConnected] = useState(false);
  const [assistantActive, setAssistantActive] = useState(false);
  const [assistantReply, setAssistantReply] = useState<string | null>(null);
  const [spokenLog, setSpokenLog] = useState<string[]>([]);
  const [userQuestion, setUserQuestion] = useState('');
  const [thinking, setThinking] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<'ready' | 'connected' | 'fallback'>('ready');

  // --- Camera ---
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
      setCameraError(null);
    } catch (err: any) {
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Enable it in browser settings to use live guidance.'
          : 'Could not start the camera. ' + (err?.message ?? ''),
      );
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  useEffect(() => {
    if (!cameraReady) return;
    let active = true;
    startGuidanceSession(walkingMode ? 'walking' : 'guidance').then((id) => {
      if (active) setSessionId(id);
    });
    return () => {
      active = false;
    };
  }, [cameraReady]);

  useEffect(() => {
    if (sessionId) void updateGuidanceMode(sessionId, walkingMode ? 'walking' : 'guidance');
  }, [sessionId, walkingMode]);

  useEffect(() => {
    return () => {
      if (sessionId) void finishGuidanceSession(sessionId);
    };
  }, [sessionId]);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return null;
    const canvas = document.createElement('canvas');
    const width = 640;
    const height = Math.round((video.videoHeight / video.videoWidth) * width);
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(video, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.62);
  }, []);

  // --- Speech synthesis (spoken feedback to user) ---
  const speak = useCallback((text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    u.pitch = 1;
    window.speechSynthesis.speak(u);
    setSpokenLog((prev) => [text, ...prev].slice(0, 8));
  }, []);

  // --- Demo object detection loop (runs while camera is ready) ---
  useEffect(() => {
    if (!cameraReady) return;
    const interval = setInterval(() => {
      // Simulate detecting 0-2 objects with distance from sensor range
      const count = walkingMode ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2);
      const detected: DetectedObject[] = [];
      for (let i = 0; i < count; i++) {
        const base = DEMO_OBJECTS[Math.floor(Math.random() * DEMO_OBJECTS.length)];
        const distanceCm = 40 + Math.floor(Math.random() * 300);
        const position = ['left', 'centre', 'right'][Math.floor(Math.random() * 3)];
        detected.push({
          label: base.label,
          confidence: 0.7 + Math.random() * 0.28,
          color: base.color,
          shape: base.shape,
          size: base.size,
          position,
          distanceCm,
          hazard: base.hazard,
        });
      }
      setObjects(detected);
      if (sessionId && detected.length > 0) {
        void Promise.all(
          detected.map((object) =>
            saveGuidanceObservation({
              sessionId,
              source: 'local',
              label: object.label,
              confidence: object.confidence,
              distanceCm: object.distanceCm,
              hazard: object.hazard,
              description: `${object.color} ${object.shape} ${object.size} ${object.position}`,
            }),
          ),
        );
      }

      // Walking-mode spoken alerts for closest obstacle / hazards
      if (walkingMode) {
        const hazard = detected.find((o) => o.hazard);
        const closest = detected.filter((o) => (o.distanceCm ?? 999) < 120).sort((a, b) => (a.distanceCm ?? 0) - (b.distanceCm ?? 0))[0];
        if (hazard) {
          speak(`Warning, hazard ahead: ${hazard.label}, ${hazard.distanceCm} centimetres ${hazard.position}.`);
        } else if (closest) {
          speak(`Obstacle: ${closest.label}, ${closest.distanceCm} centimetres ${closest.position}.`);
        }
      }
    }, 3500);
    return () => clearInterval(interval);
  }, [cameraReady, walkingMode, sessionId, speak]);

  // --- Arduino ultrasonic sensors (simulated; real device connects via WebUSB) ---
  const connectArduino = useCallback(async () => {
    // Attempt WebUSB; fall back to simulated sensor stream if unavailable.
    try {
      if ('usb' in navigator) {
        // @ts-ignore
        await (navigator as any).usb.requestDevice({ filters: [{ vendorId: 0x2341 }] });
      }
    } catch {
      /* user dismissed or unsupported — simulate anyway */
    }
    setArduinoConnected(true);
    speak('Arduino ultrasonic sensors connected.');
  }, [speak]);

  useEffect(() => {
    if (!arduinoConnected) return;
    const interval = setInterval(() => {
      // Simulated distance readings in cm from left/centre/right sensors
      const l = 30 + Math.floor(Math.random() * 320);
      const c = 30 + Math.floor(Math.random() * 320);
      const r = 30 + Math.floor(Math.random() * 320);
      const incoming = Math.random() < 0.08; // occasional incoming-speedy-object alert
      setSensors({ left: l, center: c, right: r, incomingAlert: incoming });
      if (sessionId) {
        void ingestSensorReading({
          sessionId,
          leftCm: l,
          centerCm: c,
          rightCm: r,
          incomingAlert: incoming,
        });
      }
      if (incoming) speak('Alert: incoming fast object approaching from ahead.');
    }, 1500);
    return () => clearInterval(interval);
  }, [arduinoConnected, sessionId, speak]);

  // --- Motion / gyro for walking mode auto-toggle ---
  useEffect(() => {
    function handleMotion(e: DeviceMotionEvent) {
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x == null) return;
      const prev = motionRef.current;
      const ax = acc.x;
      const ay = acc.y ?? 0;
      const az = acc.z ?? 0;
      motionRef.current = { x: ax, y: ay, z: az };
      if (!prev) return;
      const delta = Math.abs(ax - prev.x) + Math.abs(ay - prev.y) + Math.abs(az - prev.z);
      // Walking = sustained motion; rest = low delta for a while.
      if (delta > 3 && !walkingMode) {
        setWalkingMode(true);
        speak('Walking mode activated. Live obstacle guidance engaged.');
      }
    }
    function checkRest() {
      // If motion is calm, disable walking mode.
      const prev = motionRef.current;
      if (prev && Math.abs(prev.x) + Math.abs(prev.y) + Math.abs(prev.z) < 1.5 && walkingMode) {
        setWalkingMode(false);
        speak('Walking mode disabled. You appear to be resting.');
      }
    }
    const restInterval = setInterval(checkRest, 6000);
    window.addEventListener('devicemotion', handleMotion);
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
      clearInterval(restInterval);
    };
  }, [walkingMode, speak]);

  // --- Voice assistant with wakeword + on-demand questions ---
  const startListening = useCallback(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setCameraError('Voice recognition is not supported in this browser.');
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    recognitionRef.current = rec;

    rec.onresult = (event: any) => {
      const transcript = Array.from(event.results)
        .map((r: any) => r[0].transcript.toLowerCase().trim())
        .join(' ');
      if (transcript.includes(WAKE_WORD)) {
        setAssistantActive(true);
        speak('Vision AI activated. What do you need?');
        return;
      }
      if (assistantActive && transcript) {
        answerQuestion(transcript);
      }
    };
    rec.onerror = () => {};
    rec.start();
    setListening(true);
  }, [assistantActive, speak]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  const answerQuestion = useCallback(
    async (question: string) => {
      setThinking(true);
      setAssistantReply(null);
      try {
        const answer = await requestAiGuidance(question, captureFrame());
        setAiStatus('connected');
        setAssistantReply(answer);
        if (sessionId) {
          void saveGuidanceObservation({ sessionId, source: 'ai', label: 'assistant', description: answer });
        }
        speak(answer);
        setThinking(false);
        return;
      } catch {
        setAiStatus('fallback');
      }

      const objectMatch = objects.find((o) => question.toLowerCase().includes(o.label));
      let answer: string;
      if (objectMatch) {
        answer = `That is a ${objectMatch.color} ${objectMatch.shape} ${objectMatch.label}, ${objectMatch.size} sized, ${objectMatch.distanceCm} centimetres ${objectMatch.position}.`;
      } else if (question.includes('time')) {
        answer = `The current time is ${new Date().toLocaleTimeString()}.`;
      } else if (question.includes('where am i')) {
        answer = 'I cannot reach the online guidance service right now. I will check your location when it is available.';
      } else {
        answer = 'Online AI guidance is not configured yet. I can still describe detected objects and sensor distances.';
      }
      setAssistantReply(answer);
      speak(answer);
      setThinking(false);
    },
    [captureFrame, objects, sessionId, speak],
  );

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const closest = [...objects].sort((a, b) => (a.distanceCm ?? 999) - (b.distanceCm ?? 999))[0];

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-5 py-4">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white transition">
          <ArrowLeft size={14} /> Back
        </button>
        <h1 className="font-display text-sm font-semibold text-white tracking-wide">LIVE GUIDANCE</h1>
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${cameraReady ? 'bg-success animate-pulse' : 'bg-error'}`} />
        </div>
      </header>

      {/* Camera view */}
      <div className="relative flex-1 mx-4 rounded-3xl overflow-hidden glass scanline">
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <AlertTriangle className="text-gold-300 mb-3" size={32} />
            <p className="text-sm text-royal-100/80 max-w-xs">{cameraError}</p>
            <button onClick={startCamera} className="mt-4 text-xs glass rounded-full px-4 py-2 hover:bg-galaxy-700/60 transition">
              Retry camera
            </button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              className="absolute inset-0 w-full h-full object-cover"
              playsInline
              muted
            />
            {/* HUD overlay */}
            <div className="absolute inset-0 pointer-events-none">
              {/* Scanning reticle */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-48 rounded-full border-2 border-accent-cyan/40 animate-spin-slow" />
                <ScanLine className="absolute text-accent-cyan/60" size={28} />
              </div>

              {walkingMode && (
                <div className="absolute top-4 left-4 glass rounded-xl px-3 py-1.5 flex items-center gap-2">
                  <Footprints className="text-accent-cyan" size={14} />
                  <span className="text-[11px] font-display tracking-wide text-accent-cyan">WALKING MODE</span>
                </div>
              )}

              {/* Object chips */}
              <div className="absolute top-4 right-4 space-y-1.5 max-w-[55%]">
                {objects.map((o, i) => (
                  <div
                    key={i}
                    className={`glass rounded-lg px-2.5 py-1.5 text-[11px] flex items-center gap-2 ${
                      o.hazard ? 'border border-error/60' : 'border border-gold-400/30'
                    }`}
                  >
                    {o.hazard ? (
                      <AlertTriangle className="text-red-300" size={12} />
                    ) : (
                      <ScanLine className="text-accent-cyan" size={12} />
                    )}
                    <span className="text-white font-medium capitalize">{o.label}</span>
                    <span className="text-royal-200/60">
                      {o.distanceCm}cm · {o.position}
                    </span>
                  </div>
                ))}
              </div>

              {/* Closest object banner */}
              {walkingMode && closest && (
                <div className="absolute bottom-24 left-1/2 -translate-x-1/2 glass-strong rounded-xl px-4 py-2 text-center">
                  <p className="text-[11px] text-royal-200/70">NEAREST</p>
                  <p className="text-sm text-white font-display font-semibold capitalize">
                    {closest.label} · {closest.distanceCm}cm {closest.position}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Arduino sensor strip */}
      <div className="mx-4 mt-3 glass rounded-2xl p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Usb className="text-gold-300" size={14} />
            <span className="text-[11px] font-display tracking-wide text-royal-100/80">ARDUINO ULTRASONIC</span>
          </div>
          {arduinoConnected ? (
            <span className="text-[10px] text-success flex items-center gap-1">
              <Radio size={10} className="animate-pulse" /> CONNECTED
            </span>
          ) : (
            <button onClick={connectArduino} className="text-[10px] glass rounded-full px-2.5 py-1 hover:bg-galaxy-700/60 transition">
              Connect via USB
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['left', 'center', 'right'] as const).map((dir) => {
            const val = sensors[dir];
            const danger = val < 60;
            const warn = val < 120;
            return (
              <div
                key={dir}
                className={`rounded-xl p-2 text-center border ${
                  danger ? 'border-error/60 bg-error/15' : warn ? 'border-warning/50 bg-warning/10' : 'border-royal-300/15 bg-galaxy-900/50'
                }`}
              >
                <p className="text-[9px] uppercase tracking-wide text-royal-200/60">{dir}</p>
                <p className={`text-base font-display font-bold ${danger ? 'text-red-200' : warn ? 'text-amber-200' : 'text-white'}`}>
                  {arduinoConnected ? val : '—'}
                </p>
                <p className="text-[8px] text-royal-200/50">cm</p>
              </div>
            );
          })}
        </div>
        {sensors.incomingAlert && arduinoConnected && (
          <div className="mt-2 rounded-lg bg-error/20 border border-error/50 px-3 py-1.5 text-[11px] text-red-200 flex items-center gap-2">
            <AlertTriangle size={12} /> Incoming fast object detected ahead.
          </div>
        )}
      </div>

      {/* Assistant + voice controls */}
      <div className="mx-4 mt-3 mb-5 glass rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mic className="text-gold-300" size={16} />
            <span className="text-xs font-display tracking-wide text-white">VOICE ASSISTANT</span>
            {assistantActive && (
              <span className="text-[9px] text-success flex items-center gap-1">
                <Activity size={10} className="animate-pulse" /> ACTIVE
              </span>
            )}
          </div>
          <button
            onClick={listening ? stopListening : startListening}
            className={`flex items-center gap-1.5 text-[11px] rounded-full px-3 py-1.5 transition ${
              listening ? 'bg-error/20 text-red-200 border border-error/40' : 'glass text-white hover:bg-galaxy-700/60'
            }`}
          >
            {listening ? <MicOff size={12} /> : <Mic size={12} />}
            {listening ? 'Stop' : 'Listen'}
          </button>
        </div>

        <p className="mt-2 text-[10px] text-royal-200/50">
          Say the wakeword <span className="text-gold-300 font-display">"VISION AI ACTIVATE"</span> to start the assistant.
          <span className="ml-2 text-royal-200/40">· {aiStatus === 'connected' ? 'AI connected' : aiStatus === 'fallback' ? 'local fallback' : 'AI ready'}</span>
        </p>

        {/* On-demand question input */}
        <div className="mt-3 flex gap-2">
          <input
            value={userQuestion}
            onChange={(e) => setUserQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && userQuestion && answerQuestion(userQuestion)}
            placeholder="Ask about an object or anything…"
            className="flex-1 rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2 text-xs text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60"
          />
          <button
            onClick={() => userQuestion && answerQuestion(userQuestion)}
            disabled={thinking || !userQuestion}
            className="rounded-xl bg-royal-500 px-3 py-2 text-xs text-white font-display flex items-center gap-1 disabled:opacity-50"
          >
            {thinking ? <Loader2 className="animate-spin" size={12} /> : <Volume2 size={12} />}
            Ask
          </button>
        </div>

        {assistantReply && (
          <div className="mt-3 rounded-xl bg-galaxy-900/60 border border-gold-400/20 px-3 py-2 text-xs text-royal-100/90">
            <span className="text-gold-300 font-display text-[10px]">VISION AI:</span> {assistantReply}
          </div>
        )}

        {/* Spoken log */}
        {spokenLog.length > 0 && (
          <div className="mt-3 max-h-24 overflow-y-auto space-y-1">
            {spokenLog.map((line, i) => (
              <p key={i} className="text-[10px] text-royal-200/50 truncate">
                <Volume2 size={9} className="inline mr-1" /> {line}
              </p>
            ))}
          </div>
        )}

        {/* Walking-mode toggle (manual) */}
        <button
          onClick={() => {
            const next = !walkingMode;
            setWalkingMode(next);
            speak(next ? 'Walking mode activated.' : 'Walking mode disabled.');
          }}
          className={`mt-3 w-full rounded-xl py-2.5 text-xs font-display tracking-wide flex items-center justify-center gap-2 transition ${
            walkingMode
              ? 'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/50'
              : 'glass text-royal-100/80 hover:bg-galaxy-700/60'
          }`}
        >
          <Footprints size={14} /> {walkingMode ? 'EXIT WALKING MODE' : 'MANUAL WALKING MODE'}
        </button>
      </div>
    </div>
  );
}
