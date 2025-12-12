import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Switch } from '../ui/switch';
import { Textarea } from '../ui/textarea';
import { Mail, Phone, Shield, Bell, Save, Upload, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from '../../config/firebase';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ChangeEvent } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, sendPasswordResetEmail } from 'firebase/auth';


type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'history' | 'profile' | 'notifications' | 'emotion-diary';

interface ClientProfileProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

export function ClientProfile({ onNavigate, onLogout }: ClientProfileProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [profileData, setProfileData] = React.useState({
    name: '',
    email: '',
    phone: '',
    birthdate: '',
    address: '',
    emergencyContact: '',
    notes: '',
  });
  const [preferences, setPreferences] = React.useState({
    emailNotifications: true,
    smsNotifications: true,
    sessionReminders: true,
    activityNotifications: true,
  });
  const [sendingReset, setSendingReset] = React.useState(false);

  const getSecondaryAuth = () => {
    const existing = getApps().find((app) => app.name === 'secondary');
    const secondary = existing || initializeApp(auth.app.options, 'secondary');
    return getAuth(secondary);
  };

  React.useEffect(() => {
    const loadProfile = async () => {
      if (!auth.currentUser) return;
      
      try {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          const data = userDoc.data();
          setProfileData({
            name: data.name || '',
            email: data.email || auth.currentUser.email || '',
            phone: data.phone || '',
            birthdate: data.birthdate || '',
            address: data.address || '',
            emergencyContact: data.emergencyContact || '',
            notes: data.notes || '',
          });
          if (data.preferences) {
            setPreferences(data.preferences);
          }
        } else {
          setProfileData(prev => ({
            ...prev,
            email: auth.currentUser?.email || ''
          }));
        }
      } catch (error) {
        console.error('Error loading profile:', error);
      } finally {
        setLoading(false);
      }
    };

const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;

    // Por enquanto, apenas mostra mensagem
    // Depois implementamos upload para Firebase Storage
  toast.success('Funcionalidade de upload será implementada em breve!');
};


    loadProfile();
  }, []);

  const handleSaveProfile = async () => {
    if (!auth.currentUser) return;
    
    setSaving(true);
    try {
      await setDoc(doc(db, 'users', auth.currentUser.uid), {
        ...profileData,
        preferences,
        profile: 'client',
        uid: auth.currentUser.uid,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
      toast.success('Perfil atualizado com sucesso!');
      setIsEditing(false);
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.error('Erro ao salvar perfil');
    } finally {
      setSaving(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!profileData.email) {
      toast.error('E-mail não encontrado para este perfil.');
      return;
    }
    setSendingReset(true);
    try {
      const secondaryAuth = getSecondaryAuth();
      await sendPasswordResetEmail(secondaryAuth, profileData.email);
      toast.success('Enviamos um e-mail para redefinir sua senha.');
    } catch (error) {
      console.error('Erro ao enviar redefinição:', error);
      toast.error('Não foi possível enviar o e-mail de redefinição.');
    } finally {
      setSendingReset(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
        <ClientHeader currentScreen="profile" onNavigate={onNavigate} onLogout={onLogout} />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  function handlePhotoUpload(event: ChangeEvent<HTMLInputElement>): void {
    throw new Error('Function not implemented.');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <ClientHeader currentScreen="profile" onNavigate={onNavigate} onLogout={onLogout} />
      
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold text-slate-800 mb-2">Meu Perfil</h1>
          <p className="text-slate-600">Gerencie suas informações pessoais</p>
          {auth.currentUser && (
            <p className="text-xs text-slate-400 mt-1">ID: {auth.currentUser.uid}</p>
          )}
        </div>

        <Card className="mb-6 bg-white/80 backdrop-blur border-0 shadow-lg">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="relative">
                <Avatar className="h-32 w-32 border-4 border-white shadow-lg">
                  <AvatarImage src="" />
                  <AvatarFallback>{profileData.name.split(' ').map(n => n[0]).join('').slice(0, 2) || 'U'}</AvatarFallback>
                </Avatar>
                <input
                  type="file"
                  id="photo-upload"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
                <label htmlFor="photo-upload">
                  <Button size="sm" className="absolute bottom-0 right-0 rounded-full h-10 w-10 p-0" asChild>
                    <span>
                      <Upload className="h-4 w-4" />
                    </span>
                  </Button>
                </label>
              </div>
              <div className="flex-1 text-center sm:text-left">
                <h2 className="text-2xl font-semibold text-slate-800 mb-1">{profileData.name || 'Usuário'}</h2>
                <p className="text-slate-600 mb-4">Cliente</p>
                <div className="flex flex-wrap gap-4 justify-center sm:justify-start">
                  <div className="flex items-center gap-1 text-sm text-slate-600">
                    <Mail className="h-4 w-4" />
                    <span>{profileData.email || 'Não informado'}</span>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-slate-600">
                    <Phone className="h-4 w-4" />
                    <span>{profileData.phone || 'Não informado'}</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Button onClick={() => setIsEditing(!isEditing)} variant={isEditing ? 'outline' : 'default'}>
                  {isEditing ? 'Cancelar' : 'Editar'}
                </Button>
                <Button variant="outline" onClick={handleSendResetEmail} disabled={sendingReset}>
                  {sendingReset ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Redefinir senha por e-mail
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-blue-600" />
                Informações Pessoais
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome Completo</Label>
                <Input id="name" value={profileData.name} onChange={(e) => setProfileData({ ...profileData, name: e.target.value })} disabled={!isEditing} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={profileData.email} onChange={(e) => setProfileData({ ...profileData, email: e.target.value })} disabled={!isEditing} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" value={profileData.phone} onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })} disabled={!isEditing} placeholder="(00) 00000-0000" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="birthdate">Data de Nascimento</Label>
                <Input id="birthdate" type="date" value={profileData.birthdate} onChange={(e) => setProfileData({ ...profileData, birthdate: e.target.value })} disabled={!isEditing} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Endereço</Label>
                <Input id="address" value={profileData.address} onChange={(e) => setProfileData({ ...profileData, address: e.target.value })} disabled={!isEditing} placeholder="Cidade, Estado" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="emergency">Contato de Emergência</Label>
                <Input id="emergency" value={profileData.emergencyContact} onChange={(e) => setProfileData({ ...profileData, emergencyContact: e.target.value })} disabled={!isEditing} placeholder="Nome - Telefone" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="notes">Observações</Label>
                <Textarea id="notes" value={profileData.notes} onChange={(e) => setProfileData({ ...profileData, notes: e.target.value })} disabled={!isEditing} placeholder="Preferências, alergias, etc." />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-blue-600" />
                Preferências de Notificação
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Notificações por E-mail</p>
                  <p className="text-sm text-slate-600">Receber atualizações por e-mail</p>
                </div>
                <Switch checked={preferences.emailNotifications} onCheckedChange={(checked) => setPreferences({ ...preferences, emailNotifications: checked })} disabled={!isEditing} />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Notificações por SMS</p>
                  <p className="text-sm text-slate-600">Receber lembretes por SMS</p>
                </div>
                <Switch checked={preferences.smsNotifications} onCheckedChange={(checked) => setPreferences({ ...preferences, smsNotifications: checked })} disabled={!isEditing} />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Lembretes de Sessão</p>
                  <p className="text-sm text-slate-600">Receber lembretes antes das sessões</p>
                </div>
                <Switch checked={preferences.sessionReminders} onCheckedChange={(checked) => setPreferences({ ...preferences, sessionReminders: checked })} disabled={!isEditing} />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Atividades</p>
                  <p className="text-sm text-slate-600">Notificar sobre novas atividades</p>
                </div>
                <Switch checked={preferences.activityNotifications} onCheckedChange={(checked) => setPreferences({ ...preferences, activityNotifications: checked })} disabled={!isEditing} />
              </div>
            </CardContent>
          </Card>
        </div>

        {isEditing && (
          <div className="mt-6 flex justify-end">
            <Button onClick={handleSaveProfile} className="bg-blue-600 hover:bg-blue-700" disabled={saving}>
              {saving ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</>
              ) : (
                <><Save className="h-4 w-4 mr-2" />Salvar Alterações</>
              )}
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
