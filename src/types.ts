export type AppScreen =
  | 'welcome'
  | 'auth'
  | 'home'
  | 'live-guidance'
  | 'known-objects'
  | 'voice-assistant'
  | 'sos'
  | 'profile';

export type DetectedObject = {
  label: string;
  confidence: number;
  color?: string;
  shape?: string;
  size?: string;
  position?: string;
  distanceCm?: number;
  hazard?: boolean;
};

export type SensorReading = {
  left: number;
  center: number;
  right: number;
  incomingAlert?: boolean;
};
