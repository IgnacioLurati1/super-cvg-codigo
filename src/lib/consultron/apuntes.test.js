import { describe, expect, it, vi } from 'vitest';
import { resumenesDe } from './apuntes';
import { docDe } from '../lectura';

describe('resúmenes de El Santo Resumen para armar tarjetas', () => {
  const banco = vi.fn(async () => [
    { id: '0b6f2a8e-1c11-4d0a-9a51-2f6a8b1c0d01', titulo: 'Resumen del 1° parcial', formato: 'pdf', materia: 'sistemas-operativos' },
    { id: '0b6f2a8e-1c11-4d0a-9a51-2f6a8b1c0d02', titulo: 'Apunte en Word', formato: 'docx', materia: 'sistemas-operativos' },
  ]);

  it('the PDF ones of the course, as files to read with their own key', async () => {
    const bajar = vi.fn(async () => new Blob(['%PDF-']));
    const lista = await resumenesDe('Sistemas Operativos', { banco, bajar });
    expect(banco).toHaveBeenCalledWith('sistemas-operativos');
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ tipo: 'archivo', nombre: 'Resumen del 1° parcial', resumenId: '0b6f2a8e-1c11-4d0a-9a51-2f6a8b1c0d01' });
    expect(docDe(lista[0])).toBe('r0b6f2a8e1c114d0a9a512f6a8b1c0d01');
    await lista[0].traer();
    expect(bajar).toHaveBeenCalledWith('0b6f2a8e-1c11-4d0a-9a51-2f6a8b1c0d01');
  });

  it('a course El Santo Resumen does not have asks for nothing', async () => {
    const otro = vi.fn();
    expect(await resumenesDe('Materia de ejemplo A', { banco: otro })).toEqual([]);
    expect(otro).not.toHaveBeenCalled();
  });
});
