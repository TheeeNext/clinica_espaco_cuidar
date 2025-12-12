import * as React from 'react';
import { ClinicaLogo } from '../ClinicaLogo';
import { Users, FileText, Calendar, User, LogOut, Menu, X, GraduationCap, Clock } from 'lucide-react';
import { Button } from '../ui/button';

type InternScreen =
  | 'home'
  | 'clients'
  | 'client-details'
  | 'forms'
  | 'form-filling'
  | 'supervisions'
  | 'profile'
  | 'appointments'
  | 'frequency';

interface InternHeaderProps {
  currentScreen: InternScreen;
  onNavigate: (screen: InternScreen) => void;
  onLogout: () => void;
}

export function InternHeader({ currentScreen, onNavigate, onLogout }: InternHeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const menuItems = [
    { id: 'home' as InternScreen, label: 'Início', icon: GraduationCap },
    { id: 'clients' as InternScreen, label: 'Meus Clientes', icon: Users },
    { id: 'appointments' as InternScreen, label: 'Agendamentos', icon: Calendar },
    { id: 'forms' as InternScreen, label: 'Formulários', icon: FileText },
    { id: 'supervisions' as InternScreen, label: 'Supervisões', icon: Calendar },
    { id: 'frequency' as InternScreen, label: 'Frequência', icon: Clock },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <button
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
          >
            <ClinicaLogo size={40} />
            <div className="hidden sm:block">
              <h1 className="font-semibold text-slate-800">Espaço Cuidar</h1>
              <p className="text-xs text-slate-500">Área do Estagiário</p>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {menuItems.map((item) => (
              <Button
                key={item.id}
                variant={currentScreen === item.id ? 'default' : 'ghost'}
                onClick={() => onNavigate(item.id)}
                className={currentScreen === item.id ? 'bg-purple-500 hover:bg-purple-600' : ''}
              >
                <item.icon className="h-4 w-4 mr-2" />
                {item.label}
              </Button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => onNavigate('profile')}>
              <User className="h-5 w-5" />
            </Button>

            <Button variant="ghost" size="icon" onClick={onLogout} className="hidden sm:flex">
              <LogOut className="h-5 w-5" />
            </Button>

            <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="md:hidden">
              {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden py-4 space-y-2 border-t border-slate-200">
            {menuItems.map((item) => (
              <Button
                key={item.id}
                variant={currentScreen === item.id ? 'default' : 'ghost'}
                onClick={() => {
                  onNavigate(item.id);
                  setIsMobileMenuOpen(false);
                }}
                className={`w-full justify-start ${currentScreen === item.id ? 'bg-purple-500 hover:bg-purple-600' : ''}`}
              >
                <item.icon className="h-4 w-4 mr-2" />
                {item.label}
              </Button>
            ))}
            <Button
              variant="ghost"
              onClick={() => {
                onLogout();
                setIsMobileMenuOpen(false);
              }}
              className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sair
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}
