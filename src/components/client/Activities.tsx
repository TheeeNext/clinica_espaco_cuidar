import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Textarea } from '../ui/textarea';
import { ClipboardList, FileText, CheckCircle2, Clock, Send, Book } from 'lucide-react';
import { toast } from 'sonner';

type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'history' | 'profile' | 'notifications' | 'emotion-diary';

interface ActivitiesProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

export function Activities({ onNavigate, onLogout }: ActivitiesProps) {
  interface Activity {
    id: number;
    title: string;
    description: string;
    type: 'exercise' | 'reflection' | 'form';
    assignedBy: string;
    dueDate: string;
    status: 'pending' | 'completed';
    response?: string;
  }

  const [activities, setActivities] = React.useState<Activity[]>([
    {
      id: 1,
      title: 'Diário de Emoções',
      description: 'Registre suas emoções ao longo da semana. Anote situações que geraram sentimentos fortes.',
      type: 'exercise' as const,
      assignedBy: 'Dra. Carolina Mendes',
      dueDate: '2025-11-25',
      status: 'pending' as const
    },
    {
      id: 2,
      title: 'Reflexão: Pensamentos Automáticos',
      description: 'Identifique e questione pensamentos automáticos negativos.',
      type: 'reflection' as const,
      assignedBy: 'Dra. Carolina Mendes',
      dueDate: '2025-11-28',
      status: 'pending' as const
    },
    {
      id: 3,
      title: 'Exercício de Respiração',
      description: 'Pratique a respiração diafragmática por 10 minutos diariamente.',
      type: 'exercise' as const,
      assignedBy: 'Dra. Carolina Mendes',
      dueDate: '2025-11-18',
      status: 'completed' as const,
      response: 'Pratiquei todos os dias conforme orientado. Percebi maior calma após as sessões.'
    }
  ]);

  const [selectedActivity, setSelectedActivity] = React.useState<any>(null);
  const [response, setResponse] = React.useState('');

  const pendingActivities = activities.filter(a => a.status === 'pending');
  const completedActivities = activities.filter(a => a.status === 'completed');

  const getTypeInfo = (type: string) => {
    const typeMap: Record<string, { label: string; color: string; icon: any }> = {
      exercise: { label: 'Exercício', color: 'bg-blue-100 text-blue-700', icon: ClipboardList },
      reflection: { label: 'Reflexão', color: 'bg-purple-100 text-purple-700', icon: Book },
      form: { label: 'Formulário', color: 'bg-green-100 text-green-700', icon: FileText }
    };
    return typeMap[type];
  };

  const handleCompleteActivity = (activityId: number) => {
    if (!response.trim()) {
      toast.error('Por favor, escreva sua resposta antes de enviar');
      return;
    }

    setActivities(prev => prev.map(activity => 
      activity.id === activityId 
        ? { ...activity, status: 'completed' as const, response } 
        : activity
    ));

    toast.success('Atividade concluída com sucesso!');
    setSelectedActivity(null);
    setResponse('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <ClientHeader 
        currentScreen="activities" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">Minhas Atividades</h1>
          <p className="text-slate-600">Tarefas e exercícios enviados pelo seu psicólogo</p>
        </div>

        <Tabs defaultValue="pending" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="pending">Pendentes ({pendingActivities.length})</TabsTrigger>
            <TabsTrigger value="completed">Concluídas ({completedActivities.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <div className="grid md:grid-cols-2 gap-4">
              {pendingActivities.map(activity => {
                const typeInfo = getTypeInfo(activity.type);
                const TypeIcon = typeInfo.icon;
                return (
                  <Card 
                    key={activity.id}
                    className="bg-white/80 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-all cursor-pointer"
                    onClick={() => setSelectedActivity(activity)}
                  >
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`${typeInfo.color} w-10 h-10 rounded-lg flex items-center justify-center`}>
                            <TypeIcon className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-slate-800">{activity.title}</h4>
                            <p className="text-sm text-slate-600">{activity.assignedBy}</p>
                          </div>
                        </div>
                        <Badge className="bg-yellow-100 text-yellow-700">
                          <Clock className="h-3 w-3 mr-1" />
                          Pendente
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-600 mb-3 line-clamp-2">{activity.description}</p>
                      <p className="text-sm text-slate-500">
                        Prazo: {new Date(activity.dueDate).toLocaleDateString('pt-BR')}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="completed">
            <div className="grid md:grid-cols-2 gap-4">
              {completedActivities.map(activity => {
                const typeInfo = getTypeInfo(activity.type);
                const TypeIcon = typeInfo.icon;
                return (
                  <Card key={activity.id} className="bg-white/80 backdrop-blur border-0 shadow-lg">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`${typeInfo.color} w-10 h-10 rounded-lg flex items-center justify-center`}>
                            <TypeIcon className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-slate-800">{activity.title}</h4>
                            <p className="text-sm text-slate-600">{activity.assignedBy}</p>
                          </div>
                        </div>
                        <Badge className="bg-green-100 text-green-700">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Concluída
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-600">{activity.description}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {selectedActivity && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl">
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <h3 className="text-xl font-semibold">{selectedActivity.title}</h3>
                <Button variant="ghost" size="icon" onClick={() => setSelectedActivity(null)}>
                  ×
                </Button>
              </div>
              <p className="text-slate-600 mb-4">{selectedActivity.description}</p>
              <Textarea
                placeholder="Escreva aqui sua resposta..."
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                rows={6}
              />
              <Button
                onClick={() => handleCompleteActivity(selectedActivity.id)}
                className="w-full mt-4 bg-blue-600 hover:bg-blue-700"
              >
                <Send className="h-4 w-4 mr-2" />
                Enviar e Marcar como Concluída
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
