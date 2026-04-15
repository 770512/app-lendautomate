/**
 * Reusable mock factory for Drizzle ORM `getDb()` chains.
 *
 * Usage in test files:
 *
 *   import { vi } from "vitest";
 *   const { mockDb, resetMockDb, setSelectResult, setInsertResult, setUpdateResult }
 *     = vi.hoisted(() => require("./__test_utils__/mockDb").createMockDb());
 *
 *   vi.mock("./db", () => ({
 *     db: mockDb,
 *     getDb: vi.fn().mockResolvedValue(mockDb),
 *     stampTenantActivity: vi.fn(),
 *     ...otherExports,
 *   }));
 *
 * Chain patterns supported:
 *   db.select({}).from().where().orderBy().limit().offset()  → array
 *   db.select({}).from().where().limit()                     → array
 *   db.insert().values().returning()                         → array
 *   db.update().set().where().returning()                    → array
 *   db.delete().where()                                      → void
 */
import { vi } from "vitest";

export function createMockDb() {
  // Stores for per-test result overrides
  let _selectResult: any[] = [];
  let _insertResult: any[] = [];
  let _updateResult: any[] = [];

  function setSelectResult(val: any[]) { _selectResult = val; }
  function setInsertResult(val: any[]) { _insertResult = val; }
  function setUpdateResult(val: any[]) { _updateResult = val; }

  function buildSelectChain() {
    const chain: any = {};
    chain.from = vi.fn().mockReturnValue(chain);
    chain.where = vi.fn().mockReturnValue(chain);
    chain.orderBy = vi.fn().mockReturnValue(chain);
    chain.limit = vi.fn().mockReturnValue(chain);
    chain.offset = vi.fn().mockReturnValue(chain);
    // Make the chain itself thenable so `await db.select().from()...` resolves
    chain.then = (resolve: any, reject: any) => Promise.resolve(_selectResult).then(resolve, reject);
    return chain;
  }

  function buildInsertChain() {
    const chain: any = {};
    chain.values = vi.fn().mockReturnValue(chain);
    chain.returning = vi.fn().mockReturnValue(chain);
    chain.$returningId = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: any, reject: any) => Promise.resolve(_insertResult).then(resolve, reject);
    return chain;
  }

  function buildUpdateChain() {
    const chain: any = {};
    chain.set = vi.fn().mockReturnValue(chain);
    chain.where = vi.fn().mockReturnValue(chain);
    chain.returning = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: any, reject: any) => Promise.resolve(_updateResult).then(resolve, reject);
    return chain;
  }

  function buildDeleteChain() {
    const chain: any = {};
    chain.where = vi.fn().mockReturnValue(chain);
    chain.then = (resolve: any, reject: any) => Promise.resolve(undefined).then(resolve, reject);
    return chain;
  }

  const mockDb = {
    select: vi.fn().mockImplementation(() => buildSelectChain()),
    insert: vi.fn().mockImplementation(() => buildInsertChain()),
    update: vi.fn().mockImplementation(() => buildUpdateChain()),
    delete: vi.fn().mockImplementation(() => buildDeleteChain()),
    query: {},
    transaction: vi.fn().mockImplementation(async (fn: any) => {
      return fn({
        select: vi.fn().mockImplementation(() => buildSelectChain()),
        insert: vi.fn().mockImplementation(() => buildInsertChain()),
        update: vi.fn().mockImplementation(() => buildUpdateChain()),
        delete: vi.fn().mockImplementation(() => buildDeleteChain()),
      });
    }),
  };

  function resetMockDb() {
    _selectResult = [];
    _insertResult = [];
    _updateResult = [];
    vi.clearAllMocks();
  }

  return {
    mockDb,
    resetMockDb,
    setSelectResult,
    setInsertResult,
    setUpdateResult,
  };
}
