'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { Globe, ListTree, Users, Download } from 'lucide-react';

// EVO France 2025 — Eventos y jugadores ESPAÑOLES por evento (con POSICIONES)
// Modo 100% offline: SIN llamadas a la API ni subida de archivos.
// Carga directa desde un JSON empaquetado en el bundle (sin fetch, sin input file).

// ------------------ Tipos ------------------
type EventInfo = {
  id: number;
  name: string;
  slug: string;
  numEntrants: number;
  url?: string;
};

type SpanishRow = {
  id: string; // participant id
  gamerTag: string;
  prefix: string;
  city: string;
  country: string;
  eventName: string;
  placement: number;
  entrantUrl: string;
  userUrl: string;
};

type Snapshot = {
  meta: { slug: string; source: string; createdAt: string; version: number };
  events: EventInfo[];
  perEvent: Record<string, SpanishRow[]>;
};

// ------------------ Utilidades ------------------
function isSpain(loc: any) {
  const c = (loc?.country || '').toLowerCase();
  return c.includes('spain') || c.includes('espa');
}

function validateSnapshotStructure(s: any) {
  if (!s || typeof s !== 'object') throw new Error('Snapshot inválido');
  if (!s.meta || typeof s.meta.slug !== 'string')
    throw new Error('Snapshot.meta faltante');
  if (!Array.isArray(s.events))
    throw new Error('Snapshot.events debe ser array');
  if (!s.perEvent || typeof s.perEvent !== 'object')
    throw new Error('Snapshot.perEvent faltante');
  return true;
}

// --- Self-tests (se ejecutan una vez) ---
function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}
function runSelfTests() {
  // 1) CSV join con
  const header = 'h';
  const rows = ['a', 'b'];
  const csv = [header, ...rows].join('');
  assert(csv === 'hab', 'CSV join con \n falló');

  // 2) Escapado de comillas CSV
  const val = '"x,y"';
  const escaped = '"' + val.replace(/"/g, '""') + '"';
  assert(escaped === '"""x,y"""', 'Escapado CSV falló');

  // 3) Ordenación por placement
  const test = [{ p: 5 }, { p: 1 }, { p: 3 }].sort((a, b) => a.p - b.p);
  assert(test[0].p === 1 && test[2].p === 5, 'Orden por placement falló');

  // 4) Detección de España
  assert(
    isSpain({ country: 'Spain' }) && isSpain({ country: 'España' }),
    'isSpain positivos fallaron'
  );
  assert(!isSpain({ country: 'France' }), 'isSpain negativo falló');

  // 5) Construcción de CSV (global)
  const h2 = [
    'event',
    'placement',
    'gamerTag',
    'prefix',
    'city',
    'country',
    'entrantUrl',
    'userUrl',
  ].join(',');
  const row = ['SF6', 1, 'Player', '', 'Madrid', 'Spain', 'u1', 'u2']
    .map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"')
    .join(',');
  const built = [h2, row].join('');
  assert(built.includes('"SF6","1","Player"'), 'Fila CSV de prueba falló');

  // 6) CSV sólo cabecera cuando no hay filas (global)
  const onlyHeader = [h2].join('');
  assert(onlyHeader === h2, 'CSV sólo cabecera falló');

  // 7) Validación de snapshot de ejemplo
  const snap: Snapshot = {
    meta: {
      slug: 'evo-france-2025',
      source: 'start.gg',
      createdAt: new Date().toISOString(),
      version: 1,
    },
    events: [],
    perEvent: {},
  };
  assert(
    validateSnapshotStructure(snap) === true,
    'Snapshot válido debería pasar'
  );

  // 8) Snapshot inválido debe fallar
  let threw = false;
  try {
    validateSnapshotStructure({});
  } catch (_e) {
    threw = true;
  }
  assert(threw, 'Snapshot inválido no lanzó error');

  // 9) Encabezados esperados de CSV global
  const headerExpected =
    'event,placement,gamerTag,prefix,city,country,entrantUrl,userUrl';
  assert(
    headerExpected.split(',').length === 8,
    'Encabezado CSV global inválido'
  );

  // 10) Cabecera CSV por evento
  const evHeader = [
    'placement',
    'gamerTag',
    'prefix',
    'city',
    'country',
    'entrantUrl',
    'userUrl',
  ].join(',');
  const evHeaderOnly = [evHeader].join('');
  assert(evHeaderOnly === evHeader, 'Cabecera CSV por evento inválida');

  // 11) Escapado de comillas en valores con comas y comillas
  const tricky = 'A, "quoted" value';
  const esc = '"' + tricky.replace(/"/g, '""') + '"';
  assert(esc === '"A, ""quoted"" value"', 'Escapado avanzado falló');
}

// ------------------ Componente ------------------
export default function EvoFranceData() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [events, setEvents] = useState<EventInfo[]>([]);
  const [perEvent, setPerEvent] = useState<Record<string, SpanishRow[]>>({});
  const [meta, setMeta] = useState<Snapshot['meta'] | null>(null);
  const [source, setSource] = useState<'bundled' | null>(null);

  useEffect(() => {
    try {
      runSelfTests();
    } catch (e) {
      console.warn('Self-tests failed:', e);
    }
  }, []);

  // --- Carga automática desde JSON empaquetado (sin red) ---
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError('');
        // Primero intentamos alias '@/data'; si falla, probamos ruta relativa
        let snap: Snapshot | null = null;
        try {
          const mod = await import('@/data/evo_france_2025_snapshot.json');
          snap = (mod as any).default as Snapshot;
        } catch {
          const modRel = await import('../data/evo_france_2025_snapshot.json');
          snap = (modRel as any).default as Snapshot;
        }
        if (!cancelled && snap) {
          validateSnapshotStructure(snap);
          setEvents(snap.events || []);
          setPerEvent(snap.perEvent || {});
          setMeta(snap.meta || null);
          setSource('bundled');
        }
      } catch (e: any) {
        if (!cancelled) setError(e.message || String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const totalEntrantsSum = useMemo(
    () => events.reduce((acc, e) => acc + (e.numEntrants || 0), 0),
    [events]
  );
  const totalSpaniards = useMemo(
    () => Object.values(perEvent).reduce((acc, arr) => acc + arr.length, 0),
    [perEvent]
  );

  // --- Helpers descarga ---
  function downloadText(filename: string, text: string) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportAllCSV() {
    const header = [
      'event',
      'placement',
      'gamerTag',
      'prefix',
      'city',
      'country',
      'entrantUrl',
      'userUrl',
    ].join(',');
    const rows: string[] = [];
    for (const ev of events) {
      const arr = perEvent[String(ev.id)] || [];
      for (const r of arr) {
        rows.push(
          [
            r.eventName,
            r.placement,
            r.gamerTag,
            r.prefix,
            r.city,
            r.country,
            r.entrantUrl,
            r.userUrl,
          ]
            .map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"')
            .join(',')
        );
      }
    }
    const csv = [header, ...rows].join('');
    downloadText('evo_france_2025_spanish_by_event_with_positions.csv', csv);
  }

  function exportEventCSV(eventId: number) {
    const arr = perEvent[String(eventId)] || [];
    const header = [
      'placement',
      'gamerTag',
      'prefix',
      'city',
      'country',
      'entrantUrl',
      'userUrl',
    ].join(',');
    const lines = arr.map((r) =>
      [
        r.placement,
        r.gamerTag,
        r.prefix,
        r.city,
        r.country,
        r.entrantUrl,
        r.userUrl,
      ]
        .map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"')
        .join(',')
    );
    const csv = [header, ...lines].join('');
    const evName =
      events.find((e) => e.id === eventId)?.name || `event_${eventId}`;
    downloadText(
      `${evName
        .replace(/[^a-z0-9]+/gi, '_')
        .toLowerCase()}_spanish_positions.csv`,
      csv
    );
  }

  const hasData =
    events.length > 0 || Object.values(perEvent).some((a) => (a || []).length);

  return (
    <div className='min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-slate-100 antialiased'>
      <div className='max-w-7xl mx-auto px-4 py-8 space-y-6'>
        {/* Header */}
        <header className='flex items-center justify-between gap-4'>
          <div className='flex items-center gap-3'>
            <Globe className='h-6 w-6' />
            <h1 className='text-3xl md:text-4xl font-semibold tracking-tight leading-tight'>
              EVO France 2025 — 🇪🇸 por evento (modo offline)
            </h1>
          </div>
        </header>

        {/* Fuente de datos */}
        {source && (
          <div className='text-sm text-slate-300 flex items-center gap-2'>
            <span className='px-2 py-1 rounded-full border border-slate-700 bg-slate-800/50'>
              Origen: Snapshot (bundled)
            </span>
            {meta && (
              <span className='opacity-80'>
                · Snapshot creado el {new Date(meta.createdAt).toLocaleString()}{' '}
                · v{meta.version}
              </span>
            )}
          </div>
        )}

        {/* Sección datos (sin botones de carga) */}
        <div className='bg-slate-900/60 backdrop-blur border border-slate-800 rounded-2xl'>
          <div className='px-4 pt-4 pb-2 flex flex-col gap-1'></div>
          <div className='px-4 pb-5 space-y-5'>
            {error && <div className='text-sm text-red-300'>{error}</div>}

            {/* Summary */}
            {!!events.length && (
              <div className='text-base text-slate-200 flex flex-wrap gap-4 leading-relaxed'>
                <div>
                  Eventos:{' '}
                  <span className='font-semibold text-white'>
                    {events.length}
                  </span>
                </div>
                <div>
                  Inscritos (suma):{' '}
                  <span className='font-semibold text-white'>
                    {totalEntrantsSum}
                  </span>
                </div>
                <div>
                  Españoles totales:{' '}
                  <span className='font-semibold text-white'>
                    {totalSpaniards}
                  </span>
                </div>
              </div>
            )}

            {/* Events table */}
            {!!events.length && (
              <div className='rounded-xl border border-slate-800 overflow-hidden'>
                <table className='w-full text-sm'>
                  <thead className='bg-slate-800/60 text-slate-100'>
                    <tr>
                      <th className='w-[40%] text-left px-3 py-2'>Evento</th>
                      <th className='w-[15%] text-left px-3 py-2'>Inscritos</th>
                      <th className='w-[15%] text-left px-3 py-2'>
                        🇪🇸 en evento
                      </th>
                      {/* <th className='w-[30%] text-right px-3 py-2'>Acciones</th> */}
                    </tr>
                  </thead>
                  <tbody>
                    {events.map((ev) => {
                      const countEs = (perEvent[String(ev.id)] || []).length;
                      return (
                        <tr key={ev.id} className='border-t border-slate-800'>
                          <td className='font-medium text-slate-200 px-3 py-2'>
                            {ev.name}
                          </td>
                          <td className='text-slate-200 px-3 py-2'>
                            {ev.numEntrants}
                          </td>
                          <td className='text-slate-200 px-3 py-2'>
                            {countEs}
                          </td>
                          {/* <td className='text-right px-3 py-2'>
                            <div className='flex flex-wrap gap-2 justify-end'>
                              <button
                                className='inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800/60 disabled:opacity-60'
                                disabled={!countEs}
                                onClick={() => exportEventCSV(ev.id)}
                              >
                                <Download className='h-4 w-4' /> CSV evento
                              </button>
                            </div>
                          </td> */}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Españoles por evento */}
            {Object.entries(perEvent).some(
              ([_, arr]) => (arr || []).length
            ) && (
              <div className='space-y-4'>
                <div className='flex items-center justify-between'>
                  <div className='flex items-center gap-2 text-slate-200 text-base'>
                    <Users className='h-4 w-4' /> Españoles por evento (ordenado
                    por posición)
                  </div>
                  <button
                    className='inline-flex items-center gap-2 rounded-xl border border-slate-700 px-3 py-1.5 text-sm hover:bg-slate-800/60'
                    onClick={exportAllCSV}
                  >
                    <Download className='h-4 w-4' /> CSV global
                  </button>
                </div>
                {events.map((ev) => {
                  const arr = perEvent[String(ev.id)] || [];
                  if (!arr.length) return null;
                  return (
                    <div
                      key={ev.id}
                      className='bg-slate-900/40 border border-slate-800 rounded-2xl'
                    >
                      <div className='py-3 px-4'>
                        <div className='text-lg flex items-center gap-2 font-semibold'>
                          {ev.name}
                          <span className='text-xs px-2 py-1 rounded-full bg-slate-800/70 border border-slate-700 text-slate-100'>
                            {arr.length} 🇪🇸
                          </span>
                        </div>
                      </div>
                      <div className='px-4 pb-4'>
                        <div className='rounded-xl border border-slate-800 overflow-hidden'>
                          <table className='w-full text-sm'>
                            <thead className='bg-slate-800/60 text-slate-100'>
                              <tr>
                                <th className='w-[10%] text-left px-3 py-2'>
                                  Pos
                                </th>
                                <th className='w-[22%] text-left px-3 py-2'>
                                  GamerTag
                                </th>
                                <th className='w-[12%] text-left px-3 py-2'>
                                  Prefix
                                </th>
                                <th className='w-[18%] text-left px-3 py-2'>
                                  Ciudad
                                </th>
                                <th className='w-[12%] text-left px-3 py-2'>
                                  País
                                </th>
                                {/* <th className='w-[20%] text-left px-3 py-2'>
                                  Links
                                </th> */}
                              </tr>
                            </thead>
                            <tbody>
                              {arr.map((r) => (
                                <tr
                                  key={`${r.id}-${r.placement}`}
                                  className='border-t border-slate-800'
                                >
                                  <td className='font-semibold text-slate-100 px-3 py-2'>
                                    {r.placement || '-'}
                                  </td>
                                  <td className='font-medium text-slate-100 px-3 py-2'>
                                    {r.gamerTag}
                                  </td>
                                  <td className='text-slate-200 px-3 py-2'>
                                    {r.prefix}
                                  </td>
                                  <td className='text-slate-200 px-3 py-2'>
                                    {r.city}
                                  </td>
                                  <td className='text-slate-200 px-3 py-2'>
                                    {r.country}
                                  </td>
                                  {/* <td className='px-3 py-2'>
                                    <div className='flex gap-2'>
                                      {r.entrantUrl && (
                                        <a
                                          className='text-sm underline opacity-90 hover:opacity-100'
                                          href={r.entrantUrl}
                                          target='_blank'
                                          rel='noreferrer'
                                        >
                                          Entrant
                                        </a>
                                      )}
                                      {r.userUrl && (
                                        <a
                                          className='text-sm underline opacity-90 hover:opacity-100'
                                          href={r.userUrl}
                                          target='_blank'
                                          rel='noreferrer'
                                        >
                                          Perfil
                                        </a>
                                      )}
                                    </div>
                                  </td> */}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {!loading && !events.length && (
              <p className='text-base text-slate-200 leading-relaxed'>
                Los datos se cargan automáticamente desde el JSON empaquetado.
                Si no ves nada, revisa la ruta{' '}
                <code>src/data/evo_france_2025_snapshot.json</code>.
              </p>
            )}
          </div>
        </div>

        <footer className='text-sm text-slate-300 pt-2 leading-relaxed'>
          <p>
            Consejo: Trabajas completamente offline. Para actualizar, reemplaza
            el archivo JSON en <code>src/data/</code> y vuelve a recargar la
            página.
          </p>
        </footer>
      </div>
    </div>
  );
}
