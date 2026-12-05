import { Injectable, inject } from '@angular/core';
import { NavigationStart, Router } from '@angular/router';
import { AlertController, ToastController } from '@ionic/angular';

/** Mensajes y confirmaciones reutilizables en toda la app. */
@Injectable({ providedIn: 'root' })
export class UiService {
  private readonly toastCtrl = inject(ToastController);
  private readonly alertCtrl = inject(AlertController);

  /** Mensaje de error visible, si lo hay. */
  private errorToast: HTMLIonToastElement | null = null;

  constructor() {
    // Un error pertenece a la pantalla que lo mostró: se cierra al navegar a otra.
    // Los mensajes de éxito se mantienen, porque muchas acciones navegan justo después
    // de confirmarse (p. ej. "Tarea eliminada" y volver a la lista).
    inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart) void this.dismissError();
    });
  }

  private async dismissError(): Promise<void> {
    const toast = this.errorToast;
    this.errorToast = null;
    await toast?.dismiss().catch(() => undefined);
  }

  private async dismissToast(): Promise<void> {
    if (await this.toastCtrl.getTop()) await this.toastCtrl.dismiss().catch(() => undefined);
  }

  async toast(message: string, color: 'success' | 'danger' | 'medium' = 'success'): Promise<void> {
    // Un mensaje nuevo reemplaza al anterior en vez de acumularse.
    await this.dismissToast();
    const toast = await this.toastCtrl.create({ message, color, duration: 2200, position: 'top' });
    if (color === 'danger') {
      this.errorToast = toast;
      void toast.onDidDismiss().then(() => {
        if (this.errorToast === toast) this.errorToast = null;
      });
    }
    await toast.present();
  }

  async error(err: unknown): Promise<void> {
    const message = err instanceof Error ? err.message : 'Ocurrió un error inesperado.';
    await this.toast(message, 'danger');
  }

  /** Muestra una alerta de confirmación y resuelve true si el usuario acepta. */
  async confirm(header: string, message: string, confirmText = 'Eliminar', destructive = true): Promise<boolean> {
    const alert = await this.alertCtrl.create({
      header,
      message,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: confirmText, role: destructive ? 'destructive' : 'confirm' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'destructive' || role === 'confirm';
  }
}
