import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// Preencha com o UID e nome do supervisor padrão antes de rodar o script.
const SUPERVISOR_ID = 'COLOQUE_AQUI_UID_SUPERVISOR';
const SUPERVISOR_NAME = 'COLOQUE_AQUI_NOME_SUPERVISOR';

/**
 * Executa atualização em lote para todos os estagiários (profile/role = "intern")
 * definindo supervisorId/supervisorName. Use service account via GOOGLE_APPLICATION_CREDENTIALS.
 */
async function main() {
  if (SUPERVISOR_ID === 'COLOQUE_AQUI_UID_SUPERVISOR') {
    throw new Error('Defina SUPERVISOR_ID e SUPERVISOR_NAME antes de rodar.');
  }

  initializeApp({ credential: applicationDefault() });
  const db = getFirestore();

  const internsSnap = await db
    .collection('users')
    .where('profile', '==', 'intern')
    .get();

  const byRoleSnap = await db
    .collection('users')
    .where('role', '==', 'intern')
    .get();

  const already: Set<string> = new Set(internsSnap.docs.map((d) => d.id));
  const allDocs = [...internsSnap.docs, ...byRoleSnap.docs.filter((d) => !already.has(d.id))];

  console.log(`Encontrados ${allDocs.length} estagiários para atualizar`);

  for (const docSnap of allDocs) {
    await docSnap.ref.update({
      supervisorId: SUPERVISOR_ID,
      supervisorName: SUPERVISOR_NAME,
      supervisor: SUPERVISOR_NAME,
      updatedAt: new Date(),
    });
    console.log('Atualizado:', docSnap.id);
  }

  console.log('Concluído.');
}

main().catch((err) => {
  console.error('Erro na execução:', err);
  process.exit(1);
});
