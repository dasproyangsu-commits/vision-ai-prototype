import { supabase } from '@/lib/supabase';
import type { DetectedObject } from '@/types';

export async function startGuidanceSession(mode: 'guidance' | 'walking') {
  const { data, error } = await supabase
    .from('guidance_sessions')
    .insert({ mode, device_label: navigator.userAgent.slice(0, 200) })
    .select('id')
    .maybeSingle();
  if (error || !data) return null;
  return data.id as string;
}

export async function finishGuidanceSession(sessionId: string) {
  await supabase.from('guidance_sessions').update({ ended_at: new Date().toISOString() }).eq('id', sessionId);
}

export async function updateGuidanceMode(sessionId: string, mode: 'guidance' | 'walking') {
  await supabase.from('guidance_sessions').update({ mode }).eq('id', sessionId);
}

export async function saveGuidanceObservation(input: {
  sessionId: string;
  source: 'local' | 'ai' | 'known_object';
  label: string;
  description?: string;
  confidence?: number;
  distanceCm?: number;
  hazard?: boolean;
}) {
  await supabase.from('guidance_observations').insert({
    session_id: input.sessionId,
    source: input.source,
    label: input.label,
    description: input.description ?? null,
    confidence: input.confidence ?? null,
    distance_cm: input.distanceCm ?? null,
    hazard: input.hazard ?? false,
  });
}

export async function ingestSensorReading(input: {
  sessionId: string;
  leftCm: number;
  centerCm: number;
  rightCm: number;
  incomingAlert: boolean;
}) {
  const { data, error } = await supabase.functions.invoke('sensor-ingest', { body: input });
  if (error || data?.error) return false;
  return data?.saved === true;
}

export type SceneAnalysis = { summary: string; objects: DetectedObject[]; text: string; signs: string[] };

export async function analyzeScene(imageData: string): Promise<SceneAnalysis> {
  const { data, error } = await supabase.functions.invoke('ai-guidance', {
    body: { mode: 'analyze', imageData },
  });
  if (error || data?.error) throw new Error(data?.error ?? 'Live AI scene analysis is unavailable.');
  const objects = Array.isArray(data?.objects) ? data.objects.filter((item: any) => typeof item?.label === 'string').map((item: any) => ({
    label: item.label.slice(0, 80),
    confidence: Math.max(0, Math.min(1, Number(item.confidence) || 0)),
    position: typeof item.position === 'string' ? item.position : undefined,
    color: typeof item.color === 'string' ? item.color : undefined,
    shape: typeof item.shape === 'string' ? item.shape : undefined,
    hazard: item.hazard === true,
  })) : [];
  return {
    summary: typeof data?.summary === 'string' ? data.summary : '',
    objects,
    text: typeof data?.text === 'string' ? data.text.slice(0, 1500) : '',
    signs: Array.isArray(data?.signs) ? data.signs.filter((item: unknown) => typeof item === 'string').slice(0, 8) : [],
  };
}

export async function requestAiGuidance(question: string, imageData: string | null) {
  const { data, error } = await supabase.functions.invoke('ai-guidance', {
    body: { mode: 'ask', question, imageData },
  });
  if (error || typeof data?.answer !== 'string') throw new Error(data?.error ?? 'AI guidance is unavailable.');
  return data.answer as string;
}

export async function notifySos(sosEventId: string) {
  const { data, error } = await supabase.functions.invoke('notify-sos', { body: { sosEventId } });
  if (error || data?.error) throw new Error(data?.error ?? 'SOS notification is unavailable.');
  return { sent: typeof data?.sent === 'number' ? data.sent : 0, queued: typeof data?.queued === 'number' ? data.queued : 0 };
}
