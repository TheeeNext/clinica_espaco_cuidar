import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Mail, Phone, GraduationCap, Save, Award, Clock, Calendar, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, setDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, sendPasswordResetEmail } from 'firebase/auth';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface InternProfileProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
}

interface ProfileData {
  name: string;
  email: string;
  phone: string;
  university: string;
  period: string;
  ra: string;
  supervisor: string;
  totalHoursRequired: number;
}

export function InternProfile({ onNavigate, onLogout }: InternProfileProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [sendingReset, setSendingReset] = React.useState(false);
  const [profileData, setProfileData] = React.useState<ProfileData>({
    name: '',
    email: '',
    phone: '',
    university: '',
    period: '',
    ra: '',
    supervisor: '',
    totalHoursRequired: 300
  });
  const getSecondaryAuth = () => {
    const existing = getApps().find((app) => app.name === 'secondary');
    const secondary = existing || initializeApp(auth.app.options, 'secondary');
    return getAuth(secondary);
  };

  // Estatísticas calculadas
  const [stats, setStats] = React.useState({
    hoursCompleted: 0,
    clientsAttended: 0,
    sessionsCompleted: 0,
    formsCompleted: 0
  });

  // Carregar perfil do usuário
  React.useEffect(() => {
    const loadProfile = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        let data: any = userDoc.exists() ? userDoc.data() : {};

        // fallback: espelho em estagiarios
        if (!userDoc.exists()) {
          const alt = await getDoc(doc(db, 'estagiarios', user.uid));
          if (alt.exists()) {
            data = alt.data();
          }
        }

        // Se tiver supervisorId mas não nome, busca nome do supervisor
        let supervisorName = data.supervisor || '';
        if (!supervisorName && data.supervisorId) {
          const supDoc = await getDoc(doc(db, 'users', data.supervisorId));
          if (supDoc.exists()) {
            supervisorName = (supDoc.data() as any).name || '';
          } else {
            const supAlt = await getDoc(doc(db, 'supervisores', data.supervisorId));
            if (supAlt.exists()) {
              supervisorName = (supAlt.data() as any).name || '';
            }
          }
        }

        setProfileData({
          name: data.name || user.displayName || '',
          email: data.email || user.email || '',
          phone: data.phone || '',
          university: data.university || '',
          period: data.period || '',
          ra: data.ra || '',
          supervisor: supervisorName || '',
          totalHoursRequired: data.totalHoursRequired || 300
        });
      } catch (error) {
        console.error('Erro ao carregar perfil:', error);
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  // Carregar estatísticas
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    // Contar clientes
    const clientsQuery = query(
      collection(db, 'clients'),
      where('internId', '==', user.uid)
    );

    const unsubClients = onSnapshot(clientsQuery, (snapshot) => {
      setStats(prev => ({ ...prev, clientsAttended: snapshot.size }));
    });

    // Contar sessões realizadas
    const sessionsQuery = query(
      collection(db, 'appointments'),
      where('internId', '==', user.uid),
      where('status', '==', 'realizada')
    );

    const unsubSessions = onSnapshot(sessionsQuery, (snapshot) => {
      setStats(prev => ({ 
        ...prev, 
        sessionsCompleted: snapshot.size
      }));
    });

    // Somar horas registradas (coleção internHours)
    const hoursQuery = query(
      collection(db, 'internHours'),
      where('internId', '==', user.uid)
    );

    const unsubHours = onSnapshot(hoursQuery, (snapshot) => {
      const hours = snapshot.docs.reduce((sum, docSnap) => {
        const data = docSnap.data() as any;
        const h = data.computedHours ?? data.hours ?? 0;
        const num = typeof h === 'number' ? h : parseFloat(h);
        return sum + (isNaN(num) ? 0 : num);
      }, 0);
      setStats(prev => ({ ...prev, hoursCompleted: hours }));
    });

    // Contar formulários
    const formsQuery = query(
      collection(db, 'forms'),
      where('internId', '==', user.uid)
    );

    const unsubForms = onSnapshot(formsQuery, (snapshot) => {
      setStats(prev => ({ ...prev, formsCompleted: snapshot.size }));
    });

    return () => {
      unsubClients();
      unsubSessions();
      unsubHours();
      unsubForms();
    };
  }, []);

  const handleSave = async () => {
    const user = auth.currentUser;
    if (!user) return;

    setSaving(true);
    try {
      await setDoc(doc(db, 'users', user.uid), {
        ...profileData,
        role: 'intern',
        updatedAt: new Date()
      }, { merge: true });

      toast.success('Perfil atualizado com sucesso!');
      setIsEditing(false);
    } catch (error) {
      console.error('Erro ao salvar perfil:', error);
      toast.error('Erro ao salvar perfil');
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

  const getInitials = (name: string) => {
    if (!name) return 'E';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const getAvatarColor = () => {
    const user = auth.currentUser;
    if (!user) return 'bg-purple-500';
    const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500'];
    const index = user.uid.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const calculateProgress = (current: number, total: number) => {
    return Math.min(100, Math.round((current / total) * 100));
  };

  const statsDisplay = [
    { 
      label: 'Horas Cumpridas', 
      value: `${(stats.hoursCompleted || 0).toFixed(1)}h`, 
      total: `${profileData.totalHoursRequired}h`, 
      percentage: calculateProgress(stats.hoursCompleted, profileData.totalHoursRequired),
      icon: Clock
    },
    { 
      label: 'Clientes Atendidos', 
      value: stats.clientsAttended.toString(), 
      total: '-', 
      percentage: 100,
      icon: Award
    },
    { 
      label: 'Sessões Realizadas', 
      value: stats.sessionsCompleted.toString(), 
      total: '-', 
      percentage: 100,
      icon: Calendar
    },
    { 
      label: 'Formulários Preenchidos', 
      value: stats.formsCompleted.toString(), 
      total: '-', 
      percentage: 100,
      icon: Award
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
        <InternHeader currentScreen="profile" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <InternHeader currentScreen="profile" onNavigate={onNavigate} onLogout={onLogout} />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">Meu Perfil</h1>
          <p className="text-slate-600">Gerencie suas informações e acompanhe seu progresso</p>
        </div>

        {/* Profile Header */}
        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <Avatar className={`h-32 w-32 border-4 border-white shadow-lg ${getAvatarColor()}`}>
                <AvatarFallback className={`${getAvatarColor()} text-white text-3xl font-semibold`}>
                  {getInitials(profileData.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 text-center sm:text-left">
                <div className="flex items-center gap-2 justify-center sm:justify-start mb-1">
                  <GraduationCap className="h-5 w-5 text-purple-600" />
                  <h2 className="text-2xl font-semibold text-slate-800">{profileData.name || 'Estagiário'}</h2>
                </div>
                <p className="text-slate-600 mb-3">Estagiário de Psicologia</p>
                <div className="flex flex-wrap gap-2 justify-center sm:justify-start text-sm">
                  {profileData.university && <Badge variant="outline">{profileData.university}</Badge>}
                  {profileData.period && <Badge variant="outline">{profileData.period}</Badge>}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => setIsEditing(!isEditing)}
                  variant={isEditing ? 'outline' : 'default'}
                  className={!isEditing ? 'bg-purple-600 hover:bg-purple-700' : ''}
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
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          {statsDisplay.map((stat, i) => (
            <Card key={i} className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="bg-purple-100 w-12 h-12 rounded-lg flex items-center justify-center">
                    <stat.icon className="h-6 w-6 text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm text-slate-600">{stat.label}</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-semibold text-slate-800">{stat.value}</span>
                      {stat.total !== '-' && (
                        <span className="text-sm text-slate-500">/ {stat.total}</span>
                      )}
                    </div>
                  </div>
                </div>
                {stat.total !== '-' && (
                  <div className="w-full bg-slate-200 rounded-full h-2">
                    <div 
                      className="bg-purple-600 h-2 rounded-full transition-all"
                      style={{ width: `${stat.percentage}%` }}
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Profile Form */}
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Informações Pessoais</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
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
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    className="pl-10"
                    value={profileData.email}
                    onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                    disabled={!isEditing}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    id="phone"
                    className="pl-10"
                    value={profileData.phone}
                    onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                    disabled={!isEditing}
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ra">RA / Matrícula</Label>
                <Input
                  id="ra"
                  value={profileData.ra}
                  onChange={(e) => setProfileData({ ...profileData, ra: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="university">Universidade</Label>
                <Input
                  id="university"
                  value={profileData.university}
                  onChange={(e) => setProfileData({ ...profileData, university: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="period">Período</Label>
                <Input
                  id="period"
                  value={profileData.period}
                  onChange={(e) => setProfileData({ ...profileData, period: e.target.value })}
                  disabled={!isEditing}
                  placeholder="Ex: 8º Período"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supervisor">Supervisor</Label>
                <Input
                  id="supervisor"
                  value={profileData.supervisor}
                  onChange={(e) => setProfileData({ ...profileData, supervisor: e.target.value })}
                  disabled={!isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="totalHours">Carga Horária Total (horas)</Label>
                <Input
                  id="totalHours"
                  type="number"
                  value={profileData.totalHoursRequired}
                  onChange={(e) => setProfileData({ ...profileData, totalHoursRequired: parseInt(e.target.value) || 300 })}
                  disabled={!isEditing}
                />
              </div>
            </div>

            {isEditing && (
              <div className="flex justify-end pt-4">
                <Button onClick={handleSave} className="bg-purple-600 hover:bg-purple-700" disabled={saving}>
                  {saving ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</>
                  ) : (
                    <><Save className="h-4 w-4 mr-2" />Salvar Alterações</>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
