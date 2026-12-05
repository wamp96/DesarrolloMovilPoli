import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

import type { Subject, Task, UserSettings } from './models';
import { parseISODate } from './utils';

/** Id reservado para la notificación de prueba, para que no la cancele la reprogramación. */
const TEST_NOTIFICATION_ID = 1;
/** Segundos que tarda en llegar la notificación de prueba. */
export const TEST_NOTIFICATION_DELAY_S = 10;

export type TestResult = 'scheduled' | 'denied' | 'unsupported';

/** Texto de anticipación: "3 horas", "1 día", "2 días". */
export function anticipationLabel(hours: number): string {
  if (hours < 24) return hours === 1 ? '1 hora' : `${hours} horas`;
  const days = Math.round(hours / 24);
  return days === 1 ? '1 día' : `${days} días`;
}

/**
 * Recordatorios locales de tareas próximas a vencer (RF-08).
 * Usa notificaciones locales del sistema operativo, programadas en el propio
 * dispositivo, por lo que no requieren servidor. En el navegador no hacen nada.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  readonly isNative = Capacitor.isNativePlatform();
  private readonly isAndroid = Capacitor.getPlatform() === 'android';

  /** Pide permiso al usuario para mostrar notificaciones. */
  async requestPermission(): Promise<boolean> {
    if (!this.isNative) return false;
    const status = await LocalNotifications.requestPermissions();
    return status.display === 'granted';
  }

  /**
   * Indica si Android permite alarmas exactas. Sin ellas, el sistema puede retrasar
   * los recordatorios varios minutos. Devuelve null fuera de Android.
   */
  async exactAlarmsEnabled(): Promise<boolean | null> {
    if (!this.isAndroid) return null;
    try {
      const { exact_alarm } = await LocalNotifications.checkExactNotificationSetting();
      return exact_alarm === 'granted';
    } catch {
      return null;
    }
  }

  /** Abre la pantalla del sistema para permitir alarmas exactas (Android 12+). */
  async openExactAlarmSettings(): Promise<void> {
    if (this.isAndroid) await LocalNotifications.changeExactNotificationSetting();
  }

  /** Envía una notificación de prueba para validar RF-08 en el dispositivo. */
  async sendTest(): Promise<TestResult> {
    if (!this.isNative) return 'unsupported';
    if (!(await this.requestPermission())) return 'denied';
    await LocalNotifications.schedule({
      notifications: [
        {
          id: TEST_NOTIFICATION_ID,
          title: 'GestU · Recordatorio de prueba',
          body: 'Así te avisaremos cuando una tarea esté próxima a vencer.',
          schedule: { at: new Date(Date.now() + TEST_NOTIFICATION_DELAY_S * 1000), allowWhileIdle: true },
        },
      ],
    });
    return 'scheduled';
  }

  /** Al tocar un recordatorio, abre la tarea correspondiente. */
  listenForTaps(openTask: (taskId: string) => void): void {
    if (!this.isNative) return;
    void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
      const taskId = notification.extra?.taskId as string | undefined;
      if (taskId) openTask(taskId);
    });
  }

  /** Cancela los recordatorios de tareas y vuelve a programar los de las tareas pendientes. */
  async reschedule(tasks: Task[], subjects: Subject[], settings: UserSettings | undefined): Promise<void> {
    if (!this.isNative) return;
    try {
      const pending = await LocalNotifications.getPending();
      const toCancel = pending.notifications.filter((n) => n.id !== TEST_NOTIFICATION_ID);
      if (toCancel.length) {
        await LocalNotifications.cancel({ notifications: toCancel.map((n) => ({ id: n.id })) });
      }
      if (!settings?.notifications) return;
      if (!(await this.requestPermission())) return;

      const now = Date.now();
      const notifications = tasks
        .filter((t) => !t.completed)
        .map((task) => {
          const due = parseISODate(task.dueDate);
          const [h, m] = (task.dueTime ?? '23:59').split(':').map(Number);
          due.setHours(h, m, 0, 0);
          const at = new Date(due.getTime() - settings.reminderHours * 3_600_000);
          const subject = subjects.find((s) => s.id === task.subjectId);
          return {
            id: this.numericId(task.id),
            title: `Tarea próxima a vencer: ${task.title}`,
            body: `${subject?.name ?? 'Materia'} · vence en ${anticipationLabel(settings.reminderHours)}`,
            schedule: { at, allowWhileIdle: true },
            extra: { taskId: task.id },
          };
        })
        .filter((n) => n.schedule.at.getTime() > now);

      if (notifications.length) {
        await LocalNotifications.schedule({ notifications });
      }
    } catch (err) {
      console.warn('No se pudieron programar los recordatorios', err);
    }
  }

  /** Las notificaciones locales requieren un id entero de 32 bits; se evita el id de prueba. */
  private numericId(id: string): number {
    let hash = 0;
    for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
    return (Math.abs(hash) % 2_000_000_000) + 2;
  }
}
