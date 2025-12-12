import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Search, Eye, Users, Loader2, Link2, Unlink, Plus, ArrowLeft, Save, Lock } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { auth, db } from '../../config/firebase';
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
  getDoc,
  setDoc,
  serverTimestamp,
  deleteDoc,
} from 'firebase/firestore';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { toast } from 'sonner';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile';

interface Intern {
  id: string;
  name: string;
  email: string;
  registration: string;
  supervisorId?: string | null;
  supervisorName?: string;
}

interface SupervisedInternsProps {
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
  onSelectIntern: (id: string) => void;
}

export function SupervisedInterns({ onNavigate, onLogout, onSelectIntern }: SupervisedInternsProps) {
  const MASTER_SUPERVISOR_EMAIL = 'supervisor@gmail.com';
  const [searchTerm, setSearchTerm] = React.useState('');
  const [interns, setInterns] = React.useState<Intern[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [currentSupervisorName, setCurrentSupervisorName] = React.useState<string>('');
  const [currentSupervisorEmail, setCurrentSupervisorEmail] = React.useState<string>('');
  const [creationMode, setCreationMode] = React.useState<'none' | 'intern' | 'supervisor'>('none');
  const [creatingIntern, setCreatingIntern] = React.useState(false);
  const [creatingSupervisor, setCreatingSupervisor] = React.useState(false);
  const [resettingIntern, setResettingIntern] = React.useState<Intern | null>(null);
  const [resettingPassword, setResettingPassword] = React.useState(false);
  const [newInternData, setNewInternData] = React.useState({
    name: '',
    email: '',
    registration: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [newSupervisorData, setNewSupervisorData] = React.useState({
    name: '',
    email: '',
    crp: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const getSecondaryAuth = () => {
    const existing = getApps().find((app) => app.name === 'secondary');
    const secondary = existing || initializeApp(auth.app.options, 'secondary');
    return getAuth(secondary);
  };

  const ensureSupervisorDoc = async (supervisorId: string, supervisorName?: string, supervisorEmail?: string) => {
    await setDoc(
      doc(db, 'supervisores', supervisorId),
      {
        uid: supervisorId,
        name: supervisorName || currentSupervisorName || 'Supervisor',
        email: supervisorEmail || currentSupervisorEmail || auth.currentUser?.email || '',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  };

  const saveLinkRelationship = async (intern: Intern, supervisorId: string) => {
    await ensureSupervisorDoc(supervisorId);

    await setDoc(
      doc(db, 'supervisores', supervisorId, 'estagiarios', intern.id),
      {
        internId: intern.id,
        internName: intern.name,
        internEmail: intern.email,
        linkedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await setDoc(
      doc(db, 'estagiarios', intern.id),
      {
        uid: intern.id,
        name: intern.name,
        email: intern.email,
        supervisorId,
        supervisorName: currentSupervisorName,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    await setDoc(
      doc(db, 'estagiarios', intern.id, 'supervisores', supervisorId),
      {
        supervisorId,
        supervisorName: currentSupervisorName,
        linkedAt: serverTimestamp(),
      },
      { merge: true }
    );
  };

  React.useEffect(() => {
    const loadSupervisor = async () => {
      if (!auth.currentUser) return;
      try {
        const snap = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (snap.exists()) {
          const data = snap.data() as any;
          setCurrentSupervisorName(data.name || '');
          setCurrentSupervisorEmail(data.email || auth.currentUser?.email || '');
          await ensureSupervisorDoc(auth.currentUser.uid, data.name, data.email);
        }
      } catch (e) {
        console.error('Erro ao carregar supervisor:', e);
      }
    };
    loadSupervisor();
  }, []);

  React.useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list: Intern[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as any;
          const profile = (data.profile || data.role || '').toString().toLowerCase();
          if (!profile.includes('intern')) return;
          list.push({
            id: docSnap.id,
            name: data.name || 'Estagiario',
            email: data.email || '',
            registration: data.registration || '',
            supervisorId: data.supervisorId || null,
            supervisorName: data.supervisorName || data.supervisor || '',
          });
        });
        setInterns(list);
        setLoading(false);
      },
      (error) => {
        console.error('Error fetching interns:', error);
        setLoading(false);
      }
    );

    return () => unsub();
  }, []);

  const filteredInterns = interns.filter(
    (intern) =>
      intern.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      intern.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleLink = async (internId: string) => {
    if (!auth.currentUser) return;
    try {
      await updateDoc(doc(db, 'users', internId), {
        supervisorId: auth.currentUser.uid,
        supervisorName: currentSupervisorName,
        supervisor: currentSupervisorName,
      });

      const internData = interns.find((i) => i.id === internId);
      if (internData) {
        await saveLinkRelationship(internData, auth.currentUser.uid);
      }
    } catch (error) {
      console.error('Erro ao vincular estagiario:', error);
    }
  };

  const handleUnlink = async (internId: string) => {
    try {
      await updateDoc(doc(db, 'users', internId), {
        supervisorId: null,
        supervisorName: '',
        supervisor: '',
      });
      if (auth.currentUser) {
        await deleteDoc(doc(db, 'supervisores', auth.currentUser.uid, 'estagiarios', internId));
        await deleteDoc(doc(db, 'estagiarios', internId, 'supervisores', auth.currentUser.uid));
      }
      await setDoc(
        doc(db, 'estagiarios', internId),
        { supervisorId: null, supervisorName: '', updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch (error) {
      console.error('Erro ao desvincular estagiario:', error);
    }
  };

  const handleResetInternPassword = async () => {
    if (!resettingIntern) return;

    setResettingPassword(true);
    try {
      const secondaryAuth = getSecondaryAuth();
      await sendPasswordResetEmail(secondaryAuth, resettingIntern.email);
      toast.success('Enviamos um e-mail de redefinição para o estagiário.');
    } catch (error) {
      console.error('Erro ao resetar senha do estagiario:', error);
      toast.error('Não foi possível resetar a senha do estagiario.');
    } finally {
      setResettingPassword(false);
      setResettingIntern(null);
    }
  };

  const handleCreateIntern = async () => {
    if (!auth.currentUser) return;
    if (!newInternData.name || !newInternData.email || !newInternData.registration) {
      toast.error('Preencha nome, email e matricula.');
      return;
    }
    if (!newInternData.password || newInternData.password.length < 6) {
      toast.error('Defina uma senha padrão (mínimo 6 caracteres).');
      return;
    }
    if (newInternData.password !== newInternData.confirmPassword) {
      toast.error('As senhas não coincidem.');
      return;
    }
    setCreatingIntern(true);
    try {
      const secondaryAuth = getSecondaryAuth();
      const cred = await createUserWithEmailAndPassword(secondaryAuth, newInternData.email, newInternData.password);
      const internId = cred.user.uid;

      await setDoc(doc(db, 'users', internId), {
        uid: internId,
        name: newInternData.name,
        email: newInternData.email,
        registration: newInternData.registration,
        phone: newInternData.phone,
        profile: 'intern',
        role: 'intern',
        supervisorId: auth.currentUser.uid,
        supervisorName: currentSupervisorName,
        supervisor: currentSupervisorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await saveLinkRelationship(
        { id: internId, name: newInternData.name, email: newInternData.email, registration: newInternData.registration },
        auth.currentUser.uid
      );

      try {
        await sendPasswordResetEmail(secondaryAuth, newInternData.email);
        toast.success('Estagiario criado. Enviamos e-mail de redefinição (pode trocar depois).');
      } catch (e) {
        console.error('Erro ao enviar reset:', e);
        toast.success('Estagiario criado com a senha padrão definida.');
      }
      await signOut(secondaryAuth);
      setCreationMode('none');
      setNewInternData({ name: '', email: '', registration: '', phone: '', password: '', confirmPassword: '' });
    } catch (error: any) {
      console.error('Erro ao criar estagiario:', error);
      toast.error(error?.message || 'Nao foi possivel criar o estagiario');
    } finally {
      setCreatingIntern(false);
    }
  };

  const handleCreateSupervisor = async () => {
    if (!auth.currentUser) return;
    if (currentSupervisorEmail !== MASTER_SUPERVISOR_EMAIL) {
      toast.error('Somente o master pode criar novos supervisores.');
      return;
    }
    if (!newSupervisorData.name || !newSupervisorData.email) {
      toast.error('Preencha nome e email.');
      return;
    }
    if (!newSupervisorData.password || newSupervisorData.password.length < 6) {
      toast.error('Defina uma senha padrão (mínimo 6 caracteres).');
      return;
    }
    if (newSupervisorData.password !== newSupervisorData.confirmPassword) {
      toast.error('As senhas não coincidem.');
      return;
    }
    setCreatingSupervisor(true);
    try {
      const secondaryAuth = getSecondaryAuth();
      const cred = await createUserWithEmailAndPassword(secondaryAuth, newSupervisorData.email, newSupervisorData.password);
      const supervisorId = cred.user.uid;

      await setDoc(doc(db, 'users', supervisorId), {
        uid: supervisorId,
        name: newSupervisorData.name,
        email: newSupervisorData.email,
        crp: newSupervisorData.crp,
        phone: newSupervisorData.phone,
        profile: 'supervisor',
        role: 'supervisor',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: auth.currentUser.uid,
      });

      await setDoc(
        doc(db, 'supervisores', supervisorId),
        {
          uid: supervisorId,
          name: newSupervisorData.name,
          email: newSupervisorData.email,
          crp: newSupervisorData.crp,
          phone: newSupervisorData.phone,
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );

      try {
        await sendPasswordResetEmail(secondaryAuth, newSupervisorData.email);
        toast.success('Supervisor criado. Enviamos e-mail de redefinição (pode trocar depois).');
      } catch (e) {
        console.error('Erro ao enviar reset supervisor:', e);
        toast.success('Supervisor criado com a senha padrão definida.');
      }
      await signOut(secondaryAuth);
      setCreationMode('none');
      setNewSupervisorData({ name: '', email: '', crp: '', phone: '', password: '', confirmPassword: '' });
    } catch (error: any) {
      console.error('Erro ao criar supervisor:', error);
      toast.error(error?.message || 'Nao foi possivel criar supervisor');
    } finally {
      setCreatingSupervisor(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
        <SupervisorHeader currentScreen="interns" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-green-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50">
      <SupervisorHeader currentScreen="interns" onNavigate={onNavigate} onLogout={onLogout} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h2 className="text-2xl font-semibold text-slate-800 mb-2">Estagiarios Supervisionados</h2>
          <p className="text-slate-600">Acompanhe e vincule estagiarios sob sua supervisao</p>
          <div className="flex flex-wrap gap-2 mt-4">
            <Button onClick={() => setCreationMode('intern')} size="sm" className="bg-green-600 hover:bg-green-700">
              <Plus className="h-4 w-4 mr-1" />
              Criar estagiario
            </Button>
            {currentSupervisorEmail === MASTER_SUPERVISOR_EMAIL && (
              <Button onClick={() => setCreationMode('supervisor')} size="sm" variant="outline">
                <Plus className="h-4 w-4 mr-1" />
                Criar supervisor
              </Button>
            )}
          </div>
        </div>

        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Buscar estagiario..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardContent>
        </Card>

        {creationMode !== 'none' && (
          <Card className="mb-8 bg-white/90 backdrop-blur border-0 shadow-xl">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-semibold text-slate-800">
                    {creationMode === 'intern' ? 'Novo Estagiario' : 'Novo Supervisor'}
                  </h3>
                  <p className="text-sm text-slate-600">
                    Preencha os dados básicos para criar o perfil e enviar acesso por e-mail.
                  </p>
                </div>
                <Button variant="ghost" onClick={() => setCreationMode('none')} className="text-slate-600 hover:text-slate-800">
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  Voltar
                </Button>
              </div>

              {creationMode === 'intern' ? (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Nome completo</label>
                    <Input
                      value={newInternData.name}
                      onChange={(e) => setNewInternData({ ...newInternData, name: e.target.value })}
                      placeholder="Nome do estagiario"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Matrícula</label>
                    <Input
                      value={newInternData.registration}
                      onChange={(e) => setNewInternData({ ...newInternData, registration: e.target.value })}
                      placeholder="202400123"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">E-mail institucional</label>
                    <Input
                      type="email"
                      value={newInternData.email}
                      onChange={(e) => setNewInternData({ ...newInternData, email: e.target.value })}
                      placeholder="email@exemplo.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Telefone (opcional)</label>
                    <Input
                      value={newInternData.phone}
                      onChange={(e) => setNewInternData({ ...newInternData, phone: e.target.value })}
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Senha padrão</label>
                    <Input
                      type="password"
                      value={newInternData.password}
                      onChange={(e) => setNewInternData({ ...newInternData, password: e.target.value })}
                      placeholder="Defina a senha inicial"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Confirmar senha</label>
                    <Input
                      type="password"
                      value={newInternData.confirmPassword}
                      onChange={(e) => setNewInternData({ ...newInternData, confirmPassword: e.target.value })}
                      placeholder="Repita a senha"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Nome completo</label>
                    <Input
                      value={newSupervisorData.name}
                      onChange={(e) => setNewSupervisorData({ ...newSupervisorData, name: e.target.value })}
                      placeholder="Nome do supervisor"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">CRP (opcional)</label>
                    <Input
                      value={newSupervisorData.crp}
                      onChange={(e) => setNewSupervisorData({ ...newSupervisorData, crp: e.target.value })}
                      placeholder="00/000000"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">E-mail</label>
                    <Input
                      type="email"
                      value={newSupervisorData.email}
                      onChange={(e) => setNewSupervisorData({ ...newSupervisorData, email: e.target.value })}
                      placeholder="email@exemplo.com"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Telefone (opcional)</label>
                    <Input
                      value={newSupervisorData.phone}
                      onChange={(e) => setNewSupervisorData({ ...newSupervisorData, phone: e.target.value })}
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Senha padrão</label>
                    <Input
                      type="password"
                      value={newSupervisorData.password}
                      onChange={(e) => setNewSupervisorData({ ...newSupervisorData, password: e.target.value })}
                      placeholder="Defina a senha inicial"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm text-slate-700">Confirmar senha</label>
                    <Input
                      type="password"
                      value={newSupervisorData.confirmPassword}
                      onChange={(e) => setNewSupervisorData({ ...newSupervisorData, confirmPassword: e.target.value })}
                      placeholder="Repita a senha"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 mt-6">
                <Button variant="outline" onClick={() => setCreationMode('none')}>
                  Cancelar
                </Button>
                <Button
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  onClick={creationMode === 'intern' ? handleCreateIntern : handleCreateSupervisor}
                  disabled={creationMode === 'intern' ? creatingIntern : creatingSupervisor}
                >
                  {((creationMode === 'intern' && creatingIntern) || (creationMode === 'supervisor' && creatingSupervisor)) && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  <Save className="h-4 w-4 mr-2" />
                  {creationMode === 'intern' ? 'Criar estagiario' : 'Criar supervisor'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {filteredInterns.length === 0 ? (
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-8 text-center">
              <Users className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-800 mb-2">Nenhum estagiario encontrado</h3>
              <p className="text-slate-600">Os estagiarios cadastrados aparecerao aqui</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredInterns.map((intern) => (
              <Card
                key={intern.id}
                className="bg-white/80 backdrop-blur border-0 shadow-lg hover:shadow-xl transition-shadow"
              >
                <CardContent className="p-6 h-full flex flex-col">
                  <div className="flex items-start gap-4">
                    <Avatar className="h-14 w-14">
                      <AvatarFallback>{intern.name.split(' ').map((n) => n[0]).join('').slice(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 space-y-2">
                      <h3 className="font-semibold text-slate-800">{intern.name}</h3>
                      <p className="text-sm text-slate-600">{intern.email}</p>
                      <Badge className="bg-slate-100 text-slate-700">Estagiario</Badge>
                      {intern.supervisorName ? (
                        <p className="text-xs text-slate-500">Supervisor: {intern.supervisorName}</p>
                      ) : (
                        <p className="text-xs text-slate-400">Sem supervisor</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100 text-sm text-slate-600">
                    <p>Matricula: {intern.registration || 'N/A'}</p>
                  </div>
                  <div className="mt-auto pt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Button variant="outline" size="sm" className="w-full" onClick={() => onSelectIntern(intern.id)}>
                      <Eye className="h-4 w-4 mr-1" />
                      Detalhes
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full border-yellow-200 text-yellow-700 hover:bg-yellow-50"
                      onClick={() => setResettingIntern(intern)}
                    >
                      <Lock className="h-4 w-4 mr-1" />
                      Resetar senha
                    </Button>
                    {intern.supervisorId === auth.currentUser?.uid ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => handleUnlink(intern.id)}
                      >
                        <Unlink className="h-4 w-4 mr-1" />
                        Desvincular
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full border-green-200 text-green-700 hover:bg-green-50"
                        onClick={() => handleLink(intern.id)}
                      >
                        <Link2 className="h-4 w-4 mr-1" />
                        Vincular
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <Dialog open={!!resettingIntern} onOpenChange={() => setResettingIntern(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Resetar senha do estagiario</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-slate-700">
              Estagiario: <span className="font-semibold">{resettingIntern?.name}</span>
            </p>
            <p className="text-sm text-slate-600">
              Enviaremos um e-mail de redefinição para {resettingIntern?.email}. O estagiário pode definir a nova senha pelo link.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResettingIntern(null)}>
              Cancelar
            </Button>
            <Button onClick={handleResetInternPassword} disabled={resettingPassword}>
              {resettingPassword && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              <Lock className="h-4 w-4 mr-2" />
              Resetar senha
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
