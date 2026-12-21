import { TallyEngine } from './TallyEngine.js';
import { ResultsCalculator } from './ResultsCalculator.js';
import { ResultConsensus } from './ResultConsensus.js';
import { ChartRenderer } from './ChartRenderer.js';
import { AuditManager } from './AuditManager.js';
import { MinutesExporter } from './MinutesExporter.js';

class ResultsPage {
  constructor() {
    this.data = null; this.tally = null; this.results = null; this.consensus = null; this.audit = null;
    this.engine = new TallyEngine(); this.calculator = new ResultsCalculator();
    this.auditManager = new AuditManager(); this.exporter = new MinutesExporter();
    this.bind();
  }
  bind() {
    document.querySelector('#loadDemo')?.addEventListener('click', () => this.loadDemo());
    document.querySelector('#runTally')?.addEventListener('click', () => this.run());
    document.querySelector('#exportJson')?.addEventListener('click', () => this.export('json'));
    document.querySelector('#exportHtml')?.addEventListener('click', () => this.export('html'));
    document.querySelector('#verifyChain')?.addEventListener('click', () => this.verify());
    document.querySelector('#printPv')?.addEventListener('click', () => window.print());
    this.setStatus('Charge un jeu de données pour commencer.', 'info');
  }
  setStatus(message, type = 'info') { const el = document.querySelector('#status'); if (el) { el.textContent = message; el.dataset.state = type; } }
  async loadDemo() {
    try {
      const response = await fetch('./data/fake-ledger.json'); if (!response.ok) throw new Error('Fichier de démonstration introuvable.');
      this.data = await response.json(); document.querySelector('#electionTitle').textContent = this.data.election.title;
      document.querySelector('#sessionId').textContent = this.data.election.sessionId;
      document.querySelector('#blockCount').textContent = this.data.blocks.length;
      document.querySelector('#registeredCount').textContent = this.data.registeredVoters;
      document.querySelector('#runTally').disabled = false; this.setStatus('Jeu de démonstration chargé : 60 blocs, dont 2 bulletins corrompus.', 'success');
    } catch (e) { this.setStatus(e.message, 'danger'); }
  }
  async run() {
    if (!this.data) return this.setStatus('Charge d’abord les données.', 'warning');
    this.setStatus('Déchiffrement des bulletins en cours…');
    try {
      this.tally = await this.engine.count(this.data.blocks, this.data.privateKey);
      this.results = this.calculator.calculate(this.tally.decrypted, this.data.election, this.data.registeredVoters);
      this.consensus = await ResultConsensus.compare(this.results, [...ResultConsensus.remoteResults.values()]);
      this.renderResults(); this.setStatus(`${this.tally.decrypted.length} bulletins déchiffrés ; ${this.tally.failures.length} échec(s).`, 'success');
    } catch (e) { this.setStatus(`Erreur : ${e.message}`, 'danger'); }
  }
  renderResults() {
    const r = this.results;
    document.querySelector('#expressed').textContent = r.expressed;
    document.querySelector('#abstentions').textContent = r.abstentions;
    document.querySelector('#turnout').textContent = r.turnout === null ? 'N/D' : `${r.turnout}%`;
    document.querySelector('#validCount').textContent = this.tally.decrypted.length;
    document.querySelector('#failedCount').textContent = this.tally.failures.length;
    const tbody = document.querySelector('#resultsRows');
    tbody.innerHTML = r.choices.map(c => `<tr><td>${this.escape(c.label)}</td><td>${r.totals[c.id] || 0}</td><td>${r.percentages[c.id] || 0}%</td></tr>`).join('');
    ChartRenderer.pie(document.querySelector('#pieChart'), r); ChartRenderer.bars(document.querySelector('#barChart'), r);
    document.querySelector('#resultHash').textContent = this.consensus.resultHash;
    document.querySelector('#consensusStatus').textContent = `${this.consensus.matching} nœud(s) concordant(s) sur ${this.consensus.checked} nœud(s) distant(s) vérifié(s).`;
    document.querySelector('#consensusStatus').dataset.state = this.consensus.consistent ? 'success' : 'danger';
    document.querySelector('#failures').innerHTML = this.tally.failures.length ? this.tally.failures.map(f => `<li>Bloc ${f.index} : ${this.escape(f.reason)}</li>`).join('') : '<li>Aucun échec de déchiffrement.</li>';
    document.querySelector('#resultsPanel').hidden = false;
  }
  async verify() {
    if (!this.data) return this.setStatus('Charge d’abord les données.', 'warning');
    this.audit = await this.auditManager.inspect(this.data.blocks);
    const el = document.querySelector('#auditStatus');
    el.textContent = this.audit.valid ? `Chaîne valide — ${this.audit.length} blocs.` : `Chaîne invalide au bloc ${this.audit.invalidIndex} : ${this.audit.reason}`;
    el.dataset.state = this.audit.valid ? 'success' : 'danger';
    document.querySelector('#auditRows').innerHTML = this.audit.blocks.map(b => `<tr><td>${b.index}</td><td class="hash-cell">${this.escape(b.hash)}</td><td>${b.timestamp ? new Date(b.timestamp).toLocaleString('fr-FR') : '—'}</td></tr>`).join('');
    document.querySelector('#auditPanel').hidden = false;
  }
  async export(format) {
    if (!this.data || !this.results) return this.setStatus('Effectue le dépouillement avant l’export.', 'warning');
    const pv = await this.exporter.build({ election: this.data.election, blocks: this.data.blocks, results: this.results, consensus: this.consensus, failures: this.tally.failures });
    if (format === 'json') await this.exporter.downloadJSON(pv, `pv-${this.data.election.sessionId}.json`);
    else this.exporter.downloadHTML(pv, 'pv.html');
  }
  escape(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
}
new ResultsPage();
