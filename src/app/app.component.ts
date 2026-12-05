import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet, NavController } from '@ionic/angular';

import { NotificationService } from './core/notification.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  constructor() {
    const nav = inject(NavController);
    // Al tocar un recordatorio (RF-08), abre el detalle de la tarea.
    inject(NotificationService).listenForTaps((taskId) => void nav.navigateForward(['/tabs/tasks', taskId]));
  }
}
