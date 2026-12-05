import type { OnDestroy, OnInit } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToggle,
  IonToolbar,
  NavController,
} from '@ionic/angular';

import { AuthService } from '../../core/auth.service';
import { BackupService } from '../../core/backup.service';
import { DataService } from '../../core/data.service';
import { NotificationService, TEST_NOTIFICATION_DELAY_S } from '../../core/notification.service';
import { UiService } from '../../core/ui.service';

/**
 * Ajustes de Cuenta (/tabs/profile/settings): recordatorios (RF-08), respaldo de
 * datos (RF-10) y eliminación de la cuenta.
 */
@Component({
  selector: 'app-settings',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonToggle,
    IonSelect,
    IonSelectOption,
    IonNote,
    IonIcon,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/profile" text=""></ion-back-button>
        </ion-buttons>
        <ion-title>Ajustes de cuenta</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <ion-list class="card card--flush" lines="inset">
        <ion-list-header>Recordatorios</ion-list-header>
        <ion-item>
          <ion-toggle [(ngModel)]="notifications" (ionChange)="save()">Avisarme de tareas próximas a vencer</ion-toggle>
        </ion-item>
        <ion-item [disabled]="!notifications">
          <ion-select
            label="Anticipación"
            interface="action-sheet"
            cancelText="Cancelar"
            [(ngModel)]="reminderHours"
            (ionChange)="save()"
          >
            <ion-select-option [value]="1">1 hora antes</ion-select-option>
            <ion-select-option [value]="3">3 horas antes</ion-select-option>
            <ion-select-option [value]="24">1 día antes</ion-select-option>
            <ion-select-option [value]="48">2 días antes</ion-select-option>
            <ion-select-option [value]="72">3 días antes</ion-select-option>
          </ion-select>
        </ion-item>
        @if (exactAlarms() !== null) {
          <ion-item [button]="!exactAlarms()" [detail]="!exactAlarms()" (click)="enableExactAlarms()">
            <ion-icon
              slot="start"
              [name]="exactAlarms() ? 'checkmark-circle' : 'alarm-outline'"
              [color]="exactAlarms() ? 'success' : 'warning'"
            ></ion-icon>
            <ion-label class="ion-text-wrap">
              <h3>Recordatorios a la hora exacta</h3>
              <p>
                {{
                  exactAlarms() ? 'Activados' : 'Desactivados: Android puede retrasar los avisos. Toca para activarlos.'
                }}
              </p>
            </ion-label>
          </ion-item>
        }
        <ion-item button [detail]="false" (click)="sendTest()" lines="none">
          <ion-icon slot="start" name="notifications-outline" color="primary"></ion-icon>
          <ion-label class="ion-text-wrap">
            <h3>Probar recordatorio</h3>
            <p>Recibirás una notificación de prueba en {{ testDelay }} segundos.</p>
          </ion-label>
        </ion-item>
        @if (!notificationsSvc.isNative) {
          <ion-item lines="none">
            <ion-note>Los recordatorios se muestran en la app instalada en Android/iOS, no en el navegador.</ion-note>
          </ion-item>
        }
      </ion-list>

      <ion-list class="card card--flush" lines="inset">
        <ion-list-header>Respaldo de datos</ion-list-header>
        <ion-item lines="none">
          <ion-label class="ion-text-wrap">
            <p>
              Tus materias, tareas y eventos se guardan solo en este dispositivo. Exporta un respaldo para no perderlos
              o para pasarlos a otro celular.
            </p>
          </ion-label>
        </ion-item>
        <ion-item button [detail]="false" (click)="exportBackup()">
          <ion-icon slot="start" name="cloud-upload-outline" color="primary"></ion-icon>
          <ion-label>
            <h3>Exportar respaldo</h3>
            <p>
              {{ data.subjects().length }} materias · {{ data.tasks().length }} tareas ·
              {{ data.events().length }} eventos
            </p>
          </ion-label>
        </ion-item>
        <ion-item button [detail]="false" (click)="fileInput.click()" lines="none">
          <ion-icon slot="start" name="cloud-download-outline" color="primary"></ion-icon>
          <ion-label>
            <h3>Restaurar respaldo</h3>
            <p>Reemplaza tus datos actuales por los del archivo.</p>
          </ion-label>
        </ion-item>
        <input #fileInput type="file" accept="application/json,.json" hidden (change)="importBackup($event)" />
      </ion-list>

      <div class="actions">
        <ion-button expand="block" fill="outline" color="danger" (click)="deleteAccount()"
          >Eliminar mi cuenta</ion-button
        >
      </div>
      <p class="version">GestU v1.0</p>
    </ion-content>
  `,
  styles: `
    ion-list {
      margin-bottom: 16px;
    }
    .version {
      text-align: center;
      color: var(--ion-color-medium);
      font-size: 12px;
    }
  `,
})
export class SettingsPage implements OnInit, OnDestroy {
  private readonly auth = inject(AuthService);
  readonly data = inject(DataService);
  private readonly backup = inject(BackupService);
  readonly notificationsSvc = inject(NotificationService);
  private readonly nav = inject(NavController);
  private readonly ui = inject(UiService);

  readonly testDelay = TEST_NOTIFICATION_DELAY_S;
  /** null cuando no aplica (navegador o iOS). */
  readonly exactAlarms = signal<boolean | null>(null);
  notifications = true;
  reminderHours = 24;
  private resumeListener?: PluginListenerHandle;

  async ngOnInit(): Promise<void> {
    const s = this.auth.user()?.settings;
    if (s) {
      this.notifications = s.notifications;
      this.reminderHours = s.reminderHours;
    }
    await this.refreshExactAlarms();
    // Al volver de los ajustes del sistema, actualiza el estado de las alarmas exactas.
    if (this.notificationsSvc.isNative) {
      this.resumeListener = await App.addListener('resume', () => void this.refreshExactAlarms());
    }
  }

  ngOnDestroy(): void {
    void this.resumeListener?.remove();
  }

  async save(): Promise<void> {
    await this.auth.updateSettings({ notifications: this.notifications, reminderHours: this.reminderHours });
    if (this.notifications && this.notificationsSvc.isNative && !(await this.notificationsSvc.requestPermission())) {
      await this.ui.toast('Activa los permisos de notificación en los ajustes del teléfono.', 'medium');
    }
    await this.data.syncReminders();
  }

  /** Envía una notificación de prueba para validar RF-08 en el celular. */
  async sendTest(): Promise<void> {
    const result = await this.notificationsSvc.sendTest();
    if (result === 'scheduled') {
      await this.ui.toast(`Listo: la notificación llegará en ${this.testDelay} segundos.`);
    } else if (result === 'denied') {
      await this.ui.toast('Activa los permisos de notificación en los ajustes del teléfono.', 'danger');
    } else {
      await this.ui.toast('Los recordatorios solo funcionan en la app instalada en el celular.', 'medium');
    }
  }

  async enableExactAlarms(): Promise<void> {
    if (this.exactAlarms() !== false) return;
    await this.notificationsSvc.openExactAlarmSettings();
    await this.refreshExactAlarms();
  }

  async exportBackup(): Promise<void> {
    try {
      await this.backup.export();
    } catch (err) {
      // Cerrar el menú de compartir sin elegir una app no es un error.
      if (!String(err).toLowerCase().includes('cancel')) await this.ui.error(err);
    }
  }

  async importBackup(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const restored = await this.backup.read(file);
      const ok = await this.ui.confirm(
        'Restaurar respaldo',
        `El archivo tiene ${restored.subjects.length} materias, ${restored.tasks.length} tareas y ` +
          `${restored.events.length} eventos. Tus datos actuales se reemplazarán.`,
        'Restaurar',
        false,
      );
      if (!ok) return;
      await this.backup.restore(restored);
      await this.ui.toast('Respaldo restaurado');
    } catch (err) {
      await this.ui.error(err);
    }
  }

  async deleteAccount(): Promise<void> {
    const ok = await this.ui.confirm(
      'Eliminar cuenta',
      'Se borrarán tu cuenta y todas tus materias, tareas y eventos de este dispositivo. Esta acción no se puede deshacer.',
    );
    if (!ok) return;
    await this.data.deleteAllForCurrentUser();
    await this.auth.deleteAccount();
    await this.ui.toast('Cuenta eliminada', 'medium');
    await this.nav.navigateRoot('/auth/login');
  }

  private async refreshExactAlarms(): Promise<void> {
    this.exactAlarms.set(await this.notificationsSvc.exactAlarmsEnabled());
  }
}
