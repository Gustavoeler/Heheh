import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  MarketRule,
  RoomFormat,
  ScheduleMode,
  TeamSizeMode,
} from '../types/game';

export const ADMIN_EMAIL = 'guhzin75@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Verifique sua conexão com o Firebase.');
    }
  }
}

export function isVerifiedAdminUser(user: User | null): boolean {
  if (!user) return false;
  return (
    user.email?.trim().toLowerCase() === ADMIN_EMAIL &&
    user.emailVerified === true
  );
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeString(value: string, maxLength: number, fallback: string): string {
  const trimmed = value.trim().slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function normalizeHttpsUrl(rawUrl: string): { valid: boolean; value: string; error?: string } {
  const trimmed = rawUrl.trim().slice(0, 240);
  if (!trimmed) return { valid: true, value: '' };
  if (!trimmed.startsWith('https://')) {
    return {
      valid: false,
      value: trimmed,
      error: 'O link do grupo WhatsApp deve começar com https:// (ex: https://chat.whatsapp.com/...).',
    };
  }
  return { valid: true, value: trimmed };
}

export interface RemoteAppConfig {
  prizeValueText: string;
  prizeHeadline: string;
  whatsappGroupUrl: string;
  whatsappLabel: string;
  libertadoresBonusBaseM: number;
  libertadoresBonusStepXM: number;
  updatedByUid?: string;
  updatedAt?: Timestamp;
}

export interface RemoteRoomDoc {
  roomId: string;
  inviteCode: string;
  name: string;
  hostUid: string;
  hostName: string;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  format: RoomFormat;
  scheduleMode: ScheduleMode;
  matchDurationMinutes: 3 | 5 | 10;
  marketRule: MarketRule;
  maxPlayers: number;
  startingBudgetM?: number;
  teamSize?: TeamSizeMode;
  memberCount: number;
  memberUids: string[];
  status: 'LOBBY' | 'AUCTION' | 'IN_PROGRESS' | 'FINISHED';
  isPublic: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RemoteRoomMemberDoc {
  uid: string;
  displayName: string;
  userCode: string;
  clubFullName: string;
  clubShortName: string;
  clubSigla: string;
  primaryColor: string;
  readyForAuction: boolean;
  joinedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export async function syncUserProfileDocs(
  user: User,
  displayName: string,
  userCode: string,
  favoriteClubName = ''
): Promise<void> {
  const safeName = sanitizeString(displayName, 40, 'Técnico Copa');
  const safeCode = sanitizeString(userCode, 20, `CM-${user.uid.slice(0, 6).toUpperCase()}`);
  const safeClub = favoriteClubName.trim().slice(0, 40);
  const safeEmail = sanitizeString(user.email || 'usuario@google.com', 120, 'usuario@google.com');

  const publicPath = `users/${user.uid}/public/profile`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'public', 'profile'), {
      uid: user.uid,
      displayName: safeName,
      userCode: safeCode,
      favoriteClubName: safeClub,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  const privatePath = `users/${user.uid}/private/info`;
  try {
    const privRef = doc(db, 'users', user.uid, 'private', 'info');
    const existing = await getDoc(privRef);
    if (!existing.exists()) {
      await setDoc(privRef, {
        uid: user.uid,
        email: safeEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (existing.data()?.email !== safeEmail) {
      await updateDoc(privRef, {
        email: safeEmail,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export function subscribeAppConfig(
  onData: (config: RemoteAppConfig | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'appConfig/global';
  const ref = doc(db, 'appConfig', 'global');
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(snapshot.data() as RemoteAppConfig);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function saveAppConfig(
  user: User,
  payload: Omit<RemoteAppConfig, 'updatedByUid' | 'updatedAt'>
): Promise<void> {
  if (!isVerifiedAdminUser(user)) {
    throw new Error('Apenas a conta de administrador autorizada pode editar o prêmio e o grupo.');
  }
  const urlCheck = normalizeHttpsUrl(payload.whatsappGroupUrl);
  if (!urlCheck.valid) {
    throw new Error(urlCheck.error || 'Link do WhatsApp inválido.');
  }

  const path = 'appConfig/global';
  try {
    await setDoc(doc(db, 'appConfig', 'global'), {
      prizeValueText: sanitizeString(payload.prizeValueText, 40, 'R$ 1.000,00'),
      prizeHeadline: sanitizeString(
        payload.prizeHeadline,
        100,
        'Participe de evento e concorra a prêmio'
      ),
      whatsappGroupUrl: urlCheck.value,
      whatsappLabel: sanitizeString(payload.whatsappLabel, 50, 'Entrar no Grupo do WhatsApp'),
      libertadoresBonusBaseM: Math.max(0, Math.min(500, Number(payload.libertadoresBonusBaseM) || 30)),
      libertadoresBonusStepXM: Math.max(0, Math.min(200, Number(payload.libertadoresBonusStepXM) || 15)),
      updatedByUid: user.uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function generateSixCharCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export interface CreateRemoteRoomParams {
  name: string;
  competition: 'BRASILEIRAO' | 'CHAMPIONS';
  format: RoomFormat;
  scheduleMode: ScheduleMode;
  matchDurationMinutes: 3 | 5 | 10;
  marketRule: MarketRule;
  maxPlayers: number;
  startingBudgetM?: number;
  teamSize?: TeamSizeMode;
  isPublic: boolean;
}

export async function createMultiplayerRoom(
  user: User,
  displayName: string,
  userCode: string,
  params: CreateRemoteRoomParams
): Promise<RemoteRoomDoc> {
  let inviteCode = generateSixCharCode();
  for (let attempt = 0; attempt < 4; attempt++) {
    const checkRef = doc(db, 'rooms', inviteCode);
    try {
      const snap = await getDoc(checkRef);
      if (!snap.exists()) break;
      inviteCode = generateSixCharCode();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `rooms/${inviteCode}`);
    }
  }

  const safeName = sanitizeString(params.name, 48, `Sala ${inviteCode}`);
  const safeHost = sanitizeString(displayName, 40, 'Técnico Anfitrião');
  const safeCode = sanitizeString(userCode, 20, `CM-${user.uid.slice(0, 6).toUpperCase()}`);
  const maxPlayers = Math.max(2, Math.min(12, Math.round(params.maxPlayers || 12)));
  const startingBudgetM = Math.max(100, Math.min(2000, Math.round(params.startingBudgetM ?? 500)));
  const teamSize: TeamSizeMode = params.teamSize === 5 ? 5 : 11;

  const roomPayload: RemoteRoomDoc = {
    roomId: inviteCode,
    inviteCode,
    name: safeName,
    hostUid: user.uid,
    hostName: safeHost,
    competition: params.competition,
    format: params.format,
    scheduleMode: params.scheduleMode,
    matchDurationMinutes: params.matchDurationMinutes,
    marketRule: params.marketRule,
    maxPlayers,
    startingBudgetM,
    teamSize,
    memberCount: 1,
    memberUids: [user.uid],
    status: 'LOBBY',
    isPublic: params.isPublic,
  };

  const roomRef = doc(db, 'rooms', inviteCode);
  const memberRef = doc(db, 'rooms', inviteCode, 'members', user.uid);
  const batch = writeBatch(db);
  batch.set(roomRef, {
    ...roomPayload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid: user.uid,
    displayName: safeHost,
    userCode: safeCode,
    clubFullName: 'A Definir',
    clubShortName: 'A DEFINIR',
    clubSigla: 'NEW',
    primaryColor: '#059669',
    readyForAuction: false,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${inviteCode}`);
  }

  return roomPayload;
}

export async function joinMultiplayerRoomByCode(
  user: User,
  displayName: string,
  userCode: string,
  rawInviteCode: string
): Promise<{ ok: true; room: RemoteRoomDoc } | { ok: false; error: string }> {
  const cleanCode = rawInviteCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{6}$/.test(cleanCode)) {
    return {
      ok: false,
      error: 'Informe um código de sala válido com 6 caracteres (letras e números).',
    };
  }

  const roomRef = doc(db, 'rooms', cleanCode);
  let roomSnap;
  try {
    roomSnap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `rooms/${cleanCode}`);
  }

  if (!roomSnap.exists()) {
    return {
      ok: false,
      error: `Nenhuma sala encontrada com o código ${cleanCode}.`,
    };
  }

  const roomData = roomSnap.data() as RemoteRoomDoc;
  if (roomData.memberUids.includes(user.uid)) {
    return { ok: true, room: roomData };
  }
  if (roomData.status === 'FINISHED') {
    return { ok: false, error: 'Esta sala já encerrou a temporada.' };
  }
  if (roomData.memberCount >= roomData.maxPlayers) {
    return { ok: false, error: 'Esta sala já está lotada.' };
  }

  const safeName = sanitizeString(displayName, 40, 'Técnico Convidado');
  const safeCode = sanitizeString(userCode, 20, `CM-${user.uid.slice(0, 6).toUpperCase()}`);
  const nextMemberUids = [...roomData.memberUids, user.uid];

  const memberRef = doc(db, 'rooms', cleanCode, 'members', user.uid);
  const batch = writeBatch(db);
  batch.update(roomRef, {
    memberUids: nextMemberUids,
    memberCount: nextMemberUids.length,
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid: user.uid,
    displayName: safeName,
    userCode: safeCode,
    clubFullName: 'A Definir',
    clubShortName: 'A DEFINIR',
    clubSigla: 'NEW',
    primaryColor: '#059669',
    readyForAuction: false,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${cleanCode}`);
  }

  return {
    ok: true,
    room: {
      ...roomData,
      memberUids: nextMemberUids,
      memberCount: nextMemberUids.length,
    },
  };
}

export async function updateRoomMemberClub(
  roomId: string,
  user: User,
  params: {
    displayName: string;
    clubFullName: string;
    clubShortName: string;
    clubSigla: string;
    primaryColor: string;
    readyForAuction: boolean;
  }
): Promise<void> {
  const path = `rooms/${roomId}/members/${user.uid}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'members', user.uid), {
      displayName: sanitizeString(params.displayName, 40, 'Técnico'),
      clubFullName: sanitizeString(params.clubFullName, 40, 'Clube Futebol'),
      clubShortName: sanitizeString(params.clubShortName, 18, 'CLUBE'),
      clubSigla: sanitizeString(params.clubSigla.toUpperCase(), 4, 'CLU'),
      primaryColor: sanitizeString(params.primaryColor, 12, '#059669'),
      readyForAuction: Boolean(params.readyForAuction),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRemoteRoomStatus(
  roomId: string,
  status: 'LOBBY' | 'AUCTION' | 'IN_PROGRESS' | 'FINISHED'
): Promise<void> {
  const path = `rooms/${roomId}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePublicRooms(
  onData: (rooms: RemoteRoomDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'rooms';
  const q = query(collection(db, path), where('isPublic', '==', true), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as RemoteRoomDoc)
        .filter((r) => r.status !== 'FINISHED');
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeMyRooms(
  uid: string,
  onData: (rooms: RemoteRoomDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'rooms';
  const q = query(
    collection(db, path),
    where('memberUids', 'array-contains', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as RemoteRoomDoc));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeRoomMembers(
  roomId: string,
  onData: (members: RemoteRoomMemberDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `rooms/${roomId}/members`;
  const q = query(collection(db, 'rooms', roomId, 'members'), limit(12));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as RemoteRoomMemberDoc));
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
