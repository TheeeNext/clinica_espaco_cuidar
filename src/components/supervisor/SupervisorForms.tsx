import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { collection, query, where, orderBy, onSnapshot, updateDoc, doc } from 'firebase/firestore';
import { auth, db } from '../../config/firebase';
import { toast } from 'sonner';

interface PendingForm {
  id: string;
  title?: string;
  clientName?: string;
  type?: 'anamnese' | 'prontuario';
}

interface SupervisorFormsProps {
  onNavigate: (screen: string) => void;
  onViewForm?: (formId: string) => void;
  onLogout: () => void;
}

export function SupervisorForms({ onNavigate, onViewForm, onLogout }: SupervisorFormsProps) {
  const [pendingForms, setPendingForms] = React.useState<PendingForm[]>([]);
  const [processingId, setProcessingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const q = query(
      collection(db, 'forms'),
      where('status', '==', 'pendente'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: PendingForm[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        list.push({
          id: docSnap.id,
          title: data.title,
          clientName: data.clientName,
          type: data.type,
        });
      });
      setPendingForms(list);
    });

    return () => unsubscribe();
  }, []);

  const updateFormStatus = async (formId: string, status: 'aprovado' | 'revisao', successMsg: string) => {
    setProcessingId(formId);
    try {
      await updateDoc(doc(db, 'forms', formId), { status });
      toast.success(successMsg);
    } catch (error) {
      console.error('Erro ao atualizar formulário:', error);
      toast.error('Não foi possível atualizar o formulário');
    } finally {
      setProcessingId(null);
    }
  };

  const formatTitle = (form: PendingForm) => {
    if (!form.title) return form.type === 'prontuario' ? 'Prontuário' : 'Anamnese';
    return form.title;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <SupervisorHeader currentScreen="forms" onNavigate={onNavigate as any} onLogout={onLogout} />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Formulários pendentes</CardTitle>
            <Badge>{pendingForms.length} aguardando revisão</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {pendingForms.length === 0 ? (
              <p className="text-slate-600">Nenhum formulário aguardando aprovação.</p>
            ) : (
              pendingForms.map((form) => (
                <div key={form.id} className="p-4 border rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h4 className="font-semibold text-slate-800">{formatTitle(form)}</h4>
                    <p className="text-sm text-slate-500">{form.clientName}</p>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {onViewForm && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onViewForm(form.id)}
                      >
                        Visualizar
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateFormStatus(form.id, 'revisao', 'Formulário enviado para correção')}
                      disabled={processingId === form.id}
                    >
                      Enviar para correção
                    </Button>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => updateFormStatus(form.id, 'aprovado', 'Formulário aprovado')}
                      disabled={processingId === form.id}
                    >
                      {processingId === form.id ? 'Processando...' : 'Aprovar'}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
