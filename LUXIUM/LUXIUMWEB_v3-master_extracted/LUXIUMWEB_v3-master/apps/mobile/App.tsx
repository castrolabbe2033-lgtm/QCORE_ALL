import { useState } from 'react';

import { StatusBar } from 'expo-status-bar';

import LandingScreen from './screens/LandingScreen';
import LoginScreen from './screens/LoginScreen';
import ClientDashboard from './screens/ClientDashboard';
import ProDashboard from './screens/ProDashboard';
import { setToken } from './services/api';

type Screen = 'landing' | 'login' | 'client' | 'pro';

export default function App() {
  const [screen, setScreen] = useState<Screen>('landing');

  const handleLogin = (role: 'Cliente' | 'Profesional') => {
    setScreen(role === 'Cliente' ? 'client' : 'pro');
  };

  const handleLogout = () => {
    setToken(null);
    setScreen('landing');
  };

  return (
    <>
      <StatusBar style="light" />
      {screen === 'landing' && <LandingScreen onNavigate={(s) => setScreen(s as Screen)} />}
      {screen === 'login' && <LoginScreen onBack={() => setScreen('landing')} onLogin={handleLogin} />}
      {screen === 'client' && <ClientDashboard onLogout={handleLogout} />}
      {screen === 'pro' && <ProDashboard onLogout={handleLogout} />}
    </>
  );
}
