import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { FileText, Plus, Loader2, ClipboardList, User, Trash2 } from 'lucide-react';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { toast } from 'sonner';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface Form {
  id: string;
  title: string;
  clientName: string;
  clientId: string;
  type: 'anamnese' | 'prontuario';
  status: 'rascunho' | 'pendente' | 'aprovado' | 'revisao';
  createdAt: any;
  updatedAt: any;
}

interface FormsListProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
  onSelectForm: (id: string) => void;
  onCreateForm: (type: string) => void;
}

export function FormsList({ onNavigate, onLogout, onSelectForm, onCreateForm }: FormsListProps) {
  const [forms, setForms] = React.useState<Form[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [removingId, setRemovingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, 'forms'), where('internId', '==', auth.currentUser.uid), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const formsData: Form[] = [];
        snapshot.forEach((docSnap) => {
          formsData.push({ id: docSnap.id, ...docSnap.data() } as Form);
        });
        setForms(formsData);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching forms:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const formTemplates = [
    {
      id: 'anamnese',
      title: 'Anamnese',
      description: 'Histórico completo do paciente, incluindo dados pessoais, queixa principal, histórico familiar e médico',
      icon: ClipboardList,
      color: 'bg-blue-500',
    },
    {
      id: 'prontuario',
      title: 'Prontuário',
      description: 'Registro de evolução do paciente, anotações de sessões e acompanhamento do tratamento',
      icon: FileText,
      color: 'bg-purple-500',
    },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'rascunho':
        return <Badge className="bg-slate-100 text-slate-700">Rascunho</Badge>;
      case 'pendente':
        return <Badge className="bg-yellow-100 text-yellow-700">Aguardando Revisão</Badge>;
      case 'aprovado':
        return <Badge className="bg-green-100 text-green-700">Aprovado</Badge>;
      case 'revisao':
        return <Badge className="bg-red-100 text-red-700">Em Revisão</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getFormTypeLabel = (type: string) => {
    switch (type) {
      case 'anamnese':
        return 'Anamnese';
      case 'prontuario':
        return 'Prontuário';
      default:
        return type;
    }
  };

  const normalizeText = (value: string | undefined) => {
    if (!value) return '';
    try {
      return decodeURIComponent(escape(value));
    } catch {
      return value;
    }
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const handleDelete = async (e: React.MouseEvent, formId: string) => {
    e.stopPropagation();
    if (!window.confirm('Deseja remover este formulário?')) return;
    setRemovingId(formId);
    try {
      await deleteDoc(doc(db, 'forms', formId));
      toast.success('Formulário removido');
    } catch (error) {
      console.error('Erro ao remover formulário:', error);
      toast.error('Não foi possível remover o formulário');
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
        <InternHeader currentScreen="forms" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <InternHeader currentScreen="forms" onNavigate={onNavigate} onLogout={onLogout} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-slate-800 mb-2">Formulários</h2>
          <p className="text-slate-600">Gerencie anamneses e prontuários dos seus pacientes</p>
        </div>

        {/* Templates de Formulários */}
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg mb-8">
          <CardHeader>
            <CardTitle className="text-lg">Criar Novo Formulário</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-4">
              {formTemplates.map((template) => (
                <div
                  key={template.id}
                  className="p-4 border rounded-lg hover:border-purple-300 hover:bg-purple-50 transition-all cursor-pointer group"
                  onClick={() => onCreateForm(template.id)}
                >
                  <div className="flex items-start gap-4">
                    <div className={`${template.color} w-12 h-12 rounded-lg flex items-center justify-center group-hover:scale-110 transition-transform`}>
                      <template.icon className="h-6 w-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-slate-800 mb-1">{template.title}</h4>
                      <p className="text-sm text-slate-600">{template.description}</p>
                    </div>
                    <Plus className="h-5 w-5 text-slate-400 group-hover:text-purple-600" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Lista de Formulários */}
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg">Meus Formulários ({forms.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {forms.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-slate-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-800 mb-2">Nenhum formulário criado</h3>
                <p className="text-slate-600 mb-4">Comece criando uma anamnese ou prontuário para seus pacientes</p>
              </div>
            ) : (
              <div className="space-y-3">
                {forms.map((form) => (
                  <div
                    key={form.id}
                    className="p-4 border rounded-lg hover:border-purple-300 hover:bg-purple-50 transition-all cursor-pointer"
                    onClick={() => onSelectForm(form.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${form.type === 'anamnese' ? 'bg-blue-100' : 'bg-purple-100'}`}>
                          {form.type === 'anamnese' ? (
                            <ClipboardList className="h-5 w-5 text-blue-600" />
                          ) : (
                            <FileText className="h-5 w-5 text-purple-600" />
                          )}
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-800">
                            {normalizeText(form.title) || getFormTypeLabel(form.type)}
                          </h4>
                          <div className="flex items-center gap-2 text-sm text-slate-600">
                            <User className="h-3 w-3" />
                            <span>{form.clientName}</span>
                            <span>•</span>
                            <span>{formatDate(form.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {getStatusBadge(form.status)}
                        <Badge variant="outline">{getFormTypeLabel(form.type)}</Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={(e) => handleDelete(e, form.id)}
                          disabled={removingId === form.id}
                        >
                          {removingId === form.id ? (
                            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4 mr-1" />
                          )}
                          Remover
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
