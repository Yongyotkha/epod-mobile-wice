import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Platform } from '@ionic/angular';
import { environment } from '../../environments/environment';
import {
  FirebaseWebConfig,
  isFirebaseConfigured,
} from '../firebase/firebase.config';
import { UtilService } from '../util.service';

/**
 * ไฟล์เบส Firebase Cloud Messaging (FCM) สำหรับเว็บ
 *
 * ขั้นตอนก่อนใช้:
 * 1. npm install firebase@8.10.1
 * 2. ใส่ค่า firebase + vapidKey ใน environment*.ts
 * 3. คัดลอกค่า config ชุดเดียวกันลง src/firebase-messaging-sw.js
 * 4. เรียก init() หลัง login (เช่นจาก home / app.component)
 * 5. ส่ง token ไปเก็บที่ backend ด้วย registerTokenOnServer()
 */
@Injectable({
  providedIn: 'root',
})
export class FirebaseMessagingService {
  private firebaseApp: any = null;
  private messaging: any = null;
  private initialized = false;

  /** FCM device token ล่าสุด */
  token: string | null = null;

  constructor(
    private platform: Platform,
    private http: HttpClient,
    private utilservice: UtilService
  ) {}

  /** มี config พร้อมใช้งานหรือยัง */
  isConfigured(): boolean {
    return isFirebaseConfigured(environment.firebase as FirebaseWebConfig);
  }

  /**
   * เริ่มต้น Firebase + ขอสิทธิ์แจ้งเตือน + ได้ FCM token
   * คืนค่า token หรือ null ถ้ายังไม่พร้อม / ผู้ใช้ปฏิเสธ
   */
  async init(): Promise<string | null> {
    if (this.initialized && this.token) {
      return this.token;
    }

    if (!this.isConfigured()) {
      console.warn('[Firebase] config ยังว่าง — ใส่ค่าใน environment ก่อน');
      return null;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      console.warn('[Firebase] เบราว์เซอร์นี้ไม่รองรับ Notification');
      return null;
    }

    // บน native ใช้ plugin แยก (Capacitor Push / Cordova FCM) — ไฟล์นี้โฟกัสเว็บ
    if (this.platform.is('hybrid') || this.platform.is('cordova') || this.platform.is('capacitor')) {
      console.info('[Firebase] native shell — ใช้ push plugin ของแอปแทน Web FCM');
      return null;
    }

    try {
      // firebase v8 (เข้ากับ Angular 8 ได้ดี) — โหลดแบบ dynamic เพื่อไม่พัง build ถ้ายังไม่ใช้
      const firebaseAppMod: any = await import('firebase/app');
      await import('firebase/messaging');
      const firebase: any = firebaseAppMod.default || firebaseAppMod;

      const cfg = environment.firebase as FirebaseWebConfig;
      if (!firebase.apps.length) {
        this.firebaseApp = firebase.initializeApp({
          apiKey: cfg.apiKey,
          authDomain: cfg.authDomain,
          projectId: cfg.projectId,
          storageBucket: cfg.storageBucket,
          messagingSenderId: cfg.messagingSenderId,
          appId: cfg.appId,
        });
      } else {
        this.firebaseApp = firebase.app();
      }

      if (!firebase.messaging.isSupported()) {
        console.warn('[Firebase] Messaging ไม่รองรับบนเบราว์เซอร์นี้');
        return null;
      }

      this.messaging = firebase.messaging();

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        console.warn('[Firebase] ผู้ใช้ยังไม่อนุญาตแจ้งเตือน:', permission);
        return null;
      }

      const tokenOptions: any = {};
      if (cfg.vapidKey) {
        tokenOptions.vapidKey = cfg.vapidKey;
      }

      this.token = await this.messaging.getToken(tokenOptions);
      this.initialized = true;
      console.log('[Firebase] FCM token:', this.token);

      this.listenForeground();
      this.listenTokenRefresh();

      return this.token;
    } catch (err) {
      console.error('[Firebase] init failed', err);
      return null;
    }
  }

  /** รับข้อความตอนเปิดแอปอยู่ (foreground) */
  private listenForeground(): void {
    if (!this.messaging) {
      return;
    }
    this.messaging.onMessage((payload: any) => {
      console.log('[Firebase] foreground message', payload);
      const title =
        (payload.notification && payload.notification.title) ||
        (payload.data && payload.data.title) ||
        'ePOD';
      const body =
        (payload.notification && payload.notification.body) ||
        (payload.data && payload.data.body) ||
        '';
      // แสดง notification เองตอนแอปเปิดอยู่
      if (Notification.permission === 'granted' && body) {
        // tslint:disable-next-line:no-unused-expression
        new Notification(title, {
          body,
          icon: 'assets/icon/favicon.png',
          data: payload.data || {},
        });
      }
    });
  }

  private listenTokenRefresh(): void {
    if (!this.messaging) {
      return;
    }
    this.messaging.onTokenRefresh(async () => {
      try {
        const cfg = environment.firebase as FirebaseWebConfig;
        const opts: any = cfg.vapidKey ? { vapidKey: cfg.vapidKey } : {};
        this.token = await this.messaging.getToken(opts);
        console.log('[Firebase] token refreshed', this.token);
        // TODO: ส่ง token ใหม่ไป backend
      } catch (err) {
        console.error('[Firebase] token refresh failed', err);
      }
    });
  }

  /**
   * ส่ง FCM token ไปเก็บที่เซิร์ฟเวอร์ (ปรับ path ให้ตรง API จริง)
   * ตอนนี้เป็น stub — รอ endpoint จากฝั่ง backend
   */
  async registerTokenOnServer(token?: string): Promise<boolean> {
    const fcmToken = token || this.token;
    if (!fcmToken) {
      return false;
    }

    let userLogin: any = null;
    try {
      userLogin = JSON.parse(localStorage.getItem('userLogin') || 'null');
    } catch (e) {
      userLogin = null;
    }
    if (!userLogin || !userLogin.access_token) {
      console.warn('[Firebase] ยังไม่มี access_token — ข้าม register token');
      return false;
    }

    // TODO: เปลี่ยนเป็น endpoint จริงที่ backend เตรียมไว้ เช่น
    // POST api/DriverJob/RegisterFcmToken { token, platform: 'web' }
    const endpoint = `${this.utilservice.baseURL}api/DriverJob/RegisterFcmToken`;
    try {
      await this.http
        .post(
          endpoint,
          { token: fcmToken, platform: 'web' },
          {
            headers: new HttpHeaders({
              'Content-Type': 'application/json',
              Authorization: `Bearer ${userLogin.access_token}`,
            }),
          }
        )
        .toPromise();
      return true;
    } catch (err) {
      // ยังไม่มี API ก็ไม่ให้พังแอป
      console.warn('[Firebase] registerTokenOnServer ยังไม่พร้อมหรือล้มเหลว', err);
      return false;
    }
  }

  /** ยกเลิก token บนเครื่อง (เช่นตอน logout) */
  async deleteToken(): Promise<void> {
    if (!this.messaging) {
      return;
    }
    try {
      await this.messaging.deleteToken();
      this.token = null;
      this.initialized = false;
    } catch (err) {
      console.error('[Firebase] deleteToken failed', err);
    }
  }

  /**
   * ยิงแจ้งเตือนในเครื่องทันที (ไม่ผ่านเซิร์ฟเวอร์)
   * ต้องอยู่บน HTTPS หรือ localhost — HTTP LAN มักโดนบล็อก
   */
  async showLocalTestNotification(
    title = 'Wice ePOD',
    body = 'ทดสอบแจ้งเตือนสำเร็จ'
  ): Promise<{ ok: boolean; reason?: string }> {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      return { ok: false, reason: 'เบราว์เซอร์ไม่รองรับ Notification' };
    }

    // insecure origin (http://192.168.x.x) มักใช้ Notification ไม่ได้
    const win: any = window;
    const host = (win.location && win.location.hostname) || '';
    const insecure =
      win.isSecureContext === false &&
      host !== 'localhost' &&
      host !== '127.0.0.1';
    if (insecure) {
      return {
        ok: false,
        reason: 'ต้องเปิดผ่าน HTTPS ถึงยิงโนติได้ (HTTP ในวง LAN ใช้ไม่ได้)',
      };
    }

    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return { ok: false, reason: 'ผู้ใช้ยังไม่อนุญาตแจ้งเตือน' };
    }

    try {
      // tslint:disable-next-line:no-unused-expression
      new Notification(title, {
        body,
        icon: 'assets/icons/icon-192.webp',
        badge: 'assets/icons/icon-96.webp',
        tag: 'epod-test',
      });
      return { ok: true };
    } catch (err) {
      console.error('[Firebase] local notification failed', err);
      return { ok: false, reason: 'สร้าง Notification ไม่สำเร็จ' };
    }
  }
}
