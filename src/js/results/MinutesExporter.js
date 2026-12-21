import { BlockIntegrity } from './BlockIntegrity.js';
export class MinutesExporter {
  async build({ election, blocks, results, consensus = null, failures = [] }) {
    const integrity = await BlockIntegrity.verify(blocks);
    return {
      document: 'P2P-VoteEngine — Procès-verbal', version: 1, sessionId: election.sessionId || 'DEMO0001',
      election: {
        title: election.title || 'Scrutin', description: election.description || '', type: election.type,
        choices: election.choices, endAt: election.endAt || null
      },
      generatedAt: new Date().toISOString(), ledger: {
        length: blocks.length, integrity,
        blocks: blocks.map(b => ({ ...b }))
      }, results, consensus, decryptionFailures: failures
    };
  }
  async downloadJSON(data, filename = 'proces-verbal.json') {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    this.download(blob, filename);
  }
  renderHTML(data) {
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const rows = data.results.choices.map(c => `<tr><td>${esc(c.label)}</td><td>${data.results.totals[c.id] || 0}</td><td>${data.results.percentages[c.id] || 0}%</td></tr>`).join('');
    const hashes = data.ledger.blocks.map(b => `<tr><td>${b.index}</td><td>${esc(b.prevHash)}</td><td>${esc(b.receiptHash)}</td><td>${new Date(b.timestamp).toLocaleString('fr-FR')}</td></tr>`).join('');
    return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Procès-verbal — ${esc(data.election.title)}</title><style>
      body{font:14px Arial,sans-serif;color:#172033;margin:24px auto;max-width:980px;padding:0 20px}h1,h2{color:#18264a}.meta{color:#526078}.status{padding:10px;border:1px solid #9ca3af;border-radius:8px}table{width:100%;border-collapse:collapse;margin:14px 0 26px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;overflow-wrap:anywhere}th{background:#eef2f7}.actions{margin:20px 0}button{padding:10px 16px}@media print{body{margin:10mm;max-width:none}.actions{display:none}tr{break-inside:avoid}h2{break-after:avoid}}</style></head><body>
      <div class="actions"><button onclick="window.print()">Imprimer / Enregistrer en PDF</button></div><h1>Procès-verbal du scrutin</h1><h2>${esc(data.election.title)}</h2><p class="meta">Session : ${esc(data.sessionId)} · Généré le ${new Date(data.generatedAt).toLocaleString('fr-FR')}</p><p>${esc(data.election.description)}</p>
      <div class="status">Intégrité de la chaîne : <strong>${data.ledger.integrity.valid ? 'VALIDE' : `ÉCHEC au bloc ${data.ledger.integrity.invalidIndex}`}</strong> — ${data.ledger.length} blocs</div>
      <h2>Résultats</h2><table><thead><tr><th>Choix</th><th>Voix / points</th><th>Pourcentage</th></tr></thead><tbody>${rows}</tbody></table>
      <p>Bulletins exprimés : ${data.results.expressed} · Abstentions : ${data.results.abstentions} · Participation : ${data.results.turnout ?? 'N/D'}%</p>
      <h2>Vérification du registre</h2><table><thead><tr><th>Index</th><th>Empreinte précédente</th><th>Reçu</th><th>Horodatage</th></tr></thead><tbody>${hashes}</tbody></table>
      <p>Empreinte des résultats : ${esc(data.consensus?.resultHash || 'Non calculée')}</p><p>Échecs de déchiffrement : ${data.decryptionFailures.length}</p></body></html>`;
  }
  downloadHTML(data, filename = 'pv.html') { const blob = new Blob([this.renderHTML(data)], { type: 'text/html;charset=utf-8' }); this.download(blob, filename); }
  download(blob, filename) { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
