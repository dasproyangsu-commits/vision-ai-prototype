import { useState } from 'react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { GalaxyBackground } from '@/components/GalaxyBackground';
import { WelcomeScreen } from '@/screens/WelcomeScreen';
import { AuthScreen } from '@/screens/AuthScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { LiveGuidanceScreen } from '@/screens/LiveGuidanceScreen';
import { KnownObjectsScreen } from '@/screens/KnownObjectsScreen';
import { VoiceAssistantScreen } from '@/screens/VoiceAssistantScreen';
import { SosScreen } from '@/screens/SosScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import type { AppScreen } from '@/types';

function AppInner() {
  const { user, loading } = useAuth();
  const [introStep, setIntroStep] = useState<'welcome' | 'auth'>('welcome');
  const [screen, setScreen] = useState<AppScreen>('home');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-10 w-10 rounded-full border-2 border-gold-400/30 border-t-gold-400 animate-spin" />
      </div>
    );
  }

  // Not signed in → show the one-time intro (welcome → auth).
  if (!user) {
    return (
      <>
        <GalaxyBackground variant="welcome" />
        {introStep === 'welcome' ? (
          <WelcomeScreen onContinue={() => setIntroStep('auth')} />
        ) : (
          <AuthScreen onBack={() => setIntroStep('welcome')} />
        )}
      </>
    );
  }

  // Signed in → main app.
  let content;
  switch (screen) {
    case 'live-guidance':
      content = <LiveGuidanceScreen onBack={() => setScreen('home')} />;
      break;
    case 'known-objects':
      content = <KnownObjectsScreen onBack={() => setScreen('home')} />;
      break;
    case 'voice-assistant':
      content = <VoiceAssistantScreen onBack={() => setScreen('home')} />;
      break;
    case 'sos':
      content = <SosScreen onBack={() => setScreen('home')} />;
      break;
    case 'profile':
      content = <ProfileScreen onBack={() => setScreen('home')} />;
      break;
    default:
      content = <HomeScreen onNavigate={setScreen} />;
  }

  return (
    <>
      <GalaxyBackground variant="app" />
      {content}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
