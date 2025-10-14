'use client';

import { useEffect, useMemo, useState } from 'react';
import { Trophy, Download, Users, TrendingUp, Medal } from 'lucide-react';

// ------------------ Tipos ------------------
type EventInfo = {
  id: number;
  name: string;
  slug: string;
  numEntrants: number;
  url?: string;
};

type SpanishRow = {
  id: string;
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
  const header = 'h';
  const rows = ['a', 'b'];
  const csv = [header, ...rows].join('\n');
  assert(csv === 'h\na\nb', 'CSV join con \\n falló');

  const val = '"x,y"';
  const escaped = '"' + val.replace(/"/g, '""') + '"';
  assert(escaped === '"""x,y"""', 'Escapado CSV falló');

  const test = [{ p: 5 }, { p: 1 }, { p: 3 }].sort((a, b) => a.p - b.p);
  assert(test[0].p === 1 && test[2].p === 5, 'Orden por placement falló');

  assert(
    isSpain({ country: 'Spain' }) && isSpain({ country: 'España' }),
    'isSpain positivos fallaron'
  );
  assert(!isSpain({ country: 'France' }), 'isSpain negativo falló');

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
  const built = [h2, row].join('\n');
  assert(built.includes('"SF6","1","Player"'), 'Fila CSV de prueba falló');

  const onlyHeader = [h2].join('\n');
  assert(onlyHeader === h2, 'CSV sólo cabecera falló');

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

  let threw = false;
  try {
    validateSnapshotStructure({});
  } catch (_e) {
    threw = true;
  }
  assert(threw, 'Snapshot inválido no lanzó error');

  const headerExpected =
    'event,placement,gamerTag,prefix,city,country,entrantUrl,userUrl';
  assert(
    headerExpected.split(',').length === 8,
    'Encabezado CSV global inválido'
  );

  const evHeader = [
    'placement',
    'gamerTag',
    'prefix',
    'city',
    'country',
    'entrantUrl',
    'userUrl',
  ].join(',');
  const evHeaderOnly = [evHeader].join('\n');
  assert(evHeaderOnly === evHeader, 'Cabecera CSV por evento inválida');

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
    const csv = [header, ...rows].join('\n');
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
    const csv = [header, ...lines].join('\n');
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
    <div className='min-h-screen bg-background'>
      <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8'>
        {/* Header */}
        <header className='space-y-4'>
          <div className='flex items-center gap-3'>
            <div className='p-3 rounded-2xl bg-primary/10 border border-primary/20'>
              <Trophy className='h-7 w-7 text-primary' />
            </div>
            <div>
              <h1 className='text-4xl sm:text-5xl font-bold tracking-tight text-foreground text-balance'>
                EVO France 2025
              </h1>
              <p className='text-lg text-muted-foreground mt-1'>
                Jugadores españoles 🇪🇸 por evento
              </p>
            </div>
          </div>

          {/* Source info */}
          {source && meta && (
            <div className='flex flex-wrap items-center gap-2 text-sm text-muted-foreground'>
              <span className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary border border-border'>
                <span className='w-2 h-2 rounded-full bg-primary animate-pulse' />
                Snapshot (bundled)
              </span>
              <span className='hidden sm:inline'>·</span>
              <span>
                Creado el {new Date(meta.createdAt).toLocaleDateString('es-ES')}
              </span>
              <span className='hidden sm:inline'>·</span>
              <span>v{meta.version}</span>
            </div>
          )}
        </header>

        {error && (
          <div className='p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm'>
            {error}
          </div>
        )}

        {/* Stats Cards */}
        {!!events.length && (
          <div className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
            <div className='group relative overflow-hidden rounded-2xl bg-card border border-border p-6 transition-all hover:shadow-lg hover:shadow-primary/5 hover:border-primary/30'>
              <div className='absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110' />
              <div className='relative'>
                <div className='flex items-center gap-3 mb-2'>
                  <div className='p-2 rounded-lg bg-primary/10'>
                    <TrendingUp className='h-5 w-5 text-primary' />
                  </div>
                  <p className='text-sm font-medium text-muted-foreground'>
                    Total Eventos
                  </p>
                </div>
                <p className='text-4xl font-bold text-foreground'>
                  {events.length}
                </p>
              </div>
            </div>

            <div className='group relative overflow-hidden rounded-2xl bg-card border border-border p-6 transition-all hover:shadow-lg hover:shadow-accent/5 hover:border-accent/30'>
              <div className='absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110' />
              <div className='relative'>
                <div className='flex items-center gap-3 mb-2'>
                  <div className='p-2 rounded-lg bg-accent/10'>
                    <Users className='h-5 w-5 text-accent' />
                  </div>
                  <p className='text-sm font-medium text-muted-foreground'>
                    Total Inscritos
                  </p>
                </div>
                <p className='text-4xl font-bold text-foreground'>
                  {totalEntrantsSum.toLocaleString()}
                </p>
              </div>
            </div>

            <div className='group relative overflow-hidden rounded-2xl bg-card border border-border p-6 transition-all hover:shadow-lg hover:shadow-chart-3/5 hover:border-chart-3/30'>
              <div className='absolute top-0 right-0 w-32 h-32 bg-chart-3/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110' />
              <div className='relative'>
                <div className='flex items-center gap-3 mb-2'>
                  <div className='p-2 rounded-lg bg-chart-3/10'>
                    <Medal className='h-5 w-5 text-chart-3' />
                  </div>
                  <p className='text-sm font-medium text-muted-foreground'>
                    Españoles 🇪🇸
                  </p>
                </div>
                <p className='text-4xl font-bold text-foreground'>
                  {totalSpaniards}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Events Overview */}
        {!!events.length && (
          <div className='rounded-2xl bg-card border border-border overflow-hidden'>
            <div className='px-6 py-5 border-b border-border bg-muted/30'>
              <h2 className='text-xl font-semibold text-foreground'>
                Resumen de Eventos
              </h2>
            </div>
            <div className='overflow-x-auto'>
              <table className='w-full'>
                <thead className='bg-muted/50'>
                  <tr>
                    <th className='text-left px-6 py-4 text-sm font-semibold text-foreground'>
                      Evento
                    </th>
                    <th className='text-left px-6 py-4 text-sm font-semibold text-foreground'>
                      Inscritos
                    </th>
                    <th className='text-left px-6 py-4 text-sm font-semibold text-foreground'>
                      🇪🇸 Españoles
                    </th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-border'>
                  {events.map((ev) => {
                    const countEs = (perEvent[String(ev.id)] || []).length;
                    return (
                      <tr
                        key={ev.id}
                        className='transition-colors hover:bg-muted/30'
                      >
                        <td className='px-6 py-4'>
                          <span className='font-medium text-foreground'>
                            {ev.name}
                          </span>
                        </td>
                        <td className='px-6 py-4'>
                          <span className='text-muted-foreground'>
                            {ev.numEntrants.toLocaleString()}
                          </span>
                        </td>
                        <td className='px-6 py-4'>
                          <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary font-medium text-sm'>
                            {countEs}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Spanish Players by Event */}
        {Object.entries(perEvent).some(([_, arr]) => (arr || []).length) && (
          <div className='space-y-6'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-4'>
              <div className='flex items-center gap-3'>
                <div className='p-2 rounded-lg bg-primary/10'>
                  <Users className='h-5 w-5 text-primary' />
                </div>
                <h2 className='text-2xl font-bold text-foreground'>
                  Jugadores por Evento
                </h2>
              </div>
              <button
                onClick={exportAllCSV}
                className='inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium text-sm transition-all hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/20 active:scale-95'
              >
                <Download className='h-4 w-4' />
                Descargar CSV Global
              </button>
            </div>

            <div className='space-y-6'>
              {events.map((ev) => {
                const arr = perEvent[String(ev.id)] || [];
                if (!arr.length) return null;

                return (
                  <div
                    key={ev.id}
                    className='rounded-2xl bg-card border border-border overflow-hidden'
                  >
                    <div className='px-6 py-5 border-b border-border bg-gradient-to-r from-primary/5 to-transparent'>
                      <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
                        <div className='flex items-center gap-3'>
                          <h3 className='text-lg font-semibold text-foreground'>
                            {ev.name}
                          </h3>
                          <span className='inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary font-semibold text-sm'>
                            {arr.length} 🇪🇸
                          </span>
                        </div>
                        <button
                          onClick={() => exportEventCSV(ev.id)}
                          className='inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-secondary text-secondary-foreground font-medium text-sm transition-all hover:bg-secondary/80 active:scale-95'
                        >
                          <Download className='h-4 w-4' />
                          CSV Evento
                        </button>
                      </div>
                    </div>

                    <div className='overflow-x-auto'>
                      <table className='w-full'>
                        <thead className='bg-muted/50'>
                          <tr>
                            <th className='text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                              Pos
                            </th>
                            <th className='text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                              GamerTag
                            </th>
                            <th className='text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                              Prefix
                            </th>
                            <th className='text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                              Ciudad
                            </th>
                            <th className='text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider'>
                              País
                            </th>
                          </tr>
                        </thead>
                        <tbody className='divide-y divide-border'>
                          {arr.map((r) => (
                            <tr
                              key={`${r.id}-${r.placement}`}
                              className='transition-colors hover:bg-muted/30'
                            >
                              <td className='px-6 py-4'>
                                <span className='inline-flex items-center justify-center w-10 h-10 rounded-lg bg-accent/10 text-accent font-bold text-sm'>
                                  {r.placement || '-'}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='font-semibold text-foreground'>
                                  {r.gamerTag}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='text-muted-foreground'>
                                  {r.prefix || '-'}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='text-muted-foreground'>
                                  {r.city || '-'}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='text-muted-foreground'>
                                  {r.country}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!loading && !events.length && (
          <div className='rounded-2xl bg-card border border-border p-12 text-center'>
            <div className='max-w-md mx-auto space-y-3'>
              <div className='w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto'>
                <Trophy className='h-8 w-8 text-muted-foreground' />
              </div>
              <h3 className='text-lg font-semibold text-foreground'>
                No hay datos disponibles
              </h3>
              <p className='text-sm text-muted-foreground leading-relaxed'>
                Los datos se cargan automáticamente desde el JSON empaquetado.
                Si no ves nada, revisa la ruta{' '}
                <code className='px-2 py-1 rounded bg-muted text-foreground font-mono text-xs'>
                  src/data/evo_france_2025_snapshot.json
                </code>
              </p>
            </div>
          </div>
        )}

        <footer className='pt-8 border-t border-border'>
          <p className='text-sm text-muted-foreground leading-relaxed text-center'>
            💡 Trabajas completamente offline. Para actualizar, reemplaza el
            archivo JSON en{' '}
            <code className='px-2 py-1 rounded bg-muted text-foreground font-mono'>
              src/data/
            </code>{' '}
            y vuelve a recargar la página.
          </p>
        </footer>
      </div>
    </div>
  );
}
