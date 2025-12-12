import { 
  createUserWithEmailAndPassword as fbCreateUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User
} from 'firebase/auth';
import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Query,
  QueryConstraint,
  orderBy,
  Timestamp
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

/**
 * Gera uma senha padrão aleatória
 */
export function generateDefaultPassword(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%';
  let password = '';
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

/**
 * Cria um novo usuário cliente com credenciais automáticas
 */
export async function createClientUser(
  email: string,
  name: string,
  internId: string
): Promise<{ uid: string; password: string }> {
  try {
    const password = generateDefaultPassword();

    // Criar usuário no Firebase Auth
    const userCredential = await fbCreateUserWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;

    // Atualizar perfil do usuário
    await updateProfile(userCredential.user, {
      displayName: name
    });

    // Criar documento do usuário no Firestore
    await setDoc(doc(db, 'users', uid), {
      name,
      email,
      profile: 'client',
      internId,
      createdAt: serverTimestamp()
    });

    // Criar documento do cliente
    await setDoc(doc(db, 'clients', uid), {
      name,
      email,
      internId,
      createdAt: serverTimestamp()
    });

    return { uid, password };
  } catch (error) {
    console.error('Error creating client user:', error);
    throw error;
  }
}

/**
 * Busca clientes globalmente por nome, email ou CPF
 */
export async function searchClientsGlobally(searchTerm: string): Promise<any[]> {
  try {
    if (!searchTerm.trim()) return [];

    const clientsSnapshot = await getDocs(collection(db, 'clients'));
    const results = clientsSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(client => {
        const searchLower = searchTerm.toLowerCase();
        return (
          client.name?.toLowerCase().includes(searchLower) ||
          client.email?.toLowerCase().includes(searchLower) ||
          client.cpf?.includes(searchTerm)
        );
      });

    return results;
  } catch (error) {
    console.error('Error searching clients:', error);
    throw error;
  }
}

/**
 * Busca estagiários globalmente por nome ou email
 */
export async function searchInternsGlobally(searchTerm: string): Promise<any[]> {
  try {
    if (!searchTerm.trim()) return [];

    const usersSnapshot = await getDocs(
      query(collection(db, 'users'), where('profile', '==', 'intern'))
    );

    const results = usersSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .filter(intern => {
        const searchLower = searchTerm.toLowerCase();
        return (
          intern.name?.toLowerCase().includes(searchLower) ||
          intern.email?.toLowerCase().includes(searchLower)
        );
      });

    return results;
  } catch (error) {
    console.error('Error searching interns:', error);
    throw error;
  }
}

/**
 * Vincula um cliente existente a um estagiário
 */
export async function linkClientToIntern(clientId: string, internId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'clients', clientId), {
      internId,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error linking client to intern:', error);
    throw error;
  }
}

/**
 * Desvincula um cliente de um estagiário
 */
export async function unlinkClientFromIntern(clientId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'clients', clientId), {
      internId: null,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error unlinking client from intern:', error);
    throw error;
  }
}

/**
 * Registra horas de trabalho do estagiário
 */
export async function logInternHours(
  internId: string,
  hours: number,
  date: string,
  notes?: string,
  startTime?: string,
  endTime?: string
): Promise<void> {
  const payload = {
    internId,
    hours,
    date,
    notes: notes || '',
    startTime: startTime || null,
    endTime: endTime || null,
    computedHours: hours,
    createdAt: serverTimestamp()
  };

  // Grava na coleção raiz (regra existente permite internId == auth.uid)
  await addDoc(collection(db, 'internHours'), payload);
}

/**
 * Obtém o total de horas cumpridas por um estagiário
 */
export async function getInternTotalHours(internId: string): Promise<number> {
  try {
    const hoursSnapshot = await getDocs(
      query(collection(db, 'internHours'), where('internId', '==', internId))
    );

    let total = 0;
    hoursSnapshot.forEach(doc => {
      total += doc.data().hours || 0;
    });

    return total;
  } catch (error) {
    console.error('Error getting total hours:', error);
    return 0;
  }
}

/**
 * Cria uma nova supervisão
 */
export async function createSupervision(
  supervisorId: string,
  internIds: string[],
  date: string,
  time: string,
  location: 'presencial' | 'online',
  notes?: string
): Promise<string> {
  try {
    // Buscar nomes dos estagiários
    const internNames: string[] = [];
    for (const internId of internIds) {
      const internDoc = await getDoc(doc(db, 'users', internId));
      if (internDoc.exists()) {
        internNames.push(internDoc.data().name);
      }
    }

    const docRef = await addDoc(collection(db, 'supervisions'), {
      supervisorId,
      internIds,
      internNames,
      date,
      time,
      location,
      notes: notes || '',
      status: 'agendada',
      createdAt: serverTimestamp()
    });

    return docRef.id;
  } catch (error) {
    console.error('Error creating supervision:', error);
    throw error;
  }
}

/**
 * Obtém slots de horários disponíveis para um estagiário em uma data
 */
export async function getAvailableSlots(internId: string, date: string): Promise<string[]> {
  try {
    // Horários padrão disponíveis
    const allSlots = [
      '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
      '11:00', '11:30', '13:00', '13:30', '14:00', '14:30',
      '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'
    ];

    // Buscar agendamentos já existentes
    const appointmentsSnapshot = await getDocs(
      query(
        collection(db, 'appointments'),
        where('internId', '==', internId),
        where('date', '==', date),
        where('status', '!=', 'cancelada')
      )
    );

    const bookedSlots = appointmentsSnapshot.docs.map(doc => doc.data().time);

    // Retornar apenas slots disponíveis
    return allSlots.filter(slot => !bookedSlots.includes(slot));
  } catch (error) {
    console.error('Error getting available slots:', error);
    return [];
  }
}

/**
 * Deleta um formulário
 */
export async function deleteForm(formId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'forms', formId));
  } catch (error) {
    console.error('Error deleting form:', error);
    throw error;
  }
}

/**
 * Obtém a próxima supervisão agendada para um estagiário
 */
export async function getNextSupervision(internId: string): Promise<any | null> {
  try {
    const today = new Date().toISOString().split('T')[0];

    const supervisionsSnapshot = await getDocs(
      query(
        collection(db, 'supervisions'),
        where('internIds', 'array-contains', internId),
        where('status', '!=', 'cancelada'),
        orderBy('date', 'asc')
      )
    );

    const nextSupervision = supervisionsSnapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .find(sup => sup.date >= today);

    return nextSupervision || null;
  } catch (error) {
    console.error('Error getting next supervision:', error);
    return null;
  }
}

/**
 * Obtém clientes de um estagiário
 */
export async function getInternClients(internId: string): Promise<any[]> {
  try {
    const clientsSnapshot = await getDocs(
      query(collection(db, 'clients'), where('internId', '==', internId))
    );

    return clientsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  } catch (error) {
    console.error('Error getting intern clients:', error);
    return [];
  }
}

/**
 * Obtém estagiários supervisionados por um supervisor
 */
export async function getSupervisedInterns(supervisorId: string): Promise<any[]> {
  try {
    const supervisionsSnapshot = await getDocs(
      query(collection(db, 'supervisions'), where('supervisorId', '==', supervisorId))
    );

    const internIds = new Set<string>();
    supervisionsSnapshot.forEach(doc => {
      const internIdsList = doc.data().internIds || [];
      internIdsList.forEach((id: string) => internIds.add(id));
    });

    if (internIds.size === 0) return [];

    const interns: any[] = [];
    for (const internId of internIds) {
      const internDoc = await getDoc(doc(db, 'users', internId));
      if (internDoc.exists()) {
        interns.push({ id: internId, ...internDoc.data() });
      }
    }

    return interns;
  } catch (error) {
    console.error('Error getting supervised interns:', error);
    return [];
  }
}

/**
 * Obtém informações de um cliente específico
 */
export async function getClientInfo(clientId: string): Promise<any | null> {
  try {
    const clientDoc = await getDoc(doc(db, 'clients', clientId));
    if (clientDoc.exists()) {
      return { id: clientDoc.id, ...clientDoc.data() };
    }
    return null;
  } catch (error) {
    console.error('Error getting client info:', error);
    return null;
  }
}

/**
 * Obtém informações de um estagiário específico
 */
export async function getInternInfo(internId: string): Promise<any | null> {
  try {
    const internDoc = await getDoc(doc(db, 'users', internId));
    if (internDoc.exists()) {
      return { id: internDoc.id, ...internDoc.data() };
    }
    return null;
  } catch (error) {
    console.error('Error getting intern info:', error);
    return null;
  }
}

/**
 * Atualiza informações de um cliente
 */
export async function updateClientInfo(clientId: string, data: any): Promise<void> {
  try {
    await updateDoc(doc(db, 'clients', clientId), {
      ...data,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating client info:', error);
    throw error;
  }
}

/**
 * Atualiza informações de um estagiário
 */
export async function updateInternInfo(internId: string, data: any): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', internId), {
      ...data,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.error('Error updating intern info:', error);
    throw error;
  }
}
