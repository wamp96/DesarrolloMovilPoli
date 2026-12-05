import type { CalendarEvent, Priority, Subject, Task } from './models';
import { uid } from './utils';

/**
 * Formato del archivo de respaldo de GestU (RF-10).
 * Reemplaza la sincronización con Firebase: el usuario guarda sus datos en un archivo
 * y puede restaurarlos en otro dispositivo, sin depender de un servidor.
 */
export interface BackupFile {
  app: 'GestU';
  version: 1;
  exportedAt: string;
  subjects: Omit<Subject, 'userId'>[];
  tasks: Omit<Task, 'userId'>[];
  events: Omit<CalendarEvent, 'userId'>[];
}

export interface RestoredData {
  subjects: Subject[];
  tasks: Task[];
  events: CalendarEvent[];
}

const PRIORITIES: Priority[] = ['alta', 'media', 'baja'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

/** Crea el respaldo con los datos del usuario, sin el userId. */
export function createBackup(subjects: Subject[], tasks: Task[], events: CalendarEvent[]): BackupFile {
  const strip = <T extends { userId: string }>({ userId: _u, ...rest }: T): Omit<T, 'userId'> => rest;
  return {
    app: 'GestU',
    version: 1,
    exportedAt: new Date().toISOString(),
    subjects: subjects.map(strip),
    tasks: tasks.map(strip),
    events: events.map(strip),
  };
}

/** Nombre sugerido del archivo: gestu-respaldo-2026-12-05.json */
export function backupFileName(date = new Date()): string {
  const iso = date.toISOString().slice(0, 10);
  return `gestu-respaldo-${iso}.json`;
}

/**
 * Valida el contenido de un archivo de respaldo y lo prepara para el usuario actual:
 * asigna ids nuevos y el userId, y conserva la relación tarea → materia.
 * Lanza un error con un mensaje claro si el archivo no es válido.
 */
export function restoreBackup(raw: string, userId: string): RestoredData {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('El archivo no es un respaldo válido de GestU.');
  }
  const file = data as Partial<BackupFile>;
  if (
    !file ||
    file.app !== 'GestU' ||
    file.version !== 1 ||
    !Array.isArray(file.subjects) ||
    !Array.isArray(file.tasks) ||
    !Array.isArray(file.events)
  ) {
    throw new Error('El archivo no es un respaldo válido de GestU.');
  }

  const now = new Date().toISOString();
  const subjectIds = new Map<string, string>();

  const subjects: Subject[] = file.subjects
    .filter((s) => isText(s?.id) && isText(s?.name))
    .map((s) => {
      const id = uid();
      subjectIds.set(s.id, id);
      return {
        id,
        userId,
        name: s.name.trim(),
        teacher: asText(s.teacher),
        schedule: asText(s.schedule),
        room: optionalText(s.room),
        color: isText(s.color) ? s.color : '#2563eb',
        createdAt: isText(s.createdAt) ? s.createdAt : now,
      };
    });

  // Toda tarea debe pertenecer a una materia del respaldo (RF-04).
  const tasks: Task[] = file.tasks
    .filter((t) => isText(t?.title) && subjectIds.has(t.subjectId) && DATE_RE.test(String(t.dueDate)))
    .map((t) => ({
      id: uid(),
      userId,
      subjectId: subjectIds.get(t.subjectId)!,
      title: t.title.trim(),
      description: optionalText(t.description),
      dueDate: t.dueDate,
      dueTime: TIME_RE.test(String(t.dueTime)) ? t.dueTime : undefined,
      priority: PRIORITIES.includes(t.priority) ? t.priority : 'media',
      completed: t.completed === true,
      completedAt: t.completed === true ? optionalText(t.completedAt) : undefined,
      createdAt: isText(t.createdAt) ? t.createdAt : now,
    }));

  const events: CalendarEvent[] = file.events
    .filter((e) => isText(e?.title) && DATE_RE.test(String(e.date)))
    .map((e) => ({
      id: uid(),
      userId,
      title: e.title.trim(),
      date: e.date,
      time: TIME_RE.test(String(e.time)) ? e.time : '08:00',
      location: optionalText(e.location),
      subjectId: e.subjectId ? subjectIds.get(e.subjectId) : undefined,
      notes: optionalText(e.notes),
      createdAt: isText(e.createdAt) ? e.createdAt : now,
    }));

  return { subjects, tasks, events };
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function optionalText(value: unknown): string | undefined {
  return isText(value) ? value.trim() : undefined;
}
