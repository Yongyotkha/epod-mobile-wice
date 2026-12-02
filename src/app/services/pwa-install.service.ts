import { Injectable } from '@angular/core';
import { Platform } from '@ionic/angular';

const DISMISS_LATER_KEY = 'pwa-install-later-until';
const INSTALLED_KEY = 'pwa-install-dismissed';
/** ไว้ภายหลัง: ซ่อน 3 วัน */
const LATER_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * PWA install สำหรับเว็บบนมือถือเท่านั้น
 * - ไม่รันบน Native (Capacitor/Cordova)
 * - ไม่แสดงเมื่อเปิดแบบ standalone แล้ว
 * - Android: beforeinstallprompt
 * - iOS: แนะนำ Add to Home Screen
 */
@Injectable({
  providedIn: 'root',
})
export class PwaInstallService {
  private deferredPrompt: any = null;
  private promptScheduled = false;

  /** แสดง bottom sheet แนะนำติดตั้ง */
  public showSheet = false;
  /** โหมดคู่มือ iOS (ขั้นตอน Share → เพิ่มไปยังหน้าโฮม) */
  public showIosGuide = false;

  constructor(private platform: Platform) {}

  /** เรียกครั้งเดียวตอนเปิดแอป (เว็บเท่านั้น) */
  init(): void {
    if (this.isNativeApp() || typeof window === 'undefined') {
      return;
    }

    this.registerServiceWorker();

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e;
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.markInstalled();
      this.hideSheet();
    });
  }

  /** หลังเข้าหน้าในแอป (ไม่ใช่ login) — แสดงแบนเนอร์ถ้าเข้าเงื่อนไข */
  schedulePromptIfNeeded(): void {
    if (this.promptScheduled || !this.shouldOfferInstall()) {
      return;
    }
    // ยังไม่ล็อกอิน → ไม่โชว์บนหน้า login
    try {
      if (!localStorage.getItem('loginStatus') && !localStorage.getItem('userLogin')) {
        return;
      }
    } catch (err) { /* ignore */ }
    this.promptScheduled = true;
    setTimeout(() => {
      if (!this.shouldOfferInstall()) {
        return;
      }
      try {
        if (!localStorage.getItem('loginStatus') && !localStorage.getItem('userLogin')) {
          return;
        }
      } catch (e) { /* ignore */ }
      this.showSheet = true;
      this.showIosGuide = false;
    }, 1800);
  }

  canPromptInstall(): boolean {
    return !!this.deferredPrompt && !this.isStandalone();
  }

  shouldOfferInstall(): boolean {
    if (this.isNativeApp() || this.isStandalone()) {
      return false;
    }
    if (this.isInstalledFlag() || this.isLaterActive()) {
      return false;
    }
    return this.isMobileBrowser();
  }

  isIosDevice(): boolean {
    return this.isIos();
  }

  /** จากเมนูหรือปุ่มติดตั้ง */
  async offerInstallFromMenu(): Promise<void> {
    this.showSheet = true;
    this.showIosGuide = this.isIos() && !this.deferredPrompt;
    if (this.deferredPrompt) {
      await this.installFromSheet();
    }
  }

  /** ปุ่ม ติดตั้งแอป */
  async installFromSheet(): Promise<void> {
    if (this.deferredPrompt) {
      await this.triggerNativeInstall();
      this.hideSheet();
      return;
    }
    // iOS / เบราว์เซอร์ไม่มี beforeinstallprompt
    this.showIosGuide = true;
  }

  /** ปุ่ม ไว้ภายหลัง */
  dismissLater(): void {
    try {
      localStorage.setItem(DISMISS_LATER_KEY, String(Date.now() + LATER_MS));
    } catch (err) { /* ignore */ }
    this.hideSheet();
  }

  hideSheet(): void {
    this.showSheet = false;
    this.showIosGuide = false;
  }

  private markInstalled(): void {
    try {
      localStorage.setItem(INSTALLED_KEY, 'installed');
      localStorage.removeItem(DISMISS_LATER_KEY);
    } catch (err) { /* ignore */ }
  }

  private isInstalledFlag(): boolean {
    try {
      return localStorage.getItem(INSTALLED_KEY) === 'installed';
    } catch (err) {
      return false;
    }
  }

  private isLaterActive(): boolean {
    try {
      const until = parseInt(localStorage.getItem(DISMISS_LATER_KEY) || '0', 10);
      return !!until && Date.now() < until;
    } catch (err) {
      return false;
    }
  }

  private isNativeApp(): boolean {
    return (
      this.platform.is('hybrid') ||
      this.platform.is('cordova') ||
      this.platform.is('capacitor')
    );
  }

  isStandalone(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    const nav: any = window.navigator;
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
    if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) {
      return true;
    }
    if (nav && nav.standalone === true) {
      return true;
    }
    return false;
  }

  /** เปิดผ่านเบราว์เซอร์มือถือหรือไม่ */
  isMobileBrowser(): boolean {
    if (this.isNativeApp()) {
      return false;
    }
    const ua = (window.navigator.userAgent || '').toLowerCase();
    if (/iphone|ipad|ipod|android|mobile/.test(ua)) {
      return true;
    }
    return (
      this.platform.is('mobile') ||
      this.platform.is('mobileweb') ||
      this.platform.is('android') ||
      this.platform.is('ios')
    );
  }

  private isIos(): boolean {
    const ua = window.navigator.userAgent || '';
    return (
      /iPad|iPhone|iPod/.test(ua) ||
      (this.platform.is('ios') && !this.isNativeApp())
    );
  }

  private registerServiceWorker(): void {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    const host = window.location.hostname;
    // localhost: ถอน SW เพื่อไม่รบกวน API / push ทดสอบ
    if (host === 'localhost' || host === '127.0.0.1') {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
      return;
    }
    // HTTPS โปรดักชั่นเท่านั้น — SW ใช้รับ FCM ไม่ cache ข้อมูลส่วนตัว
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
        this.markInstalled();
      }
    } catch (err) {
      console.warn('[PWA] install prompt failed', err);
    }
  }
}
