# Clínica da Católica - Sistema de Gestão

Sistema web completo para gestão de clínica-escola de psicologia, desenvolvido com React, TypeScript, Tailwind CSS e Firebase.

## Funcionalidades

### Perfil Cliente (Paciente)
- Dashboard personalizado com próximas consultas
- Agendamento de sessões com visualização de horários
- Histórico completo de consultas
- Atividades e exercícios recomendados
- Perfil editável com preferências
- Sistema de notificações

### Perfil Estagiário (Psicólogo em Formação)
- Dashboard com métricas de atendimento
- Gerenciamento de clientes/pacientes
- Formulários psicológicos (Intake, Progresso, Avaliação, Alta)
- Acompanhamento de supervisões
- Perfil profissional editável

### Perfil Supervisor (Orientador)
- Dashboard com estatísticas da clínica
- Acompanhamento de estagiários
- Revisão e aprovação de formulários
- Gerenciamento de supervisões
- Visualização de todos os clientes

## Tecnologias

- **Frontend:** React 18, TypeScript, Vite
- **Estilização:** Tailwind CSS 3, Radix UI
- **Backend:** Firebase (Authentication + Firestore)
- **Ícones:** Lucide React
- **Notificações:** Sonner

## Pré-requisitos

- Node.js 18+ (https://nodejs.org)
- Conta Firebase (https://firebase.google.com)
- VS Code (recomendado)

## Instalação

### 1. Extrair o projeto

Extraia o arquivo ZIP em uma pasta de sua preferência.

### 2. Instalar dependências

```bash
cd clinica_psicologia_firebase
npm install
```

### 3. Configurar Firebase

1. Acesse https://console.firebase.google.com
2. Crie um novo projeto chamado "clinica-catolica"
3. Ative **Authentication** > **Email/Senha** e **Anônimo**
4. Crie **Firestore Database** em modo de teste
5. Vá em **Configurações do Projeto** > **Aplicativos** > **Web**
6. Copie as credenciais

### 4. Atualizar credenciais

Abra `src/config/firebase.ts` e substitua as credenciais:

```typescript
const firebaseConfig = {
  apiKey: "SUA_API_KEY",
  authDomain: "SEU_AUTH_DOMAIN",
  projectId: "SEU_PROJECT_ID",
  storageBucket: "SEU_STORAGE_BUCKET",
  messagingSenderId: "SEU_MESSAGING_SENDER_ID",
  appId: "SEU_APP_ID"
};
```

### 5. Executar o projeto

```bash
npm run dev
```

O projeto estará disponível em http://localhost:3000

## Estrutura do Projeto

```
src/
├── components/
│   ├── client/          # Telas do Cliente
│   ├── intern/          # Telas do Estagiário
│   ├── supervisor/      # Telas do Supervisor
│   └── ui/              # Componentes Radix UI
├── config/
│   └── firebase.ts      # Configuração Firebase
├── context/
│   └── AuthContext.tsx  # Contexto de autenticação
├── App.tsx              # Componente principal
└── main.tsx             # Entrada da aplicação
```

## Comandos Disponíveis

| Comando | Descrição |
|---------|-----------|
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera build de produção |
| `npm run preview` | Visualiza o build de produção |

## Regras do Firestore

Configure as seguintes regras no Firebase Console > Firestore > Regras:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

## Suporte

Para dúvidas ou problemas, consulte a documentação do Firebase ou entre em contato com o desenvolvedor.

## Licença

Este projeto foi desenvolvido para fins educacionais.
