import * as React from 'react';
import { ClinicaLogo } from './ClinicaLogo';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Eye, EyeOff, GraduationCap, ArrowLeft, Loader2 } from 'lucide-react';
import { auth, db } from '../config/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signInAnonymously, sendPasswordResetEmail } from 'firebase/auth';
import { doc, setDoc, serverTimestamp, query, where, getDocs, collection } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { toast } from 'sonner';

interface InternLoginProps {
  onLogin: () => void;
  onBack: () => void;
}

export function InternLogin({ onLogin, onBack }: InternLoginProps) {
  const DEFAULT_SUP_EMAIL = 'supervisor@gmail.com';
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [resetLoading, setResetLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [loginData, setLoginData] = React.useState({ email: '', password: '' });
  const [signupData, setSignupData] = React.useState({
    name: '',
    email: '',
    registration: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });

  const getSecondaryAuth = () => {
    const existing = getApps().find((app) => app.name === 'secondary');
    const secondary = existing || initializeApp(auth.app.options, 'secondary');
    return getAuth(secondary);
  };

  const handleForgotPassword = async () => {
    if (!loginData.email) {
      setError('Informe o e-mail para redefinir a senha.');
      return;
    }
    setResetLoading(true);
    setError('');
    try {
      const secondaryAuth = getSecondaryAuth();
      await sendPasswordResetEmail(secondaryAuth, loginData.email);
      toast.success('Enviamos um e-mail para redefinir sua senha.');
    } catch (err: any) {
      console.error('Erro ao enviar reset:', err);
      setError('Não foi possível enviar o e-mail de redefinição.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await signInWithEmailAndPassword(auth, loginData.email, loginData.password);
      onLogin();
    } catch (err: any) {
      if (err.code === 'auth/user-not-found') {
        setError('Usuário não encontrado.');
      } else if (err.code === 'auth/wrong-password') {
        setError('Senha incorreta.');
      } else {
        setError('Erro ao fazer login. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (signupData.password !== signupData.confirmPassword) {
      setError('As senhas não coincidem.');
      setLoading(false);
      return;
    }

    if (signupData.password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      setLoading(false);
      return;
    }

    if (!signupData.acceptedTerms) {
      setError('É necessário aceitar o termo de uso (LGPD).');
      setLoading(false);
      return;
    }

    try {
      const userCredential = await createUserWithEmailAndPassword(auth, signupData.email, signupData.password);

      // Busca supervisor padrão pelo e-mail configurado
      let supervisorId: string | null = null;
      let supervisorName = '';
      try {
        const supSnap = await getDocs(query(collection(db, 'users'), where('email', '==', DEFAULT_SUP_EMAIL)));
        if (!supSnap.empty) {
          const supDoc = supSnap.docs[0];
          supervisorId = supDoc.id;
          supervisorName = (supDoc.data() as any).name || '';
        }
      } catch (supErr) {
        console.error('Erro ao buscar supervisor padrão:', supErr);
      }

      await setDoc(doc(db, 'users', userCredential.user.uid), {
        uid: userCredential.user.uid,
        name: signupData.name,
        email: signupData.email,
        registration: signupData.registration,
        profile: 'intern',
        supervisorId,
        supervisorName,
        supervisor: supervisorName,
        lgpdAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      onLogin();
    } catch (err: any) {
      if (err.code === 'auth/email-already-in-use') {
        setError('Este e-mail já está em uso.');
      } else {
        setError('Erro ao criar conta. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAnonymousLogin = async () => {
    setLoading(true);
    setError('');

    try {
      const userCredential = await signInAnonymously(auth);
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        uid: userCredential.user.uid,
        name: 'Estagiário Demo',
        profile: 'intern',
        isAnonymous: true,
        createdAt: serverTimestamp(),
      });
      onLogin();
    } catch (err) {
      setError('Erro ao fazer login anônimo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Button variant="ghost" onClick={onBack} className="mb-4" disabled={loading}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar
        </Button>

        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <ClinicaLogo size={80} />
          </div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <GraduationCap className="h-8 w-8 text-purple-600" />
            <h1 className="text-3xl font-semibold text-slate-800">Área do Estagiário</h1>
          </div>
          <p className="text-slate-600">Clínica da Católica - Serviço de Psicologia</p>
        </div>

        <Card className="shadow-xl border-0">
          <CardHeader className="text-center pb-4">
            <CardTitle>Acesso do Estagiário</CardTitle>
            <CardDescription>Entre com suas credenciais institucionais</CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                {error}
              </div>
            )}

            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="login">Entrar</TabsTrigger>
                <TabsTrigger value="signup">Criar Conta</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-email">E-mail Institucional</Label>
                    <Input
                      id="login-email"
                      type="email"
                      placeholder="seu@email.edu.br"
                      value={loginData.email}
                      onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Senha</Label>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="********"
                        value={loginData.password}
                        onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                        required
                        disabled={loading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Entrando...
                      </>
                    ) : (
                      'Entrar'
                    )}
                  </Button>
                  <button
                    type="button"
                    className="text-sm text-purple-600 hover:underline"
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                  >
                    {resetLoading ? 'Enviando...' : 'Esqueci minha senha'}
                  </button>
                </form>

              </TabsContent>

              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">Nome Completo</Label>
                    <Input
                      id="signup-name"
                      type="text"
                      placeholder="Seu nome completo"
                      value={signupData.name}
                      onChange={(e) => setSignupData({ ...signupData, name: e.target.value })}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-registration">Matrícula</Label>
                    <Input
                      id="signup-registration"
                      type="text"
                      placeholder="2024001234"
                      value={signupData.registration}
                      onChange={(e) => setSignupData({ ...signupData, registration: e.target.value })}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">E-mail Institucional</Label>
                    <Input
                      id="signup-email"
                      type="email"
                      placeholder="seu@email.edu.br"
                      value={signupData.email}
                      onChange={(e) => setSignupData({ ...signupData, email: e.target.value })}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Senha</Label>
                    <Input
                      id="signup-password"
                      type="password"
                      placeholder="********"
                      value={signupData.password}
                      onChange={(e) => setSignupData({ ...signupData, password: e.target.value })}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-confirm">Confirmar Senha</Label>
                    <Input
                      id="signup-confirm"
                      type="password"
                      placeholder="********"
                      value={signupData.confirmPassword}
                      onChange={(e) => setSignupData({ ...signupData, confirmPassword: e.target.value })}
                      required
                      disabled={loading}
                    />
                  </div>
                  <div className="flex items-start gap-2">
                    <input
                      id="signup-terms"
                      type="checkbox"
                      className="mt-1"
                      checked={signupData.acceptedTerms}
                      onChange={(e) => setSignupData({ ...signupData, acceptedTerms: e.target.checked })}
                      disabled={loading}
                      required
                    />
                    <label htmlFor="signup-terms" className="text-sm text-slate-600">
                      Autorizo o uso e tratamento dos meus dados para atendimento, conforme LGPD (consentimento informado).
                    </label>
                  </div>
                  <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700" disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Criando...
                      </>
                    ) : (
                      'Criar Conta'
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <div className="text-center mt-6 text-sm text-slate-500">
          <p>Acesso exclusivo para estagiários matriculados</p>
        </div>
      </div>
    </div>
  );
}
