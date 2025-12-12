import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Calendar, ClipboardList, Clock, Heart, Sparkles } from 'lucide-react';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';

type ClientScreen = 'home' | 'appointments' | 'activities' | 'profile' | 'notifications' | 'emotion-diary';

interface ClientHomeProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

interface UserProfile {
  name: string;
  email: string;
  phone?: string;
}

export function ClientHome({ onNavigate, onLogout }: ClientHomeProps) {
  const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [nextSessions, setNextSessions] = React.useState<any[]>([]);
  const [pendingActivities, setPendingActivities] = React.useState(0);
  const [assignedInternName, setAssignedInternName] = React.useState<string>('');

  // Carregar perfil do usuario logado
  React.useEffect(() => {
    const loadUserProfile = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const data = userDoc.data() as any;
          setUserProfile(data as UserProfile);
          const internId = data.internId || data.assignedInternId;
          if (internId) {
            try {
              const internDoc = await getDoc(doc(db, 'users', internId));
              if (internDoc.exists()) {
                setAssignedInternName((internDoc.data() as any).name || '');
              }
            } catch (e) {
              console.error('Erro ao carregar nome do estagiario vinculado:', e);
            }
          }
        } else {
          setUserProfile({
            name: user.displayName || 'Cliente',
            email: user.email || ''
          });
        }
      } catch (error) {
        console.error('Erro ao carregar perfil:', error);
      } finally {
        setLoading(false);
      }
    };

    loadUserProfile();
  }, []);

  // Carregar proximas sessoes reais
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const rootQuery = query(collection(db, 'appointments'), where('clientId', '==', user.uid), orderBy('date', 'asc'));
    const nestedQuery = query(collection(db, 'clientes', user.uid, 'appointments'), orderBy('date', 'asc'));

    let rootData: any[] = [];
    let nestedData: any[] = [];

    const mergeAndSet = () => {
      const map = new Map<string, any>();
      [...nestedData, ...rootData].forEach((item: any) => {
        if (!item.id) return;
        map.set(item.id, item);
      });

      const merged = Array.from(map.values())
        .filter((s) => s.status !== 'cancelada')
        .sort((a, b) => {
          const da = toLocalDate(a.date)?.getTime() || 0;
          const db = toLocalDate(b.date)?.getTime() || 0;
          return da - db;
        })
        .slice(0, 2);
      setNextSessions(merged);
    };

    const unsubRoot = onSnapshot(rootQuery, (snapshot) => {
      rootData = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      mergeAndSet();
    });

    const unsubNested = onSnapshot(nestedQuery, (snapshot) => {
      nestedData = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      mergeAndSet();
    });

    return () => {
      unsubRoot();
      unsubNested();
    };
  }, []);

  // Converter string de data (yyyy-mm-dd) para Date local, evitando recuo por fuso
  const toLocalDate = (value?: string) => {
    if (!value) return null;
    const parts = value.split('-').map(Number);
    if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
      const [year, month, day] = parts;
      return new Date(year, month - 1, day);
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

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
    if (!user) return 'bg-blue-500';
    
    const colors = [
      'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500',
      'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-red-500'
    ];
    
    const index = user.uid.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const clientName = userProfile?.name || 'Cliente';

  const quickActions = [
    {
      icon: ClipboardList,
      title: 'Meus Agendamentos',
      description: 'Veja suas sessoes',
      color: 'bg-purple-500',
      action: () => onNavigate('appointments')
    },
    {
      icon: ClipboardList,
      title: 'Minhas Atividades',
      description: `${pendingActivities} tarefas pendentes`,
      color: 'bg-green-500',
      action: () => onNavigate('activities')
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <ClientHeader 
        currentScreen="home" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="mb-8">
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <Avatar className={`h-20 w-20 border-4 border-white shadow-lg ${getAvatarColor()}`}>
                  <AvatarFallback className={`${getAvatarColor()} text-white text-xl font-semibold`}>
                    {getInitials(clientName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h2 className="text-2xl font-semibold text-slate-800">
                      Olá, {clientName}! 
                    </h2>
                    <Sparkles className="h-5 w-5 text-yellow-500" />
                  </div>
                  <p className="text-slate-600">
                    Que bom ter você aqui. Como está se sentindo hoje?
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Acoes Rapidas</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-4">
            {quickActions.map((action, index) => (
              <Card 
                key={index}
                className="bg-white/80 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-all cursor-pointer group"
                onClick={action.action}
              >
                <CardContent className="p-6">
                  <div className={`${action.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <action.icon className="h-6 w-6 text-white" />
                  </div>
                  <h4 className="font-semibold text-slate-800 mb-1">{action.title}</h4>
                  <p className="text-sm text-slate-600">{action.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Next Sessions */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-800">Proximas Sessoes</h3>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => onNavigate('appointments')}
            >
              Ver todas
            </Button>
          </div>

          {nextSessions.length === 0 ? (
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardContent className="p-6 text-center">
                <Calendar className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                <h4 className="font-semibold text-slate-800 mb-2">Nenhuma sessao agendada</h4>
                <p className="text-slate-600 mb-4">Voce sera vinculado a um estagiario em breve</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {nextSessions.map((session: any) => (
                <Card key={session.id} className="bg-white/80 backdrop-blur border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex gap-4">
                        <div className="bg-blue-100 w-16 h-16 rounded-lg flex flex-col items-center justify-center">
                          {(() => {
                            const sessionDate = toLocalDate(session.date);
                            return (
                              <>
                                <span className="text-2xl font-semibold text-blue-600">
                                  {sessionDate ? sessionDate.getDate() : '--'}
                                </span>
                                <span className="text-xs text-blue-600 uppercase">
                                  {sessionDate
                                    ? sessionDate.toLocaleDateString('pt-BR', { month: 'short' })
                                    : ''}
                                </span>
                              </>
                            );
                          })()}
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-800 mb-1">{session.type}</h4>
                          <p className="text-sm text-slate-600 mb-2">
                            {session.psychologist || session.internName || assignedInternName || 'Estagiario a definir'}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-slate-500">
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              <span>{session.time}</span>
                            </div>
                            <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                              Confirmada
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Motivational Card */}
        <Card className="bg-gradient-to-r from-purple-500 to-pink-500 border-0 shadow-lg text-white">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Heart className="h-8 w-8" />
              <div>
                <h4 className="font-semibold mb-1">Voce esta no caminho certo!</h4>
                <p className="text-sm text-white/90">
                  Cada sessao e um passo importante na sua jornada de autoconhecimento e bem-estar.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
