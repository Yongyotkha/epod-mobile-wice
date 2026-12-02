import { Injectable } from '@angular/core';
import { AlertController, Platform } from '@ionic/angular';

const DISMISS_KEY = 'pwa-install-dismissed';

/**
 * PWA install — ไม่บังคับเด้งตอนเปิดแอป
 * ผู้ใช้เลือกติดตั้งเองจากเมนูได้
 */
@Injectable({
  providedIn: 'root',
})
export class PwaInstallService {
  private deferredPrompt: any = null;

  constructor(
    private platform: Platform,
    private alertCtrl: AlertController
  ) {}

  /** เรียกครั้งเดียวตอนเปิดแอป (เว็บเท่านั้น) — เก็บ event เฉย ๆ ไม่เด้งบังคับ */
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
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      try {
        localStorage.setItem(DISMISS_KEY, 'installed');
      } catch (err) { /* ignore */ }
    });
  }

  /** มีทางติดตั้งเร็ว (Android Chrome) หรือยัง */
  canPromptInstall(): boolean {
    return !!this.deferredPrompt && !this.isStandalone();
  }

  /** แสดงว่าควรโชว์เมนูติดตั้งบนเว็บมือถือ */
  shouldOfferInstall(): boolean {
    if (this.isNativeApp() || this.isStandalone()) {
      return false;
    }
    try {
      if (localStorage.getItem(DISMISS_KEY) === 'installed') {
        return false;
      }
    } catch (err) { /* ignore */ }
    return this.isMobile();
  }

  /** ผู้ใช้กดจากเมนู — ติดตั้งหรือโชว์วิธี */
  async offerInstallFromMenu(): Promise<void> {
    if (this.deferredPrompt) {
      await this.triggerNativeInstall();
      return;
    }
    await this.showManualGuide(true);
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

  private registerServiceWorker(): void {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    const host = window.location.hostname;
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
      }
    } catch (err) {
      console.warn('[PWA] install prompt failed', err);
    }
  }

  private async showManualGuide(fromMenu = false): Promise<void> {
    const message = this.isIos()
      ? 'บน iPhone: กดปุ่ม Share (□↑) ที่แถบ Safari แล้วเลือก “เพิ่มไปยังหน้าโฮม”'
      : 'บน Android: กดเมนู ⋮ มุมขวาบนของ Chrome แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอหลัก”';

    const buttons: any[] = [
      {
        text: 'ปิด',
        role: 'cancel',
      },
    ];
    if (fromMenu) {
      buttons.unshift({
        text: 'ไม่ต้องแสดงในเมนู',
        handler: () => {
          try {
            localStorage.setItem(DISMISS_KEY, 'installed');
          } catch (err) { /* ignore */ }
        },
      });
    }

    const alert = await this.alertCtrl.create({
      cssClass: 'my-custom-class',
      header: 'ติดตั้งเป็นแอป (ไม่บังคับ)',
      message,
      backdropDismiss: true,
      buttons,
    });
    await alert.present();
  }
}
