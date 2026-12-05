import { backupFileName, createBackup, restoreBackup } from './backup';
import type { CalendarEvent, Subject, Task } from './models';

const subject: Subject = {
  id: 's1',
  userId: 'u1',
  name: 'Cálculo Integral',
  teacher: 'Dr. Andrés Mejía',
  schedule: 'Lun 08:00',
  color: '#2563eb',
  createdAt: '2026-11-01T00:00:00.000Z',
};
const task: Task = {
  id: 't1',
  userId: 'u1',
  subjectId: 's1',
  title: 'Taller de integrales',
  dueDate: '2026-12-10',
  dueTime: '18:00',
  priority: 'alta',
  completed: false,
  createdAt: '2026-11-01T00:00:00.000Z',
};
const event: CalendarEvent = {
  id: 'e1',
  userId: 'u1',
  title: 'Tutoría',
  date: '2026-12-11',
  time: '16:00',
  subjectId: 's1',
  createdAt: '2026-11-01T00:00:00.000Z',
};

describe('backup', () => {
  it('crea el respaldo sin el userId de los registros', () => {
    const backup = createBackup([subject], [task], [event]);
    expect(backup.app).toBe('GestU');
    expect(backup.version).toBe(1);
    expect(JSON.stringify(backup)).not.toContain('userId');
  });

  it('restaura para otro usuario con ids nuevos y conserva la relación tarea → materia', () => {
    const raw = JSON.stringify(createBackup([subject], [task], [event]));
    const restored = restoreBackup(raw, 'u2');

    expect(restored.subjects).toHaveLength(1);
    expect(restored.tasks).toHaveLength(1);
    expect(restored.events).toHaveLength(1);

    const [s] = restored.subjects;
    const [t] = restored.tasks;
    expect(s!.userId).toBe('u2');
    expect(s!.id).not.toBe('s1');
    expect(t!.userId).toBe('u2');
    expect(t!.subjectId).toBe(s!.id);
    expect(t!.priority).toBe('alta');
    expect(restored.events[0]!.subjectId).toBe(s!.id);
  });

  it('descarta tareas cuya materia no está en el respaldo', () => {
    const backup = createBackup([subject], [task, { ...task, id: 't2', subjectId: 'no-existe' }], []);
    const restored = restoreBackup(JSON.stringify(backup), 'u2');
    expect(restored.tasks).toHaveLength(1);
  });

  it('rechaza archivos que no son respaldos de GestU', () => {
    expect(() => restoreBackup('no es json', 'u2')).toThrow('no es un respaldo válido');
    expect(() => restoreBackup(JSON.stringify({ app: 'Otra', version: 1 }), 'u2')).toThrow();
  });

  it('sugiere un nombre de archivo con la fecha', () => {
    expect(backupFileName(new Date('2026-12-05T12:00:00Z'))).toBe('gestu-respaldo-2026-12-05.json');
  });
});
