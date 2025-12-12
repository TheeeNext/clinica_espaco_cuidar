import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { FileText, CheckCircle2, XCircle, Eye, MessageSquare, Loader2, ClipboardList, User, Calendar, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '../../config/firebase';
import { collection, query, where, onSnapshot, doc, updateDoc, serverTimestamp, orderBy, getDoc } from 'firebase/firestore';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile';

interface Form {
  id: string;
  title: string;
  clientName: string;
  type: string;
  status: string;
  content: any;
  createdAt: any;
  internId: string;
}

interface FormReviewProps {
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
  initialFormId?: string;
}

export function FormReview({ onNavigate, onLogout, initialFormId }: FormReviewProps) {
  const [forms, setForms] = React.useState<Form[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selectedForm, setSelectedForm] = React.useState<Form | null>(null);
  const [feedback, setFeedback] = React.useState('');
  const [processing, setProcessing] = React.useState(false);
  const [internName, setInternName] = React.useState('');
  const [viewMode, setViewMode] = React.useState<'list' | 'view'>('list');

  React.useEffect(() => {
    const q = query(
      collection(db, 'forms'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const formsData: Form[] = [];
      snapshot.forEach((doc) => {
        formsData.push({ id: doc.id, ...doc.data() } as Form);
      });
      setForms(formsData);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching forms:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  React.useEffect(() => {
    if (!initialFormId || !forms.length) return;
    const target = forms.find((form) => form.id === initialFormId);
    if (target) {
      setSelectedForm(target);
      setViewMode('view');
      if (target.internId) {
        loadInternName(target.internId);
      }
    }
  }, [initialFormId, forms]);

  const loadInternName = async (internId: string) => {
    try {
      const internDoc = await getDoc(doc(db, 'users', internId));
      if (internDoc.exists()) {
        setInternName(internDoc.data().name || 'Estagiário');
      }
    } catch (error) {
      console.error('Error loading intern name:', error);
    }
  };

  const handleViewForm = async (form: Form) => {
    setSelectedForm(form);
    setViewMode('view');
    if (form.internId) {
      await loadInternName(form.internId);
    }
  };

  const handleApprove = async (formId: string) => {
    setProcessing(true);
    try {
      await updateDoc(doc(db, 'forms', formId), {
        status: 'aprovado',
        feedback: feedback || 'Aprovado pelo supervisor',
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      toast.success('Formulário aprovado com sucesso!');
      setSelectedForm(null);
      setFeedback('');
      setViewMode('list');
    } catch (error) {
      console.error('Error approving form:', error);
      toast.error('Erro ao aprovar formulário');
    } finally {
      setProcessing(false);
    }
  };

  const handleRequestRevision = async (formId: string) => {
    if (!feedback.trim()) {
      toast.error('Por favor, adicione um feedback para solicitar revisão');
      return;
    }
    setProcessing(true);
    try {
      await updateDoc(doc(db, 'forms', formId), {
        status: 'revisao',
        feedback: feedback,
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      toast.success('Revisão solicitada com sucesso!');
      setSelectedForm(null);
      setFeedback('');
      setViewMode('list');
    } catch (error) {
      console.error('Error requesting revision:', error);
      toast.error('Erro ao solicitar revisão');
    } finally {
      setProcessing(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pendente':
        return <Badge className="bg-yellow-100 text-yellow-800">Pendente</Badge>;
      case 'aprovado':
        return <Badge className="bg-green-100 text-green-800">Aprovado</Badge>;
      case 'revisao':
        return <Badge className="bg-orange-100 text-orange-800">Em Revisão</Badge>;
      case 'rascunho':
        return <Badge className="bg-slate-100 text-slate-800">Rascunho</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getFormIcon = (type: string) => {
    switch (type) {
      case 'anamnese':
        return <ClipboardList className="h-5 w-5 text-blue-600" />;
      case 'prontuario':
        return <FileText className="h-5 w-5 text-purple-600" />;
      default:
        return <FileText className="h-5 w-5 text-slate-600" />;
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '-';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  // Renderizar conteúdo do formulário (apenas visualização)
  const renderFormContent = (form: Form) => {
    if (!form.content) {
      return <p className="text-slate-500">Conteúdo não disponível</p>;
    }

    if (form.type === 'anamnese') {
      const content = form.content;
      return (
        <div className="space-y-6">
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-3">Dados Pessoais</h4>
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div><span className="font-medium">Nome:</span> {content.fullName || '-'}</div>
              <div><span className="font-medium">Data de Nascimento:</span> {content.birthDate || '-'}</div>
              <div><span className="font-medium">Idade:</span> {content.age || '-'}</div>
              <div><span className="font-medium">Gênero:</span> {content.gender || '-'}</div>
              <div><span className="font-medium">Estado Civil:</span> {content.maritalStatus || '-'}</div>
              <div><span className="font-medium">Profissão:</span> {content.occupation || '-'}</div>
              <div><span className="font-medium">Escolaridade:</span> {content.education || '-'}</div>
              <div><span className="font-medium">Telefone:</span> {content.phone || '-'}</div>
            </div>
            <div className="mt-2"><span className="font-medium">Endereço:</span> {content.address || '-'}</div>
            <div><span className="font-medium">Contato de Emergência:</span> {content.emergencyContact || '-'}</div>
          </div>

          <div className="bg-yellow-50 p-4 rounded-lg">
            <h4 className="font-semibold text-yellow-800 mb-3">Queixa Principal</h4>
            <div className="space-y-2 text-sm">
              <div><span className="font-medium">Queixa:</span> {content.chiefComplaint || '-'}</div>
              <div><span className="font-medium">Início dos Sintomas:</span> {content.symptomOnset || '-'}</div>
              <div><span className="font-medium">Duração:</span> {content.symptomDuration || '-'}</div>
              <div><span className="font-medium">Tratamentos Anteriores:</span> {content.previousTreatment || '-'}</div>
            </div>
          </div>

          <div className="bg-green-50 p-4 rounded-lg">
            <h4 className="font-semibold text-green-800 mb-3">Histórico Familiar</h4>
            <div className="space-y-2 text-sm">
              <div><span className="font-medium">Composição Familiar:</span> {content.familyComposition || '-'}</div>
              <div><span className="font-medium">Relacionamentos:</span> {content.familyRelationships || '-'}</div>
              <div><span className="font-medium">Saúde Mental na Família:</span> {content.familyMentalHealth || '-'}</div>
            </div>
          </div>

          <div className="bg-red-50 p-4 rounded-lg">
            <h4 className="font-semibold text-red-800 mb-3">Histórico Médico</h4>
            <div className="space-y-2 text-sm">
              <div><span className="font-medium">Medicamentos:</span> {content.currentMedications || '-'}</div>
              <div><span className="font-medium">Condições Crônicas:</span> {content.chronicConditions || '-'}</div>
              <div><span className="font-medium">Alergias:</span> {content.allergies || '-'}</div>
              <div><span className="font-medium">Cirurgias:</span> {content.surgeries || '-'}</div>
            </div>
          </div>

          <div className="bg-purple-50 p-4 rounded-lg">
            <h4 className="font-semibold text-purple-800 mb-3">Histórico Social</h4>
            <div className="space-y-2 text-sm">
              <div><span className="font-medium">Rede de Apoio:</span> {content.socialSupport || '-'}</div>
              <div><span className="font-medium">Hobbies:</span> {content.hobbies || '-'}</div>
              <div><span className="font-medium">Uso de Substâncias:</span> {content.substanceUse || '-'}</div>
              <div><span className="font-medium">Padrão de Sono:</span> {content.sleepPattern || '-'}</div>
              <div><span className="font-medium">Hábitos Alimentares:</span> {content.eatingHabits || '-'}</div>
            </div>
          </div>

          {content.observations && (
            <div className="bg-slate-50 p-4 rounded-lg">
              <h4 className="font-semibold text-slate-800 mb-3">Observações</h4>
              <p className="text-sm">{content.observations}</p>
            </div>
          )}
        </div>
      );
    }

    if (form.type === 'prontuario') {
      const content = form.content || {};
      const paciente = content.patientName || form.clientName || '-';
      return (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-4 bg-blue-50 p-4 rounded-lg text-sm">
            <div><span className="font-medium">Paciente:</span> {paciente}</div>
            <div><span className="font-medium">Data:</span> {content.sessionDate || '-'}</div>
            <div><span className="font-medium">Horário:</span> {content.sessionTime || '-'}</div>
            <div><span className="font-medium">Sessão Nº:</span> {content.sessionNumber || '-'}</div>
            <div><span className="font-medium">Tipo de atendimento:</span> {content.sessionType || '-'}</div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 bg-purple-50 p-4 rounded-lg text-sm">
            <div><span className="font-medium">Estagiário(a):</span> {content.internName || form.internName || '-'}</div>
            <div><span className="font-medium">Supervisor(a) acadêmico:</span> {content.academicSupervisor || '-'}</div>
            <div><span className="font-medium">Supervisor(a) de campo:</span> {content.fieldSupervisor || '-'}</div>
          </div>

          <div className="bg-slate-50 p-4 rounded-lg">
            <h4 className="font-semibold text-slate-800 mb-3">Relato do atendimento</h4>
            <p className="text-sm text-slate-700 whitespace-pre-wrap">{content.report || '-'}</p>
          </div>
        </div>
      );
    }

    return <p className="text-slate-500">Tipo de formulário não reconhecido</p>;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
        <SupervisorHeader currentScreen="form-review" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  // Visualização do formulário
  if (viewMode === 'view' && selectedForm) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
        <SupervisorHeader currentScreen="form-review" onNavigate={onNavigate} onLogout={onLogout} />
        
        <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Button 
            variant="ghost" 
            onClick={() => {
              setViewMode('list');
              setSelectedForm(null);
            }}
            className="mb-6"
          >
            ← Voltar para Lista
          </Button>

          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getFormIcon(selectedForm.type)}
                  <div>
                    <CardTitle>{selectedForm.title}</CardTitle>
                    <p className="text-sm text-slate-500 mt-1">
                      Cliente: {selectedForm.clientName} | Estagiário: {internName || 'Carregando...'}
                    </p>
                  </div>
                </div>
                {getStatusBadge(selectedForm.status)}
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Conteúdo do Formulário (Apenas Visualização) */}
              <div className="border rounded-lg p-4 bg-slate-50">
                <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                  <Eye className="h-5 w-5" />
                  Conteúdo do Formulário (Somente Leitura)
                </h3>
                {renderFormContent(selectedForm)}
              </div>

              {/* Área de Feedback (apenas para formulários pendentes) */}
              {selectedForm.status === 'pendente' && (
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    Feedback do Supervisor
                  </h3>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Observações / Feedback</Label>
                      <Textarea 
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        placeholder="Adicione observações ou feedback para o estagiário..."
                        rows={4}
                      />
                    </div>
                    <div className="flex gap-3">
                      <Button 
                        className="bg-green-600 hover:bg-green-700"
                        onClick={() => handleApprove(selectedForm.id)}
                        disabled={processing}
                      >
                        {processing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                        Aprovar Formulário
                      </Button>
                      <Button 
                        variant="outline"
                        className="border-orange-500 text-orange-600 hover:bg-orange-50"
                        onClick={() => handleRequestRevision(selectedForm.id)}
                        disabled={processing}
                      >
                        {processing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <XCircle className="h-4 w-4 mr-2" />}
                        Solicitar Revisão
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Mostrar feedback existente para formulários já revisados */}
              {(selectedForm.status === 'aprovado' || selectedForm.status === 'revisao') && (
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    Feedback do Supervisor
                  </h3>
                  <div className="bg-slate-100 p-4 rounded-lg">
                    <p className="text-slate-700">{(selectedForm as any).feedback || 'Nenhum feedback registrado'}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  // Lista de formulários
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
      <SupervisorHeader currentScreen="form-review" onNavigate={onNavigate} onLogout={onLogout} />
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Revisão de Formulários</h1>
            <p className="text-slate-600">Visualize e aprove formulários dos estagiários</p>
          </div>
        </div>

        <Tabs defaultValue="pendentes" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="pendentes">
              Pendentes ({forms.filter(f => f.status === 'pendente').length})
            </TabsTrigger>
            <TabsTrigger value="revisao">
              Em Revisão ({forms.filter(f => f.status === 'revisao').length})
            </TabsTrigger>
            <TabsTrigger value="aprovados">
              Aprovados ({forms.filter(f => f.status === 'aprovado').length})
            </TabsTrigger>
            <TabsTrigger value="todos">
              Todos ({forms.length})
            </TabsTrigger>
          </TabsList>

          {['pendentes', 'revisao', 'aprovados', 'todos'].map((tab) => (
            <TabsContent key={tab} value={tab}>
              <div className="space-y-4">
                {forms
                  .filter(form => {
                    if (tab === 'todos') return true;
                    if (tab === 'pendentes') return form.status === 'pendente';
                    if (tab === 'revisao') return form.status === 'revisao';
                    if (tab === 'aprovados') return form.status === 'aprovado';
                    return true;
                  })
                  .map((form) => (
                    <Card key={form.id} className="bg-white/80 backdrop-blur border-0 shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="p-2 bg-slate-100 rounded-lg">
                              {getFormIcon(form.type)}
                            </div>
                            <div>
                              <h3 className="font-semibold text-slate-800">{form.title}</h3>
                              <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                                <span className="flex items-center gap-1">
                                  <User className="h-4 w-4" />
                                  {form.clientName}
                                </span>
                                <span className="flex items-center gap-1">
                                  <Calendar className="h-4 w-4" />
                                  {formatDate(form.createdAt)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {getStatusBadge(form.status)}
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleViewForm(form)}
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              Visualizar
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}

                {forms.filter(form => {
                  if (tab === 'todos') return true;
                  if (tab === 'pendentes') return form.status === 'pendente';
                  if (tab === 'revisao') return form.status === 'revisao';
                  if (tab === 'aprovados') return form.status === 'aprovado';
                  return true;
                }).length === 0 && (
                  <Card className="bg-white/80 backdrop-blur border-0">
                    <CardContent className="p-8 text-center">
                      <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                      <p className="text-slate-500">Nenhum formulário encontrado</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </main>
    </div>
  );
}
