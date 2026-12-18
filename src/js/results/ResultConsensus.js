/** Empreinte canonique des résultats et comparaison des messages RESULT_HASH. */
export class ResultConsensus {
  static remoteResults = new Map();
  static canonical(result) {
    return JSON.stringify({
      type: result.type, totals: Object.fromEntries(Object.entries(result.totals).sort()),
      percentages: Object.fromEntries(Object.entries(result.percentages).sort()), abstentions: result.abstentions,
      expressed: result.expressed, validBallots: result.validBallots, turnout: result.turnout
    });
  }
  static async hash(result) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(this.canonical(result)));
    return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  static async compare(localResult, remoteHashes = []) {
    const resultHash = await this.hash(localResult);
    const peers = remoteHashes.filter(x => x && /^[a-f0-9]{64}$/.test(x.resultHash));
    const matching = peers.filter(x => x.resultHash === resultHash).length;
    return { resultHash, matching, checked: peers.length, consistent: peers.every(x => x.resultHash === resultHash) };
  }
  static attach(router, onUpdate = () => { }) {
    if (!router?.registerHandler) throw new Error('Routeur M1 indisponible.');
    router.registerHandler('RESULT_HASH', message => {
      const { resultHash, ledgerLength } = message.payload || {};
      if (!/^[a-f0-9]{64}$/.test(resultHash || '') || !Number.isInteger(ledgerLength)) return;
      this.remoteResults.set(message.from, { resultHash, ledgerLength, receivedAt: message.timestamp });
      onUpdate([...this.remoteResults.entries()]);
    });
    return () => this.remoteResults.clear();
  }
  static async broadcast(result, router) {
    const resultHash = await this.hash(result);
    if (router?.create && router?.broadcast) {
      const message = router.create('RESULT_HASH', { resultHash, ledgerLength: result.validBallots + result.invalidBallots });
      await router.broadcast(message);
    }
    return resultHash;
  }
}
