import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { ArrowLeft, Calendar, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, collection, query, where, onSnapshot, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface ClientDetailsProps {
  clientId: string | null;
  onNavigate: (screen: any) => void;
  onLogout: () => void;
}

export function ClientDetails({ clientId, onNavigate, onLogout }: ClientDetailsProps) {
  const [client, setClient] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [sessions, setSessions] = React.useState<any[]>([]);
  const [forms, setForms] = React.useState<any[]>([]);
  const [prontuarioForms, setProntuarioForms] = React.useState<any[]>([]);

  React.useEffect(() => {
    if (!clientId) {
      setLoading(false);
      return;
    }

    const fetchClient = async () => {
      try {
        const docRef = doc(db, 'clients', clientId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          setClient({ id: docSnap.id, ...docSnap.data() });
        } else {
          console.error('No such client document!');
        }
      } catch (error) {
        console.error('Error fetching client:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchClient();
  }, [clientId]);

  // Sessões do paciente (histórico)
  React.useEffect(() => {
    if (!clientId) return;
    const rootQuery = query(collection(db, 'appointments'), where('clientId', '==', clientId));
    const nestedQuery = collection(db, 'clientes', clientId, 'appointments');

    let rootData: any[] = [];
    let nestedData: any[] = [];

    const mergeAndSet = () => {
      const map = new Map<string, any>();
      [...nestedData, ...rootData].forEach((item: any) => {
        if (item.id) {
          map.set(item.id, item);
        }
      });
      const history = Array.from(map.values())
        .filter((s: any) => {
          const dateTs = new Date(`${s.date}T${s.time || '00:00'}`).getTime();
          const todayTs = Date.now();
          return s.status === 'realizada' || s.status === 'falta' || dateTs < todayTs;
        })
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .map((s: any, idx: number) => ({
          ...s,
          sessionNumber: idx + 1,
          presente: s.status !== 'falta' && s.status !== 'cancelada',
        }));
      setSessions(history);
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
  }, [clientId]);

  // Formularios do paciente (clientId/pacienteId)
  React.useEffect(() => {
    if (!clientId) return;
    const loadForms = async () => {
      try {
        const [byClient, byPaciente] = await Promise.all([
          getDocs(query(collection(db, 'forms'), where('clientId', '==', clientId))),
          getDocs(query(collection(db, 'forms'), where('pacienteId', '==', clientId))),
        ]);
      const map = new Map<string, any>();
      [...byClient.docs, ...byPaciente.docs].forEach((docSnap) => {
        map.set(docSnap.id, { id: docSnap.id, ...docSnap.data() });
      });
      const allForms = Array.from(map.values());
      const approved = allForms.filter((f) => f.status === 'aprovado');
      setForms(approved);
      setProntuarioForms(approved.filter((f) => f.type === 'prontuario'));
      } catch (error) {
        console.error('Erro ao carregar formulários do paciente:', error);
      }
    };
    loadForms();
  }, [clientId]);

  const handleRegisterAttendance = async () => {
    if (!clientId) return;
    try {
      await addDoc(collection(db, 'clientes', clientId, 'prontuario'), {
        createdAt: serverTimestamp(),
        internId: auth.currentUser?.uid,
        internName: auth.currentUser?.displayName || '',
        note: 'Registro de atendimento inserido pelo estagiario.',
      });
      toast.success('Registro salvo no prontuário');
    } catch (error) {
      console.error('Erro ao registrar atendimento:', error);
      toast.error('Não foi possível salvar no prontuário');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
        <InternHeader currentScreen="client-details" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
        <InternHeader currentScreen="client-details" onNavigate={onNavigate} onLogout={onLogout} />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Button variant="ghost" onClick={() => onNavigate('clients')} className="mb-6">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar para Clientes
          </Button>
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <h3 className="text-lg font-semibold text-slate-800 mb-2">Cliente não encontrado</h3>
              <p className="text-slate-600">O ID do cliente fornecido não corresponde a nenhum registro.</p>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const combinedSessions = React.useMemo(() => {
    const converted = prontuarioForms.map((form) => {
      const timestamp = form.createdAt?.toDate ? form.createdAt.toDate() : form.createdAt || form.updatedAt;
      const dateObj = timestamp ? new Date(timestamp) : new Date();
      return {
        id: `form-${form.id}`,
        sessionNumber: `Prontuário`,
        date: dateObj,
        time: dateObj.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        modality: 'documento',
        presente: true
      };
    });
    const merged = [...sessions, ...converted];
    return merged.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [sessions, prontuarioForms]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <InternHeader 
        currentScreen="client-details" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Button variant="ghost" onClick={() => onNavigate('clients')} className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar para Clientes
        </Button>

        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-start gap-6">
              <Avatar className="h-24 w-24">
                {client.photo ? <AvatarImage src={client.photo} /> : null}
                <AvatarFallback>{client.name.split(' ').map((n: string) => n[0]).join('')}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h1 className="text-2xl font-semibold text-slate-800 mb-1">{client.name}</h1>
                    <p className="text-slate-600">{client.age} anos {client.socialName && `(${client.socialName})`}</p>
                  </div>
                  <Badge className="bg-green-100 text-green-700">{client.status}</Badge>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 text-sm text-slate-600 mb-4">
                  <p>E-mail: {client.email}</p>
                  <p>Celular: {client.phone}</p>
                  {client.referencePhone && <p>Tel. Ref.: {client.referencePhone}</p>}
                  {client.startDate && <p>Início: {new Date(client.startDate).toLocaleDateString('pt-BR')}</p>}
                  {client.supervisor && <p>Supervisor: {client.supervisor}</p>}
                </div>
                <div className="flex gap-2">
                  <Button className="bg-purple-600 hover:bg-purple-700" onClick={handleRegisterAttendance}>
                    <FileText className="h-4 w-4 mr-2" />
                    Registrar Atendimento
                  </Button>
                  <Button variant="outline" onClick={() => onNavigate('appointments')}>
                    <Calendar className="h-4 w-4 mr-2" />
                    Agendar Sessão
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="details" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="details">Detalhes</TabsTrigger>
            <TabsTrigger value="sessions">Histórico de Sessões</TabsTrigger>
            <TabsTrigger value="forms">Formulários</TabsTrigger>
          </TabsList>

          <TabsContent value="details" className="space-y-4">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Informações Pessoais</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm text-slate-700">
                <p><strong>Nome Social:</strong> {client.socialName || 'N/A'}</p>
                <p><strong>Pais/Responsáveis:</strong> {client.parents || 'N/A'}</p>
                <p><strong>RG:</strong> {client.rg || 'N/A'}</p>
                <p><strong>CPF:</strong> {client.cpf || 'N/A'}</p>
                <p><strong>Data de Nasc.:</strong> {client.birthDate ? new Date(client.birthDate).toLocaleDateString('pt-BR') : 'N/A'}</p>
                <p><strong>Idade:</strong> {client.age} anos</p>
                <p><strong>Ocupação:</strong> {client.occupation || 'N/A'}</p>
                <p><strong>Sexo:</strong> {client.gender || 'N/A'}</p>
                <p><strong>Estado Civil:</strong> {client.maritalStatus || 'N/A'}</p>
                <p><strong>Escolaridade:</strong> {client.education || 'N/A'}</p>
                <p><strong>Raça/Cor:</strong> {client.race || 'N/A'}</p>
                <p><strong>Naturalidade:</strong> {client.nationality || 'N/A'}</p>
                <p><strong>Religião:</strong> {client.religion || 'N/A'}</p>
                <p className="col-span-2"><strong>Encaminhado por:</strong> {client.referredBy || 'N/A'}</p>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Endereço</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 text-sm text-slate-700">
                <p className="col-span-2"><strong>Endereço:</strong> {client.address || 'N/A'}</p>
                <p><strong>Bairro:</strong> {client.neighborhood || 'N/A'}</p>
                <p><strong>Município:</strong> {client.city || 'N/A'}</p>
                <p><strong>CEP:</strong> {client.zipCode || 'N/A'}</p>
                <p><strong>Tipo de Residência:</strong> {client.residenceType || 'N/A'}</p>
              </CardContent>
            </Card>

            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Observações</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-slate-700">
                <p>{client.notes || 'Nenhuma observação inicial.'}</p>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sessions" className="space-y-4">
            {combinedSessions.length === 0 ? (
              <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
                <CardContent className="p-6 text-center text-slate-600">
                  <Calendar className="h-6 w-6 text-slate-400 mx-auto mb-2" />
                  Nenhuma sessão registrada ainda.
                </CardContent>
              </Card>
            ) : (
              sessions.map((session) => (
                <Card key={session.id} className="bg-white/80 backdrop-blur border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold text-slate-800 mb-1">Sessão {session.sessionNumber}</h4>
                        <p className="text-sm text-slate-600 mb-2">
                          {new Date(session.date).toLocaleDateString('pt-BR')} - {session.time}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="outline">{session.modality === 'online' ? 'Online' : 'Presencial'}</Badge>
                        </div>
                      </div>
                      <Badge className={session.presente ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}>
                        {session.presente ? 'Presente' : 'Falta'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="forms" className="space-y-4">
            {forms.length === 0 ? (
              <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
                <CardContent className="p-6 text-center text-slate-600">
                  <FileText className="h-6 w-6 text-slate-400 mx-auto mb-2" />
                  Nenhum formulário encontrado para este paciente.
                </CardContent>
              </Card>
            ) : (
              forms.map((form: any) => (
                <Card key={form.id} className="bg-white/80 backdrop-blur border-0 shadow-lg">
                  <CardContent className="p-6 flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-slate-800 mb-1">{form.title || form.name || 'Formulário'}</h4>
                      <p className="text-sm text-slate-600">
                        {form.createdAt?.toDate ? form.createdAt.toDate().toLocaleDateString('pt-BR') : ''}
                      </p>
                    </div>
                    <Badge
                      className={
                        form.status === 'aprovado'
                          ? 'bg-green-100 text-green-700'
                          : form.status === 'pendente'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-slate-100 text-slate-700'
                      }
                    >
                      {form.status || 'rascunho'}
                    </Badge>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
