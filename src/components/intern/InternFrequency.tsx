import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Calendar, Clock, Plus, Loader2, Trash2, ArrowLeft, X } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, deleteDoc, doc } from 'firebase/firestore';
import { logInternHours } from '../../utils/firebaseHelpers';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments' | 'frequency';

interface InternFrequencyProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
}

interface HourLog {
  id: string;
  date: string;
  hours?: number;
  computedHours?: number;
  startTime?: string | null;
  endTime?: string | null;
  notes?: string;
  createdAt: any;
}

export function InternFrequency({ onNavigate, onLogout }: InternFrequencyProps) {
  const [hourLogs, setHourLogs] = React.useState<HourLog[]>([]);
  const [totalHours, setTotalHours] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [formData, setFormData] = React.useState({
    date: new Date().toISOString().split('T')[0],
    startTime: '',
    endTime: '',
    notes: ''
  });

  // Ouvir horas apenas na coleção raiz (regras permitem internId == auth.uid)
  React.useEffect(() => {
    if (!auth.currentUser) return;

    const qRoot = query(collection(db, 'internHours'), where('internId', '==', auth.currentUser.uid));
    const unsubRoot = onSnapshot(
      qRoot,
      (snapshot) => {
        const logs: HourLog[] = [];
        snapshot.forEach((docSnap) => logs.push({ id: docSnap.id, ...docSnap.data() } as HourLog));
        logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setHourLogs(logs);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching hour logs (root):', error);
        setLoading(false);
      }
    );

    return () => {
      unsubRoot();
    };
  }, []);

  React.useEffect(() => {
    const total = hourLogs.reduce((sum, log) => {
      const h = log.computedHours ?? log.hours ?? 0;
      return sum + h;
    }, 0);
    setTotalHours(total);
  }, [hourLogs]);

  const handleAddHours = async () => {
    if (!formData.date || !formData.startTime || !formData.endTime) {
      toast.error('Preencha data, horário de entrada e saída');
      return;
    }

    setSaving(true);
    try {
      const start = new Date(`${formData.date}T${formData.startTime}`);
      const end = new Date(`${formData.date}T${formData.endTime}`);
      const diffMs = end.getTime() - start.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);

      if (isNaN(diffHours) || diffHours <= 0) {
        toast.error('Horário de saída deve ser depois do horário de entrada');
        return;
      }

      await logInternHours(auth.currentUser!.uid, diffHours, formData.date, formData.notes, formData.startTime, formData.endTime);

      toast.success('Horas registradas com sucesso');
      setIsDialogOpen(false);
      setFormData({
        date: new Date().toISOString().split('T')[0],
        startTime: '',
        endTime: '',
        notes: ''
      });
    } catch (error: any) {
      console.error('Error adding hours:', error);
      const msg = error?.message || 'Erro ao registrar horas';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (!confirm('Tem certeza que deseja deletar este registro?')) return;

    try {
      await deleteDoc(doc(db, 'internHours', logId));
      toast.success('Registro deletado');
    } catch (error) {
      console.error('Error deleting log:', error);
      toast.error('Erro ao deletar registro');
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('pt-BR');
  };

  const currentMonth = new Date().toLocaleString('pt-BR', { month: 'long', year: 'numeric' });
  const currentMonthLogs = hourLogs.filter((log) => {
    const logDate = new Date(log.date);
    const now = new Date();
    return logDate.getMonth() === now.getMonth() && logDate.getFullYear() === now.getFullYear();
  });
  const currentMonthHours = currentMonthLogs.reduce((sum, log) => sum + (log.computedHours ?? log.hours ?? 0), 0);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <InternHeader currentScreen="frequency" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <InternHeader currentScreen="frequency" onNavigate={onNavigate} onLogout={onLogout} />
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => onNavigate('home')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Frequência de Estágio</h1>
            <p className="text-slate-600">Registre suas horas de estágio</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-slate-600">Total de Horas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-purple-600">{totalHours.toFixed(1)}h</div>
              <p className="text-sm text-slate-600 mt-2">Horas acumuladas</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-slate-600">Horas este mês</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-600">{currentMonthHours.toFixed(1)}h</div>
              <p className="text-sm text-slate-600 mt-2">{currentMonth}</p>
            </CardContent>
          </Card>
        </div>

        <div className="mb-8">
          <Button className="bg-purple-600 hover:bg-purple-700" onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Registrar Horas
          </Button>
        </div>

        {isDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setIsDialogOpen(false)} />
            <div className="relative z-50 w-full max-w-md bg-white rounded-xl shadow-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-800">Registrar Horas de Trabalho</h3>
                <button className="text-slate-500 hover:text-slate-700" onClick={() => setIsDialogOpen(false)} aria-label="Fechar">
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="date">Data</Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="startTime">Horário de Entrada</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={formData.startTime}
                    onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="endTime">Horário de Saída</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={formData.endTime}
                    onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="notes">Observações (opcional)</Label>
                  <Textarea
                    id="notes"
                    placeholder="Descreva o que foi feito..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <Button variant="outline" className="flex-1" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                    Cancelar
                  </Button>
                  <Button onClick={handleAddHours} disabled={saving} className="flex-1 bg-purple-600 hover:bg-purple-700">
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Salvando...
                      </>
                    ) : (
                      'Registrar'
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <Tabs defaultValue="all" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="all">Todos ({hourLogs.length})</TabsTrigger>
            <TabsTrigger value="month">Este mês ({currentMonthLogs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4 mt-6">
            {hourLogs.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-slate-600">
                  <Clock className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p>Nenhum registro de horas</p>
                </CardContent>
              </Card>
            ) : (
              hourLogs.map((log) => (
                <Card key={log.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Calendar className="h-4 w-4 text-slate-600" />
                          <span className="font-semibold">{formatDate(log.date)}</span>
                          <Badge className="bg-purple-100 text-purple-700">
                            {(log.computedHours ?? log.hours ?? 0).toFixed(1)}h
                          </Badge>
                        </div>
                        {(log.startTime || log.endTime) && (
                          <p className="text-sm text-slate-600">
                            {log.startTime || '--:--'} - {log.endTime || '--:--'}
                          </p>
                        )}
                        {log.notes && <p className="text-sm text-slate-600 mt-2">{log.notes}</p>}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteLog(log.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="month" className="space-y-4 mt-6">
            {currentMonthLogs.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-slate-600">
                  <Clock className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p>Nenhum registro neste mês</p>
                </CardContent>
              </Card>
            ) : (
              currentMonthLogs.map((log) => (
                <Card key={log.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <Calendar className="h-4 w-4 text-slate-600" />
                          <span className="font-semibold">{formatDate(log.date)}</span>
                          <Badge className="bg-purple-100 text-purple-700">
                            {(log.computedHours ?? log.hours ?? 0).toFixed(1)}h
                          </Badge>
                        </div>
                        {(log.startTime || log.endTime) && (
                          <p className="text-sm text-slate-600">
                            {log.startTime || '--:--'} - {log.endTime || '--:--'}
                          </p>
                        )}
                        {log.notes && <p className="text-sm text-slate-600 mt-2">{log.notes}</p>}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteLog(log.id)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
