import * as React from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './config/firebase';
import { Toaster } from 'sonner';

import { ProfileSelection } from './components/ProfileSelection';
import { ClientLogin } from './components/ClientLogin';
import { InternLogin } from './components/InternLogin';
import { SupervisorLogin } from './components/SupervisorLogin';

// Client screens
import { ClientHome } from './components/client/ClientHome';
import { MyAppointments } from './components/client/MyAppointments';
import { Activities } from './components/client/Activities';
// Removido SessionHistory - funcionalidade unificada em MyAppointments
import { ClientProfile } from './components/client/ClientProfile';
import { EmotionDiary } from './components/client/EmotionDiary';

// Intern screens
import { InternHome } from './components/intern/InternHome';
import { MyClients } from './components/intern/MyClients';
import { ClientDetails } from './components/intern/ClientDetails';
import { FormsList } from './components/intern/FormsList';
import { FormFilling } from './components/intern/FormFilling';
import { Supervisions } from './components/intern/Supervisions';
import { InternProfile } from './components/intern/InternProfile';
import { InternAppointments } from './components/intern/InternAppointments';
import { InternFrequency } from './components/intern/InternFrequency';

// Supervisor screens
import { SupervisorDashboard } from './components/supervisor/SupervisorDashboard';
import { SupervisedInterns } from './components/supervisor/SupervisedInterns';
import { InternDetails } from './components/supervisor/InternDetails';
import { SupervisorClients } from './components/supervisor/SupervisorClients';
import { SupervisorSupervisions } from './components/supervisor/SupervisorSupervisions';
import { SupervisorProfile } from './components/supervisor/SupervisorProfile';
import { SupervisorClientDetails } from './components/supervisor/SupervisorClientDetails';
import { SupervisorForms } from './components/supervisor/SupervisorForms';
import { FormReview } from './components/supervisor/FormReview';

type ProfileType = 'client' | 'intern' | 'supervisor' | null;
type ClientScreen = 'home' | 'appointments' | 'activities' | 'profile' | 'notifications' | 'emotion-diary';
export type { ClientScreen };
type InternScreen = 'home' | 'clients' | 'client-details' | 'forms' | 'form-filling' | 'supervisions' | 'profile' | 'appointments' | 'frequency';
export type { InternScreen };
type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'client-details' | 'supervisions' | 'profile' | 'forms' | 'form-review';

export default function App() {
  const [selectedProfile, setSelectedProfile] = React.useState<ProfileType>(null);
  const [isAuthenticated, setIsAuthenticated] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [profileLoading, setProfileLoading] = React.useState(false);
  
  // Client state
  const [clientScreen, setClientScreen] = React.useState<ClientScreen>('home');
  
  // Intern state
  const [internScreen, setInternScreen] = React.useState<InternScreen>('home');
  const [selectedClientId, setSelectedClientId] = React.useState<string | null>(null);
  const [selectedFormType, setSelectedFormType] = React.useState<string>('anamnese');
  const [selectedFormId, setSelectedFormId] = React.useState<string | null>(null);

  // Supervisor state
  const [supervisorScreen, setSupervisorScreen] = React.useState<SupervisorScreen>('dashboard');
  const [selectedInternId, setSelectedInternId] = React.useState<string | null>(null);
  const [selectedSupervisorClientId, setSelectedSupervisorClientId] = React.useState<string | null>(null);
  const [selectedSupervisorFormId, setSelectedSupervisorFormId] = React.useState<string | null>(null);

  // Listen to auth state changes
  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setIsAuthenticated(true);
        setProfileLoading(true);
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          const data = userDoc.data() as { profile?: ProfileType; role?: ProfileType } | undefined;
          const resolvedRole = data?.profile || data?.role || null;
          setSelectedProfile(resolvedRole || 'intern');
        } catch (error) {
          console.error('Error resolving user role:', error);
          setSelectedProfile(null);
        } finally {
          setProfileLoading(false);
        }
      } else {
        setIsAuthenticated(false);
        setSelectedProfile(null);
        setProfileLoading(false);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleProfileSelect = (profile: ProfileType) => {
    setSelectedProfile(profile);
  };

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsAuthenticated(false);
      setSelectedProfile(null);
      setProfileLoading(false);
      setClientScreen('home');
      setInternScreen('home');
      setSupervisorScreen('dashboard');
      setSelectedSupervisorClientId(null);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const handleBackToProfileSelection = () => {
    setSelectedProfile(null);
  };

  const handleInternViewClient = React.useCallback((id: string) => {
    setSelectedClientId(id);
    setInternScreen('client-details');
  }, []);

  // Loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Carregando...</p>
        </div>
      </div>
    );
  }

  if (isAuthenticated && profileLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-600">Carregando permissões...</p>
        </div>
      </div>
    );
  }

  // Profile selection screen
  if (!selectedProfile) {
    return (
      <>
        <Toaster position="top-right" richColors />
        <ProfileSelection onSelectProfile={handleProfileSelect} />
      </>
    );
  }

  // Login screens
  if (!isAuthenticated) {
    return (
      <>
        <Toaster position="top-right" richColors />
        {selectedProfile === 'client' && (
          <ClientLogin onLogin={handleLogin} onBack={handleBackToProfileSelection} />
        )}
        {selectedProfile === 'intern' && (
          <InternLogin onLogin={handleLogin} onBack={handleBackToProfileSelection} />
        )}
        {selectedProfile === 'supervisor' && (
          <SupervisorLogin onLogin={handleLogin} onBack={handleBackToProfileSelection} />
        )}
      </>
    );
  }

  // Client screens
  if (selectedProfile === 'client') {
    return (
      <>
        <Toaster position="top-right" richColors />
        {clientScreen === 'home' && <ClientHome onNavigate={setClientScreen} onLogout={handleLogout} />}
        {clientScreen === 'appointments' && <MyAppointments onNavigate={setClientScreen} onLogout={handleLogout} />}
        {clientScreen === 'activities' && <Activities onNavigate={setClientScreen} onLogout={handleLogout} />}
        {/* Removido history - funcionalidade unificada em appointments */}
        {clientScreen === 'profile' && <ClientProfile onNavigate={setClientScreen} onLogout={handleLogout} />}
        {clientScreen === 'emotion-diary' && <EmotionDiary onNavigate={setClientScreen} onLogout={handleLogout} />}
      </>
    );
  }

  // Intern screens
  if (selectedProfile === 'intern') {
    return (
      <>
        <Toaster position="top-right" richColors />
        {internScreen === 'home' && <InternHome onNavigate={setInternScreen} onLogout={handleLogout} />}
        {internScreen === 'appointments' && <InternAppointments onNavigate={setInternScreen} onLogout={handleLogout} />}
        {internScreen === 'frequency' && <InternFrequency onNavigate={setInternScreen} onLogout={handleLogout} />}
        {internScreen === 'clients' && (
          <MyClients 
            onNavigate={setInternScreen} 
            onLogout={handleLogout}
            onSelectClient={handleInternViewClient}
          />
        )}
        {internScreen === 'client-details' && (
          <ClientDetails 
            clientId={selectedClientId}
            onNavigate={setInternScreen} 
            onLogout={handleLogout}
          />
        )}
        {internScreen === 'forms' && (
          <FormsList 
            onNavigate={setInternScreen} 
            onLogout={handleLogout}
            onSelectForm={(id) => {
              setSelectedFormId(id);
              setInternScreen('form-filling');
            }}
            onCreateForm={(type) => {
              setSelectedFormType(type);
              setSelectedFormId(null);
              setInternScreen('form-filling');
            }}
          />
        )}
        {internScreen === 'form-filling' && (
          <FormFilling 
            formType={selectedFormType}
            formId={selectedFormId}
            onNavigate={setInternScreen} 
            onLogout={handleLogout}
          />
        )}
        {internScreen === 'supervisions' && <Supervisions onNavigate={setInternScreen} onLogout={handleLogout} />}
        {internScreen === 'profile' && <InternProfile onNavigate={setInternScreen} onLogout={handleLogout} />}
      </>
    );
  }

  // Supervisor screens
  if (selectedProfile === 'supervisor') {
    return (
      <>
        <Toaster position="top-right" richColors />
        {supervisorScreen === 'dashboard' && <SupervisorDashboard onNavigate={setSupervisorScreen} onLogout={handleLogout} />}
        {supervisorScreen === 'interns' && (
          <SupervisedInterns 
            onNavigate={setSupervisorScreen} 
            onLogout={handleLogout}
            onSelectIntern={(id) => {
              setSelectedInternId(id);
              setSupervisorScreen('intern-details');
            }}
          />
        )}
        {supervisorScreen === 'intern-details' && (
          <InternDetails 
            internId={selectedInternId}
            onNavigate={setSupervisorScreen} 
            onLogout={handleLogout}
          />
        )}
        {supervisorScreen === 'clients' && (
          <SupervisorClients 
            onNavigate={setSupervisorScreen} 
            onSelectClient={(id) => {
              setSelectedSupervisorClientId(id);
              setSupervisorScreen('client-details');
            }}
            onLogout={handleLogout} 
          />
        )}
        {supervisorScreen === 'client-details' && (
          <SupervisorClientDetails 
            clientId={selectedSupervisorClientId}
            onNavigate={() => setSupervisorScreen('clients')}
            onViewForm={(formId) => {
              setSelectedSupervisorFormId(formId);
              setSupervisorScreen('form-review');
            }}
            onLogout={handleLogout}
          />
        )}
        {supervisorScreen === 'supervisions' && <SupervisorSupervisions onNavigate={setSupervisorScreen} onLogout={handleLogout} />}
        {supervisorScreen === 'forms' && (
          <SupervisorForms 
            onNavigate={setSupervisorScreen} 
            onLogout={handleLogout}
            onViewForm={(formId: string) => {
              setSelectedSupervisorFormId(formId);
              setSupervisorScreen('form-review');
            }}
          />
        )}
        {supervisorScreen === 'form-review' && (
          <FormReview 
            onNavigate={setSupervisorScreen} 
            onLogout={handleLogout}
            initialFormId={selectedSupervisorFormId || undefined}
          />
        )}
        {supervisorScreen === 'profile' && <SupervisorProfile onNavigate={setSupervisorScreen} onLogout={handleLogout} />}
      </>
    );
  }

  return null;
}
