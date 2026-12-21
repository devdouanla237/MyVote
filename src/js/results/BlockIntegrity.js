/** Vérification déterministe de la chaîne du registre. */
export class BlockIntegrity {
  static FIELDS = ['index', 'tokenHash', 'encryptedBallot', 'prevHash', 'timestamp', 'receiptHash'];

  static serialize(block) {
    const ordered = {};
    for (const key of this.FIELDS) ordered[key] = block?.[key];
    return JSON.stringify(ordered);
  }

  static async hash(block) {
    const bytes = new TextEncoder().encode(this.serialize(block));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  static async verify(blocks) {
    if (!Array.isArray(blocks)) return { valid: false, invalidIndex: -1, reason: 'Le registre doit être un tableau.' };
    const seenTokens = new Set();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (!b || b.index !== i || !/^[a-f0-9]{64}$/.test(b.tokenHash || '') ||
        typeof b.encryptedBallot !== 'string' || !b.encryptedBallot ||
        !Number.isInteger(b.timestamp) || !/^[A-Za-z0-9]{16,24}$/.test(b.receiptHash || '')) {
        return { valid: false, invalidIndex: i, reason: 'Format de bloc invalide.' };
      }
      if (seenTokens.has(b.tokenHash)) return { valid: false, invalidIndex: i, reason: 'Jeton déjà utilisé.' };
      seenTokens.add(b.tokenHash);
      const expectedPrev = i === 0 ? 'GENESIS' : await this.hash(blocks[i - 1]);
      if (b.prevHash !== expectedPrev) return { valid: false, invalidIndex: i, reason: 'Empreinte précédente incorrecte.' };
    }
    return {
      valid: true, invalidIndex: null, reason: 'Chaîne valide.', length: blocks.length,
      headHash: blocks.length ? await this.hash(blocks.at(-1)) : 'GENESIS'
    };
  }
}
