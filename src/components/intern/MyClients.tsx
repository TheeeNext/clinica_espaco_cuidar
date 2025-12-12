import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Search, Eye, FileText, Plus, Loader2, UserPlus, ArrowLeft, Save, UserMinus } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, updateDoc, doc, getDoc, setDoc } from 'firebase/firestore';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface Client {
  id: string;
  userId?: string;
  name: string;
  socialName?: string;
  parents?: string;
  rg?: string;
  cpf?: string;
  birthDate?: string;
  age: number;
  occupation?: string;
  gender?: string;
  maritalStatus?: string;
  education?: string;
  race?: string;
  nationality?: string;
  religion?: string;
  address?: string;
  neighborhood?: string;
  city?: string;
  zipCode?: string;
  residenceType?: string;
  referencePhone?: string;
  referredBy?: string;
  email: string;
  phone: string;
  status: string;
  lastSession: string;
  totalSessions: number;
  absences: number;
  supervisor: string;
  notes: string;
  startDate?: string;
}

interface MyClientsProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
  onSelectClient: (id: string) => void;
}

export function MyClients({ onNavigate, onLogout, onSelectClient }: MyClientsProps) {
  const [searchTerm, setSearchTerm] = React.useState('');
  const [clients, setClients] = React.useState<Client[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingClientId, setEditingClientId] = React.useState<string | null>(null);
  const [editingClientUserId, setEditingClientUserId] = React.useState<string | null>(null);

  const getSecondaryAuth = () => {
    const existing = getApps().find(app => app.name === 'secondary');
    const secondaryApp = existing || initializeApp(auth.app.options, 'secondary');
    return getAuth(secondaryApp);
  };

  const createClientAccount = async (email: string, name: string, password: string) => {
    const secondaryAuth = getSecondaryAuth();
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    // Evita trocar o login atual
    await signOut(secondaryAuth);
    return { uid: cred.user.uid };
  };

  // Estado para formulário de cliente
  const [clientData, setClientData] = React.useState({
    name: '',
    socialName: '',
    parents: '',
    rg: '',
    cpf: '',
    birthDate: '',
    age: '',
    occupation: '',
    gender: '',
    maritalStatus: '',
    education: '',
    race: '',
    nationality: '',
    religion: '',
    address: '',
    neighborhood: '',
    city: '',
    zipCode: '',
    residenceType: 'Propria',
    referencePhone: '',
    referredBy: '',
    email: '',
    phone: '',
    notes: '',
    password: '',
    confirmPassword: ''
  });

  // Carregar clientes
  React.useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, 'clients'),
      where('internId', '==', auth.currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const clientsData: Client[] = [];
      snapshot.forEach((doc) => {
        clientsData.push({ id: doc.id, ...doc.data() } as Client);
      });
      setClients(clientsData);
      setLoading(false);
    }, (error) => {
      console.error('Error fetching clients:', error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Carregar cliente para edição
  React.useEffect(() => {
    const loadClient = async () => {
      if (!editingClientId) return;

      try {
        const clientDoc = await getDoc(doc(db, 'clients', editingClientId));
        if (clientDoc.exists()) {
          const data = clientDoc.data();
          setClientData({
            name: data.name || '',
            socialName: data.socialName || '',
            parents: data.parents || '',
            rg: data.rg || '',
            cpf: data.cpf || '',
            birthDate: data.birthDate || '',
            age: data.age?.toString() || '',
            occupation: data.occupation || '',
            gender: data.gender || '',
            maritalStatus: data.maritalStatus || '',
            education: data.education || '',
            race: data.race || '',
            nationality: data.nationality || '',
            religion: data.religion || '',
            address: data.address || '',
            neighborhood: data.neighborhood || '',
            city: data.city || '',
            zipCode: data.zipCode || '',
            residenceType: data.residenceType || 'Propria',
            referencePhone: data.referencePhone || '',
            referredBy: data.referredBy || '',
            email: data.email || '',
            phone: data.phone || '',
            notes: data.notes || ''
          });
          setEditingClientUserId(data.userId || editingClientId);
          setIsFormOpen(true);
        }
      } catch (error) {
        console.error('Error loading client:', error);
        toast.error('Erro ao carregar cliente');
      }
    };

    loadClient();
  }, [editingClientId]);

  const resetForm = () => {
    setClientData({
      name: '',
      socialName: '',
      parents: '',
      rg: '',
      cpf: '',
      birthDate: '',
      age: '',
      occupation: '',
      gender: '',
      maritalStatus: '',
      education: '',
      race: '',
      nationality: '',
      religion: '',
      address: '',
      neighborhood: '',
      city: '',
      zipCode: '',
      residenceType: 'Propria',
      referencePhone: '',
    referredBy: '',
    email: '',
    phone: '',
    notes: '',
    password: '',
    confirmPassword: ''
  });
    setEditingClientId(null);
    setEditingClientUserId(null);
  };

  const handleViewDetails = (clientId: string) => {
    onSelectClient(clientId);
    onNavigate('client-details');
  };

  const handleSave = async () => {
    if (!auth.currentUser) return;
    if (!clientData.name.trim()) {
      toast.error('Nome é obrigatório');
      return;
    }
    if (!editingClientId) {
      if (!clientData.email) {
        toast.error('Email do cliente é obrigatório');
        return;
      }
      if (!clientData.password || clientData.password.length < 6) {
        toast.error('Defina uma senha com ao menos 6 caracteres');
        return;
      }
      if (clientData.password !== clientData.confirmPassword) {
        toast.error('As senhas não coincidem');
        return;
      }
    }

    setSaving(true);
    try {
      const { password, confirmPassword, ...clientPayload } = clientData;
      let internName = '';
      try {
        const internDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (internDoc.exists()) {
          internName = (internDoc.data() as any).name || '';
        }
      } catch (e) {
        console.error('Erro ao buscar dados do estagiario:', e);
      }

      if (editingClientId) {
        // Atualizar cliente existente
        await updateDoc(doc(db, 'clients', editingClientId), {
          ...clientPayload,
          age: parseInt(clientPayload.age) || 0,
          updatedAt: serverTimestamp()
        });
        const targetClienteId = editingClientUserId || editingClientId;
        if (targetClienteId) {
          await setDoc(
            doc(db, 'clientes', targetClienteId),
            {
              ...clientPayload,
              age: parseInt(clientPayload.age) || 0,
              internId: auth.currentUser.uid,
              internName,
              updatedAt: serverTimestamp()
            },
            { merge: true }
          );
        }
      if (editingClientUserId) {
        await setDoc(
          doc(db, 'users', editingClientUserId),
          {
            name: clientPayload.name,
            email: clientPayload.email,
            phone: clientPayload.phone,
            referencePhone: clientPayload.referencePhone || '',
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }
      toast.success('Cliente atualizado com sucesso!');
    } else {
        // Criar conta de usuário para o paciente em app secundário
        const account = await createClientAccount(clientPayload.email, clientPayload.name, password);

        await setDoc(doc(db, 'users', account.uid), {
          profile: 'client',
          name: clientPayload.name,
          email: clientPayload.email,
          phone: clientPayload.phone,
          internId: auth.currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });

        // Criar novo cliente na coleção clients
        await addDoc(collection(db, 'clients'), {
          userId: account.uid,
          internId: auth.currentUser.uid,
          internName,
          ...clientPayload,
          age: parseInt(clientPayload.age) || 0,
          status: 'ativo',
          lastSession: '',
          totalSessions: 0,
          absences: 0,
          supervisor: 'A definir',
          startDate: new Date().toISOString(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'clientes', account.uid), {
          userId: account.uid,
          internId: auth.currentUser.uid,
          internName,
          ...clientPayload,
          age: parseInt(clientPayload.age) || 0,
          status: 'ativo',
          lastSession: '',
          totalSessions: 0,
          absences: 0,
          supervisor: 'A definir',
          startDate: new Date().toISOString(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        toast.success('Cliente adicionado com sucesso. Compartilhe a senha padrão com o paciente.');
      }
      resetForm();
      setIsFormOpen(false);
    } catch (error) {
      console.error('Error saving client:', error);
      toast.error('Erro ao salvar cliente');
    } finally {
      setSaving(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getStatusInfo = (status: string) => {
    const statusMap: Record<string, { label: string; color: string }> = {
      ativo: { label: 'Ativo', color: 'bg-green-100 text-green-700' },
      desligado: { label: 'Desligado', color: 'bg-red-100 text-red-700' },
      aguardando: { label: 'Aguardando', color: 'bg-yellow-100 text-yellow-700' },
      concluido: { label: 'Concluído', color: 'bg-blue-100 text-blue-700' }
    };
    return statusMap[status] || statusMap.ativo;
  };

  const filteredClients = clients.filter(client =>
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (client.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (client.phone || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleUnlinkClient = async (client: Client) => {
    try {
      await updateDoc(doc(db, 'clients', client.id), {
        internId: null,
        internName: '',
        status: client.status || 'aguardando',
        updatedAt: serverTimestamp()
      });

      if (client.userId) {
        await updateDoc(doc(db, 'users', client.userId), {
          internId: null,
          internName: '',
          updatedAt: serverTimestamp()
        });
      }
      const targetClienteId = client.userId || client.id;
      await setDoc(
        doc(db, 'clientes', targetClienteId),
        {
          internId: null,
          internName: '',
          status: client.status || 'aguardando',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      toast.success('Cliente desvinculado do estagiário');
    } catch (error) {
      console.error('Erro ao desvincular cliente:', error);
      toast.error('Não foi possível desvincular o cliente');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-blue-50">
        <InternHeader currentScreen="clients" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  // Tela de formulário
  if (isFormOpen) {
    return (
      <div className="min-h-screen bg-blue-50">
        <InternHeader currentScreen="clients" onNavigate={onNavigate} onLogout={onLogout} />
        
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Button 
            variant="ghost" 
            onClick={() => {
              resetForm();
              setIsFormOpen(false);
            }}
            className="mb-6 text-slate-700 hover:text-blue-600"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar para Clientes
          </Button>

          <Card className="bg-white/90 backdrop-blur border-0 shadow-xl">
            <CardHeader className="bg-blue-100 border-b border-blue-200">
              <CardTitle className="text-2xl text-slate-800">
                {editingClientId ? 'Editar Cliente' : 'Novo Cliente'}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-8">
              {/* Seção: Dados Pessoais */}
              <div className="mb-10 pb-10 border-b-2 border-blue-100">
                <h3 className="text-lg font-bold text-slate-800 mb-6">Dados Pessoais</h3>
                
                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Nome Completo *</Label>
                    <Input 
                      value={clientData.name}
                      onChange={(e) => setClientData({...clientData, name: e.target.value})}
                      placeholder="Nome completo"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Nome Social</Label>
                    <Input 
                      value={clientData.socialName}
                      onChange={(e) => setClientData({...clientData, socialName: e.target.value})}
                      placeholder="Nome social (opcional)"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Data de Nascimento</Label>
                    <Input 
                      type="date"
                      value={clientData.birthDate}
                      onChange={(e) => setClientData({...clientData, birthDate: e.target.value})}
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Idade</Label>
                    <Input 
                      type="number"
                      value={clientData.age}
                      onChange={(e) => setClientData({...clientData, age: e.target.value})}
                      placeholder="0"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Gênero</Label>
                    <Select value={clientData.gender} onValueChange={(v) => setClientData({...clientData, gender: v})}>
                      <SelectTrigger className="border-slate-300 focus:border-blue-500">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="masculino">Masculino</SelectItem>
                        <SelectItem value="feminino">Feminino</SelectItem>
                        <SelectItem value="outro">Outro</SelectItem>
                        <SelectItem value="prefiro-nao-dizer">Prefiro não dizer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Estado Civil</Label>
                    <Select value={clientData.maritalStatus} onValueChange={(v) => setClientData({...clientData, maritalStatus: v})}>
                      <SelectTrigger className="border-slate-300 focus:border-blue-500">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="solteiro">Solteiro(a)</SelectItem>
                        <SelectItem value="casado">Casado(a)</SelectItem>
                        <SelectItem value="divorciado">Divorciado(a)</SelectItem>
                        <SelectItem value="viuvo">Viúvo(a)</SelectItem>
                        <SelectItem value="uniao-estavel">União Estável</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Profissão</Label>
                    <Input 
                      value={clientData.occupation}
                      onChange={(e) => setClientData({...clientData, occupation: e.target.value})}
                      placeholder="Profissão"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Escolaridade</Label>
                    <Select value={clientData.education} onValueChange={(v) => setClientData({...clientData, education: v})}>
                      <SelectTrigger className="border-slate-300 focus:border-blue-500">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fundamental-incompleto">Fundamental Incompleto</SelectItem>
                        <SelectItem value="fundamental-completo">Fundamental Completo</SelectItem>
                        <SelectItem value="medio-incompleto">Médio Incompleto</SelectItem>
                        <SelectItem value="medio-completo">Médio Completo</SelectItem>
                        <SelectItem value="superior-incompleto">Superior Incompleto</SelectItem>
                        <SelectItem value="superior-completo">Superior Completo</SelectItem>
                        <SelectItem value="pos-graduacao">Pós-Graduação</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Raça/Etnia</Label>
                    <Select value={clientData.race} onValueChange={(v) => setClientData({...clientData, race: v})}>
                      <SelectTrigger className="border-slate-300 focus:border-blue-500">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="branco">Branco</SelectItem>
                        <SelectItem value="preto">Preto</SelectItem>
                        <SelectItem value="pardo">Pardo</SelectItem>
                        <SelectItem value="amarelo">Amarelo</SelectItem>
                        <SelectItem value="indigena">Indígena</SelectItem>
                        <SelectItem value="outro">Outro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Nacionalidade</Label>
                    <Input 
                      value={clientData.nationality}
                      onChange={(e) => setClientData({...clientData, nationality: e.target.value})}
                      placeholder="Nacionalidade"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Religião</Label>
                    <Input 
                      value={clientData.religion}
                      onChange={(e) => setClientData({...clientData, religion: e.target.value})}
                      placeholder="Religião"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">RG</Label>
                    <Input 
                      value={clientData.rg}
                      onChange={(e) => setClientData({...clientData, rg: e.target.value})}
                      placeholder="RG"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">CPF</Label>
                    <Input 
                      value={clientData.cpf}
                      onChange={(e) => setClientData({...clientData, cpf: e.target.value})}
                      placeholder="CPF"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="space-y-2 mt-6">
                  <Label className="font-semibold text-slate-700">Responsáveis/Pais</Label>
                  <Input 
                    value={clientData.parents}
                    onChange={(e) => setClientData({...clientData, parents: e.target.value})}
                    placeholder="Nomes dos responsáveis"
                    className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Seção: Endereço */}
              <div className="mb-10 pb-10 border-b-2 border-blue-100">
                <h3 className="text-lg font-bold text-slate-800 mb-6">Endereço</h3>
                
                <div className="space-y-2 mb-6">
                  <Label className="font-semibold text-slate-700">Endereço</Label>
                  <Input 
                    value={clientData.address}
                    onChange={(e) => setClientData({...clientData, address: e.target.value})}
                    placeholder="Rua, número, complemento"
                    className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Bairro</Label>
                    <Input 
                      value={clientData.neighborhood}
                      onChange={(e) => setClientData({...clientData, neighborhood: e.target.value})}
                      placeholder="Bairro"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Cidade</Label>
                    <Input 
                      value={clientData.city}
                      onChange={(e) => setClientData({...clientData, city: e.target.value})}
                      placeholder="Cidade"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">CEP</Label>
                    <Input 
                      value={clientData.zipCode}
                      onChange={(e) => setClientData({...clientData, zipCode: e.target.value})}
                      placeholder="CEP"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Tipo de Residência</Label>
                    <Select value={clientData.residenceType} onValueChange={(v) => setClientData({...clientData, residenceType: v})}>
                      <SelectTrigger className="border-slate-300 focus:border-blue-500">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Propria">Própria</SelectItem>
                        <SelectItem value="Alugada">Alugada</SelectItem>
                        <SelectItem value="Emprestada">Emprestada</SelectItem>
                        <SelectItem value="Outra">Outra</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Seção: Contato */}
              <div className="mb-10 pb-10 border-b-2 border-blue-100">
                <h3 className="text-lg font-bold text-slate-800 mb-6">Contato</h3>
                
                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Email *</Label>
                    <Input 
                      type="email"
                      value={clientData.email}
                      onChange={(e) => setClientData({...clientData, email: e.target.value})}
                      placeholder="email@exemplo.com"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Telefone *</Label>
                    <Input 
                      value={clientData.phone}
                      onChange={(e) => setClientData({...clientData, phone: e.target.value})}
                      placeholder="(00) 00000-0000"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Telefone de Referência</Label>
                    <Input 
                      value={clientData.referencePhone}
                      onChange={(e) => setClientData({...clientData, referencePhone: e.target.value})}
                      placeholder="(00) 00000-0000"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                  {!editingClientId && (
                    <>
                      <div className="space-y-2">
                        <Label className="font-semibold text-slate-700">Senha padrão *</Label>
                        <Input 
                          type="password"
                          value={clientData.password}
                          onChange={(e) => setClientData({...clientData, password: e.target.value})}
                          placeholder="Defina uma senha inicial para o cliente"
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="font-semibold text-slate-700">Confirmar Senha *</Label>
                        <Input 
                          type="password"
                          value={clientData.confirmPassword}
                          onChange={(e) => setClientData({...clientData, confirmPassword: e.target.value})}
                          placeholder="Repita a senha"
                          className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                        />
                      </div>
                    </>
                  )}
                  <div className="space-y-2">
                    <Label className="font-semibold text-slate-700">Encaminhado por</Label>
                    <Input 
                      value={clientData.referredBy}
                      onChange={(e) => setClientData({...clientData, referredBy: e.target.value})}
                      placeholder="Quem indicou"
                      className="border-slate-300 focus:border-blue-500 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Seção: Observações */}
              <div className="mb-8">
                <h3 className="text-lg font-bold text-slate-800 mb-6">Observações</h3>
                
                <div className="space-y-2">
                  <Label className="font-semibold text-slate-700">Observações</Label>
                  <textarea 
                    value={clientData.notes}
                    onChange={(e) => setClientData({...clientData, notes: e.target.value})}
                    placeholder="Observações adicionais sobre o cliente"
                    rows={6}
                    className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  />
                </div>
              </div>

              {/* Botões de ação */}
              <div className="flex gap-3 justify-end pt-6 border-t border-slate-200">
                <Button 
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    setIsFormOpen(false);
                  }}
                  disabled={saving}
                  className="border-slate-300 hover:bg-slate-50"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={handleSave}
                  disabled={saving}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  {saving ? 'Salvando...' : 'Salvar'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  // Tela de lista de clientes
  return (
    <div className="min-h-screen bg-blue-50">
      <InternHeader currentScreen="clients" onNavigate={onNavigate} onLogout={onLogout} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-800 mb-2">Meus Clientes</h2>
            <p className="text-slate-600">Gerencie os pacientes sob sua responsabilidade</p>
          </div>
          
          <Button 
            onClick={() => {
              resetForm();
              setIsFormOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            Adicionar Cliente
          </Button>
        </div>

        {/* Barra de pesquisa */}
        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-md">
          <CardContent className="p-4">
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Pesquisar cliente por nome..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1 border-slate-300 focus:border-blue-500"
              />
              <Button variant="outline" size="icon" className="border-slate-300">
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Lista de clientes */}
        {filteredClients.length === 0 ? (
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardContent className="p-12 text-center">
              <UserPlus className="h-16 w-16 text-blue-200 mx-auto mb-4" />
              <p className="text-gray-600 mb-4 text-lg font-medium">Nenhum cliente cadastrado ainda</p>
              <p className="text-gray-500 mb-6">Comece adicionando seu primeiro cliente</p>
              <Button 
                onClick={() => {
                  resetForm();
                  setIsFormOpen(true);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Plus className="h-4 w-4 mr-2" />
                Adicionar Primeiro Cliente
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {filteredClients.map((client) => (
              <Card key={client.id} className="bg-white/80 backdrop-blur border-0 shadow-md hover:shadow-lg transition-all duration-200">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1">
                      <Avatar className="h-14 w-14 bg-gradient-to-br from-blue-500 to-cyan-500 flex-shrink-0 shadow-md">
                        <AvatarFallback className="bg-gradient-to-br from-blue-500 to-cyan-500 text-white font-bold text-lg">
                          {getInitials(client.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-slate-800 truncate text-lg">{client.name}</h3>
                        {client.socialName && <p className="text-sm text-slate-600">Nome social: {client.socialName}</p>}
                        <p className="text-sm text-slate-600">{client.email}</p>
                        <p className="text-sm text-slate-600">{client.phone}</p>
                        <div className="flex gap-2 mt-3 flex-wrap">
                          <Badge className={`${getStatusInfo(client.status).color} font-medium`}>
                            {getStatusInfo(client.status).label}
                          </Badge>
                          {client.supervisor && client.supervisor !== 'A definir' && (
                            <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                              {client.supervisor}
                            </Badge>
                          )}
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                            {client.totalSessions} sessões
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => handleViewDetails(client.id)}
                        className="border-slate-300 hover:bg-slate-50"
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        Ver
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => setEditingClientId(client.id)}
                        className="border-slate-300 hover:bg-slate-50"
                      >
                        <FileText className="h-4 w-4 mr-1" />
                        Editar
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50"
                        onClick={() => handleUnlinkClient(client)}
                      >
                        <UserMinus className="h-4 w-4 mr-1" />
                        Desvincular
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
