import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent } from '../ui/card';
import { Badge } from '../ui/badge';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Button } from '../ui/button';
import { Calendar, Clock, FileText, ChevronDown, ChevronUp, Loader2, CheckCircle, XCircle, Timer } from 'lucide-react';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';

type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'history' | 'profile' | 'notifications' | 'emotion-diary';

interface Session {
  id: string;
  date: string;
  time: string;
  duration: number;
  internName: string;
  type: string;
  modality: string;
  status: string;
  topics?: string[];
  notes?: string;
  createdAt: any;
}

interface SessionHistoryProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

export function SessionHistory({ onNavigate, onLogout }: SessionHistoryProps) {
  const [expandedSession, setExpandedSession] = React.useState<string | null>(null);
  const [sessions, setSessions] = React.useState<Session[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Indicadores calculados
  const [indicators, setIndicators] = React.useState({
    totalSessions: 0,
    absences: 0,
    monthsInTherapy: 0,
    totalMinutes: 0
  });

  React.useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'appointments'),
      where('clientId', '==', auth.currentUser.uid),
      orderBy('date', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionsData: Session[] = [];
      let completedSessions = 0;
      let absences = 0;
      let totalMinutes = 0;
      let earliestDate: Date | null = null;

      snapshot.forEach((doc) => {
        const data = doc.data();
        sessionsData.push({ id: doc.id, ...data } as Session);

        // Calcular indicadores
        if (data.status === 'realizada' || data.status === 'completed') {
          completedSessions++;
          totalMinutes += data.duration || 50;
        }
        if (data.status === 'falta' || data.status === 'missed') {
          absences++;
        }

        // Encontrar a data mais antiga
        const sessionDate = new Date(data.date);
        if (!earliestDate || sessionDate < earliestDate) {
          earliestDate = sessionDate;
        }
      });

      // Calcular meses em terapia
      let monthsInTherapy = 0;
      if (earliestDate) {
        const now = new Date();
        monthsInTherapy = Math.max(1, Math.ceil((now.getTime() - (earliestDate as Date).getTime()) / (1000 * 60 * 60 * 24 * 30)));
      }

      setSessions(sessionsData);
      setIndicators({
        totalSessions: completedSessions,
        absences,
        monthsInTherapy,
        totalMinutes
      });
      setLoading(false);
    }, (error) => {
      console.error('Error fetching sessions:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; color: string; icon: any }> = {
      realizada: { label: 'Realizada', color: 'bg-green-100 text-green-700', icon: CheckCircle },
      completed: { label: 'Realizada', color: 'bg-green-100 text-green-700', icon: CheckCircle },
      falta: { label: 'Falta', color: 'bg-red-100 text-red-700', icon: XCircle },
      missed: { label: 'Falta', color: 'bg-red-100 text-red-700', icon: XCircle },
      agendada: { label: 'Agendada', color: 'bg-blue-100 text-blue-700', icon: Clock },
      scheduled: { label: 'Agendada', color: 'bg-blue-100 text-blue-700', icon: Clock },
    };
    return statusMap[status] || statusMap.agendada;
  };

  const getInitials = (name: string) => {
    if (!name) return 'E';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <ClientHeader currentScreen="history" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <ClientHeader 
        currentScreen="history" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">Histórico do Paciente</h1>
          <p className="text-slate-600">Acompanhe sua jornada terapêutica</p>
        </div>

        {/* Indicadores */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center mb-2">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div className="text-2xl font-semibold text-green-600 mb-1">{indicators.totalSessions}</div>
              <div className="text-xs text-slate-600">Sessões Realizadas</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center mb-2">
                <XCircle className="h-6 w-6 text-red-600" />
              </div>
              <div className="text-2xl font-semibold text-red-600 mb-1">{indicators.absences}</div>
              <div className="text-xs text-slate-600">Faltas Registradas</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center mb-2">
                <Calendar className="h-6 w-6 text-purple-600" />
              </div>
              <div className="text-2xl font-semibold text-purple-600 mb-1">{indicators.monthsInTherapy}</div>
              <div className="text-xs text-slate-600">Meses em Terapia</div>
            </CardContent>
          </Card>
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-4 text-center">
              <div className="flex items-center justify-center mb-2">
                <Timer className="h-6 w-6 text-blue-600" />
              </div>
              <div className="text-2xl font-semibold text-blue-600 mb-1">{indicators.totalMinutes}</div>
              <div className="text-xs text-slate-600">Minutos de Terapia</div>
            </CardContent>
          </Card>
        </div>

        {sessions.length === 0 ? (
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <Calendar className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-800 mb-2">Nenhuma sessão registrada</h3>
              <p className="text-slate-600">Seu histórico de sessões aparecerá aqui</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {sessions.map((session) => {
              const statusInfo = getStatusBadge(session.status);
              const StatusIcon = statusInfo.icon;
              return (
                <Card key={session.id} className="bg-white/80 backdrop-blur border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div 
                      className="flex items-start justify-between cursor-pointer"
                      onClick={() => setExpandedSession(expandedSession === session.id ? null : session.id)}
                    >
                      <div className="flex gap-4 flex-1">
                        <Avatar className="h-12 w-12 bg-purple-500">
                          <AvatarFallback className="bg-purple-500 text-white">
                            {getInitials(session.internName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h4 className="font-semibold text-slate-800">{session.type || 'Sessão Individual'}</h4>
                            <Badge className={statusInfo.color}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {statusInfo.label}
                            </Badge>
                            {session.modality && (
                              <Badge variant="outline">{session.modality}</Badge>
                            )}
                          </div>
                          <p className="text-sm text-slate-600 mb-2">{session.internName || 'Estagiário'}</p>
                          <div className="flex items-center gap-4 text-sm text-slate-500">
                            <div className="flex items-center gap-1">
                              <Calendar className="h-4 w-4" />
                              <span>{new Date(session.date).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Clock className="h-4 w-4" />
                              <span>{session.time}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Timer className="h-4 w-4" />
                              <span>{session.duration || 50} min</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon">
                        {expandedSession === session.id ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                      </Button>
                    </div>

                    {expandedSession === session.id && (
                      <div className="mt-4 pt-4 border-t space-y-4">
                        {session.topics && session.topics.length > 0 && (
                          <div>
                            <h5 className="font-semibold text-sm text-slate-700 mb-2">Tópicos Abordados</h5>
                            <div className="flex flex-wrap gap-2">
                              {session.topics.map((topic, i) => (
                                <Badge key={i} variant="outline" className="bg-blue-50">
                                  {topic}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {session.notes && (
                          <div>
                            <h5 className="font-semibold text-sm text-slate-700 mb-2 flex items-center gap-1">
                              <FileText className="h-4 w-4" />
                              Anotações Autorizadas
                            </h5>
                            <div className="bg-slate-50 p-4 rounded-lg">
                              <p className="text-sm text-slate-700">{session.notes}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
