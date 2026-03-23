import { useState, useCallback } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as api from '../services/api';
import Logo from '../components/Logo';
import AppFooter from '../components/AppFooter';

interface Props {
  onBack: () => void;
  onLogin: (role: 'Cliente' | 'Profesional') => void;
}

// Google OAuth helper for web
function triggerGoogleSignIn(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      reject(new Error('Google Sign-In solo disponible en web'));
      return;
    }
    const clientId = (window as any).__GOOGLE_CLIENT_ID;
    if (!clientId || clientId === 'YOUR_GOOGLE_CLIENT_ID_HERE') {
      reject(new Error('Configura GOOGLE_CLIENT_ID en .env del servidor'));
      return;
    }
    const script = document.getElementById('gsi-script') || document.createElement('script');
    if (!script.id) {
      script.id = 'gsi-script';
      (script as HTMLScriptElement).src = 'https://accounts.google.com/gsi/client';
      (script as HTMLScriptElement).async = true;
      document.head.appendChild(script);
    }
    const init = () => {
      const google = (window as any).google;
      if (!google?.accounts?.id) { reject(new Error('SDK de Google no cargó')); return; }
      google.accounts.id.initialize({
        client_id: clientId,
        callback: (response: any) => {
          if (response.credential) resolve(response.credential);
          else reject(new Error('No se obtuvo credencial de Google'));
        },
      });
      google.accounts.id.prompt((notification: any) => {
        if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
          // Fallback: render a hidden button and click it
          const div = document.createElement('div');
          div.style.position = 'fixed';
          div.style.top = '50%';
          div.style.left = '50%';
          div.style.transform = 'translate(-50%, -50%)';
          div.style.zIndex = '99999';
          document.body.appendChild(div);
          google.accounts.id.renderButton(div, { theme: 'filled_black', size: 'large', text: 'continue_with' });
          setTimeout(() => {
            const btn = div.querySelector('[role="button"]') as HTMLElement;
            if (btn) btn.click();
            else setTimeout(() => document.body.removeChild(div), 100);
          }, 300);
          // Cleanup after some time
          setTimeout(() => { if (div.parentNode) document.body.removeChild(div); }, 30000);
        }
      });
    };
    if ((window as any).google?.accounts?.id) init();
    else (script as HTMLScriptElement).onload = init;
  });
}

export default function LoginScreen({ onBack, onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'Cliente' | 'Profesional'>('Cliente');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = useCallback(async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const idToken = await triggerGoogleSignIn();
      const res = await api.googleAuth(idToken, role === 'Profesional' ? 'professional' : 'client');
      api.setToken(res.accessToken);
      onLogin(res.user.role === 'professional' ? 'Profesional' : 'Cliente');
    } catch (err: any) {
      setError(err.message || 'Error con Google');
    } finally {
      setGoogleLoading(false);
    }
  }, [role, onLogin]);

  const submit = async () => {
    const mail = email.trim().toLowerCase();
    if (!mail || !mail.includes('@')) { setError('Ingresa un correo válido.'); return; }
    if (password.length < 4) { setError('Mínimo 4 caracteres en la clave.'); return; }
    if (mode === 'register' && (!firstName.trim() || !lastName.trim())) {
      setError('Completa nombre y apellido.'); return;
    }
    setError('');
    setLoading(true);
    try {
      let res: api.AuthResponse;
      if (mode === 'register') {
        res = await api.register({
          email: mail,
          password,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          role: role === 'Profesional' ? 'professional' : 'client',
        });
      } else {
        res = await api.login(mail, password);
      }
      api.setToken(res.accessToken);
      onLogin(res.user.role === 'professional' ? 'Profesional' : 'Cliente');
    } catch (err: any) {
      setError(err.message || 'Error de conexión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={s.scroll}>
      {/* Top bar */}
      <View style={s.topBar}>
        <Pressable onPress={onBack}><Text style={s.backText}>← Volver</Text></Pressable>
        <Logo size="sm" />
        <View style={{ width: 60 }} />
      </View>

      <View style={s.card}>
        <Text style={s.title}>{mode === 'login' ? 'Bienvenido de vuelta' : 'Crear cuenta'}</Text>
        <Text style={s.sub}>{mode === 'login' ? 'Ingresa tus credenciales para acceder.' : 'Completa tus datos para registrarte.'}</Text>

        {/* Role selector */}
        <View style={s.roleRow}>
          {(['Cliente', 'Profesional'] as const).map((r) => (
            <Pressable key={r} style={[s.roleBtn, r === role && s.roleBtnOn]} onPress={() => setRole(r)}>
              <Text style={[s.roleTxt, r === role && s.roleTxtOn]}>{r === 'Cliente' ? '👤 Cliente' : '✂️ Profesional'}</Text>
            </Pressable>
          ))}
        </View>

        {mode === 'register' && (
          <>
            <View style={s.field}>
              <Text style={s.label}>Nombre</Text>
              <TextInput value={firstName} onChangeText={setFirstName} placeholder="Tu nombre" placeholderTextColor="#6b5e52" style={s.input} />
            </View>
            <View style={s.field}>
              <Text style={s.label}>Apellido</Text>
              <TextInput value={lastName} onChangeText={setLastName} placeholder="Tu apellido" placeholderTextColor="#6b5e52" style={s.input} />
            </View>
          </>
        )}

        {/* Fields */}
        <View style={s.field}>
          <Text style={s.label}>Correo electronico</Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="nombre@correo.cl" placeholderTextColor="#6b5e52" style={s.input} autoCapitalize="none" keyboardType="email-address" />
        </View>
        <View style={s.field}>
          <Text style={s.label}>Contrasena</Text>
          <TextInput value={password} onChangeText={setPassword} placeholder="Ingresa tu clave" placeholderTextColor="#6b5e52" style={s.input} secureTextEntry />
        </View>

        <Pressable><Text style={s.forgot}>Olvidaste tu contrasena?</Text></Pressable>

        {error ? <Text style={s.error}>{error}</Text> : null}

        <Pressable style={s.btn} onPress={submit} disabled={loading}>
          {loading ? <ActivityIndicator color="#0c0a09" /> : <Text style={s.btnTxt}>{mode === 'login' ? `Entrar como ${role.toLowerCase()}` : 'Crear cuenta'}</Text>}
        </Pressable>

        {/* Separator */}
        <View style={s.sep}><View style={s.sepLine} /><Text style={s.sepText}>o</Text><View style={s.sepLine} /></View>

        {/* Google Sign-In */}
        <Pressable style={s.btnGoogleAuth} onPress={handleGoogleSignIn} disabled={googleLoading}>
          {googleLoading ? (
            <ActivityIndicator color="#faf6f1" />
          ) : (
            <View style={s.googleRow}>
              <Text style={s.googleIcon}>G</Text>
              <Text style={s.btnGoogleAuthTxt}>Continuar con Google</Text>
            </View>
          )}
        </Pressable>

        {/* Toggle mode */}
        <Pressable style={s.btnToggle} onPress={() => setMode(mode === 'login' ? 'register' : 'login')}>
          <Text style={s.btnToggleTxt}>{mode === 'login' ? 'Crear una cuenta nueva' : 'Ya tengo cuenta'}</Text>
        </Pressable>

        {/* Demo hint */}
        <View style={s.demo}>
          <Text style={s.demoTitle}>Admin</Text>
          <Text style={s.demoTxt}>Cliente: admin@luxium.cl / 1234</Text>
          <Text style={s.demoTxt}>Profesional: admin-pro@luxium.cl / 1234</Text>
          <Text style={[s.demoTitle, { marginTop: 8 }]}>Demo</Text>
          <Text style={s.demoTxt}>Clientes: maria@demo.cl, francisca@demo.cl, diego@demo.cl, catalina@demo.cl, sebastian@demo.cl</Text>
          <Text style={s.demoTxt}>Profesionales: carlos@demo.cl, valentina@demo.cl, andres@demo.cl, camila@demo.cl, rodrigo@demo.cl</Text>
          <Text style={s.demoTxt}>Contraseña demo: demo1234</Text>
        </View>
      </View>

      <AppFooter />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0c0a09' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 },
  backText: { fontSize: 15, fontWeight: '600', color: '#f5a623' },
  topLogo: { fontSize: 20, fontWeight: '900', color: '#f5a623' },

  card: { width: '100%', maxWidth: 440, alignSelf: 'center', padding: 32, borderRadius: 28, backgroundColor: '#1c1714', borderWidth: 1, borderColor: '#2e251e', gap: 18 },
  title: { fontSize: 28, fontWeight: '900', color: '#faf6f1' },
  sub: { fontSize: 15, lineHeight: 23, color: '#a89a8c' },

  roleRow: { flexDirection: 'row', gap: 10 },
  roleBtn: { flex: 1, paddingVertical: 14, borderRadius: 14, borderWidth: 1.5, borderColor: '#3a2f26', alignItems: 'center' },
  roleBtnOn: { backgroundColor: '#f5a623', borderColor: '#f5a623' },
  roleTxt: { fontSize: 15, fontWeight: '700', color: '#d4c8bc' },
  roleTxtOn: { color: '#0c0a09' },

  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: '700', color: '#c9b9a8', textTransform: 'uppercase', letterSpacing: 0.8 },
  input: { height: 52, borderRadius: 14, borderWidth: 1, borderColor: '#3a2f26', backgroundColor: '#0c0a09', paddingHorizontal: 16, fontSize: 16, color: '#faf6f1' },

  forgot: { fontSize: 14, fontWeight: '600', color: '#f5a623', alignSelf: 'flex-end' },
  error: { fontSize: 14, color: '#ff8a7a' },

  btn: { height: 54, borderRadius: 16, backgroundColor: '#f5a623', alignItems: 'center', justifyContent: 'center' },
  btnTxt: { fontSize: 16, fontWeight: '800', color: '#0c0a09' },

  sep: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sepLine: { flex: 1, height: 1, backgroundColor: '#2e251e' },
  sepText: { fontSize: 13, color: '#6b5e52' },

  btnGoogle: { height: 52, borderRadius: 16, borderWidth: 1.5, borderColor: '#3a2f26', alignItems: 'center', justifyContent: 'center' },
  btnGoogleTxt: { fontSize: 15, fontWeight: '700', color: '#d4c8bc' },

  btnGoogleAuth: { height: 52, borderRadius: 16, backgroundColor: '#1a1a2e', borderWidth: 1.5, borderColor: '#4285f4', alignItems: 'center', justifyContent: 'center' },
  btnGoogleAuthTxt: { fontSize: 15, fontWeight: '700', color: '#faf6f1' },
  googleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  googleIcon: { fontSize: 20, fontWeight: '900', color: '#4285f4' },

  btnToggle: { height: 52, borderRadius: 16, borderWidth: 1.5, borderColor: '#3a2f26', alignItems: 'center', justifyContent: 'center' },
  btnToggleTxt: { fontSize: 15, fontWeight: '700', color: '#d4c8bc' },

  footNote: { fontSize: 14, color: '#a89a8c', textAlign: 'center' },
  footLink: { color: '#f5a623', fontWeight: '700' },

  demo: { padding: 16, borderRadius: 16, backgroundColor: '#0c0a09', borderWidth: 1, borderColor: '#2e251e', gap: 4 },
  demoTitle: { fontSize: 13, fontWeight: '800', color: '#f5a623' },
  demoTxt: { fontSize: 13, lineHeight: 20, color: '#a89a8c' },
});
