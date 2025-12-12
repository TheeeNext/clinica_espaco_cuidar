import * as React from 'react';
import { SupervisorHeader } from './SupervisorHeader';
import { Card, CardContent } from '../ui/card';
import { Input } from '../ui/input';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Loader2, Search, User } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import {
  collection,
  query,
  onSnapshot,
  getDocs,
  where,
  orderBy,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile' | 'client-details';

interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  cpf: string;
  birthDate: string;
  status: string;
  internId: string;
  internName?: string;
  userId?: string;
  createdAt: any;
  sourceCollection: 'clients' | 'clientes';
  clientsDocId?: string;
}

interface Intern {
  id: string;
  name: string;
}

interface SupervisorClientsProps {
  onNavigate: (screen: SupervisorScreen) => void;
  onSelectClient: (clientId: string) => void;
  onLogout: () => void;
}

export function SupervisorClients({ onNavigate, onSelectClient, onLogout }: SupervisorClientsProps) {
  const [clients, setClients] = React.useState<Client[]>([]);
  const [interns, setInterns] = React.useState<Intern[]>([]);
  const [internMap, setInternMap] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [linkingClient, setLinkingClient] = React.useState<Client | null>(null);
  const [selectedIntern, setSelectedIntern] = React.useState('');
  const [savingLink, setSavingLink] = React.useState(false);

  // Carregar clientes das coleções clients e clientes
  React.useEffect(() => {
    const mainQuery = query(collection(db, 'clients'), orderBy('createdAt', 'desc'));
    const altQuery = collection(db, 'clientes');

    let mainClients: Client[] = [];
    let altClients: Client[] = [];

    const hydrateClient = async (docSnap: any, collectionName: 'clients' | 'clientes'): Promise<Client> => {
      const data = docSnap.data();
      let internId: string | undefined = data.internId;
      let internName = data.internName as string | undefined;
      const userId = data.userId || docSnap.id;

      if (!internId && data.userId) {
        try {
          const userDoc = await getDoc(doc(db, 'users', data.userId));
          if (userDoc.exists()) {
            const userData = userDoc.data() as any;
            internId = userData.internId || userData.assignedInternId;
          }
        } catch (err) {
          console.error('Erro ao buscar usuário do cliente:', err);
        }
      }

      if (internId) {
        if (internMap[internId]) {
          internName = internMap[internId];
        } else {
          try {
            const internDoc = await getDoc(doc(db, 'users', internId));
            if (internDoc.exists()) {
              internName = internDoc.data().name || 'Estagiario';
            }
          } catch (e) {
            console.error('Erro ao carregar estagiario:', e);
          }
        }

        try {
          await updateDoc(doc(db, collectionName, docSnap.id), {
            internId,
            internName,
          });
        } catch (e) {
          console.error('Erro ao atualizar internName no cliente:', e);
        }
      }

      return {
        id: docSnap.id,
        ...data,
        userId,
        internId: internId || data.internId || '',
        internName: internName || 'Não atribuido',
        sourceCollection: collectionName,
        clientsDocId: collectionName === 'clients' ? docSnap.id : undefined,
      } as Client;
    };

    const mergeAndSet = () => {
      const map = new Map<string, Client>();
      altClients.forEach((client) => {
        const key = client.userId || client.id;
        map.set(key || client.id, client);
      });
      mainClients.forEach((client) => {
        const key = client.userId || client.id;
        map.set(key || client.id, client);
      });
      const list = Array.from(map.values()).sort((a, b) => {
        const aDate = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const bDate = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return bDate - aDate;
      });
      setClients(list);
      setLoading(false);
    };

    const unsubscribeMain = onSnapshot(
      mainQuery,
      async (snapshot) => {
        mainClients = await Promise.all(snapshot.docs.map((docSnap) => hydrateClient(docSnap, 'clients')));
        mergeAndSet();
      },
      (error) => {
        console.error('Erro ao carregar clientes (clients):', error);
        setLoading(false);
      }
    );

    const unsubscribeAlt = onSnapshot(
      altQuery,
      async (snapshot) => {
        altClients = await Promise.all(snapshot.docs.map((docSnap) => hydrateClient(docSnap, 'clientes')));
        mergeAndSet();
      },
      (error) => {
        console.error('Erro ao carregar clientes (clientes):', error);
        setLoading(false);
      }
    );

    return () => {
      unsubscribeMain();
      unsubscribeAlt();
    };
  }, [internMap]);

  // Carregar estagiarios (aceita schema antigo e novo)
  React.useEffect(() => {
    const loadInterns = async () => {
      try {
        const internsData: Intern[] = [];
        const byProfile = await getDocs(query(collection(db, 'users'), where('profile', '==', 'intern')));
        byProfile.forEach((docSnap) => {
          internsData.push({ id: docSnap.id, name: docSnap.data().name || 'Estagiario' });
        });
        const byRole = await getDocs(query(collection(db, 'users'), where('role', '==', 'intern')));
        byRole.forEach((docSnap) => {
          if (!internsData.find((i) => i.id === docSnap.id)) {
            internsData.push({ id: docSnap.id, name: docSnap.data().name || 'Estagiario' });
          }
        });

        setInterns(internsData);
        setInternMap(
          internsData.reduce<Record<string, string>>((acc, curr) => {
            acc[curr.id] = curr.name;
            return acc;
          }, {})
        );
      } catch (error) {
        console.error('Error loading interns:', error);
      }
    };

    loadInterns();
  }, []);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  const getAvatarColor = (id: string) => {
    const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 'bg-teal-500'];
    const index = id.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const filteredClients = clients.filter((client) =>
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.internName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (internMap[client.internId] || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleOpenLinkModal = (client: Client) => {
    setLinkingClient(client);
    setSelectedIntern(client.internId || '');
  };

  const handleLinkIntern = async () => {
    if (!linkingClient || !selectedIntern) {
      toast.error('Selecione um estagiario para vincular');
      return;
    }

    const internName = internMap[selectedIntern] || 'Estagiario';
    setSavingLink(true);
    try {
      let clientDocId: string | null = null;
      if (linkingClient.sourceCollection === 'clients') {
        clientDocId = linkingClient.id;
      } else if (linkingClient.clientsDocId) {
        clientDocId = linkingClient.clientsDocId;
      } else if (linkingClient.userId) {
        const byUserId = await getDocs(query(collection(db, 'clients'), where('userId', '==', linkingClient.userId)));
        if (!byUserId.empty) {
          clientDocId = byUserId.docs[0].id;
        }
      }

      // Se o cliente só existia na coleção alternativa, cria/atualiza o doc em clients para o estagiario enxergar
      if (!clientDocId) {
        const { sourceCollection, clientsDocId: _unusedClientDocId, ...clientSnapshot } = linkingClient;
        clientDocId = linkingClient.userId || linkingClient.id;
        await setDoc(
          doc(db, 'clients', clientDocId),
          {
            ...clientSnapshot,
            internId: selectedIntern,
            internName,
            status: linkingClient.status || 'aguardando',
            createdAt: clientSnapshot.createdAt || serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } else {
        await updateDoc(doc(db, 'clients', clientDocId), {
          internId: selectedIntern,
          internName,
        });
      }

      const targetClientId =
        linkingClient.sourceCollection === 'clientes' ? linkingClient.id : linkingClient.userId || linkingClient.id;
      if (targetClientId) {
        const { sourceCollection, clientsDocId: _unusedClientDocId, ...clientSnapshot } = linkingClient;
        await setDoc(
          doc(db, 'clientes', targetClientId),
          {
            ...clientSnapshot,
            internId: selectedIntern,
            internName,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      if (linkingClient.userId) {
        await updateDoc(doc(db, 'users', linkingClient.userId), {
          internId: selectedIntern,
          internName,
        });
      }
      toast.success('Estagiario vinculado ao cliente');
      setLinkingClient(null);
      setSelectedIntern('');
    } catch (error) {
      console.error('Erro ao vincular estagiario:', error);
      toast.error('Não foi possível vincular o estagiario');
    } finally {
      setSavingLink(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
        <SupervisorHeader currentScreen="clients" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50">
      <SupervisorHeader currentScreen="clients" onNavigate={onNavigate} onLogout={onLogout} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Todos os Clientes</h1>
            <p className="text-slate-600">{clients.length} clientes cadastrados</p>
          </div>
        </div>

        {/* Busca */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Buscar por nome, email ou estagiario..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Lista de Clientes */}
        <div className="grid gap-4">
          {filteredClients.map((client) => (
            <Card key={client.id} className="bg-white/80 backdrop-blur border-0 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Avatar className={`h-12 w-12 ${getAvatarColor(client.id)}`}>
                      <AvatarFallback className="text-white font-medium">{getInitials(client.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-semibold text-slate-800">{client.name}</h3>
                      <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                        {client.email && <span>{client.email}</span>}
                        {client.phone && <span>{client.phone}</span>}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <User className="h-3 w-3 text-slate-400" />
                        <span className="text-xs text-slate-500">Estagiario: {client.internName || 'Não atribuido'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      className={
                        client.status === 'ativo'
                          ? 'bg-green-100 text-green-800'
                          : client.status === 'desligado'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }
                    >
                      {client.status === 'ativo' ? 'Ativo' : client.status === 'desligado' ? 'Desligado' : 'Aguardando'}
                    </Badge>
                    <Button variant="outline" size="sm" onClick={() => onSelectClient(client.id)}>
                      Detalhes
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {filteredClients.length === 0 && (
            <Card className="bg-white/80 backdrop-blur border-0">
              <CardContent className="p-8 text-center">
                <User className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500">{searchTerm ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Dialog open={!!linkingClient} onOpenChange={() => setLinkingClient(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Vincular estagiario</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Cliente: <span className="font-semibold text-slate-800">{linkingClient?.name}</span>
            </p>
            <Select value={selectedIntern} onValueChange={setSelectedIntern}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um estagiario" />
              </SelectTrigger>
              <SelectContent>
                {interns.map((intern) => (
                  <SelectItem key={intern.id} value={intern.id}>
                    {intern.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkingClient(null)}>
              Cancelar
            </Button>
            <Button onClick={handleLinkIntern} disabled={savingLink || !selectedIntern}>
              {savingLink && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
