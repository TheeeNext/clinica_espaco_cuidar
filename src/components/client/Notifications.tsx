import * as React from 'react';
import { ClientHeader } from './ClientHeader';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { Bell, Calendar, CheckCircle2, Info, X, Check } from 'lucide-react';

type ClientScreen = 'home' | 'book' | 'appointments' | 'activities' | 'history' | 'profile' | 'notifications' | 'emotion-diary';

interface NotificationsProps {
  onNavigate: (screen: ClientScreen) => void;
  onLogout: () => void;
}

export function Notifications({ onNavigate, onLogout }: NotificationsProps) {
  const [notifications, setNotifications] = React.useState([
    {
      id: 1,
      type: 'reminder' as const,
      title: 'Lembrete de Sessão',
      message: 'Sua sessão com Dra. Carolina Mendes está agendada para amanhã, 25/11, às 14:00.',
      time: '2 horas atrás',
      read: false,
      actionLabel: 'Ver Agendamento',
      actionScreen: 'appointments' as ClientScreen
    },
    {
      id: 2,
      type: 'activity' as const,
      title: 'Nova Atividade',
      message: 'Você tem uma nova tarefa: Diário de Emoções. Prazo: 25/11/2025',
      time: '5 horas atrás',
      read: false,
      actionLabel: 'Ver Atividade',
      actionScreen: 'activities' as ClientScreen
    },
    {
      id: 3,
      type: 'confirmation' as const,
      title: 'Sessão Confirmada',
      message: 'Sua sessão do dia 02/12 às 14:00 foi confirmada com sucesso.',
      time: '1 dia atrás',
      read: true
    }
  ]);

  const unreadNotifications = notifications.filter(n => !n.read);
  const readNotifications = notifications.filter(n => n.read);

  const getNotificationIcon = (type: string) => {
    const iconMap: Record<string, { icon: any; color: string }> = {
      reminder: { icon: Bell, color: 'bg-blue-500' },
      confirmation: { icon: CheckCircle2, color: 'bg-green-500' },
      info: { icon: Info, color: 'bg-purple-500' },
      activity: { icon: Calendar, color: 'bg-orange-500' }
    };
    return iconMap[type];
  };

  const markAsRead = (id: number) => {
    setNotifications(prev =>
      prev.map(notif => notif.id === id ? { ...notif, read: true } : notif)
    );
  };

  const markAllAsRead = () => {
    setNotifications(prev => prev.map(notif => ({ ...notif, read: true })));
  };

  const NotificationCard = ({ notification }: { notification: any }) => {
    const iconInfo = getNotificationIcon(notification.type);
    const Icon = iconInfo.icon;

    return (
      <Card className={`bg-white/80 backdrop-blur border-0 shadow-lg ${!notification.read ? 'ring-2 ring-blue-200' : ''}`}>
        <CardContent className="p-6">
          <div className="flex gap-4">
            <div className={`${iconInfo.color} w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0`}>
              <Icon className="h-6 w-6 text-white" />
            </div>
            <div className="flex-1">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold text-slate-800">{notification.title}</h4>
                    {!notification.read && (
                      <Badge className="bg-blue-500 text-white text-xs">Nova</Badge>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mb-2">{notification.message}</p>
                  <p className="text-xs text-slate-500">{notification.time}</p>
                </div>
              </div>
              <div className="flex gap-2 mt-3">
                {notification.actionLabel && notification.actionScreen && (
                  <Button
                    size="sm"
                    onClick={() => onNavigate(notification.actionScreen)}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {notification.actionLabel}
                  </Button>
                )}
                {!notification.read && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => markAsRead(notification.id)}
                  >
                    <Check className="h-4 w-4 mr-1" />
                    Marcar como lida
                  </Button>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50">
      <ClientHeader 
        currentScreen="notifications" 
        onNavigate={onNavigate} 
        onLogout={onLogout}
      />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-semibold text-slate-800 mb-2">Notificações</h1>
            <p className="text-slate-600">
              {unreadNotifications.length > 0
                ? `Você tem ${unreadNotifications.length} notificação${unreadNotifications.length > 1 ? 'ões' : ''} não lida${unreadNotifications.length > 1 ? 's' : ''}`
                : 'Você está em dia com suas notificações'}
            </p>
          </div>
          {unreadNotifications.length > 0 && (
            <Button variant="outline" onClick={markAllAsRead}>
              <CheckCircle2 className="h-4 w-4 mr-2" />
              Marcar todas como lidas
            </Button>
          )}
        </div>

        <Tabs defaultValue="unread" className="w-full">
          <TabsList className="mb-6">
            <TabsTrigger value="unread">Não lidas ({unreadNotifications.length})</TabsTrigger>
            <TabsTrigger value="read">Lidas ({readNotifications.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="unread" className="space-y-4">
            {unreadNotifications.length > 0 ? (
              unreadNotifications.map(notification => (
                <NotificationCard key={notification.id} notification={notification} />
              ))
            ) : (
              <Card className="bg-white/80 backdrop-blur border-0 shadow-lg">
                <CardContent className="p-12 text-center">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-500" />
                  <h3 className="font-semibold text-slate-800 mb-2">Tudo em dia!</h3>
                  <p className="text-slate-600">Você não tem notificações não lidas</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="read" className="space-y-4">
            {readNotifications.map(notification => (
              <NotificationCard key={notification.id} notification={notification} />
            ))}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
