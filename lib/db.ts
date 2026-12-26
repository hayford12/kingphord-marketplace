import postgres from 'postgres';

const make = () => {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  // prepare: false keeps it working behind a connection pooler
  return postgres(url, { max: 8, prepare: false, transform: postgres.camel, onnotice() {} });
};
type Sql = ReturnType<typeof make>;
const g = globalThis as unknown as { kpSql?: Sql };
/** Connects on first use, so the app can be built without a database. */
export const sql: Sql = new Proxy((() => {}) as unknown as Sql, {
  apply: (_t, _s, args) => ((g.kpSql ??= make()) as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_t, k) => Reflect.get((g.kpSql ??= make()) as object, k),
});
export type Tx = postgres.TransactionSql;
export type Db = Sql | Tx;
