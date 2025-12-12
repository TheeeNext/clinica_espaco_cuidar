import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Textarea } from '../ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { ArrowLeft, Send, Award } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile';

interface InternDetailsProps {
  internId: string | null;
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
}

interface InternData {
  name: string;
  email: string;
  phone?: string;
  registration?: string;
  university?: string;
  period?: string;
  photoURL?: string;
  hoursCompleted?: number;
  totalHoursRequired?: number;
}

export function InternDetails({ internId, onNavigate, onLogout }: InternDetailsProps) {
  const [intern, setIntern] = React.useState<InternData | null>(null);
  const [clients, setClients] = React.useState<any[]>([]);
  const [forms, setForms] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [feedback, setFeedback] = React.useState('');

  React.useEffect(() => {
    const loadData = async () => {
      if (!internId) {
        setLoading(false);
        return;
      }
      try {
        let internData: InternData | null = null;

        // Tenta em users
        const internSnap = await getDoc(doc(db, 'users', internId));
        if (internSnap.exists()) {
          internData = internSnap.data() as InternData;
        } else {
          // fallback: coleção interns
          const internAlt = await getDoc(doc(db, 'interns', internId));
          if (internAlt.exists()) {
            internData = internAlt.data() as InternData;
          }
        }

        setIntern(internData);

        const clientsSnap = await getDocs(query(collection(db, 'clients'), where('internId', '==', internId)));
        const clientsData: any[] = [];
        clientsSnap.forEach((docSnap) => clientsData.push({ id: docSnap.id, ...docSnap.data() }));
        setClients(clientsData);

        const formsSnap = await getDocs(query(collection(db, 'forms'), where('internId', '==', internId)));
        const formsData: any[] = [];
        formsSnap.forEach((docSnap) => formsData.push({ id: docSnap.id, ...docSnap.data() }));
        setForms(formsData);
      } catch (error) {
        console.error('Erro ao carregar detalhes do estagiário:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [internId]);

  const handleSendFeedback = () => {
    if (!feedback.trim()) {
      toast.error('Por favor, escreva seu feedback');
      return;
    }
    toast.success('Feedback enviado com sucesso!');
    setFeedback('');
  };

  const progressPercent = () => {
    if (!intern?.hoursCompleted || !intern?.totalHoursRequired) return 0;
    return Math.min(100, Math.round((intern.hoursCompleted / intern.totalHoursRequired) * 100));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
        <SupervisorHeader 
          currentScreen="intern-details" 
          onNavigate={onNavigate} 
          onLogout={onLogout}
        />
        <div className="flex items-center justify-center py-20 text-slate-600">Carregando...</div>
      </div>
    );
  }

  if (!internId || !intern) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
        <SupervisorHeader 
          currentScreen="intern-details" 
          onNavigate={onNavigate} 
          onLogout={onLogout}
        />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Button variant="ghost" onClick={() => onNavigate('interns')} className="mb-6">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar para Estagiários
          </Button>
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-6 text-center text-slate-600">
              Estagiário não encontrado.
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
      <SupervisorHeader 
        currentScreen="intern-details" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Button variant="ghost" onClick={() => onNavigate('interns')} className="mb-6">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar para Estagiários
        </Button>

        {/* Intern Header */}
        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-start gap-6">
              <Avatar className="h-24 w-24">
                {intern.photoURL ? <AvatarImage src={intern.photoURL} /> : null}
                <AvatarFallback>{intern.name.split(' ').map(n => n[0]).join('').slice(0, 2)}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <h1 className="text-2xl font-semibold text-slate-800 mb-1">{intern.name}</h1>
                <p className="text-slate-600 mb-2">
                  {intern.period || ''}{intern.period && intern.university ? ' - ' : ''}{intern.university || ''}
                </p>
                <div className="grid sm:grid-cols-2 gap-2 text-sm text-slate-600 mb-4">
                  <p>E-mail: {intern.email}</p>
                  {intern.phone ? <p>Telefone: {intern.phone}</p> : null}
                </div>
                {intern.totalHoursRequired ? (
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-green-600" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span>Progresso: {intern.hoursCompleted || 0}h / {intern.totalHoursRequired}h</span>
                        <span className="font-semibold">{progressPercent()}%</span>
                      </div>
                      <div className="bg-slate-200 rounded-full h-2">
                        <div 
                          className="bg-green-600 h-2 rounded-full"
                          style={{ width: `${progressPercent()}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="clients" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="clients">Clientes</TabsTrigger>
            <TabsTrigger value="forms">Formulários</TabsTrigger>
            <TabsTrigger value="feedback">Feedback</TabsTrigger>
          </TabsList>

          <TabsContent value="clients">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Clientes Atendidos ({clients.length})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {clients.length === 0 ? (
                  <p className="text-sm text-slate-600">Nenhum cliente vinculado a este estagiário.</p>
                ) : (
                  clients.map((client) => (
                    <div key={client.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                      <div>
                        <h4 className="font-semibold text-slate-800">{client.name}</h4>
                        <p className="text-sm text-slate-600">{client.email}</p>
                      </div>
                      <Badge className="bg-green-100 text-green-700">
                        {client.status || 'Ativo'}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="forms">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Formulários</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {forms.length === 0 ? (
                  <p className="text-sm text-slate-600">Nenhum formulário enviado por este estagiário.</p>
                ) : (
                  forms.map((form) => (
                    <div key={form.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                      <div>
                        <h4 className="font-semibold text-slate-800">{form.title || form.type || 'Formulário'}</h4>
                        <p className="text-sm text-slate-600">Cliente: {form.clientName || '—'}</p>
                      </div>
                      <Badge className={
                        form.status === 'aprovado' ? 'bg-green-100 text-green-700' :
                        form.status === 'revisao' ? 'bg-orange-100 text-orange-700' :
                        form.status === 'pendente' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-slate-100 text-slate-700'
                      }>
                        {form.status || '—'}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="feedback">
            <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
              <CardHeader>
                <CardTitle>Enviar Feedback ao Estagiário</CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Escreva seu feedback sobre o desempenho, pontos fortes, áreas de melhoria..."
                  rows={8}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="mb-4"
                />
                <Button onClick={handleSendFeedback} className="w-full bg-green-600 hover:bg-green-700">
                  <Send className="h-4 w-4 mr-2" />
                  Enviar Feedback
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
