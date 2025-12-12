import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Calendar, Clock, Plus, Loader2, MapPin, Video, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile';

interface Supervision {
  id: string;
  supervisorId?: string;
  supervisorName?: string;
  audience?: 'all' | 'custom';
  internIds: string[];
  internNames: string[];
  date: string;
  time: string;
  location: 'presencial' | 'online';
  notes?: string;
  status: 'agendada' | 'realizada' | 'cancelada';
  createdAt: any;
}

interface Intern {
  id: string;
  name: string;
  email: string;
}

interface SupervisorSupervisionsProps {
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
}

export function SupervisorSupervisions({ onNavigate, onLogout }: SupervisorSupervisionsProps) {
  const [supervisions, setSupervisions] = React.useState<Supervision[]>([]);
  const [interns, setInterns] = React.useState<Intern[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [supervisorName, setSupervisorName] = React.useState<string>('');

  const toLocalDate = (dateStr?: string, timeStr?: string) => {
    if (!dateStr) return null;
    const safeTime = timeStr && timeStr.trim() ? timeStr : '12:00';
    return new Date(`${dateStr}T${safeTime}`);
  };

  const [formData, setFormData] = React.useState({
    internIds: [] as string[],
    date: new Date().toISOString().split('T')[0],
    time: '',
    location: 'presencial' as 'presencial' | 'online',
    notes: '',
  });

  // Carregar supervisões do supervisor
  React.useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(collection(db, 'supervisions'), where('supervisorId', '==', auth.currentUser.uid));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const supervisionsData: Supervision[] = [];
        snapshot.forEach((doc) => {
          supervisionsData.push({ id: doc.id, ...doc.data() } as Supervision);
        });
        supervisionsData.sort(
          (a, b) => (toLocalDate(b.date)?.getTime() || 0) - (toLocalDate(a.date)?.getTime() || 0)
        );
        setSupervisions(supervisionsData);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching supervisions:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // Carregar estagiários
  React.useEffect(() => {
    const loadInterns = async () => {
      try {
        const internsSnapshot = await getDocs(query(collection(db, 'users'), where('profile', '==', 'intern')));
        const internsData: Intern[] = [];
        internsSnapshot.forEach((doc) => {
          internsData.push({
            id: doc.id,
            name: doc.data().name,
            email: doc.data().email,
          });
        });
        setInterns(internsData);
      } catch (error) {
        console.error('Error fetching interns:', error);
      }
    };

    loadInterns();
  }, []);

  // Carregar nome do supervisor atual
  React.useEffect(() => {
    const loadSupervisorName = async () => {
      if (!auth.currentUser) return;
      try {
        const snap = await getDocs(query(collection(db, 'users'), where('__name__', '==', auth.currentUser.uid)));
        if (!snap.empty) {
          const data = snap.docs[0].data() as any;
          setSupervisorName(data.name || auth.currentUser.email || 'Supervisor');
        } else {
          setSupervisorName(auth.currentUser.email || 'Supervisor');
        }
      } catch (e) {
        console.error('Erro ao carregar supervisor atual:', e);
        setSupervisorName(auth.currentUser.email || 'Supervisor');
      }
    };
    loadSupervisorName();
  }, []);

  const handleCreateSupervision = async () => {
    const targetInternIds = formData.internIds.length > 0 ? formData.internIds : interns.map((i) => i.id);
    if (!formData.date || !formData.time) {
      toast.error('Preencha data e horário');
      return;
    }

    setSaving(true);
    try {
      const selectedInterns = interns.filter((i) => targetInternIds.includes(i.id));
      const internNames = selectedInterns.map((i) => i.name);

      await addDoc(collection(db, 'supervisions'), {
        supervisorId: auth.currentUser!.uid,
        supervisorName: supervisorName || auth.currentUser?.email || 'Supervisor',
        audience: formData.internIds.length === 0 ? 'all' : 'custom',
        internIds: targetInternIds,
        internNames,
        date: formData.date,
        time: formData.time,
        location: formData.location,
        notes: formData.notes,
        status: 'agendada',
        createdAt: serverTimestamp(),
      });

      toast.success('Supervisão agendada com sucesso');
      setIsDialogOpen(false);
      setFormData({
        internIds: [],
        date: new Date().toISOString().split('T')[0],
        time: '',
        location: 'presencial',
        notes: '',
      });
    } catch (error) {
      console.error('Error creating supervision:', error);
      toast.error('Erro ao agendar supervisão');
    } finally {
      setSaving(false);
    }
  };

  const toggleIntern = (internId: string) => {
    setFormData((prev) => ({
      ...prev,
      internIds: prev.internIds.includes(internId)
        ? prev.internIds.filter((id) => id !== internId)
        : [...prev.internIds, internId],
    }));
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'agendada':
        return <Badge className="bg-blue-500">Agendada</Badge>;
      case 'realizada':
        return <Badge className="bg-green-500">Realizada</Badge>;
      case 'cancelada':
        return <Badge className="bg-red-500">Cancelada</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    const date = toLocalDate(dateStr);
    return date
      ? date.toLocaleDateString('pt-BR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
      : '--';
  };

  const today = new Date().toISOString().split('T')[0];
  const todayTs = toLocalDate(today)?.getTime() || 0;
  const upcomingSupervisions = supervisions.filter((s) => {
    const ts = toLocalDate(s.date, s.time)?.getTime() || 0;
    return ts >= todayTs && s.status !== 'cancelada';
  });
  const pastSupervisions = supervisions.filter((s) => {
    const ts = toLocalDate(s.date, s.time)?.getTime() || 0;
    return ts < todayTs || s.status === 'realizada' || s.status === 'cancelada';
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <SupervisorHeader currentScreen="supervisions" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin text-green-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <SupervisorHeader currentScreen="supervisions" onNavigate={onNavigate} onLogout={onLogout} />
      <div className="max-w-4xl mx-auto p-6">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={() => onNavigate('dashboard')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Supervisões</h1>
            <p className="text-slate-600">Gerencie as supervisões dos estagiários</p>
          </div>
        </div>

        <div className="mb-8">
          <Button className="bg-green-600 hover:bg-green-700" onClick={() => setIsDialogOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Nova Supervisão
          </Button>
        </div>

        {isDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setIsDialogOpen(false)} />
            <div className="relative z-50 w-full max-w-md bg-white rounded-xl shadow-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-slate-800">Agendar Nova Supervisão</h3>
                <button className="text-slate-500 hover:text-slate-700" onClick={() => setIsDialogOpen(false)}>
                  ✕
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <Label>Estagiário(s) *</Label>
                  <p className="text-xs text-slate-500 mb-2">Deixe em branco para notificar todos os estagiários.</p>
                  <div className="border rounded-lg p-4 space-y-2 max-h-48 overflow-y-auto">
                    {interns.length === 0 ? (
                      <p className="text-sm text-slate-600">Nenhum estagiário disponível</p>
                    ) : (
                      interns.map((intern) => (
                        <div key={intern.id} className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            id={intern.id}
                            checked={formData.internIds.includes(intern.id)}
                            onChange={() => toggleIntern(intern.id)}
                            className="rounded"
                          />
                          <label htmlFor={intern.id} className="text-sm cursor-pointer flex-1">
                            {intern.name}
                          </label>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <Label htmlFor="date">Data *</Label>
                  <Input
                    id="date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="time">Horário *</Label>
                  <Input
                    id="time"
                    type="time"
                    value={formData.time}
                    onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                  />
                </div>

                <div>
                  <Label htmlFor="location">Local *</Label>
                  <Select value={formData.location} onValueChange={(value: any) => setFormData({ ...formData, location: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="presencial">Sala Presencial</SelectItem>
                      <SelectItem value="online">Online</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="notes">Observações</Label>
                  <Textarea
                    id="notes"
                    placeholder="Adicione observações sobre a supervisão..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  />
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" className="w-full" onClick={() => setIsDialogOpen(false)} disabled={saving}>
                    Cancelar
                  </Button>
                  <Button onClick={handleCreateSupervision} disabled={saving} className="w-full bg-green-600 hover:bg-green-700">
                    {saving ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Agendando...
                      </>
                    ) : (
                      'Agendar Supervisão'
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <Tabs defaultValue="upcoming" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="upcoming">Agendadas ({upcomingSupervisions.length})</TabsTrigger>
            <TabsTrigger value="history">Histórico ({pastSupervisions.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-4 mt-6">
            {upcomingSupervisions.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-slate-600">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p>Nenhuma supervisão agendada</p>
                </CardContent>
              </Card>
            ) : (
              upcomingSupervisions.map((supervision) => (
                <Card key={supervision.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-1">Supervisão</h3>
                        <p className="text-sm text-slate-600">Supervisor: {supervision.supervisorName || 'Supervisor'}</p>
                        <div className="space-y-2 text-sm text-slate-600">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(supervision.date)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            <span>{supervision.time}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {supervision.location === 'online' ? (
                              <>
                                <Video className="h-4 w-4" />
                                <span>Online</span>
                              </>
                            ) : (
                              <>
                                <MapPin className="h-4 w-4" />
                                <span>Sala Presencial</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">{getStatusBadge(supervision.status)}</div>
                    </div>

                    {supervision.notes && (
                      <p className="text-sm text-slate-600 p-2 bg-slate-100 rounded mb-4">{supervision.notes}</p>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </TabsContent>

          <TabsContent value="history" className="space-y-4 mt-6">
            {pastSupervisions.length === 0 ? (
              <Card>
                <CardContent className="pt-6 text-center text-slate-600">
                  <Calendar className="h-12 w-12 mx-auto mb-4 text-slate-300" />
                  <p>Nenhum histórico de supervisões</p>
                </CardContent>
              </Card>
            ) : (
              pastSupervisions.map((supervision) => (
                <Card key={supervision.id} className="hover:shadow-lg transition-shadow">
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-1">Supervisão</h3>
                        <p className="text-sm text-slate-600">Supervisor: {supervision.supervisorName || 'Supervisor'}</p>
                        <div className="space-y-2 text-sm text-slate-600">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4" />
                            <span>{formatDate(supervision.date)}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            <span>{supervision.time}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">{getStatusBadge(supervision.status)}</div>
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
