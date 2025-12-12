import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Calendar } from '../ui/calendar';
import { Label } from '../ui/label';
import { Clock, MapPin, CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, addDoc, serverTimestamp, doc, setDoc } from 'firebase/firestore';

type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'history' | 'profile' | 'notifications' | 'emotion-diary';

interface BookAppointmentProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

export function BookAppointment({ onNavigate, onLogout }: BookAppointmentProps) {
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date());
  const [selectedTime, setSelectedTime] = React.useState<string>('');
  const [selectedPsychologist, setSelectedPsychologist] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(false);

  const psychologists = [
    { id: 1, name: 'Dra. Carolina Mendes', specialty: 'Terapia Cognitivo-Comportamental', photo: 'https://i.pravatar.cc/150?img=1', available: true },
    { id: 2, name: 'Dr. Rafael Santos', specialty: 'Psicanálise', photo: 'https://i.pravatar.cc/150?img=12', available: true },
    { id: 3, name: 'Dra. Juliana Costa', specialty: 'Terapia Familiar', photo: 'https://i.pravatar.cc/150?img=9', available: true }
  ];

  const timeSlots = [
    { time: '08:00', available: true },
    { time: '09:00', available: true },
    { time: '10:00', available: true },
    { time: '11:00', available: true },
    { time: '14:00', available: true },
    { time: '15:00', available: true },
    { time: '16:00', available: true },
    { time: '17:00', available: true },
    { time: '18:00', available: true }
  ];

  const handleConfirmAppointment = async () => {
    if (!selectedDate || !selectedTime || !selectedPsychologist) {
      toast.error('Por favor, selecione data, horário e psicólogo');
      return;
    }

    if (!auth.currentUser) {
      toast.error('Você precisa estar logado para agendar');
      return;
    }

    setLoading(true);

    try {
      const psychologist = psychologists.find(p => p.id === selectedPsychologist);
      
      const appointmentData = {
        clientId: auth.currentUser.uid,
        clientEmail: auth.currentUser.email || 'Anônimo',
        psychologistId: selectedPsychologist,
        psychologistName: psychologist?.name || '',
        specialty: psychologist?.specialty || '',
        date: selectedDate.toISOString().split('T')[0],
        time: selectedTime,
        status: 'confirmada',
        type: 'Terapia Individual',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const mainRef = await addDoc(collection(db, 'appointments'), appointmentData);
      await setDoc(doc(db, 'clientes', auth.currentUser.uid, 'appointments', mainRef.id), appointmentData);

      toast.success('Sessão agendada com sucesso!', {
        description: 'Você receberá uma confirmação por e-mail'
      });

      setTimeout(() => {
        onNavigate('appointments');
      }, 1500);
    } catch (error) {
      console.error('Error creating appointment:', error);
      toast.error('Erro ao agendar sessão. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <ClientHeader currentScreen="book" onNavigate={onNavigate} onLogout={onLogout} />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-slate-800 mb-2">Agendar Sessão</h2>
          <p className="text-slate-600">Escolha a data, horário e profissional para sua consulta</p>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          <Card className="lg:col-span-2 bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-blue-600" />
                Selecione Data e Horário
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex justify-center">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={(date) => date < new Date() || date.getDay() === 0 || date.getDay() === 6}
                  className="rounded-md border"
                />
              </div>

              {selectedDate && (
                <div className="mt-6">
                  <Label className="mb-3 block">Horários Disponíveis</Label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                    {timeSlots.map((slot) => (
                      <Button
                        key={slot.time}
                        variant={selectedTime === slot.time ? 'default' : 'outline'}
                        disabled={!slot.available}
                        onClick={() => setSelectedTime(slot.time)}
                        className={selectedTime === slot.time ? 'bg-blue-600 hover:bg-blue-700' : ''}
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Resumo do Agendamento</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-slate-600">Data</Label>
                  <p className="font-semibold">
                    {selectedDate 
                      ? selectedDate.toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                      : 'Não selecionada'}
                  </p>
                </div>
                <div>
                  <Label className="text-slate-600">Horário</Label>
                  <p className="font-semibold">{selectedTime || 'Não selecionado'}</p>
                </div>
                <div>
                  <Label className="text-slate-600">Local</Label>
                  <div className="flex items-start gap-2 mt-1">
                    <MapPin className="h-4 w-4 text-slate-500 mt-0.5" />
                    <p className="text-sm">Clínica da Católica<br />Universidade Católica</p>
                  </div>
                </div>
                <Button 
                  onClick={handleConfirmAppointment}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  disabled={!selectedDate || !selectedTime || !selectedPsychologist || loading}
                >
                  {loading ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Agendando...</>
                  ) : (
                    <><CheckCircle2 className="h-4 w-4 mr-2" />Confirmar Agendamento</>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="mt-8">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Escolha seu Psicólogo</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {psychologists.map((psychologist) => (
              <Card
                key={psychologist.id}
                className={`bg-white/80 backdrop-blur border-2 shadow-lg cursor-pointer transition-all ${
                  selectedPsychologist === psychologist.id
                    ? 'border-blue-500 shadow-xl'
                    : 'border-transparent hover:border-blue-300'
                } ${!psychologist.available ? 'opacity-60' : ''}`}
                onClick={() => psychologist.available && setSelectedPsychologist(psychologist.id)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-16 w-16">
                      <AvatarImage src={psychologist.photo} />
                      <AvatarFallback>{psychologist.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <h4 className="font-semibold text-slate-800 mb-1">{psychologist.name}</h4>
                      <p className="text-sm text-slate-600 mb-2">{psychologist.specialty}</p>
                      <Badge className={psychologist.available ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-700'}>
                        {psychologist.available ? 'Disponível' : 'Indisponível'}
                      </Badge>
                    </div>
                    {selectedPsychologist === psychologist.id && (
                      <CheckCircle2 className="h-5 w-5 text-blue-600" />
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
