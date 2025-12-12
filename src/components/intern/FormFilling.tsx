import * as React from 'react';
import { InternHeader } from './InternHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { ArrowLeft, Save, Send, Loader2, ClipboardList, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { collection, addDoc, query, where, getDocs, getDoc, doc, updateDoc, serverTimestamp } from 'firebase/firestore';

type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments';

interface Client {
  id: string;
  name: string;
}

interface FormFillingProps {
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
  formType: string;
  formId?: string | null;
}

export function FormFilling({ onNavigate, onLogout, formType, formId }: FormFillingProps) {
  const [clients, setClients] = React.useState<Client[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [selectedClient, setSelectedClient] = React.useState('');
  const [isEditing, setIsEditing] = React.useState(!formId);
  
  // Dados da Anamnese
  const [anamneseData, setAnamneseData] = React.useState({
    // 1. Identificação
    fullName: '',
    socialName: '',
    sex: '',
    referredBy: '',
    birthDate: '',
    age: '',
    naturalidade: '',
    city: '',
    maritalStatus: '',
    education: '',
    occupation: '',
    occupationalStatus: '',
    children: '',
    childrenCount: '',
    address: '',
    phone: '',
    // 2. Queixa/Motivo
    chiefComplaint: '',
    symptomDuration: '',
    symptomOnsetDetail: '',
    symptomTrigger: '',
    // 3. História clínica
    healthHistory: '',
    medications: '',
    surgeries: '',
    // 5. Antecedentes pessoais
    pregnancyConditions: '',
    childhoodEvents: '',
    childhoodHealth: '',
    adolescenceHealth: '',
    sleepQuality: '',
    freeTimeUse: '',
    academicSkills: '',
    friendships: '',
    // 7. Estado mental atual
    sensopercepcao: '',
    consciencia: '',
    orientacao: '',
    linguagem: '',
    memoria: '',
    observacao: '',
    conscienciaDoEu: '',
    atencao: '',
    // 8. Hábitos de vida
    hobbies: '',
    alcool: '',
    tabagismo: '',
    drogas: '',
    sedentarismo: '',
    alimentacao: '',
    // 9/10. Fam?lia
    hereditaryDiseases: '',
    epilepsy: '',
    asthma: '',
    suicide: '',
    psychiatricIssues: '',
    neuroIssues: '',
    otherFamilyHistory: '',
    familyUnion: '',
    recentChanges: '',
    emotionalProblems: ''
  });

  // Dados do Prontuário
// Dados do ProntuÃ¡rio
  const [prontuarioData, setProntuarioData] = React.useState({
    patientName: '',
    sessionDate: new Date().toISOString().split('T')[0],
    sessionTime: '',
    sessionNumber: '',
    academicSupervisor: '',
    fieldSupervisor: '',
    sessionType: '',
    internName: '',
    report: ''
  });

  // Carregar clientes
  React.useEffect(() => {
    const loadClients = async () => {
      if (!auth.currentUser) return;
      
      try {
        const q = query(
          collection(db, 'clients'),
          where('internId', '==', auth.currentUser.uid)
        );
        const snapshot = await getDocs(q);
        const clientsData: Client[] = [];
        snapshot.forEach((doc) => {
          clientsData.push({ id: doc.id, name: doc.data().name });
        });
        setClients(clientsData);
        if (!selectedClient && clientsData.length > 0) {
          setSelectedClient(clientsData[0].id);
          setProntuarioData((prev) => ({ ...prev, patientName: clientsData[0].name || prev.patientName }));
        }
      } catch (error) {
        console.error('Error loading clients:', error);
      } finally {
        setLoading(false);
      }
    };

    loadClients();
  }, []);

  // Preencher nome do estagiário e paciente
  React.useEffect(() => {
    const user = auth.currentUser;
    if (user) {
      setProntuarioData((prev) => ({ ...prev, internName: user.displayName || prev.internName }));
    }
  }, []);

  React.useEffect(() => {
    if (!selectedClient) return;
    const client = clients.find((c) => c.id === selectedClient);
    if (client) {
      setProntuarioData((prev) => ({ ...prev, patientName: client.name || prev.patientName }));
    }
  }, [selectedClient, clients]);

  // Carregar formulário existente
  React.useEffect(() => {
    const loadForm = async () => {
      if (!formId) return;

      try {
        const formDoc = await getDoc(doc(db, 'forms', formId));
        if (formDoc.exists()) {
          const data = formDoc.data();
          setSelectedClient(data.clientId || '');
          
          if (data.type === 'anamnese') {
            setAnamneseData(data.content || {});
          } else if (data.type === 'prontuario') {
            setProntuarioData(data.content || {});
          }
        }
      } catch (error) {
        console.error('Error loading form:', error);
        toast.error('Erro ao carregar formulário');
      }
    };

    loadForm();
  }, [formId]);

  const handleSave = async (status: 'rascunho' | 'pendente') => {
    if (!auth.currentUser) return;
    if (!selectedClient) {
      toast.error('Selecione um cliente');
      return;
    }

    const selectedClientData = clients.find(c => c.id === selectedClient);
    if (!selectedClientData) {
      toast.error('Cliente nÃ£o encontrado');
      return;
    }

    setSaving(true);
    try {
      const formContent = formType === 'anamnese' ? anamneseData : prontuarioData;
      const formTitle = formType === 'anamnese' 
        ? `Anamnese - ${selectedClientData.name}`
        : `ProntuÃ¡rio - ${selectedClientData.name}`;

      if (formId) {
        // Atualizar formulário existente
        await updateDoc(doc(db, 'forms', formId), {
          content: formContent,
          status,
          pacienteId: selectedClient,
          updatedAt: serverTimestamp()
        });
      } else {
        // Criar novo formulário
        await addDoc(collection(db, 'forms'), {
          internId: auth.currentUser.uid,
          clientId: selectedClient,
          pacienteId: selectedClient,
          clientName: selectedClientData.name,
          type: formType,
          title: formTitle,
          content: formContent,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }

      if (status === 'rascunho') {
        toast.success('Rascunho salvo com sucesso!');
      } else {
        toast.success('Formulário enviado para revisão!');
        onNavigate('forms');
      }
    } catch (error) {
      console.error('Error saving form:', error);
      toast.error('Erro ao salvar formulário');
    } finally {
      setSaving(false);
    }
  };

  const getFormTitle = () => {
    switch (formType) {
      case 'anamnese':
        return 'Anamnese';
      case 'prontuario':
        return 'Prontuário';
      default:
        return 'Formulário';
    }
  };

  const getFormIcon = () => {
    switch (formType) {
      case 'anamnese':
        return <ClipboardList className="h-6 w-6 text-blue-600" />;
      case 'prontuario':
        return <FileText className="h-6 w-6 text-purple-600" />;
      default:
        return <FileText className="h-6 w-6 text-slate-600" />;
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
      
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Button 
          variant="ghost" 
          onClick={() => onNavigate('forms')}
          className="mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Voltar para Formulários
        </Button>

        <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardHeader>
            <div className="flex items-center gap-3">
              {getFormIcon()}
              <CardTitle>{formId ? 'Editar' : 'Novo'} {getFormTitle()}</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* SeleÃ§Ã£o de Cliente */}
            <div className="space-y-2">
              <Label>Cliente *</Label>
              <Select value={selectedClient} onValueChange={setSelectedClient} disabled={!!formId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione um cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clients.map((client) => (
                    <SelectItem key={client.id} value={client.id}>
                      {client.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Formulário de Anamnese */}
            {formType === 'anamnese' && (
              <div className="space-y-8">
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">Identificação</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Nome completo</Label>
                      <Input
                        value={anamneseData.fullName}
                        onChange={(e) => setAnamneseData({ ...anamneseData, fullName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Nome social</Label>
                      <Input
                        value={anamneseData.socialName}
                        onChange={(e) => setAnamneseData({ ...anamneseData, socialName: e.target.value })}
                        placeholder="Opcional"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Sexo</Label>
                      <Select value={anamneseData.sex} onValueChange={(v) => setAnamneseData({ ...anamneseData, sex: v })}>
                        <SelectTrigger>
                          <SelectValue placeholder="Selecione" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="M">Masculino</SelectItem>
                          <SelectItem value="F">Feminino</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Encaminhado por</Label>
                      <Input
                        value={anamneseData.referredBy}
                        onChange={(e) => setAnamneseData({ ...anamneseData, referredBy: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Data de nascimento</Label>
                      <Input
                        type="date"
                        value={anamneseData.birthDate}
                        onChange={(e) => setAnamneseData({ ...anamneseData, birthDate: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Idade atual</Label>
                      <Input
                        value={anamneseData.age}
                        onChange={(e) => setAnamneseData({ ...anamneseData, age: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Naturalidade</Label>
                      <Input
                        value={anamneseData.naturalidade}
                        onChange={(e) => setAnamneseData({ ...anamneseData, naturalidade: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Cidade atual</Label>
                      <Input
                        value={anamneseData.city}
                        onChange={(e) => setAnamneseData({ ...anamneseData, city: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Estado civil</Label>
                      <Input
                        value={anamneseData.maritalStatus}
                        onChange={(e) => setAnamneseData({ ...anamneseData, maritalStatus: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Escolaridade</Label>
                      <Input
                        value={anamneseData.education}
                        onChange={(e) => setAnamneseData({ ...anamneseData, education: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Profissão</Label>
                      <Input
                        value={anamneseData.occupation}
                        onChange={(e) => setAnamneseData({ ...anamneseData, occupation: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Situação ocupacional</Label>
                      <Input
                        value={anamneseData.occupationalStatus}
                        onChange={(e) => setAnamneseData({ ...anamneseData, occupationalStatus: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Filhos</Label>
                      <Input
                        value={anamneseData.children}
                        onChange={(e) => setAnamneseData({ ...anamneseData, children: e.target.value })}
                        placeholder="Ex: Sim ou Não"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Quantos?</Label>
                      <Input
                        value={anamneseData.childrenCount}
                        onChange={(e) => setAnamneseData({ ...anamneseData, childrenCount: e.target.value })}
                        placeholder="Se aplicável"
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Endereço</Label>
                      <Input
                        value={anamneseData.address}
                        onChange={(e) => setAnamneseData({ ...anamneseData, address: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Telefone</Label>
                      <Input
                        value={anamneseData.phone}
                        onChange={(e) => setAnamneseData({ ...anamneseData, phone: e.target.value })}
                        placeholder="(00) 00000-0000"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">Queixa ou motivo da consulta</h4>
                  <div className="space-y-2">
                    <Label>Queixa principal</Label>
                    <Textarea
                      rows={3}
                      value={anamneseData.chiefComplaint}
                      onChange={(e) => setAnamneseData({ ...anamneseData, chiefComplaint: e.target.value })}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Há quanto tempo</Label>
                      <Input
                        value={anamneseData.symptomDuration}
                        onChange={(e) => setAnamneseData({ ...anamneseData, symptomDuration: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Início da queixa (súbita ou progressiva)</Label>
                      <Input
                        value={anamneseData.symptomOnsetDetail}
                        onChange={(e) => setAnamneseData({ ...anamneseData, symptomOnsetDetail: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Fatos relacionados à origem dos sintomas</Label>
                    <Textarea
                      rows={3}
                      value={anamneseData.symptomTrigger}
                      onChange={(e) => setAnamneseData({ ...anamneseData, symptomTrigger: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">História clínica</h4>
                  <div className="space-y-2">
                    <Label>Condições clínicas e intervenções</Label>
                    <Textarea
                      rows={3}
                      value={anamneseData.healthHistory}
                      onChange={(e) => setAnamneseData({ ...anamneseData, healthHistory: e.target.value })}
                      placeholder="Doenças, intervenções ou observações relevantes"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Cirurgias</Label>
                    <Input
                      value={anamneseData.surgeries}
                      onChange={(e) => setAnamneseData({ ...anamneseData, surgeries: e.target.value })}
                      placeholder="Se houver, descreva"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Uso de medicamentos atuais</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.medications}
                      onChange={(e) => setAnamneseData({ ...anamneseData, medications: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">Antecedentes pessoais</h4>
                  <div className="space-y-2">
                    <Label>Condições da mãe durante a gravidez</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.pregnancyConditions}
                      onChange={(e) => setAnamneseData({ ...anamneseData, pregnancyConditions: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Eventos na infância</Label>
                    <Textarea
                      rows={3}
                      value={anamneseData.childhoodEvents}
                      onChange={(e) => setAnamneseData({ ...anamneseData, childhoodEvents: e.target.value })}
                      placeholder="Ex: terrores noturnos, enurese, sonambulismo, etc."
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Saúde na infância</Label>
                      <Input
                        value={anamneseData.childhoodHealth}
                        onChange={(e) => setAnamneseData({ ...anamneseData, childhoodHealth: e.target.value })}
                        placeholder="Excelente, boa ou ruim"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Saúde na adolescência</Label>
                      <Input
                        value={anamneseData.adolescenceHealth}
                        onChange={(e) => setAnamneseData({ ...anamneseData, adolescenceHealth: e.target.value })}
                        placeholder="Excelente, boa ou ruim"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Qualidade do sono</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.sleepQuality}
                      onChange={(e) => setAnamneseData({ ...anamneseData, sleepQuality: e.target.value })}
                      placeholder="Dorme bem?"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Como ocupa o tempo livre</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.freeTimeUse}
                      onChange={(e) => setAnamneseData({ ...anamneseData, freeTimeUse: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Habilidades acadêmicas (potencialidades e pontos fracos)</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.academicSkills}
                      onChange={(e) => setAnamneseData({ ...anamneseData, academicSkills: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Relacionamento social</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.friendships}
                      onChange={(e) => setAnamneseData({ ...anamneseData, friendships: e.target.value })}
                      placeholder="Faz amigos com facilidade? Mantém amizades?"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-2">
                      <Label>Sensopercepção</Label>
                      <Input
                        value={anamneseData.sensopercepcao}
                        onChange={(e) => setAnamneseData({ ...anamneseData, sensopercepcao: e.target.value })}
                        placeholder="Normal, ilusão, alucinação"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Consciência</Label>
                      <Input
                        value={anamneseData.consciencia}
                        onChange={(e) => setAnamneseData({ ...anamneseData, consciencia: e.target.value })}
                        placeholder="Normal, confuso, sonolento"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Orientação</Label>
                      <Input
                        value={anamneseData.orientacao}
                        onChange={(e) => setAnamneseData({ ...anamneseData, orientacao: e.target.value })}
                        placeholder="Normal, autopsíquica, alopsíquica"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Linguagem</Label>
                      <Input
                        value={anamneseData.linguagem}
                        onChange={(e) => setAnamneseData({ ...anamneseData, linguagem: e.target.value })}
                        placeholder="Normal, dislalia, afasia, ecolalia"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Memória</Label>
                      <Input
                        value={anamneseData.memoria}
                        onChange={(e) => setAnamneseData({ ...anamneseData, memoria: e.target.value })}
                        placeholder="Normal ou alterada"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Observação</Label>
                      <Input
                        value={anamneseData.observacao}
                        onChange={(e) => setAnamneseData({ ...anamneseData, observacao: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Consciência do eu</Label>
                      <Input
                        value={anamneseData.conscienciaDoEu}
                        onChange={(e) => setAnamneseData({ ...anamneseData, conscienciaDoEu: e.target.value })}
                        placeholder="Normal, ruptura, despersonalização"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Atenção</Label>
                      <Input
                        value={anamneseData.atencao}
                        onChange={(e) => setAnamneseData({ ...anamneseData, atencao: e.target.value })}
                        placeholder="Normal ou alterada"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">Hábitos de vida</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Hobbies / atividades que gosta</Label>
                      <Input
                        value={anamneseData.hobbies}
                        onChange={(e) => setAnamneseData({ ...anamneseData, hobbies: e.target.value })}
                        placeholder="Ler, música, TV, etc."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Álcool</Label>
                      <Input
                        value={anamneseData.álcool}
                        onChange={(e) => setAnamneseData({ ...anamneseData, álcool: e.target.value })}
                        placeholder="Sim ou Não + detalhes"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Tabagismo</Label>
                      <Input
                        value={anamneseData.tabagismo}
                        onChange={(e) => setAnamneseData({ ...anamneseData, tabagismo: e.target.value })}
                        placeholder="Sim ou Não + detalhes"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Drogas</Label>
                      <Input
                        value={anamneseData.drogas}
                        onChange={(e) => setAnamneseData({ ...anamneseData, drogas: e.target.value })}
                        placeholder="Sim ou Não + detalhes"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Sedentarismo</Label>
                      <Input
                        value={anamneseData.sedentarismo}
                        onChange={(e) => setAnamneseData({ ...anamneseData, sedentarismo: e.target.value })}
                        placeholder="Sim ou Não + detalhes"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Alimentação</Label>
                      <Input
                        value={anamneseData.alimentacao}
                        onChange={(e) => setAnamneseData({ ...anamneseData, alimentacao: e.target.value })}
                        placeholder="Adequada ou inadequada"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">Antecedentes familiares</h4>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Doenças hereditárias</Label>
                      <Input
                        value={anamneseData.hereditaryDiseases}
                        onChange={(e) => setAnamneseData({ ...anamneseData, hereditaryDiseases: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Ataque epiléptico</Label>
                      <Input
                        value={anamneseData.epilepsy}
                        onChange={(e) => setAnamneseData({ ...anamneseData, epilepsy: e.target.value })}
                        placeholder="Sim ou Não"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Asma</Label>
                      <Input
                        value={anamneseData.asthma}
                        onChange={(e) => setAnamneseData({ ...anamneseData, asthma: e.target.value })}
                        placeholder="Sim ou Não"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Suicídio</Label>
                      <Input
                        value={anamneseData.suicide}
                        onChange={(e) => setAnamneseData({ ...anamneseData, suicide: e.target.value })}
                        placeholder="Sim ou Não"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Doenças psiquiátricas</Label>
                      <Input
                        value={anamneseData.psychiatricIssues}
                        onChange={(e) => setAnamneseData({ ...anamneseData, psychiatricIssues: e.target.value })}
                        placeholder="Sim ou Não"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Doenças neurológicas</Label>
                      <Input
                        value={anamneseData.neuroIssues}
                        onChange={(e) => setAnamneseData({ ...anamneseData, neuroIssues: e.target.value })}
                        placeholder="Sim ou Não"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Outros antecedentes familiares</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.otherFamilyHistory}
                      onChange={(e) => setAnamneseData({ ...anamneseData, otherFamilyHistory: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-slate-700">Informações familiares</h4>
                  <div className="space-y-2">
                    <Label>Há união conjugal da mesma família?</Label>
                    <Input
                      value={anamneseData.familyUnion}
                      onChange={(e) => setAnamneseData({ ...anamneseData, familyUnion: e.target.value })}
                      placeholder="Sim ou Não. Quem?"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Mudanças recentes na vida do paciente/família</Label>
                    <Textarea
                      rows={3}
                      value={anamneseData.recentChanges}
                      onChange={(e) => setAnamneseData({ ...anamneseData, recentChanges: e.target.value })}
                      placeholder="Separação, morte, desemprego ou outros"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Problemas emocionais na família</Label>
                    <Textarea
                      rows={2}
                      value={anamneseData.emotionalProblems}
                      onChange={(e) => setAnamneseData({ ...anamneseData, emotionalProblems: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}
            {/* Formulário de Prontuário */}
            {formType === 'prontuario' && (
              <div className="space-y-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Paciente</Label>
                    <Input 
                      value={prontuarioData.patientName}
                      onChange={(e) => setProntuarioData({...prontuarioData, patientName: e.target.value})}
                      disabled
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Data</Label>
                    <Input 
                      type="date"
                      value={prontuarioData.sessionDate}
                      onChange={(e) => setProntuarioData({...prontuarioData, sessionDate: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Horário</Label>
                    <Input 
                      type="time"
                      value={prontuarioData.sessionTime}
                      onChange={(e) => setProntuarioData({...prontuarioData, sessionTime: e.target.value})}
                      placeholder="Ex: 14:00"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Estagiário(a)</Label>
                    <Input 
                      value={prontuarioData.internName}
                      onChange={(e) => setProntuarioData({...prontuarioData, internName: e.target.value})}
                      placeholder="Nome do estagiário"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Supervisor(a) acadêmico</Label>
                    <Input 
                      value={prontuarioData.academicSupervisor}
                      onChange={(e) => setProntuarioData({...prontuarioData, academicSupervisor: e.target.value})}
                      placeholder="Nome do supervisor acadêmico"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Supervisor(a) de campo</Label>
                    <Input 
                      value={prontuarioData.fieldSupervisor}
                      onChange={(e) => setProntuarioData({...prontuarioData, fieldSupervisor: e.target.value})}
                      placeholder="Nome do supervisor de campo"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sessão nº</Label>
                    <Input 
                      type="number"
                      value={prontuarioData.sessionNumber}
                      onChange={(e) => setProntuarioData({...prontuarioData, sessionNumber: e.target.value})}
                      placeholder="Ex: 1, 2, 3..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tipo de atendimento</Label>
                    <Input 
                      value={prontuarioData.sessionType}
                      onChange={(e) => setProntuarioData({...prontuarioData, sessionType: e.target.value})}
                      placeholder="Ex: Individual, Grupo, Online..."
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-sm text-slate-600">
                    A(o) estagiária(o) irá relatar brevemente os acontecimentos do atendimento, metodologia utilizada,
                    intervenções, reflexões, observações e se houve uso de instrumento. Caso o paciente falte, relatar se houve ou não justificativa.
                  </p>
                  <Textarea 
                    value={prontuarioData.report}
                    onChange={(e) => setProntuarioData({...prontuarioData, report: e.target.value})}
                    placeholder="Descreva o atendimento conforme o modelo do prontuário."
                    rows={10}
                  />
                </div>
              </div>
            )}

            {/* Botões de Ação */}
            <div className="flex flex-wrap gap-3 pt-6 border-t">
              <Button 
                variant="outline" 
                onClick={() => handleSave('rascunho')}
                disabled={saving}
              >
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Salvar Rascunho
              </Button>
              <Button 
                className="bg-purple-600 hover:bg-purple-700"
                onClick={() => handleSave('pendente')}
                disabled={saving}
              >
                {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
                Enviar para Revisão
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
