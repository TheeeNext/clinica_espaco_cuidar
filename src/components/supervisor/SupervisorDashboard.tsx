import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Users, FileText, Calendar, TrendingUp, CheckCircle2, AlertCircle, Loader2, GraduationCap } from 'lucide-react';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, getDocs, doc, getDoc } from 'firebase/firestore';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile';

interface SupervisorDashboardProps {
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
}

interface UserProfile {
  name: string;
  email: string;
  specialty?: string;
  crp?: string;
}

export function SupervisorDashboard({ onNavigate, onLogout }: SupervisorDashboardProps) {
  const [loading, setLoading] = React.useState(true);
  const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);
  const [stats, setStats] = React.useState({
    totalInterns: 0,
    totalClients: 0,
    pendingForms: 0,
    completedSessions: 0
  });
  const [pendingForms, setPendingForms] = React.useState<any[]>([]);

  // Perfil do usuario
  React.useEffect(() => {
    const loadUserProfile = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          setUserProfile(userDoc.data() as UserProfile);
        } else {
          setUserProfile({
            name: user.displayName || 'Supervisor',
            email: user.email || ''
          });
        }
      } catch (error) {
        console.error('Erro ao carregar perfil:', error);
      }
    };

    loadUserProfile();
  }, []);

  // Estatisticas e formulários
  React.useEffect(() => {
    const loadStats = async () => {
      try {
        const [
          internsSnapshot,
          internsCollection,
          clientsSnapshot,
          clientesCollection,
          formsSnapshot,
          appointmentsSnapshot,
        ] = await Promise.all([
          getDocs(query(collection(db, 'users'), where('profile', '==', 'intern'))),
          getDocs(collection(db, 'estagiarios')),
          getDocs(collection(db, 'clients')),
          getDocs(collection(db, 'clientes')),
          getDocs(collection(db, 'forms')),
          getDocs(collection(db, 'appointments')),
        ]);

        const internIds = new Set<string>();
        internsSnapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as any;
          internIds.add(data.userId || docSnap.id);
        });
        internsCollection.docs.forEach((docSnap) => {
          const data = docSnap.data() as any;
          internIds.add(data.userId || docSnap.id);
        });

        const clientIds = new Set<string>();
        clientsSnapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as any;
          clientIds.add(data.userId || docSnap.id);
        });
        clientesCollection.docs.forEach((docSnap) => {
          const data = docSnap.data() as any;
          clientIds.add(data.userId || docSnap.id);
        });

        const pendingFormsDocs = formsSnapshot.docs.filter(
          (docSnap) => (docSnap.data() as any).status === 'pendente'
        );

        const completedSessions = appointmentsSnapshot.docs.filter((docSnap) => {
          const status = (docSnap.data() as any).status;
          return status === 'realizada' || status === 'completed';
        }).length;

        setStats({
          totalInterns: internIds.size,
          totalClients: clientIds.size,
          pendingForms: pendingFormsDocs.length,
          completedSessions,
        });

        const formsData: any[] = [];
        pendingFormsDocs.forEach((docSnap) => {
          formsData.push({ id: docSnap.id, ...docSnap.data() });
        });
        setPendingForms(formsData.slice(0, 5));
      } catch (error) {
        console.error('Error loading stats:', error);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  // Gerar iniciais do nome
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Gerar cor do avatar baseado no UID
  const getAvatarColor = () => {
    const user = auth.currentUser;
    if (!user) return 'bg-green-500';
    
    const colors = [
      'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500',
      'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-red-500'
    ];
    
    const index = user.uid.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const supervisorName = userProfile?.name || 'Supervisor';

  const statCards = [
    { title: 'Estagiarios', value: stats.totalInterns, icon: Users, color: 'bg-purple-500', action: () => onNavigate('interns') },
    { title: 'Clientes', value: stats.totalClients, icon: Users, color: 'bg-blue-500', action: () => onNavigate('clients') },
    { title: 'Sessoes Realizadas', value: stats.completedSessions, icon: Calendar, color: 'bg-green-500', action: () => {} }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
        <SupervisorHeader currentScreen="dashboard" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-green-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
      <SupervisorHeader currentScreen="dashboard" onNavigate={onNavigate} onLogout={onLogout} />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <Avatar className={`h-20 w-20 border-4 border-white shadow-lg ${getAvatarColor()}`}>
                  <AvatarFallback className={`${getAvatarColor()} text-white text-xl font-semibold`}>
                    {getInitials(supervisorName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <GraduationCap className="h-5 w-5 text-green-600" />
                    <h2 className="text-2xl font-semibold text-slate-800">
                      Ola, {supervisorName}!
                    </h2>
                  </div>
                  <p className="text-slate-600 mb-1">
                    Bem-vindo ao painel de supervisao
                  </p>
                  {userProfile?.crp && (
                    <p className="text-sm text-slate-500">CRP: {userProfile.crp}</p>
                  )}
                  {auth.currentUser && (
                    <p className="text-xs text-slate-400 mt-1">ID: {auth.currentUser.uid}</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {statCards.map((stat, index) => (
            <Card 
              key={index} 
              className="bg-white/80 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-shadow cursor-pointer"
              onClick={stat.action}
            >
              <CardContent className="p-6">
                <div className={`${stat.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4`}>
                  <stat.icon className="h-6 w-6 text-white" />
                </div>
                <div className="text-3xl font-semibold text-slate-800 mb-1">{stat.value}</div>
                <div className="text-sm text-slate-600">{stat.title}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Resumo</CardTitle>
              </CardHeader>
              <CardContent className="grid sm:grid-cols-2 gap-4">
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                  <Users className="h-8 w-8 text-purple-600" />
                  <div>
                    <p className="text-sm text-slate-500">Estagiarios ativos</p>
                    <p className="text-2xl font-semibold text-slate-800">{stats.totalInterns}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                  <FileText className="h-8 w-8 text-yellow-600" />
                  <div>
                    <p className="text-sm text-slate-500">Formularios pendentes</p>
                    <p className="text-2xl font-semibold text-slate-800">{stats.pendingForms}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                  <Calendar className="h-8 w-8 text-green-600" />
                  <div>
                    <p className="text-sm text-slate-500">Sessoes realizadas</p>
                    <p className="text-2xl font-semibold text-slate-800">{stats.completedSessions}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg">
                  <TrendingUp className="h-8 w-8 text-blue-600" />
                  <div>
                    <p className="text-sm text-slate-500">Clientes na base</p>
                    <p className="text-2xl font-semibold text-slate-800">{stats.totalClients}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Formularios Pendentes de Revisao</CardTitle>
                  <p className="text-sm text-slate-500">Ultimos recebidos</p>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingForms.length === 0 ? (
                  <div className="flex items-center gap-3 text-slate-500 bg-slate-50 p-3 rounded-lg">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    Nenhum formulario pendente
                  </div>
                ) : (
                  pendingForms.map((form: any) => (
                    <div key={form.id} className="p-3 bg-slate-50 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-800">{form.title || 'Formulario'}</p>
                          <p className="text-xs text-slate-500">
                            Cliente: {form.clientName || 'Nao informado'} {form.internName ? `• Estagiario: ${form.internName}` : ''}
                          </p>
                        </div>
                        <Badge className="bg-yellow-100 text-yellow-700">Pendente</Badge>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Alertas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {pendingForms.length === 0 ? (
                  <p className="text-slate-500 text-sm">Nenhum alerta recente</p>
                ) : (
                  pendingForms.map((form: any) => (
                    <div key={form.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                      <AlertCircle className="h-5 w-5 text-orange-500" />
                      <div>
                        <p className="text-sm font-semibold text-slate-800">Revisar formulario</p>
                        <p className="text-xs text-slate-500">{form.title || 'Formulario pendente'}</p>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
