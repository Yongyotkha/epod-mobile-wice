/**
 * โครง config Firebase สำหรับ ePOD Web
 * ใส่ค่าจริงใน src/environments/environment*.ts
 * จาก Firebase Console → Project settings → Your apps (Web)
 */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  /** Web Push certificates (VAPID key) */
  vapidKey: string;
}

export function isFirebaseConfigured(cfg: FirebaseWebConfig | undefined | null): boolean {
  if (!cfg) {
    return false;
  }
  return !!(
    cfg.apiKey &&
    cfg.projectId &&
    cfg.messagingSenderId &&
    cfg.appId
  );
}
