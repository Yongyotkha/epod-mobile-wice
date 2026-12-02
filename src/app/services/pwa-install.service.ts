import { Injectable } from '@angular/core';
import { AlertController, Platform } from '@ionic/angular';

const DISMISS_KEY = 'pwa-install-dismissed';

/**
 * ชวนผู้ใช้เพิ่มเว็บ ePOD เป็นไอคอนบนมือถือ
 * - Android Chrome + HTTPS: ใช้ beforeinstallprompt ได้
 * - HTTP / iOS / กรณีเบราว์เซอร์ไม่เด้งเอง: แสดงป๊อปอัปคำแนะนำของเราเอง
 */
@Injectable({
  providedIn: 'root',
})
export class PwaInstallService {
  private deferredPrompt: any = null;
  private promptShownThisSession = false;

  constructor(
    private platform: Platform,
    private alertCtrl: AlertController
  ) {}

  /** เรียกครั้งเดียวตอนเปิดแอป (เว็บเท่านั้น) */
  init(): void {
    if (this.isNativeApp()) {
      return;
    }
    if (typeof window === 'undefined') {
      return;
    }

    this.registerServiceWorker();

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.maybeShowNativeInstallPrompt();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      try {
        localStorage.setItem(DISMISS_KEY, 'installed');
      } catch (err) { /* ignore */ }
    });

    // ถ้าเบราว์เซอร์ไม่ยิง beforeinstallprompt (เช่น HTTP LAN / iPhone)
    // ให้โชว์คำแนะนำเองบนมือถือ
    this.platform.ready().then(() => {
      setTimeout(() => this.maybeShowManualGuide(), 1500);
    });
  }

  private isNativeApp(): boolean {
    return (
      this.platform.is('hybrid') ||
      this.platform.is('cordova') ||
      this.platform.is('capacitor')
    );
  }

  private isStandalone(): boolean {
    const nav: any = window.navigator;
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
    if (nav && nav.standalone === true) {
      return true;
    }
    return false;
  }

  private isMobile(): boolean {
    const ua = (window.navigator.userAgent || '').toLowerCase();
    if (/iphone|ipad|ipod|android|mobile/.test(ua)) {
      return true;
    }
    return this.platform.is('mobile') || this.platform.is('mobileweb') ||
      this.platform.is('android') || this.platform.is('ios');
  }

  private isIos(): boolean {
    const ua = window.navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) ||
      (this.platform.is('ios') && !this.isNativeApp());
  }

  private wasDismissed(): boolean {
    try {
      return !!localStorage.getItem(DISMISS_KEY);
    } catch (err) {
      return false;
    }
  }

  private registerServiceWorker(): void {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    const host = window.location.hostname;
    // ตอน ng serve ไม่ลงทะเบียน SW — กันดัก API/ร้อนโหลดพัง + ใช้ proxy ได้ปกติ
    if (host === 'localhost' || host === '127.0.0.1') {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
      return;
    }
    navigator.serviceWorker
      .register('firebase-messaging-sw.js')
      .then((reg) => console.log('[PWA] SW registered', reg.scope))
      .catch((err) => console.warn('[PWA] SW register failed', err));
  }

  private async maybeShowNativeInstallPrompt(): Promise<void> {
    if (this.promptShownThisSession || this.isStandalone() || this.wasDismissed()) {
      return;
    }
    if (!this.deferredPrompt) {
      return;
    }
    this.promptShownThisSession = true;

    const alert = await this.alertCtrl.create({
      cssClass: 'my-custom-class',
      header: 'เพิ่มไอคอนบนมือถือ',
      message:
        'ต้องการติดตั้ง Wice ePOD เป็นแอปบนหน้าจอโฮมไหม? กดครั้งเดียวแล้วใช้งานได้เร็วขึ้น',
      backdropDismiss: false,
      buttons: [
        {
          text: 'ไว้ทีหลัง',
          role: 'cancel',
          handler: () => this.dismissForNow(),
        },
        {
          text: 'ติดตั้ง',
          handler: () => {
            this.triggerNativeInstall();
          },
        },
      ],
    });
    await alert.present();
  }

  private async triggerNativeInstall(): Promise<void> {
    if (!this.deferredPrompt) {
      return;
    }
    const promptEvent = this.deferredPrompt;
    this.deferredPrompt = null;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      console.log('[PWA] install choice', choice);
      if (choice && choice.outcome === 'accepted') {
        try {
          localStorage.setItem(DISMISS_KEY, 'installed');
        } catch (err) { /* ignore */ }
      } else {
        this.dismissForNow();
      }
    } catch (err) {
      console.warn('[PWA] install prompt failed', err);
    }
  }

  /** คำแนะนำเมื่อไม่มี beforeinstallprompt (HTTP / iOS / ฯลฯ) */
  private async maybeShowManualGuide(): Promise<void> {
    if (this.promptShownThisSession || this.isStandalone() || this.wasDismissed()) {
      return;
    }
    // ถ้ามี native prompt แล้ว ให้ใช้ทางนั้น
    if (this.deferredPrompt) {
      return;
    }
    if (!this.isMobile()) {
      return;
    }
    this.promptShownThisSession = true;

    const message = this.isIos()
      ? 'บน iPhone: กดปุ่ม Share (□↑) ที่แถบ Safari แล้วเลือก “เพิ่มไปยังหน้าโฮม” เพื่อเปิด ePOD แบบแอป'
      : 'บน Android: กดเมนู ⋮ มุมขวาบนของ Chrome แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอหลัก”';

    const alert = await this.alertCtrl.create({
      cssClass: 'my-custom-class',
      header: 'เพิ่มไอคอนบนหน้าจอโฮม',
      message,
      backdropDismiss: false,
      buttons: [
        {
          text: 'ไม่ต้องเตือนอีก',
          role: 'cancel',
          handler: () => this.dismissForNow(),
        },
        {
          text: 'เข้าใจแล้ว',
          handler: () => this.dismissForNow(),
        },
      ],
    });
    await alert.present();
  }

  private dismissForNow(): void {
    try {
      localStorage.setItem(DISMISS_KEY, 'later');
    } catch (err) { /* ignore */ }
  }
}
