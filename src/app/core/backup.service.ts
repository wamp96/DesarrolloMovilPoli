import { Injectable, inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { AuthService } from './auth.service';
import type { RestoredData } from './backup';
import { backupFileName, createBackup, restoreBackup } from './backup';
import { DataService } from './data.service';

/**
 * Exporta e importa el respaldo de datos (RF-10).
 * En el celular guarda el archivo y abre el menú de compartir del sistema
 * (Drive, correo, WhatsApp…); en el navegador lo descarga.
 */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);

  /** Genera el archivo de respaldo y lo comparte o descarga. */
  async export(): Promise<void> {
    const backup = createBackup(this.data.subjects(), this.data.tasks(), this.data.events());
    const content = JSON.stringify(backup, null, 2);
    const fileName = backupFileName();

    if (Capacitor.isNativePlatform()) {
      const { uri } = await Filesystem.writeFile({
        path: fileName,
        data: content,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({ title: 'Respaldo de GestU', text: 'Respaldo de mis materias y tareas', files: [uri] });
      return;
    }

    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  /** Lee y valida un archivo de respaldo, sin guardar nada todavía. */
  async read(file: File): Promise<RestoredData> {
    const userId = this.auth.user()?.id;
    if (!userId) throw new Error('No hay una sesión activa.');
    return restoreBackup(await file.text(), userId);
  }

  /** Reemplaza los datos actuales por los del respaldo. */
  restore(data: RestoredData): Promise<void> {
    return this.data.replaceAllForCurrentUser(data);
  }
}
