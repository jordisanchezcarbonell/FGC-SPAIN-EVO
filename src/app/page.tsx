'use client';

import { useEffect, useMemo, useState } from 'react';
import { Trophy, Download, Users, TrendingUp, Medal } from 'lucide-react';
import snapshotData from '@/data/evo_france_2025_snapshot.json';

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

// JSON estático empaquetado en el bundle (sin fetch)
const SNAPSHOT: Snapshot = snapshotData as Snapshot;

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
  const [loading] = useState(false); // ya no hay carga asíncrona
  const [error, setError] = useState('');

  const [events] = useState<EventInfo[]>(SNAPSHOT.events || []);
  const [perEvent] = useState<Record<string, SpanishRow[]>>(
    SNAPSHOT.perEvent || {}
  );
  const [meta] = useState<Snapshot['meta'] | null>(SNAPSHOT.meta || null);
  const [source] = useState<'bundled' | null>('bundled');

  useEffect(() => {
    try {
      runSelfTests();
      validateSnapshotStructure(SNAPSHOT);
    } catch (e: any) {
      setError(e.message || String(e));
    }
  }, []);

  const totalEntrantsSum = useMemo(
    () =>
      (SNAPSHOT.events || []).reduce((acc, e) => acc + (e.numEntrants || 0), 0),
    []
  );
  const totalSpaniards = useMemo(
    () =>
      Object.values(SNAPSHOT.perEvent || {}).reduce(
        (acc, arr) => acc + arr.length,
        0
      ),
    []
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
      <div className='max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-6 sm:space-y-8'>
        {/* Header */}
        <header className='space-y-3 sm:space-y-4'>
          <div className='flex items-start gap-3'>
            <div className='p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-primary/10 border border-primary/20 shrink-0'>
              <Trophy className='h-6 w-6 sm:h-7 sm:w-7 text-primary' />
            </div>
            <div className='min-w-0 flex-1'>
              <h1 className='text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground text-balance leading-tight'>
                EVO France 2025
              </h1>
              <p className='text-sm sm:text-lg text-muted-foreground mt-1'>
                Jugadores españoles 🇪🇸 por evento
              </p>
            </div>
          </div>

          {/* Source info */}
          {source && meta && (
            <div className='flex flex-wrap items-center gap-2 text-xs sm:text-sm text-muted-foreground'>
              <span className='inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-secondary border border-border'>
                <span className='w-2 h-2 rounded-full bg-primary animate-pulse' />
                <span className='whitespace-nowrap'>Snapshot (bundled)</span>
              </span>
              <span className='hidden sm:inline'>·</span>
              <span className='whitespace-nowrap'>
                Creado el {new Date(meta.createdAt).toLocaleDateString('es-ES')}
              </span>
              <span className='hidden sm:inline'>·</span>
              <span>v{meta.version}</span>
            </div>
          )}
        </header>

        {error && (
          <div className='p-3 sm:p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs sm:text-sm'>
            {error}
          </div>
        )}

        {/* Stats Cards */}
        {!!events.length && (
          <div className='grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4'>
            <div className='group relative overflow-hidden rounded-xl sm:rounded-2xl bg-card border border-border p-4 sm:p-6 transition-all hover:shadow-lg hover:shadow-primary/5 hover:border-primary/30'>
              <div className='absolute top-0 right-0 w-24 h-24 sm:w-32 sm:h-32 bg-primary/5 rounded-full -mr-12 sm:-mr-16 -mt-12 sm:-mt-16 transition-transform group-hover:scale-110' />
              <div className='relative'>
                <div className='flex items-center gap-2 sm:gap-3 mb-1.5 sm:mb-2'>
                  <div className='p-1.5 sm:p-2 rounded-lg bg-primary/10'>
                    <TrendingUp className='h-4 w-4 sm:h-5 sm:w-5 text-primary' />
                  </div>
                  <p className='text-xs sm:text-sm font-medium text-muted-foreground'>
                    Total Eventos
                  </p>
                </div>
                <p className='text-3xl sm:text-4xl font-bold text-foreground'>
                  {events.length}
                </p>
              </div>
            </div>

            <div className='group relative overflow-hidden rounded-xl sm:rounded-2xl bg-card border border-border p-4 sm:p-6 transition-all hover:shadow-lg hover:shadow-accent/5 hover:border-accent/30'>
              <div className='absolute top-0 right-0 w-24 h-24 sm:w-32 sm:h-32 bg-accent/5 rounded-full -mr-12 sm:-mr-16 -mt-12 sm:-mt-16 transition-transform group-hover:scale-110' />
              <div className='relative'>
                <div className='flex items-center gap-2 sm:gap-3 mb-1.5 sm:mb-2'>
                  <div className='p-1.5 sm:p-2 rounded-lg bg-accent/10'>
                    <Users className='h-4 w-4 sm:h-5 sm:w-5 text-accent' />
                  </div>
                  <p className='text-xs sm:text-sm font-medium text-muted-foreground'>
                    Total Inscritos
                  </p>
                </div>
                <p className='text-3xl sm:text-4xl font-bold text-foreground'>
                  {totalEntrantsSum.toLocaleString()}
                </p>
              </div>
            </div>

            <div className='group relative overflow-hidden rounded-xl sm:rounded-2xl bg-card border border-border p-4 sm:p-6 transition-all hover:shadow-lg hover:shadow-chart-3/5 hover:border-chart-3/30'>
              <div className='absolute top-0 right-0 w-24 h-24 sm:w-32 sm:h-32 bg-chart-3/5 rounded-full -mr-12 sm:-mr-16 -mt-12 sm:-mt-16 transition-transform group-hover:scale-110' />
              <div className='relative'>
                <div className='flex items-center gap-2 sm:gap-3 mb-1.5 sm:mb-2'>
                  <div className='p-1.5 sm:p-2 rounded-lg bg-chart-3/10'>
                    <Medal className='h-4 w-4 sm:h-5 sm:w-5 text-chart-3' />
                  </div>
                  <p className='text-xs sm:text-sm font-medium text-muted-foreground'>
                    Españoles 🇪🇸
                  </p>
                </div>
                <p className='text-3xl sm:text-4xl font-bold text-foreground'>
                  {totalSpaniards}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Events Overview */}
        {!!events.length && (
          <div className='rounded-xl sm:rounded-2xl bg-card border border-border overflow-hidden'>
            <div className='px-4 sm:px-6 py-4 sm:py-5 border-b border-border bg-muted/30'>
              <h2 className='text-lg sm:text-xl font-semibold text-foreground'>
                Resumen de Eventos
              </h2>
            </div>
            <div className='overflow-x-auto'>
              <table className='w-full min-w-[500px]'>
                <thead className='bg-muted/50'>
                  <tr>
                    <th className='text-left px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-semibold text-foreground'>
                      Evento
                    </th>
                    <th className='text-left px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-semibold text-foreground'>
                      Inscritos
                    </th>
                    <th className='text-left px-4 sm:px-6 py-3 sm:py-4 text-xs sm:text-sm font-semibold text-foreground'>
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
                        <td className='px-4 sm:px-6 py-3 sm:py-4'>
                          <span className='font-medium text-foreground text-sm sm:text-base'>
                            {ev.name}
                          </span>
                        </td>
                        <td className='px-4 sm:px-6 py-3 sm:py-4'>
                          <span className='text-muted-foreground text-sm sm:text-base'>
                            {ev.numEntrants.toLocaleString()}
                          </span>
                        </td>
                        <td className='px-4 sm:px-6 py-3 sm:py-4'>
                          <span className='inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-primary/10 text-primary font-medium text-xs sm:text-sm'>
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

        {/* Españoles por evento */}
        {Object.entries(perEvent).some(([, arr]) => (arr || []).length) && (
          <div className='space-y-5 sm:space-y-6'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4'>
              <div className='flex items-center gap-2 sm:gap-3'>
                <div className='p-1.5 sm:p-2 rounded-lg bg-primary/10'>
                  <Users className='h-4 w-4 sm:h-5 sm:w-5 text-primary' />
                </div>
                <h2 className='text-xl sm:text-2xl font-bold text-foreground'>
                  Jugadores por Evento
                </h2>
              </div>
              <button
                onClick={exportAllCSV}
                className='inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-primary text-primary-foreground font-medium text-sm transition-all hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/20 active:scale-95 w-full sm:w-auto'
              >
                <Download className='h-4 w-4' />
                <span className='whitespace-nowrap'>Descargar CSV Global</span>
              </button>
            </div>

            <div className='space-y-5 sm:space-y-6'>
              {events.map((ev) => {
                const arr = perEvent[String(ev.id)] || [];
                if (!arr.length) return null;

                return (
                  <div
                    key={ev.id}
                    className='rounded-xl sm:rounded-2xl bg-card border border-border overflow-hidden'
                  >
                    <div className='px-4 sm:px-6 py-4 sm:py-5 border-b border-border bg-gradient-to-r from-primary/5 to-transparent'>
                      <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-3'>
                        <div className='flex items-center gap-2 sm:gap-3 flex-wrap'>
                          <h3 className='text-base sm:text-lg font-semibold text-foreground'>
                            {ev.name}
                          </h3>
                          <span className='inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-primary/10 text-primary font-semibold text-xs sm:text-sm'>
                            {arr.length} 🇪🇸
                          </span>
                        </div>
                        <button
                          onClick={() => exportEventCSV(ev.id)}
                          className='inline-flex items-center justify-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-secondary text-secondary-foreground font-medium text-xs sm:text-sm transition-all hover:bg-secondary/80 active:scale-95 w-full sm:w-auto'
                        >
                          <Download className='h-3.5 w-3.5 sm:h-4 sm:w-4' />
                          <span className='whitespace-nowrap'>CSV Evento</span>
                        </button>
                      </div>
                    </div>

                    {/* Tabla desktop */}
                    <div className='hidden md:block overflow-x-auto'>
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
                                <span className='font-semibold text-foreground text-base'>
                                  {r.gamerTag}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='text-muted-foreground text-sm'>
                                  {r.prefix || '-'}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='text-muted-foreground text-sm'>
                                  {r.city || '-'}
                                </span>
                              </td>
                              <td className='px-6 py-4'>
                                <span className='text-muted-foreground text-sm'>
                                  {r.country}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Tarjetas móviles */}
                    <div className='md:hidden divide-y divide-border bg-muted/20'>
                      {arr.map((r) => (
                        <div
                          key={`${r.id}-${r.placement}`}
                          className='p-5 space-y-4 hover:bg-muted/40 transition-all active:bg-muted/60'
                        >
                          {/* Header con posición y país */}
                          <div className='flex items-start justify-between gap-3'>
                            <div className='flex items-center gap-3'>
                              <div className='relative'>
                                <div className='absolute inset-0 bg-gradient-to-br from-accent/20 to-accent/5 rounded-2xl blur-sm' />
                                <div className='relative flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-accent/10 to-accent/5 border-2 border-accent/30'>
                                  <span className='text-2xl font-black text-accent'>
                                    {r.placement || '-'}
                                  </span>
                                </div>
                              </div>
                              <div>
                                <div className='text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5'>
                                  Posición
                                </div>
                                <div className='text-lg font-black text-foreground'>
                                  #{r.placement || 'N/A'}
                                </div>
                              </div>
                            </div>
                            <div className='inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/30 backdrop-blur-sm'>
                              <span className='text-xs font-bold text-primary'>
                                {r.country}
                              </span>
                            </div>
                          </div>

                          {/* GamerTag destacado */}
                          <div className='space-y-1.5 pb-3 border-b border-border/50'>
                            <div className='text-[10px] font-bold text-muted-foreground uppercase tracking-widest'>
                              GamerTag
                            </div>
                            <div className='text-xl font-black text-foreground tracking-tight'>
                              {r.gamerTag}
                            </div>
                          </div>

                          {/* Grid de información */}
                          <div className='grid grid-cols-2 gap-4'>
                            <div className='space-y-1.5'>
                              <div className='text-[10px] font-bold text-muted-foreground uppercase tracking-widest'>
                                Prefix
                              </div>
                              <div className='text-base font-bold text-foreground'>
                                {r.prefix || (
                                  <span className='text-muted-foreground/50'>
                                    Sin prefix
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className='space-y-1.5'>
                              <div className='text-[10px] font-bold text-muted-foreground uppercase tracking-widest'>
                                Ciudad
                              </div>
                              <div className='text-base font-bold text-foreground'>
                                {r.city || (
                                  <span className='text-muted-foreground/50'>
                                    -
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!loading && !events.length && (
          <div className='rounded-xl sm:rounded-2xl bg-card border border-border p-8 sm:p-12 text-center'>
            <div className='max-w-md mx-auto space-y-3'>
              <div className='w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto'>
                <Trophy className='h-6 w-6 sm:h-8 sm:w-8 text-muted-foreground' />
              </div>
              <h3 className='text-base sm:text-lg font-semibold text-foreground'>
                No hay datos disponibles
              </h3>
              <p className='text-xs sm:text-sm text-muted-foreground leading-relaxed'>
                Los datos se cargan automáticamente desde el JSON empaquetado.
                Si no ves nada, revisa la ruta{' '}
                <code className='px-2 py-1 rounded bg-muted text-foreground font-mono text-xs break-all'>
                  src/data/evo_france_2025_snapshot.json
                </code>
              </p>
            </div>
          </div>
        )}

        <footer className='pt-6 sm:pt-8 border-t border-border'>
          <p className='text-xs sm:text-sm text-muted-foreground leading-relaxed text-center px-2'>
            💡 Trabajas completamente offline. Para actualizar, reemplaza el
            archivo JSON en{' '}
            <code className='px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-xs break-all'>
              src/data/
            </code>{' '}
            y vuelve a recargar la página.
          </p>
        </footer>
      </div>
    </div>
  );
}
