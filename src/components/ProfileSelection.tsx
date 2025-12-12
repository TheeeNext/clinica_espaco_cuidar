import * as React from 'react';
import { ClinicaLogo } from './ClinicaLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { User, GraduationCap, UserCog, Heart } from 'lucide-react';

type ProfileType = 'client' | 'intern' | 'supervisor';

interface ProfileSelectionProps {
  onSelectProfile: (profile: ProfileType) => void;
}

export function ProfileSelection({ onSelectProfile }: ProfileSelectionProps) {
  const profiles = [
    {
      id: 'client' as ProfileType,
      title: 'Cliente',
      description: 'Acesse suas sessões, atividades e histórico de atendimento',
      icon: User,
      color: 'from-blue-500 to-blue-600',
      hoverColor: 'hover:from-blue-600 hover:to-blue-700'
    },
    {
      id: 'intern' as ProfileType,
      title: 'Estagiário',
      description: 'Gerencie seus clientes, formulários e supervisões',
      icon: GraduationCap,
      color: 'from-purple-500 to-purple-600',
      hoverColor: 'hover:from-purple-600 hover:to-purple-700'
    },
    {
      id: 'supervisor' as ProfileType,
      title: 'Supervisor',
      description: 'Acompanhe estagiários, revise formulários e coordene supervisões',
      icon: UserCog,
      color: 'from-green-500 to-green-600',
      hoverColor: 'hover:from-green-600 hover:to-green-700'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl">
        {/* Logo e Título */}
        <div className="text-center mb-12">
          <div className="flex justify-center mb-6">
            <ClinicaLogo size={100} />
          </div>
          <h1 className="text-4xl font-semibold text-slate-800 mb-3">Espaço Cuidar</h1>
          <p className="text-xl text-slate-600 mb-2">Centro Integrado de Atendimento à Comunidade do Centro Universitário Católica do Tocantins</p>
          <p className="text-slate-500">Universidade Católica</p>
        </div>

        {/* Profile Selection */}
        <div className="mb-8">
          <h2 className="text-center text-2xl font-semibold text-slate-800 mb-3">
            Bem-vindo(a)!
          </h2>
          <p className="text-center text-slate-600 mb-8">
            Selecione seu perfil de acesso para continuar
          </p>

          <div className="grid md:grid-cols-3 gap-6">
            {profiles.map((profile) => {
              const Icon = profile.icon;
              return (
                <Card
                  key={profile.id}
                  className="cursor-pointer transition-all hover:shadow-2xl hover:scale-105 border-0 overflow-hidden group"
                  onClick={() => onSelectProfile(profile.id)}
                >
                  <div className={`h-2 bg-gradient-to-r ${profile.color}`} />
                  <CardHeader className="text-center pb-4">
                    <div className={`w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-r ${profile.color} ${profile.hoverColor} flex items-center justify-center transition-all group-hover:scale-110`}>
                      <Icon className="h-10 w-10 text-white" />
                    </div>
                    <CardTitle className="text-xl">{profile.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-center">
                    <CardDescription className="text-base">
                      {profile.description}
                    </CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-sm text-slate-500">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Heart className="h-4 w-4 text-pink-400 fill-pink-400" />
            <span>Cuidando do bem-estar emocional da comunidade</span>
          </div>
          <p>Sistema integrado de gestão clínica e atendimento psicológico</p>
        </div>
      </div>
    </div>
  );
}
