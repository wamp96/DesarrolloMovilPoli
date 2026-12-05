import { countUpcoming } from '../components/upcoming.modal';

import type { Task } from './models';
import { anticipationLabel } from './notification.service';
import { toISODate } from './utils';

function taskDueIn(days: number, completed = false): Task {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return {
    id: `t${days}${completed}`,
    userId: 'u1',
    subjectId: 's1',
    title: 'Tarea',
    dueDate: toISODate(date),
    priority: 'media',
    completed,
    createdAt: new Date().toISOString(),
  };
}

describe('recordatorios', () => {
  it('describe la anticipación en horas o días', () => {
    expect(anticipationLabel(1)).toBe('1 hora');
    expect(anticipationLabel(3)).toBe('3 horas');
    expect(anticipationLabel(24)).toBe('1 día');
    expect(anticipationLabel(72)).toBe('3 días');
  });

  it('cuenta las pendientes vencidas o que vencen en los próximos 7 días', () => {
    const tasks = [taskDueIn(-2), taskDueIn(0), taskDueIn(7), taskDueIn(8), taskDueIn(1, true)];
    expect(countUpcoming(tasks)).toBe(3);
  });
});
