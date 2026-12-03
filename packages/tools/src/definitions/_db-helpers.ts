/**
 * Lightweight structural helpers for Supabase client interaction inside `@platform/tools`
 * without coupling the package to heavy framework imports.
 */

export interface SupabaseLikeClient {
  from: (table: string) => any;
  rpc: (fn: string, params?: Record<string, unknown>) => Promise<{ data: any; error: any }>;
}

export function asDbClient(dbClient: unknown): SupabaseLikeClient | null {
  if (
    dbClient &&
    typeof dbClient === 'object' &&
    typeof (dbClient as any).from === 'function'
  ) {
    return dbClient as SupabaseLikeClient;
  }
  return null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

export function normalizeSearchText(value?: string | null): string {
  if (!value) return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
