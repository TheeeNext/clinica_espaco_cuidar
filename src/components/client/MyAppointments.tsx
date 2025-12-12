import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import {
  Calendar,
  Clock,
  MapPin,
  Video,
  X,
  Loader2,
  ExternalLink,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  updateDoc,
  getDoc,
} from 'firebase/firestore';

type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'profile' | 'notifications' | 'emotion-diary';

interface Appointment {
  id: string;
  clientId?: string;
  internId?: string;
  date: string;
  time: string;
  internName: string;
  specialty?: string;
  type?: string;
  status: 'confirmada' | 'cancelada' | 'realizada' | 'pendente' | 'falta';
  location?: string;
  modality: 'presencial' | 'online';
  meetingLink?: string;
  transmissionLink?: string;
  duration?: number;
}

interface MyAppointmentsProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

export function MyAppointments({ onNavigate, onLogout }: MyAppointmentsProps) {
  const [appointments, setAppointments] = React.useState<Appointment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [assignedInternId, setAssignedInternId] = React.useState<string | null>(null);

  // Buscar vínculo com estagiário
  React.useEffect(() => {
    const loadAssignedIntern = async () => {
      if (!auth.currentUser) return;
      try {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          const data = userDoc.data() as any;
          setAssignedInternId(data.internId || data.assignedInternId || null);
        } else {
          setAssignedInternId(null);
        }
      } catch (error) {
        console.error('Erro ao carregar vínculo com estagiário:', error);
        setAssignedInternId(null);
      }
    };

    loadAssignedIntern();
  }, []);

  // Listar agendamentos do paciente logado (coleção raiz + subcoleção em /clientes/{id}/appointments)
  React.useEffect(() => {
    if (!auth.currentUser) return;

    const clientUid = auth.currentUser.uid;
    const mainQuery = query(collection(db, 'appointments'), where('clientId', '==', clientUid), orderBy('date', 'desc'));
    const nestedQuery = query(collection(db, 'clientes', clientUid, 'appointments'), orderBy('date', 'desc'));

    let rootData: Appointment[] = [];
    let nestedData: Appointment[] = [];

    const mergeAndSet = () => {
      const map = new Map<string, Appointment>();
      [...nestedData, ...rootData].forEach((item: any) => {
        if (!item.id) return;
        map.set(item.id, item);
      });

      let list = Array.from(map.values());
      if (assignedInternId) {
        list = list.filter((a) => a.internId === assignedInternId);
      }
      list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      setAppointments(list);
      setLoading(false);
    };

    const unsubMain = onSnapshot(
      mainQuery,
      (snapshot) => {
        rootData = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        mergeAndSet();
      },
      (error) => {
        console.error('Error fetching appointments raiz:', error);
        setLoading(false);
      }
    );

    const unsubNested = onSnapshot(
      nestedQuery,
      (snapshot) => {
        nestedData = snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        mergeAndSet();
      },
      (error) => {
        console.error('Error fetching appointments cliente:', error);
        setLoading(false);
      }
    );

    return () => {
      unsubMain();
      unsubNested();
    };
  }, [assignedInternId]);

  // Datas (corrigido para fuso local)
  const formatDateKey = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const today = formatDateKey(new Date());

  const upcomingAppointments = appointments.filter((a) => a.date >= today && a.status !== 'cancelada');
  const pastAppointments = appointments.filter((a) => a.date < today || a.status === 'realizada' || a.status === 'falta');
  const orderedHistory = [...pastAppointments]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((appt, index) => ({
      ...appt,
      sessionNumber: index + 1,
      presente: appt.status !== 'falta' && appt.status !== 'cancelada',
    }));

  const handleCancelAppointment = async (appointmentId: string) => {
    const clientId = auth.currentUser?.uid;
    try {
      await updateDoc(doc(db, 'appointments', appointmentId), { status: 'cancelada' });
      if (clientId) {
        await updateDoc(doc(db, 'clientes', clientId, 'appointments', appointmentId), { status: 'cancelada' });
      }
      toast.success('Sessão cancelada com sucesso');
    } catch (error) {
      console.error('Error canceling appointment:', error);
      toast.error('Erro ao cancelar sessão');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmada':
        return <Badge className="bg-green-500">Confirmada</Badge>;
      case 'pendente':
        return <Badge className="bg-yellow-500">Pendente</Badge>;
      case 'realizada':
        return <Badge className="bg-blue-500">Realizada</Badge>;
      case 'cancelada':
        return <Badge className="bg-red-500">Cancelada</Badge>;
      case 'falta':
        return <Badge className="bg-orange-500">Falta</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  };

  const AppointmentCard = ({ appointment }: { appointment: Appointment }) => {
    const meetingUrl = appointment.meetingLink || appointment.transmissionLink;

    return (
      <Card className="hover:shadow-lg transition-shadow">
        <CardContent className="pt-6">
          <div className="flex justify-between items-start mb-4">
            <div className="flex-1">
              <h3 className="font-semibold text-lg mb-2">{appointment.internName || 'Profissional'}</h3>
              <div className="space-y-2 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span>{formatDate(appointment.date)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <span>{appointment.time}</span>
                </div>
                <div className="flex items-center gap-2">
                  {appointment.modality === 'online' ? (
                    <>
                      <Video className="h-4 w-4" />
                      <span>Online</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="h-4 w-4" />
                      <span>{appointment.location || 'Presencial'}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right">{getStatusBadge(appointment.status)}</div>
          </div>

          {appointment.modality === 'online' && meetingUrl && (
            <Button variant="outline" size="sm" className="mb-4 w-full" onClick={() => window.open(meetingUrl, '_blank')}>
              <ExternalLink className="h-4 w-4 mr-2" />
              Entrar na Reunião
            </Button>
          )}

          {appointment.date >= today && appointment.status === 'confirmada' && (
            <div className="flex gap-2">
              <Button variant="destructive" size="sm" onClick={() => handleCancelAppointment(appointment.id)}>
                <X className="h-4 w-4 mr-2" />
                Cancelar
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <ClientHeader currentScreen="appointments" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <ClientHeader currentScreen="appointments" onNavigate={onNavigate} onLogout={onLogout} />
      <div className="max-w-4xl mx-auto p-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-800 mb-2">Agendamentos</h1>
          <p className="text-slate-600">Visualize suas próximas sessões e histórico de atendimentos</p>
        </div>

        <Tabs defaultValue="upcoming" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="upcoming">Próximas Sessões ({upcomingAppointments.length})</TabsTrigger>
            <TabsTrigger value="history">Histórico ({pastAppointments.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-4 mt-6">
            {upcomingAppointments.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-slate-600">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p>
                    {assignedInternId
                      ? 'Nenhuma sessão agendada com seu estagiário.'
                      : 'Você será vinculado a um estagiário em breve.'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              upcomingAppointments.map((appointment) => <AppointmentCard key={appointment.id} appointment={appointment} />)
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-4 mt-6">
            {orderedHistory.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-slate-600">
                  <FileText className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p>Nenhum histórico de sessões</p>
                </CardContent>
              </Card>
            ) : (
              orderedHistory.map((appointment, idx) => {
                const presente = (appointment as any).presente;
                return (
                  <Card key={appointment.id} className="hover:shadow-lg transition-shadow">
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h3 className="font-semibold text-lg">Sessão {(appointment as any).sessionNumber || idx + 1}</h3>
                          <p className="text-sm text-slate-600">{formatDate(appointment.date)} - {appointment.time}</p>
                        </div>
                        <Badge className={presente ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}>
                          {presente ? 'Presente' : 'Falta'}
                        </Badge>
                      </div>
                      <div className="text-sm text-slate-600">
                        <p>Profissional: {appointment.internName || 'Equipe'}</p>
                        <p>Modalidade: {appointment.modality === 'online' ? 'Online' : 'Presencial'}</p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
