import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError } from './firebase';
import { AccountSession, OperationType, UserRole } from '../types/menue';

const SESSION_STORAGE_KEY = 'menue_active_session_v1';

export function normalizeNamePart(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function buildAccountId(firstName: string, lastName: string): string {
  const clean = `${firstName}_${lastName}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  return clean || 'visitante';
}

export async function hashPin(
  firstName: string,
  lastName: string,
  pin: string
): Promise<string> {
  const normalizedKey = `${buildAccountId(firstName, lastName)}:${pin.trim()}:menue_salt_2026`;
  const data = new TextEncoder().encode(normalizedKey);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateLoginInputs(
  firstName: string,
  lastName: string,
  pin: string
): string | null {
  const fn = normalizeNamePart(firstName);
  const ln = normalizeNamePart(lastName);
  if (fn.length < 2 || fn.length > 40) {
    return 'Informe seu primeiro nome (entre 2 e 40 caracteres).';
  }
  if (ln.length < 2 || ln.length > 40) {
    return 'Informe seu último nome (entre 2 e 40 caracteres).';
  }
  if (!/^\d{4}$/.test(pin.trim())) {
    return 'A senha deve conter exatamente 4 dígitos numéricos.';
  }
  return null;
}

export function loadStoredSession(): AccountSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AccountSession;
    if (!parsed.accountId || !parsed.firstName || !parsed.lastName || !parsed.role) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AccountSession | null): void {
  if (!session) {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
}

export async function registerOrEnterPrototype(params: {
  firstName: string;
  lastName: string;
  pin: string;
  role: UserRole;
  mode: 'cadastro' | 'entrar';
}): Promise<{ session?: AccountSession; error?: string }> {
  const validationError = validateLoginInputs(params.firstName, params.lastName, params.pin);
  if (validationError) {
    return { error: validationError };
  }

  const firstName = normalizeNamePart(params.firstName);
  const lastName = normalizeNamePart(params.lastName);
  const accountId = buildAccountId(firstName, lastName);
  const pinHash = await hashPin(firstName, lastName, params.pin);
  const accountRef = doc(db, 'accounts', accountId);

  let existingSnap;
  try {
    existingSnap = await getDoc(accountRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `accounts/${accountId}`);
  }

  if (params.mode === 'entrar') {
    if (!existingSnap.exists()) {
      return {
        error:
          'Conta não encontrada. Alterne para "Criar Acesso" para cadastrar gratuitamente em segundos.',
      };
    }
    const data = existingSnap.data();
    if (data.pinHash !== pinHash) {
      return { error: 'Senha de 4 dígitos incorreta para este nome.' };
    }
    try {
      await updateDoc(accountRef, {
        role: data.role as UserRole,
        lastLoginAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `accounts/${accountId}`);
    }
    const session: AccountSession = {
      accountId,
      firstName: String(data.firstName),
      lastName: String(data.lastName),
      fullName: `${String(data.firstName)} ${String(data.lastName)}`,
      role: data.role as UserRole,
      loggedInAt: Date.now(),
    };
    saveStoredSession(session);
    return { session };
  }

  // mode === 'cadastro'
  if (existingSnap.exists()) {
    const data = existingSnap.data();
    if (data.pinHash !== pinHash) {
      return {
        error:
          'Este nome já possui cadastro com outra senha de 4 dígitos. Use sua senha cadastrada ou informe outro nome/sobrenome.',
      };
    }
    // Same person returning via cadastro tab: allow seamless role switch for prototype testing!
    try {
      await updateDoc(accountRef, {
        role: params.role,
        lastLoginAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `accounts/${accountId}`);
    }
    const session: AccountSession = {
      accountId,
      firstName: String(data.firstName),
      lastName: String(data.lastName),
      fullName: `${String(data.firstName)} ${String(data.lastName)}`,
      role: params.role,
      loggedInAt: Date.now(),
    };
    saveStoredSession(session);
    return { session };
  }

  try {
    await setDoc(accountRef, {
      firstName,
      lastName,
      role: params.role,
      pinHash,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `accounts/${accountId}`);
  }

  const session: AccountSession = {
    accountId,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`,
    role: params.role,
    loggedInAt: Date.now(),
  };
  saveStoredSession(session);
  return { session };
}
