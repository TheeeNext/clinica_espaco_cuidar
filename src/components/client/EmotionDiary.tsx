import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Plus, Loader2, Smile, Frown, Meh, Heart, Angry, AlertCircle, Calendar } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, orderBy } from 'firebase/firestore';

type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'history' | 'profile' | 'notifications' | 'emotion-diary';

interface EmotionEntry {
  id: string;
  emotion: string;
  intensity: number;
  description: string;
  triggers?: string;
  thoughts?: string;
  createdAt: any;
}

interface EmotionDiaryProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

const EMOTIONS = [
  { id: 'happy', label: 'Feliz', icon: Smile, color: 'bg-green-100 text-green-700 border-green-300' },
  { id: 'sad', label: 'Triste', icon: Frown, color: 'bg-blue-100 text-blue-700 border-blue-300' },
  { id: 'anxious', label: 'Ansioso', icon: AlertCircle, color: 'bg-yellow-100 text-yellow-700 border-yellow-300' },
  { id: 'angry', label: 'Irritado', icon: Angry, color: 'bg-red-100 text-red-700 border-red-300' },
  { id: 'neutral', label: 'Neutro', icon: Meh, color: 'bg-gray-100 text-gray-700 border-gray-300' },
  { id: 'grateful', label: 'Grato', icon: Heart, color: 'bg-pink-100 text-pink-700 border-pink-300' },
];

export function EmotionDiary({ onNavigate, onLogout }: EmotionDiaryProps) {
  const [entries, setEntries] = React.useState<EmotionEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [newEntry, setNewEntry] = React.useState({
    emotion: '',
    intensity: 5,
    description: '',
    triggers: '',
    thoughts: ''
  });

  React.useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'emotionDiary'),
      where('userId', '==', auth.currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const entriesData: EmotionEntry[] = [];
      snapshot.forEach((doc) => {
        entriesData.push({ id: doc.id, ...doc.data() } as EmotionEntry);
      });
      setEntries(entriesData);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching emotion diary:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleAddEntry = async () => {
    if (!auth.currentUser) return;
    if (!newEntry.emotion) {
      toast.error('Selecione uma emoção');
      return;
    }
    if (!newEntry.description.trim()) {
      toast.error('Descreva como você está se sentindo');
      return;
    }

    setSaving(true);
    try {
      await addDoc(collection(db, 'emotionDiary'), {
        userId: auth.currentUser.uid,
        emotion: newEntry.emotion,
        intensity: newEntry.intensity,
        description: newEntry.description,
        triggers: newEntry.triggers,
        thoughts: newEntry.thoughts,
        createdAt: serverTimestamp()
      });

      toast.success('Registro adicionado com sucesso!');
      setNewEntry({ emotion: '', intensity: 5, description: '', triggers: '', thoughts: '' });
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error adding entry:', error);
      toast.error('Erro ao adicionar registro');
    } finally {
      setSaving(false);
    }
  };

  const getEmotionInfo = (emotionId: string) => {
    return EMOTIONS.find(e => e.id === emotionId) || EMOTIONS[4];
  };

  const formatDate = (timestamp: any) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('pt-BR', { 
      weekday: 'long', 
      day: 'numeric', 
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
        <ClientHeader currentScreen="emotion-diary" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-pink-50">
      <ClientHeader currentScreen="emotion-diary" onNavigate={onNavigate} onLogout={onLogout} />
      
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800 mb-2">Diário de Emoções</h2>
            <p className="text-slate-600">Registre seus sentimentos e reflexões diárias</p>
          </div>
          
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-purple-600 hover:bg-purple-700">
                <Plus className="h-4 w-4 mr-2" />
                Novo Registro
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Como você está se sentindo?</DialogTitle>
              </DialogHeader>
              
              <div className="space-y-6 mt-4">
                {/* Seleção de Emoção */}
                <div className="space-y-2">
                  <Label>Selecione sua emoção principal</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {EMOTIONS.map((emotion) => {
                      const Icon = emotion.icon;
                      const isSelected = newEntry.emotion === emotion.id;
                      return (
                        <button
                          key={emotion.id}
                          type="button"
                          onClick={() => setNewEntry({ ...newEntry, emotion: emotion.id })}
                          className={`p-3 rounded-lg border-2 flex flex-col items-center gap-1 transition-all ${
                            isSelected 
                              ? `${emotion.color} border-current` 
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <Icon className="h-6 w-6" />
                          <span className="text-xs font-medium">{emotion.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Intensidade */}
                <div className="space-y-2">
                  <Label>Intensidade (1-10): {newEntry.intensity}</Label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={newEntry.intensity}
                    onChange={(e) => setNewEntry({ ...newEntry, intensity: parseInt(e.target.value) })}
                    className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>Leve</span>
                    <span>Moderado</span>
                    <span>Intenso</span>
                  </div>
                </div>

                {/* Descrição */}
                <div className="space-y-2">
                  <Label htmlFor="description">Descreva como você está se sentindo *</Label>
                  <Textarea
                    id="description"
                    value={newEntry.description}
                    onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })}
                    placeholder="O que está acontecendo? Como você se sente?"
                    rows={3}
                  />
                </div>

                {/* Gatilhos */}
                <div className="space-y-2">
                  <Label htmlFor="triggers">O que desencadeou essa emoção? (opcional)</Label>
                  <Textarea
                    id="triggers"
                    value={newEntry.triggers}
                    onChange={(e) => setNewEntry({ ...newEntry, triggers: e.target.value })}
                    placeholder="Situação, pessoa, pensamento..."
                    rows={2}
                  />
                </div>

                {/* Pensamentos */}
                <div className="space-y-2">
                  <Label htmlFor="thoughts">Reflexões ou pensamentos (opcional)</Label>
                  <Textarea
                    id="thoughts"
                    value={newEntry.thoughts}
                    onChange={(e) => setNewEntry({ ...newEntry, thoughts: e.target.value })}
                    placeholder="O que você aprendeu? Como pode lidar com isso?"
                    rows={2}
                  />
                </div>

                <Button 
                  onClick={handleAddEntry} 
                  className="w-full bg-purple-600 hover:bg-purple-700" 
                  disabled={saving}
                >
                  {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</> : 'Salvar Registro'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {entries.length === 0 ? (
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <Heart className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-800 mb-2">Nenhum registro ainda</h3>
              <p className="text-slate-600 mb-4">Comece a registrar suas emoções para acompanhar seu bem-estar</p>
              <Button onClick={() => setIsDialogOpen(true)} className="bg-purple-600 hover:bg-purple-700">
                <Plus className="h-4 w-4 mr-2" />
                Fazer Primeiro Registro
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => {
              const emotionInfo = getEmotionInfo(entry.emotion);
              const Icon = emotionInfo.icon;
              return (
                <Card key={entry.id} className="bg-white/80 backdrop-blur border-0 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className={`p-3 rounded-full ${emotionInfo.color}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <Badge className={emotionInfo.color}>{emotionInfo.label}</Badge>
                          <span className="text-sm text-slate-500">Intensidade: {entry.intensity}/10</span>
                        </div>
                        <p className="text-slate-800 mb-3">{entry.description}</p>
                        
                        {entry.triggers && (
                          <div className="mb-2">
                            <span className="text-sm font-medium text-slate-600">Gatilho: </span>
                            <span className="text-sm text-slate-600">{entry.triggers}</span>
                          </div>
                        )}
                        
                        {entry.thoughts && (
                          <div className="mb-2">
                            <span className="text-sm font-medium text-slate-600">Reflexão: </span>
                            <span className="text-sm text-slate-600">{entry.thoughts}</span>
                          </div>
                        )}
                        
                        <div className="flex items-center gap-2 text-xs text-slate-400 mt-3">
                          <Calendar className="h-3 w-3" />
                          {formatDate(entry.createdAt)}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
