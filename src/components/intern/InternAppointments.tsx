import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Search, Plus, Loader2, X, Calendar, Clock, MapPin, Video, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, getDocs, doc, getDoc, deleteDoc, setDoc } from 'firebase/firestore';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface Client {
  id: string;
  name: string;
  email: string;
  phone?: string;
}

interface Appointment {
  id: string;
  clientId: string;
  clientName: string;
  date: string;
  time: string;
  modality: 'presencial' | 'online';
  location?: string;
  transmissionLink?: string;
  status: 'confirmada' | 'pendente' | 'cancelada';
  createdAt: any;
  internName?: string;
}

export function InternAppointments({ onNavigate, onLogout }: { onNavigate: (screen: InternScreen) => void; onLogout: () => void }) {
  const [clients, setClients] = React.useState<Client[]>([]);
  const [appointments, setAppointments] = React.useState<Appointment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [internName, setInternName] = React.useState<string>('');

  // Form states
  const [selectedClient, setSelectedClient] = React.useState<string>('');
  const [selectedDate, setSelectedDate] = React.useState<string>('');
  const [selectedTime, setSelectedTime] = React.useState<string>('');
  const [modality, setModality] = React.useState<'presencial' | 'online'>('presencial');
  const [location, setLocation] = React.useState<string>('');
  const [transmissionLink, setTransmissionLink] = React.useState<string>('');
  const [submitting, setSubmitting] = React.useState(false);

  // Carregar perfil e clientes do estagiário
  React.useEffect(() => {
    const loadClients = async () => {
      const user = auth.currentUser;
      if (!user) return;

      try {
        const internDoc = await getDoc(doc(db, 'users', user.uid));
        if (internDoc.exists()) {
          setInternName((internDoc.data() as any).name || '');
        }

        const clientsQuery = query(collection(db, 'clients'), where('internId', '==', user.uid));
        const snapshot = await getDocs(clientsQuery);
        const clientsData: Client[] = [];
        snapshot.forEach((docSnap) => {
          clientsData.push({ id: docSnap.id, ...docSnap.data() } as Client);
        });
        setClients(clientsData);
      } catch (error) {
        console.error('Erro ao carregar clientes:', error);
        toast.error('Erro ao carregar clientes');
      }
    };

    loadClients();
  }, []);

  // Carregar agendamentos do estagiário
  React.useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    const appointmentsQuery = query(collection(db, 'appointments'), where('internId', '==', user.uid));

    const unsubscribe = onSnapshot(
      appointmentsQuery,
      (snapshot) => {
        const appointmentsData: Appointment[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as any;
          appointmentsData.push({
            id: docSnap.id,
            ...data,
            internName: data.internName || internName,
          });
        });
        appointmentsData.sort((a, b) => {
          const aTime = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
          const bTime = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
          return bTime - aTime;
        });
        setAppointments(appointmentsData);
        setLoading(false);
      },
      (error) => {
        console.error('Erro ao carregar agendamentos:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [internName]);

  const handleCreateAppointment = async () => {
    if (!selectedClient || !selectedDate || !selectedTime) {
      toast.error('Preencha todos os campos obrigatórios');
      return;
    }

    if (modality === 'presencial' && !location) {
      toast.error('Preencha o local da sessão');
      return;
    }

    if (modality === 'online' && !transmissionLink) {
      toast.error('Preencha o link da transmissão');
      return;
    }

    setSubmitting(true);
    try {
      const client = clients.find((c) => c.id === selectedClient);
      if (!client) {
        toast.error('Cliente não encontrado');
        return;
      }

      // Preferir o UID do usuário do cliente para que o paciente veja o agendamento
      const clientUserId = (client as any).userId || selectedClient;

      const appointmentData = {
        clientId: clientUserId,
        clientUserId,
        clientName: client.name,
        internId: auth.currentUser?.uid,
        internName: internName,
        date: selectedDate,
        time: selectedTime,
        modality: modality,
        location: modality === 'presencial' ? location : null,
        transmissionLink: modality === 'online' ? transmissionLink : null,
        status: 'confirmada',
        type: 'Sessão Individual',
        createdAt: serverTimestamp(),
      };

      const mainRef = await addDoc(collection(db, 'appointments'), appointmentData);
      await setDoc(doc(db, 'clientes', clientUserId, 'appointments', mainRef.id), appointmentData);

      toast.success('Agendamento criado com sucesso!');
      setIsModalOpen(false);
      resetForm();
    } catch (error) {
      console.error('Erro ao criar agendamento:', error);
      toast.error('Erro ao criar agendamento');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedClient('');
    setSelectedDate('');
    setSelectedTime('');
    setModality('presencial');
    setLocation('');
    setTransmissionLink('');
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    resetForm();
  };

  const today = new Date().toISOString().split('T')[0];
  const filteredAppointments = appointments.filter((a) => a.clientName.toLowerCase().includes(searchTerm.toLowerCase()));

  const formatDate = (dateStr: string) => {
    const date = new Date(`${dateStr}T12:00:00`);
    return date.toLocaleDateString('pt-BR', { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  const handleDeleteAppointment = async (appointmentId: string) => {
    try {
      const appointment = appointments.find((a) => a.id === appointmentId);
      const clientRefId = (appointment as any)?.clientUserId || appointment?.clientId;
      const internId = appointment?.internId || auth.currentUser?.uid || '';

      // Remove da coleção raiz
      await deleteDoc(doc(db, 'appointments', appointmentId));

      const updates: Promise<any>[] = [];
      if (clientRefId) {
        const payload = {
          ...(appointment || {}),
          status: 'cancelada',
          internId,
          updatedAt: serverTimestamp(),
        };
        updates.push(
          setDoc(doc(db, 'clientes', clientRefId, 'appointments', appointmentId), payload, { merge: true })
        );
        updates.push(
          setDoc(doc(db, 'clients', clientRefId, 'appointments', appointmentId), payload, { merge: true })
        );
      }

      await Promise.allSettled(updates);
      toast.success('Agendamento removido');
    } catch (error) {
      console.error('Erro ao remover agendamento:', error);
      toast.error('Não foi possível remover o agendamento');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-purple-50">
        <InternHeader currentScreen="appointments" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-purple-50">
      <InternHeader currentScreen="appointments" onNavigate={onNavigate} onLogout={onLogout} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-800 mb-2">Agendamentos</h1>
            <p className="text-slate-600">Gerencie as sessões com seus clientes</p>
          </div>
          <Button onClick={() => setIsModalOpen(true)} className="bg-purple-600 hover:bg-purple-700 text-white">
            <Plus className="h-4 w-4 mr-2" />
            Novo Agendamento
          </Button>
        </div>

        {/* Search Bar */}
        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Pesquisar agendamento por cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1 border-slate-300 focus:border-purple-500"
              />
              <Button variant="outline" size="icon" className="border-slate-300">
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/50" onClick={handleCloseModal} />

            <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md">
              <div className="border-b border-slate-200 p-6 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-800">Agendar Nova Sessão</h2>
                <button onClick={handleCloseModal} className="text-slate-500 hover:text-slate-700 transition-colors">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-5 max-h-[calc(90vh-180px)] overflow-y-auto">
                <div>
                  <Label htmlFor="client-select" className="text-sm font-medium">
                    Cliente *
                  </Label>
                  <Select value={selectedClient} onValueChange={setSelectedClient}>
                    <SelectTrigger id="client-select" className="mt-2">
                      <SelectValue placeholder="Selecione um cliente" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.length === 0 ? (
                        <div className="p-2 text-sm text-slate-500 text-center">Nenhum cliente disponível</div>
                      ) : (
                        clients.map((client) => (
                          <SelectItem key={client.id} value={client.id}>
                            {client.name}
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="date-input" className="text-sm font-medium">
                    Data *
                  </Label>
                  <Input id="date-input" type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} min={today} className="mt-2" />
                </div>

                <div>
                  <Label htmlFor="time-input" className="text-sm font-medium">
                    Horário *
                  </Label>
                  <Input
                    id="time-input"
                    type="time"
                    className="mt-2"
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                  />
                </div>

                <div>
                  <Label htmlFor="modality-select" className="text-sm font-medium">
                    Modalidade *
                  </Label>
                  <Select
                    value={modality}
                    onValueChange={(value: any) => {
                      setModality(value);
                      setLocation('');
                      setTransmissionLink('');
                    }}
                  >
                    <SelectTrigger id="modality-select" className="mt-2">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="presencial">Presencial</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {modality === 'presencial' && (
                  <div>
                    <Label htmlFor="location-input" className="text-sm font-medium">
                      Local *
                    </Label>
                    <Input
                      id="location-input"
                      placeholder="Ex: Sala 101, Clínica da Católica"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                )}

                {modality === 'online' && (
                  <div>
                    <Label htmlFor="link-input" className="text-sm font-medium">
                      Link da Transmissão *
                    </Label>
                    <Input
                      id="link-input"
                      placeholder="Ex: https://meet.google.com/..."
                      value={transmissionLink}
                      onChange={(e) => setTransmissionLink(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 p-6 flex gap-3">
                <Button variant="outline" onClick={handleCloseModal} className="flex-1">
                  Cancelar
                </Button>
                <Button
                  onClick={handleCreateAppointment}
                  disabled={submitting || !selectedClient || !selectedDate || !selectedTime}
                  className="flex-1 bg-purple-600 hover:bg-purple-700"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Agendando...
                    </>
                  ) : (
                    'Agendar'
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Appointments List */}
        {filteredAppointments.length === 0 ? (
          <Card className="bg-white/90 backdrop-blur border-0 shadow-lg">
            <CardContent className="pt-12 pb-12 text-center">
              <Calendar className="h-16 w-16 mx-auto mb-4 text-slate-300" />
              <h3 className="text-lg font-semibold text-slate-800 mb-2">Nenhum agendamento</h3>
              <p className="text-slate-600 mb-6">Comece agendando sua primeira sessão</p>
              <Button onClick={() => setIsModalOpen(true)} className="bg-purple-600 hover:bg-purple-700">
                <Plus className="h-4 w-4 mr-2" />
                Agendar Primeira Sessão
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredAppointments.map((appointment) => (
              <Card key={appointment.id} className="bg-white/90 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-slate-800 mb-3">{appointment.clientName}</h3>

                      <div className="space-y-2">
                        <div className="flex items-center gap-3 text-sm text-slate-600">
                          <Calendar className="h-4 w-4 text-purple-600" />
                          <span>{formatDate(appointment.date)}</span>
                        </div>

                        <div className="flex items-center gap-3 text-sm text-slate-600">
                          <Clock className="h-4 w-4 text-purple-600" />
                          <span>{appointment.time}</span>
                        </div>

                        <div className="flex items-center gap-3 text-sm text-slate-600">
                          {appointment.modality === 'online' ? (
                            <>
                              <Video className="h-4 w-4 text-purple-600" />
                              <span>Online</span>
                              {appointment.transmissionLink && (
                                <a
                                  href={appointment.transmissionLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-purple-600 hover:underline text-xs ml-2"
                                >
                                  (Acessar)
                                </a>
                              )}
                            </>
                          ) : (
                            <>
                              <MapPin className="h-4 w-4 text-purple-600" />
                              <span>{appointment.location || 'Presencial'}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right space-y-3">
                      <span className="inline-block px-3 py-1 bg-green-100 text-green-700 text-xs font-semibold rounded-full">
                        Confirmada
                      </span>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => handleDeleteAppointment(appointment.id)}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Remover
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
