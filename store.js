// Sign-in and saving. Everything that talks to Firebase is in this file.
import { firebaseConfig } from './firebase-config.js';
const V = '13.5.1', cdn = n => import(`https://www.gstatic.com/firebasejs/${V}/firebase-${n}.js`);

export const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
let auth, db, A, F;

// Calls back with the signed-in user, or null when signed out.
export async function init(onUser) {
  const [{ initializeApp }, a, f] = await Promise.all([cdn('app'), cdn('auth'), cdn('firestore')]);
  A = a; F = f;
  const app = initializeApp(firebaseConfig);
  auth = A.getAuth(app);
  // Keeps a copy on the device, so the binder opens and saves without a connection and syncs later.
  db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  A.onAuthStateChanged(auth, onUser);
}
export const signIn = () => A.signInWithPopup(auth, new A.GoogleAuthProvider());
export async function signOut() {
  await F.waitForPendingWrites(db);
  await A.signOut(auth);
  try { await F.terminate(db); await F.clearIndexedDbPersistence(db); } catch {}
}
// One document per set, plus goals, prefs and custom: users/<your id>/binder/<document>
export function binder(uid) {
  const col = F.collection(db, 'users', uid, 'binder');
  return {
    save: (id, data) => F.setDoc(F.doc(col, id), data, { merge: true }),
    // Erases every document in this person's binder. Finishes once the server has done it.
    wipe: async () => Promise.all((await F.getDocsFromServer(col)).docs.map(d => F.deleteDoc(d.ref))),
    listen: (next, fail) => F.onSnapshot(col, { includeMetadataChanges: true }, next, fail)
  };
}
