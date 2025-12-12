import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Calendar as CalendarIcon, Users, FileText, GraduationCap, Clock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Calendar } from '../ui/calendar';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface InternHomeProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
}

interface UserProfile {
  name: string;
  email: string;
  registration?: string;
  supervisor?: string;
  hoursCompleted?: number;
}

export function InternHome({ onNavigate, onLogout }: InternHomeProps) {
  const [date, setDate] = React.useState<Date | undefined>(new Date());
  const [userProfile, setUserProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [clientsCount, setClientsCount] = React.useState(0);
  const [pendingFormsCount, setPendingFormsCount] = React.useState(0);
  const [upcomingAppointments, setUpcomingAppointments] = React.useState<any[]>([]);
  const [pendingTasks, setPendingTasks] = React.useState<any[]>([]);
  const [nextSupervisionLabel, setNextSupervisionLabel] = React.useState<string>('--');
  const [totalHours, setTotalHours] = React.useState<number>(0);

  const normalizeDate = (dateStr?: string, time?: string) => {
    if (!dateStr) return null;
    const safeTime = time && time.trim() ? time : '12:00';
    return new Date(`${dateStr}T${safeTime}`);
  };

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
            name: user.displayName || 'Estagiario',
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

  // Clientes vinculados
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const clientsQuery = query(
      collection(db, 'clients'),
      where('internId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(clientsQuery, (snapshot) => {
      setClientsCount(snapshot.size);
    });

    return () => unsubscribe();
  }, []);

  // Formularios pendentes
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const formsQuery = query(
      collection(db, 'forms'),
      where('internId', '==', user.uid),
      where('status', '==', 'pendente')
    );

    const unsubscribe = onSnapshot(formsQuery, (snapshot) => {
      setPendingFormsCount(snapshot.size);
    });

    return () => unsubscribe();
  }, []);

  // Proximos atendimentos
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const appointmentsQuery = query(
      collection(db, 'appointments'),
      where('internId', '==', user.uid),
      orderBy('date', 'asc')
    );

    const unsubscribe = onSnapshot(appointmentsQuery, (snapshot) => {
      const appointments = snapshot.docs
        .map(docSnap => ({ id: docSnap.id, ...docSnap.data() }))
        .slice(0, 3);
      setUpcomingAppointments(appointments);
    });

    return () => unsubscribe();
  }, []);

  // Proxima supervisao
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const supervisionsQuery = query(
      collection(db, 'supervisions'),
      where('internIds', 'array-contains', user.uid),
      orderBy('date', 'asc')
    );

    const unsubscribe = onSnapshot(supervisionsQuery, (snapshot) => {
      const now = Date.now();
      const list = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() } as any));
      const upcoming = list
        .filter(item => {
          const ts = normalizeDate(item.date, item.time || undefined)?.getTime() || 0;
          return (!item.status || item.status !== 'cancelada') && ts >= now;
        })
        .sort(
          (a, b) =>
            (normalizeDate(a.date, a.time || undefined)?.getTime() || 0) -
            (normalizeDate(b.date, b.time || undefined)?.getTime() || 0)
        );

      if (upcoming.length > 0 && upcoming[0].date) {
        const formatted = normalizeDate(upcoming[0].date, upcoming[0].time || undefined)
          ?.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
        setNextSupervisionLabel(formatted);
      } else {
        setNextSupervisionLabel('--');
      }
    }, (error) => {
      console.error('Erro ao carregar supervisoes:', error);
    });

    return () => unsubscribe();
  }, []);

  // Total de horas cumpridas (colecao internHours)
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const hoursQuery = query(
      collection(db, 'internHours'),
      where('internId', '==', user.uid)
    );

    const unsub = onSnapshot(hoursQuery, (snapshot) => {
      const sum = snapshot.docs.reduce((acc, docSnap) => {
        const data = docSnap.data() as any;
        const hrs = typeof data.hours === 'number' ? data.hours : parseFloat(data.hours || 0);
        return acc + (isNaN(hrs) ? 0 : hrs);
      }, 0);
      setTotalHours(sum);
    }, (error) => {
      console.error('Erro ao somar horas:', error);
    });

    return () => unsub();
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
    if (!user) return 'bg-purple-500';
    
    const colors = [
      'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500',
      'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-red-500'
    ];
    
    const index = user.uid.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const internName = userProfile?.name || 'Estagiario';
  const supervisor = userProfile?.supervisor || 'Nao atribuido';
  const hoursCompleted = totalHours || 0;
  const hoursCompletedDisplay = `${(hoursCompleted || 0).toFixed(1)}h`;

  const quickStats = [
    {
      icon: Users,
      label: 'Clientes Ativos',
      value: clientsCount.toString(),
      color: 'bg-blue-500',
      action: () => onNavigate('clients')
    },
    {
      icon: FileText,
      label: 'Formularios Pendentes',
      value: pendingFormsCount.toString(),
      color: 'bg-orange-500',
      action: () => onNavigate('forms')
    },
    {
      icon: CalendarIcon,
      label: 'Proxima Supervisao',
      value: nextSupervisionLabel,
      color: 'bg-purple-500',
      action: () => onNavigate('supervisions')
    },
    {
      icon: Clock,
      label: 'Horas Cumpridas',
      value: hoursCompletedDisplay,
      color: 'bg-green-500',
      action: () => onNavigate('frequency')
    }
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <InternHeader 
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
                    {getInitials(internName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <GraduationCap className="h-5 w-5 text-purple-600" />
                    <h2 className="text-2xl font-semibold text-slate-800">
                      Ola, {internName}!
                    </h2>
                  </div>
                  <p className="text-slate-600 mb-1">
                    Bem-vindo ao seu painel de estagio
                  </p>
                  <p className="text-sm text-slate-500">
                    Supervisor: {supervisor}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {quickStats.map((stat, index) => (
            <Card 
              key={index}
              className="bg-white/80 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-all cursor-pointer group"
              onClick={stat.action}
            >
              <CardContent className="p-6">
                <div className={`${stat.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <stat.icon className="h-6 w-6 text-white" />
                </div>
                <div className="text-3xl font-semibold text-slate-800 mb-1">{stat.value}</div>
                <div className="text-sm text-slate-600">{stat.label}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Upcoming Appointments */}
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Proximos Atendimentos</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => onNavigate('clients')}>
                    Ver todos
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {upcomingAppointments.length === 0 ? (
                  <p className="text-center text-slate-500 py-4">Nenhum atendimento agendado</p>
                ) : (
                  upcomingAppointments.map((appointment: any) => {
                    const dateObj = normalizeDate(appointment.date);
                    return (
                      <div key={appointment.id} className="flex items-center gap-4 p-3 bg-slate-50 rounded-lg">
                        <div className="bg-purple-100 w-12 h-12 rounded-lg flex flex-col items-center justify-center">
                          <span className="text-lg font-semibold text-purple-600">
                            {dateObj?.getDate() ?? '--'}
                          </span>
                          <span className="text-xs text-purple-600 uppercase">
                            {dateObj?.toLocaleDateString('pt-BR', { month: 'short' }) ?? '--'}
                          </span>
                        </div>
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-800">{appointment.clientName}</h4>
                          <p className="text-sm text-slate-600">{appointment.type}</p>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-1 text-sm text-slate-500">
                            <Clock className="h-4 w-4" />
                            <span>{appointment.time}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            {/* Pending Tasks */}
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Tarefas Pendentes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {pendingTasks.length === 0 ? (
                  <p className="text-center text-slate-500 py-4">Nenhuma tarefa pendente</p>
                ) : (
                  pendingTasks.map((task: any) => (
                    <div key={task.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                      <AlertCircle className={`h-5 w-5 ${
                        task.priority === 'high' ? 'text-red-500' :
                        task.priority === 'medium' ? 'text-orange-500' :
                        'text-blue-500'
                      }`} />
                      <p className="flex-1 text-sm text-slate-700">{task.task}</p>
                      <Button variant="ghost" size="sm">
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Calendar */}
          <div>
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Calendario</CardTitle>
              </CardHeader>
              <CardContent>
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  className="rounded-md border"
                />
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
