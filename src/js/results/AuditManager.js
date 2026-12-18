import { BlockIntegrity } from './BlockIntegrity.js';
export class AuditManager {
  async inspect(blocks) {
    const integrity = await BlockIntegrity.verify(blocks);
    return {
      ...integrity, blocks: await Promise.all((blocks || []).map(async (b, i) => ({
        index: b?.index ?? i,
        hash: b ? await BlockIntegrity.hash(b) : '—', timestamp: b?.timestamp ?? null,
        receiptHash: b?.receiptHash ?? '—'
      })))
    };
  }
}

