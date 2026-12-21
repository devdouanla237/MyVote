import { decryptBallot } from '../crypto/ballot.js';
import { BlockIntegrity } from './BlockIntegrity.js';

/** Déchiffre les bulletins indépendamment : un bloc en échec n'interrompt pas le lot. */
export class TallyEngine {
  constructor({ decrypt = decryptBallot } = {}) { this.decrypt = decrypt; }

  normalizeBallot(value) {
    let ballot = value;
    if (typeof value === 'string') {
      try { ballot = JSON.parse(value); } catch { ballot = { choiceId: value }; }
    }
    if (typeof ballot === 'string') ballot = { choiceId: ballot };
    if (!ballot || typeof ballot !== 'object') throw new Error('Contenu de bulletin illisible.');
    const choices = Array.isArray(ballot.choices) ? ballot.choices :
      (Array.isArray(ballot.choiceIds) ? ballot.choiceIds :
        (ballot.choiceId != null ? [ballot.choiceId] : ballot.choice != null ? [ballot.choice] : []));
    return { choices: choices.map(String), weight: Number(ballot.weight ?? ballot.voterWeight ?? 1) };
  }

  async count(blocks, privateKeyJwk) {
    if (!Array.isArray(blocks)) throw new TypeError('Le registre est invalide.');
    const chain = await BlockIntegrity.verify(blocks);
    const decrypted = [], failures = [];
    for (const block of blocks) {
      try {
        if (!block || typeof block.encryptedBallot !== 'string') throw new Error('Bloc ou bulletin absent.');
        const clear = await this.decrypt(privateKeyJwk, block.encryptedBallot);
        const ballot = this.normalizeBallot(clear);
        decrypted.push({
          index: block.index, choices: ballot.choices, weight: ballot.weight,
          timestamp: block.timestamp, receiptHash: block.receiptHash
        });
      } catch (error) {
        failures.push({ index: Number.isInteger(block?.index) ? block.index : -1, reason: error.message || 'Déchiffrement impossible.' });
      }
    }
    return { decrypted, failures, chain };
  }
}
