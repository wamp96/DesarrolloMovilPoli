import { Component, computed, inject } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonTitle,
  IonToolbar,
  ModalController,
  NavController,
} from '@ionic/angular';

import { DataService } from '../core/data.service';
import type { Task } from '../core/models';
import { daysUntil } from '../core/utils';

import { TaskItemComponent } from './task-item.component';

interface Section {
  title: string;
  tasks: Task[];
}

/** Días hacia adelante que cubre el panel. */
export const UPCOMING_DAYS = 7;

/** Cuántas tareas pendientes están vencidas o vencen en los próximos días. */
export function countUpcoming(tasks: Task[]): number {
  return tasks.filter((t) => !t.completed && daysUntil(t.dueDate) <= UPCOMING_DAYS).length;
}

/**
 * Panel de tareas próximas a vencer (RF-08 dentro de la app): agrupa las pendientes
 * en vencidas, hoy, mañana y próximos días.
 */
@Component({
  selector: 'app-upcoming',
  imports: [TaskItemComponent, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Próximas a vencer</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="close()">Cerrar</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @for (s of sections(); track s.title) {
        <h2 class="upcoming__title" [class.upcoming__title--danger]="s.title === 'Vencidas'">
          {{ s.title }} <span>{{ s.tasks.length }}</span>
        </h2>
        @for (t of s.tasks; track t.id) {
          <app-task-item
            [task]="t"
            [color]="subjectColor(t)"
            [subtitle]="subjectName(t)"
            (completedChange)="toggle(t, $event)"
            (open)="openTask(t)"
          />
        }
      } @empty {
        <div class="empty">
          <h3>¡Estás al día! 🎉</h3>
          <p>No tienes tareas vencidas ni que venzan en los próximos {{ days }} días.</p>
        </div>
      }
    </ion-content>
  `,
  styles: `
    .upcoming__title {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 16px 0 8px;
      font-size: 15px;
      font-weight: 700;

      span {
        font-size: 12px;
        padding: 1px 8px;
        border-radius: 999px;
        background: rgba(var(--ion-color-primary-rgb), 0.12);
        color: var(--ion-color-primary);
      }
    }
    .upcoming__title--danger {
      color: var(--ion-color-danger);
      span {
        background: rgba(var(--ion-color-danger-rgb), 0.12);
        color: var(--ion-color-danger);
      }
    }
  `,
})
export class UpcomingModal {
  private readonly data = inject(DataService);
  private readonly modalCtrl = inject(ModalController);
  private readonly nav = inject(NavController);

  readonly days = UPCOMING_DAYS;

  readonly sections = computed<Section[]>(() => {
    const pending = this.data
      .tasks()
      .filter((t) => !t.completed && daysUntil(t.dueDate) <= UPCOMING_DAYS)
      .sort((a, b) => `${a.dueDate} ${a.dueTime ?? '23:59'}`.localeCompare(`${b.dueDate} ${b.dueTime ?? '23:59'}`));
    const groups: Section[] = [
      { title: 'Vencidas', tasks: pending.filter((t) => daysUntil(t.dueDate) < 0) },
      { title: 'Hoy', tasks: pending.filter((t) => daysUntil(t.dueDate) === 0) },
      { title: 'Mañana', tasks: pending.filter((t) => daysUntil(t.dueDate) === 1) },
      { title: `Próximos ${UPCOMING_DAYS} días`, tasks: pending.filter((t) => daysUntil(t.dueDate) > 1) },
    ];
    return groups.filter((g) => g.tasks.length > 0);
  });

  subjectName(task: Task): string {
    return this.data.subjectById(task.subjectId)?.name ?? '';
  }

  subjectColor(task: Task): string {
    return this.data.subjectById(task.subjectId)?.color ?? '#2563eb';
  }

  async toggle(task: Task, completed: boolean): Promise<void> {
    await this.data.setTaskCompleted(task.id, completed);
  }

  async openTask(task: Task): Promise<void> {
    await this.modalCtrl.dismiss();
    await this.nav.navigateForward(['/tabs/tasks', task.id]);
  }

  close(): void {
    void this.modalCtrl.dismiss();
  }
}
