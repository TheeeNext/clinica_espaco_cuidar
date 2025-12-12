import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Mail, Phone, Award, Save, Upload, Shield } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, sendPasswordResetEmail } from 'firebase/auth';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile';

interface SupervisorProfileProps {
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
}

interface ProfileData {
  name: string;
  email: string;
  phone?: string;
  crp?: string;
  specialty?: string;
  university?: string;
  graduationYear?: string;
  bio?: string;
  photoURL?: string;
}

export function SupervisorProfile({ onNavigate, onLogout }: SupervisorProfileProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [sendingReset, setSendingReset] = React.useState(false);
  const [profileData, setProfileData] = React.useState<ProfileData>({
    name: '',
    email: '',
    phone: '',
    crp: '',
    specialty: '',
    university: '',
    graduationYear: '',
    bio: '',
    photoURL: ''
  });
  const [stats, setStats] = React.useState({
    internsSupervised: 0,
    supervisions: 0,
    clients: 0
  });

  const loadProfile = React.useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (snap.exists()) {
        const data = snap.data() as ProfileData;
        setProfileData({
          name: data.name || user.displayName || '',
          email: data.email || user.email || '',
          phone: data.phone || '',
          crp: data.crp || '',
          specialty: data.specialty || data.area || '',
          university: data.university || '',
          graduationYear: data.graduationYear || '',
          bio: data.bio || '',
          photoURL: data.photoURL || data.photo || ''
        });
      } else {
        setProfileData({
          name: user.displayName || '',
          email: user.email || '',
          phone: '',
          crp: '',
          specialty: '',
          university: '',
          graduationYear: '',
          bio: '',
          photoURL: user.photoURL || ''
        });
      }
    } catch (error) {
      console.error('Erro ao carregar perfil:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const getSecondaryAuth = () => {
    const existing = getApps().find((app) => app.name === 'secondary');
    const secondary = existing || initializeApp(auth.app.options, 'secondary');
    return getAuth(secondary);
  };

  const loadStats = React.useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;

    try {
      const internsSnapshot = await getDocs(query(collection(db, 'users'), where('profile', '==', 'intern')));
      const supervisionsSnapshot = await getDocs(query(collection(db, 'supervisions'), where('supervisorId', '==', user.uid)));
      const clientsSnapshot = await getDocs(collection(db, 'clients'));

      setStats({
        internsSupervised: internsSnapshot.size,
        supervisions: supervisionsSnapshot.size,
        clients: clientsSnapshot.size
      });
    } catch (error) {
      console.error('Erro ao carregar estatisticas:', error);
    }
  }, []);

  React.useEffect(() => {
    loadProfile();
    loadStats();
  }, [loadProfile, loadStats]);

  const handleSave = async () => {
    const user = auth.currentUser;
    if (!user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        name: profileData.name || '',
        email: profileData.email || '',
        phone: profileData.phone || '',
        crp: profileData.crp || '',
        specialty: profileData.specialty || '',
        university: profileData.university || '',
        graduationYear: profileData.graduationYear || '',
        bio: profileData.bio || '',
        photoURL: profileData.photoURL || ''
      });
      toast.success('Perfil atualizado com sucesso!');
      setIsEditing(false);
    } catch (error) {
      console.error('Erro ao salvar perfil:', error);
      toast.error('Nao foi possivel salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!profileData.email) {
      toast.error('E-mail não encontrado para este perfil.');
      return;
    }
    setSendingReset(true);
    try {
      const secondaryAuth = getSecondaryAuth();
      await sendPasswordResetEmail(secondaryAuth, profileData.email);
      toast.success('Enviamos um e-mail para redefinir sua senha.');
    } catch (error) {
      console.error('Erro ao enviar redefinição:', error);
      toast.error('Não foi possível enviar o e-mail de redefinição.');
    } finally {
      setSendingReset(false);
    }
  };

  const getInitials = (name: string) =>
    name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'SP';

  const statCards = [
    { label: 'Estagiarios supervisionados', value: stats.internsSupervised, icon: Award },
    { label: 'Supervisoes realizadas', value: stats.supervisions, icon: Award },
    { label: 'Clientes na base', value: stats.clients, icon: Award }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
      <SupervisorHeader 
        currentScreen="profile" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">Meu Perfil</h1>
          <p className="text-slate-600">Gerencie suas informacoes profissionais</p>
        </div>

        {/* Profile Header */}
        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative">
                <Avatar className="h-32 w-32 border-4 border-white shadow-lg">
                  {profileData.photoURL ? <AvatarImage src={profileData.photoURL} /> : null}
                  <AvatarFallback>{getInitials(profileData.name || 'SP')}</AvatarFallback>
                </Avatar>
                <Button size="sm" className="absolute bottom-0 right-0 rounded-full h-10 w-10 p-0" disabled>
                  <Upload className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center gap-2 justify-center sm:justify-start mb-1">
                  <Shield className="h-5 w-5 text-green-600" />
                  <h2 className="text-2xl font-semibold text-slate-800">{profileData.name || 'Supervisor'}</h2>
                </div>
                {profileData.specialty && <p className="text-slate-600 mb-3">{profileData.specialty}</p>}
                <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                  {profileData.crp ? <Badge variant="outline">{profileData.crp}</Badge> : null}
                  {profileData.specialty ? <Badge variant="outline">{profileData.specialty}</Badge> : null}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => setIsEditing(!isEditing)}
                  variant={isEditing ? 'outline' : 'default'}
                  className={!isEditing ? 'bg-green-600 hover:bg-green-700' : ''}
                >
                  {isEditing ? 'Cancelar' : 'Editar Perfil'}
                </Button>
                <Button variant="outline" onClick={handleSendResetEmail} disabled={sendingReset}>
                  {sendingReset ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Redefinir senha por e-mail
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {statCards.map((stat, i) => (
            <Card key={i} className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardContent className="p-4 text-center">
                <div className="bg-green-100 w-12 h-12 rounded-lg flex items-center justify-center mx-auto mb-3">
                  <stat.icon className="h-6 w-6 text-green-600" />
                </div>
                <div className="text-2xl font-semibold text-slate-800 mb-1">{stat.value}</div>
                <div className="text-sm text-slate-600">{stat.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg mb-6">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Formulários pendentes</CardTitle>
            <span className="text-sm text-slate-500">
              {pendingForms.length} aguardando revisão
            </span>
          </CardHeader>
          <CardContent>
            {pendingForms.length === 0 ? (
              <p className="text-slate-600">Nenhum formulário aguardando aprovação.</p>
            ) : (
              <div className="space-y-3">
                {pendingForms.map((form) => (
                  <div
                    key={form.id}
                    className="p-4 border rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div>
                      <h4 className="font-semibold text-slate-800">
                        {form.title} • {form.clientName}
                      </h4>
                      <p className="text-sm text-slate-500">Aguardando revisão</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={approvingId === form.id}
                      onClick={() => approveForm(form.id)}
                    >
                      {approvingId === form.id ? 'Aprovando...' : 'Aprovar'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Professional Info */}
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardHeader>
              <CardTitle>Informacoes Profissionais</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome Completo</Label>
                <Input
                  id="name"
                  value={profileData.name}
                  onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={profileData.email}
                  onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={profileData.phone}
                  onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="crp">CRP</Label>
                <Input
                  id="crp"
                  value={profileData.crp}
                  onChange={(e) => setProfileData({ ...profileData, crp: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              {isEditing && (
                <Button onClick={handleSave} className="w-full bg-green-600 hover:bg-green-700" disabled={saving}>
                  <Save className="h-4 w-4 mr-2" />
                  {saving ? 'Salvando...' : 'Salvar Alteracoes'}
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Bio and Academic Info */}
          <div className="space-y-6">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Mini Biografia</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={profileData.bio}
                  onChange={(e) => setProfileData({ ...profileData, bio: e.target.value })}
                  disabled={!isEditing}
                  rows={6}
                  placeholder="Adicione sua bio"
                />
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Formacao Academica</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="text-slate-600">Instituicao:</p>
                  <Input
                    value={profileData.university}
                    onChange={(e) => setProfileData({ ...profileData, university: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <p className="text-slate-600">Ano de Graduacao:</p>
                  <Input
                    value={profileData.graduationYear}
                    onChange={(e) => setProfileData({ ...profileData, graduationYear: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
                <div>
                  <p className="text-slate-600">Especializacao:</p>
                  <Input
                    value={profileData.specialty}
                    onChange={(e) => setProfileData({ ...profileData, specialty: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
