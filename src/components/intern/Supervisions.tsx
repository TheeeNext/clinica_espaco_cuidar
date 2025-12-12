import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Badge } from '../ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Clock, Video, MapPin, Loader2 } from 'lucide-react';
import { auth, db } from '../../config/firebase';
import { collection, doc, getDoc, onSnapshot, query, where } from 'firebase/firestore';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface Supervision {
  id: string;
  supervisorId?: string;
  supervisorName?: string;
  audience?: 'all' | 'custom';
  date?: string;
  time?: string;
  location?: 'presencial' | 'online' | string;
  notes?: string;
  status?: 'agendada' | 'realizada' | 'cancelada';
  internIds: string[];
}

interface SupervisorInfo {
  name: string;
  crp?: string;
  specialty?: string;
  photo?: string;
}

interface SupervisionsProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
}

export function Supervisions({ onNavigate, onLogout }: SupervisionsProps) {
  const [supervisions, setSupervisions] = React.useState<Supervision[]>([]);
  const [supervisorInfo, setSupervisorInfo] = React.useState<SupervisorInfo | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [assignedSupervisorId, setAssignedSupervisorId] = React.useState<string | null>(null);

  const toLocalDate = (date?: string, time?: string) => {
    if (!date) return null;
    const safeTime = time && time.trim() ? time : '12:00';
    return new Date(`${date}T${safeTime}`);
  };

  const getTimestamp = (s: Supervision) => {
    if (!s.date) return 0;
    return toLocalDate(s.date, s.time || undefined)?.getTime() || 0;
  };

  React.useEffect(() => {
    if (!auth.currentUser) return;

    const qByIntern = query(collection(db, 'supervisions'), where('internIds', 'array-contains', auth.currentUser.uid));
    const qAll = query(collection(db, 'supervisions'), where('audience', '==', 'all'));

    const unsubByIntern = onSnapshot(
      qByIntern,
      (snapshot) => {
        const data: Supervision[] = [];
        snapshot.forEach((docSnap) => {
          data.push({ id: docSnap.id, ...docSnap.data() } as Supervision);
        });
        setSupervisions((prev) => {
          const map = new Map<string, Supervision>();
          [...prev.filter((s) => s.audience === 'all'), ...data].forEach((s) => map.set(s.id, s));
          const merged = Array.from(map.values());
          merged.sort((a, b) => getTimestamp(a) - getTimestamp(b));
          return merged;
        });
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching supervisions (intern):', error);
        setLoading(false);
      }
    );

    const unsubAll = onSnapshot(
      qAll,
      (snapshot) => {
        const data: Supervision[] = [];
        snapshot.forEach((docSnap) => data.push({ id: docSnap.id, ...docSnap.data() } as Supervision));
        setSupervisions((prev) => {
          const map = new Map<string, Supervision>();
          [...prev.filter((s) => s.audience !== 'all'), ...data].forEach((s) => map.set(s.id, s));
          const merged = Array.from(map.values());
          merged.sort((a, b) => getTimestamp(a) - getTimestamp(b));
          return merged;
        });
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching supervisions (all):', error);
        setLoading(false);
      }
    );

    return () => {
      unsubByIntern();
      unsubAll();
    };
  }, []);

  const hydrateSupervisor = async (supervisorId: string | null) => {
    if (!supervisorId) return;
    try {
      const supDoc = await getDoc(doc(db, 'users', supervisorId));
      if (supDoc.exists()) {
        const supData = supDoc.data() as any;
        setSupervisorInfo({
          name: supData.name || 'Supervisor',
          crp: supData.crp,
          specialty: supData.specialty || supData.area,
          photo: supData.photoURL || supData.photo,
        });
      } else {
        const alt = await getDoc(doc(db, 'supervisores', supervisorId));
        if (alt.exists()) {
          const supData = alt.data() as any;
          setSupervisorInfo({
            name: supData.name || 'Supervisor',
            crp: supData.crp,
            specialty: supData.specialty || supData.area,
            photo: supData.photoURL || supData.photo,
          });
        }
      }
    } catch (error) {
      console.error('Erro ao carregar supervisor:', error);
    }
  };

  // Carregar supervisor vinculado ao estagiário (mesmo sem supervisões agendadas)
  React.useEffect(() => {
    const loadInternProfile = async () => {
      if (!auth.currentUser) return;
      try {
        // users
        const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (snap.exists()) {
          const data = snap.data() as any;
          const supId = data.supervisorId || data.supervisor?.id || null;
          if (supId) {
            setAssignedSupervisorId(supId);
            await hydrateSupervisor(supId);
            return;
          }
        }
        // estagiarios mirror
        const alt = await getDoc(doc(db, 'estagiarios', auth.currentUser.uid));
        if (alt.exists()) {
          const data = alt.data() as any;
          const supId = data.supervisorId || null;
          if (supId) {
            setAssignedSupervisorId(supId);
            await hydrateSupervisor(supId);
          }
        }
      } catch (error) {
        console.error('Erro ao carregar supervisor do perfil do estagiário:', error);
      }
    };

    loadInternProfile();
  }, []);

  React.useEffect(() => {
    const supervisorId = supervisions.find((s) => s.supervisorId)?.supervisorId;
    if (supervisorId) {
      setAssignedSupervisorId((prev) => prev || supervisorId);
      hydrateSupervisor(supervisorId);
    }
  }, [supervisions]);

  const now = Date.now();
  const upcomingSupervisions = supervisions.filter((s) => {
    const dateTime = getTimestamp(s);
    const status = s.status || 'agendada';
    return status !== 'cancelada' && dateTime >= now;
  });

  const pastSupervisions = supervisions.filter((s) => {
    const dateTime = getTimestamp(s);
    const status = s.status || 'agendada';
    return dateTime < now || status === 'realizada';
  });

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case 'realizada':
        return <Badge className="bg-blue-100 text-blue-700">Realizada</Badge>;
      case 'cancelada':
        return <Badge className="bg-red-100 text-red-700">Cancelada</Badge>;
      default:
        return <Badge className="bg-purple-100 text-purple-700">Agendada</Badge>;
    }
  };

  const formatMonth = (date?: string) => {
    const d = toLocalDate(date);
    return d ? d.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase() : '';
  };

  const formatDay = (date?: string) => {
    const d = toLocalDate(date);
    return d ? d.getDate() : '--';
  };

  const renderLocation = (supervision: Supervision) => {
    const isOnline = supervision.location === 'online';
    return (
      <div className="flex items-center gap-1">
        {isOnline ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
        <span>{isOnline ? 'Online' : 'Presencial'}</span>
      </div>
    );
  };

  const getInitials = (name?: string) => {
    if (!name) return 'SV';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const supervisorNameFromList = supervisions.find((s) => s.supervisorName)?.supervisorName;
  const displaySupervisorName = supervisorInfo?.name || supervisorNameFromList || 'Nenhum supervisor definido';
  const displaySupervisorCrp = supervisorInfo?.crp;
  const displaySupervisorSpecialty = supervisorInfo?.specialty;

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <InternHeader 
        currentScreen="supervisions" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">Supervisoes</h1>
          <p className="text-slate-600">Agende e acompanhe suas reunioes de supervisao</p>
        </div>

        <Card className="mb-8 bg-gradient-to-br from-purple-500 to-blue-500 border-0 shadow-lg text-white">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <Avatar className="h-20 w-20 border-4 border-white">
                {supervisorInfo?.photo && <AvatarImage src={supervisorInfo.photo} />}
                <AvatarFallback>{getInitials(displaySupervisorName)}</AvatarFallback>
              </Avatar>
              <div>
                <h3 className="text-xl font-semibold mb-1">Seu Supervisor</h3>
                <p className="text-lg mb-1">{displaySupervisorName}</p>
                {supervisorInfo || supervisorNameFromList ? (
                  <>
                    <p className="text-sm text-white/90">
                      {displaySupervisorCrp ? `CRP: ${displaySupervisorCrp}` : 'CRP não informado'} •{' '}
                      {displaySupervisorSpecialty || 'Especialidade não informada'}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-white/90">Aguardando vínculo com supervisor</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Proximas Supervisoes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading && (
              <div className="flex items-center gap-2 text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando...
              </div>
            )}
            {!loading && upcomingSupervisions.length === 0 && (
              <p className="text-slate-600">Nenhuma supervisao agendada.</p>
            )}
            {upcomingSupervisions.map((supervision) => (
              <Card key={supervision.id} className="border shadow-sm">
                <CardContent className="p-6">
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="bg-purple-100 w-20 h-20 rounded-lg flex flex-col items-center justify-center flex-shrink-0">
                      <span className="text-2xl font-semibold text-purple-600">
                        {formatDay(supervision.date)}
                      </span>
                      <span className="text-xs text-purple-600 uppercase">
                        {formatMonth(supervision.date)}
                      </span>
                    </div>

                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-slate-800 mb-1">Supervisao</h4>
                          <p className="text-sm text-slate-600">
                            {supervision.supervisorName || supervisorInfo?.name || 'Supervisor'}
                          </p>
                        </div>
                        {renderStatusBadge(supervision.status)}
                      </div>

                      <div className="flex flex-wrap gap-3 text-sm text-slate-600 mb-3">
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          <span>{supervision.time || '--:--'}</span>
                        </div>
                        {renderLocation(supervision)}
                      </div>

                      {supervision.notes && (
                        <div className="bg-slate-50 p-3 rounded-lg text-sm text-slate-700">
                          {supervision.notes}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardHeader>
            <CardTitle>Historico de Supervisoes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading && (
              <div className="flex items-center gap-2 text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando...
              </div>
            )}
            {!loading && pastSupervisions.length === 0 && (
              <p className="text-slate-600">Nenhuma supervisao registrada.</p>
            )}
            {pastSupervisions.map((supervision) => (
              <Card key={supervision.id} className="border shadow-sm">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="bg-slate-100 w-16 h-16 rounded-lg flex flex-col items-center justify-center flex-shrink-0">
                      <span className="text-xl font-semibold text-slate-600">
                        {formatDay(supervision.date)}
                      </span>
                      <span className="text-xs text-slate-600 uppercase">
                        {formatMonth(supervision.date)}
                      </span>
                    </div>

                    <div className="flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-semibold text-slate-800 mb-1">Supervisao</h4>
                          <p className="text-sm text-slate-600">{supervision.time || '--:--'}</p>
                        </div>
                        {renderStatusBadge(supervision.status)}
                      </div>
                      {supervision.notes && (
                        <div className="bg-slate-50 p-3 rounded-lg">
                          <p className="text-sm text-slate-700">{supervision.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
