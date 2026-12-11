import { describe, expect, it, vi } from 'vitest';
import { itemDeFuente } from './fuenteDeTarjeta';

const MATERIAS = async () => ({ enCurso: [{ id: 12, nombre: 'Redes' }], otras: [{ id: 30, nombre: 'Física' }] });
const ITEMS = [
  { id: 'x1', tipo: 'archivo', nombre: 'Unidad 1', materiaId: 12, clave: '55' },
  { id: 'x2', tipo: 'archivo', nombre: 'Unidad 2', materiaId: 12, clave: '56.2' },
];

describe('«Ver en el apunte»', () => {
  it('finds a campus file again by its numbers, in the course of the card, and opens it at its page', async () => {
    const contenido = vi.fn(async () => ITEMS);
    const item = await itemDeFuente({ doc: '12-56.2', pagina: 4 }, { materias: MATERIAS, contenido, mio: { propias: [] } });
    expect(item).toMatchObject({ nombre: 'Unidad 2', abrirEn: { pagina: 4 } });
    expect(contenido).toHaveBeenCalledTimes(1);
    expect(contenido.mock.calls[0][0].id).toBe(12);
  });

  it('a file or a course that is no longer there gives nothing, without asking for other courses', async () => {
    const contenido = vi.fn(async () => ITEMS);
    expect(await itemDeFuente({ doc: '12-99', pagina: 1 }, { materias: MATERIAS, contenido, mio: { propias: [] } })).toBeNull();
    expect(await itemDeFuente({ doc: '77-1', pagina: 1 }, { materias: MATERIAS, contenido, mio: { propias: [] } })).toBeNull();
    expect(contenido).toHaveBeenCalledTimes(1);
  });

  it('a file of the student\'s own, from their courses', async () => {
    const mio = { propias: [{ id: 'pabc1234', nombre: 'Mi materia', categorias: [{ id: 1, nombre: 'Teoría', bloques: [{ id: 2, tipo: 'archivo', archivoId: 'abcd1234', nombre: 'resumen.pdf', peso: 10, mime: 'application/pdf' }] }] }] };
    const materias = vi.fn();
    const item = await itemDeFuente({ doc: 'aabcd1234', pagina: 2 }, { materias, mio });
    expect(item).toMatchObject({ archivoId: 'abcd1234', archivo: 'resumen.pdf', abrirEn: { pagina: 2 } });
    expect(materias).not.toHaveBeenCalled();
    expect(await itemDeFuente({ doc: 'azzzz9999', pagina: 2 }, { materias, mio })).toBeNull();
  });
});
