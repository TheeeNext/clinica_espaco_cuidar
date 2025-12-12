import * as React from 'react';
import { ClinicaLogo } from '../ClinicaLogo';
import { Users, Calendar, User, LogOut, Menu, X, UserCog, LayoutDashboard, FileText } from 'lucide-react';
import { Button } from '../ui/button';

type SupervisorScreen = 'dashboard' | 'interns' | 'intern-details' | 'clients' | 'supervisions' | 'profile' | 'forms' | 'form-review';

interface SupervisorHeaderProps {
  currentScreen: SupervisorScreen;
  onNavigate: (screen: SupervisorScreen) => void;
  onLogout: () => void;
}

export function SupervisorHeader({ currentScreen, onNavigate, onLogout }: SupervisorHeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

    const menuItems = [
      { id: 'dashboard' as SupervisorScreen, label: 'Dashboard', icon: LayoutDashboard },
      { id: 'interns' as SupervisorScreen, label: 'Estagiários', icon: Users },
      { id: 'clients' as SupervisorScreen, label: 'Clientes', icon: UserCog },
      { id: 'forms' as SupervisorScreen, label: 'Formulários', icon: FileText },
      { id: 'supervisions' as SupervisorScreen, label: 'Supervisões', icon: Calendar },
    ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <button 
            onClick={() => onNavigate('dashboard')}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
          >
            <ClinicaLogo size={40} />
            <div className="hidden sm:block">
              <h1 className="font-semibold text-slate-800">Espaço Cuidar</h1>
              <p className="text-xs text-slate-500">Área do Supervisor</p>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1">
            {menuItems.map((item) => (
              <Button
                key={item.id}
                variant={currentScreen === item.id ? 'default' : 'ghost'}
                onClick={() => onNavigate(item.id)}
                size="sm"
                className={currentScreen === item.id ? 'bg-green-600 hover:bg-green-700' : ''}
              >
                <item.icon className="h-4 w-4 mr-1" />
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
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden"
            >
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
                className={`w-full justify-start ${currentScreen === item.id ? 'bg-green-600 hover:bg-green-700' : ''}`}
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
