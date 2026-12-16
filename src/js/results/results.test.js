import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { TallyEngine } from './TallyEngine.js';
import { ResultsCalculator } from './ResultsCalculator.js';
import { BlockIntegrity } from './BlockIntegrity.js';
import { ResultConsensus } from './ResultConsensus.js';

const fixture = JSON.parse(await fs.readFile(new URL('../../../public/data/fake-ledger.json', import.meta.url), 'utf8'));
const engine = new TallyEngine({ decrypt: async (_key, encrypted) => {
  if (encrypted.startsWith('CIPHERTEXT_CORROMPU')) throw new Error('Bulletin corrompu (test).');
  // Les données chiffrées du jeu d'essai sont déjà associées à des choix connus.
  const index = fixture.blocks.findIndex(b => b.encryptedBallot === encrypted);
  const choiceIds = fixture.election.choices.map(c => c.id);
  return JSON.stringify({ choiceId: choiceIds[(index * 7 + Math.floor(index / 4)) % 4], weight: 1 });
}});
const counted = await engine.count(fixture.blocks, fixture.privateKey);
assert.equal(counted.decrypted.length, 58, '58 bulletins valides doivent être déchiffrés');
assert.equal(counted.failures.length, 2, '2 bulletins corrompus doivent être signalés');
assert.equal(counted.chain.valid, false, 'La chaîne altérée doit être signalée');
assert.equal(counted.chain.invalidIndex, 8, 'Le premier bloc altéré doit être localisé');
const calculator = new ResultsCalculator();
const result = calculator.calculate(counted.decrypted, fixture.election, fixture.registeredVoters);
assert.equal(result.validBallots, 58);
assert.equal(result.expressed, 58);
assert.equal(result.votes, 58);
assert.equal(result.turnout, 77.33);
const consensus = await ResultConsensus.compare(result, [{ resultHash: await ResultConsensus.hash(result) }]);
assert.equal(consensus.consistent, true);
const altered = { ...result, totals: { ...result.totals, 'candidate-a': result.totals['candidate-a'] + 1 } };
const mismatch = await ResultConsensus.compare(result, [{ resultHash: await ResultConsensus.hash(altered) }]);
assert.equal(mismatch.consistent, false);
const weighted = calculator.calculate([{choices:['x'],weight:3},{choices:['y'],weight:2}], {type:'weighted',choices:[{id:'x',label:'X'},{id:'y',label:'Y'}]}, 2);
assert.deepEqual(weighted.totals, {x:3,y:2});
const multiple = calculator.calculate([{choices:['x','y'],weight:1}], {type:'multiple',maxChoices:2,choices:[{id:'x',label:'X'},{id:'y',label:'Y'}]}, 1);
assert.equal(multiple.votes, 2);
const good = fixture.blocks.slice(0, 7);
assert.equal((await BlockIntegrity.verify(good)).valid, true);
console.log('M6 tests: OK — déchiffrement isolé, erreur tolérée, chaîne, calcul single/multiple/weighted et cohérence.');
