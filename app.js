const LOCAL_KEY = 'mon_hub_local_items_v1';

const app = {
  tab: 'cours',
  githubItems: [],
  localItems: JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'),
  openCardId: null,

  async init() {
    this.setTab('cours', false);
    try {
      const res = await fetch('data/manifest.json?v=' + Date.now());
      if (res.ok) {
        const files = await res.json();
        const loaded = await Promise.all(
          files.map(async (path) => {
            try {
              const r = await fetch(path + '?v=' + Date.now());
              return r.ok ? await r.json() : null;
            } catch {
              return null;
            }
          })
        );
        this.githubItems = loaded.filter(Boolean);
      }
    } catch {
      console.log('Aucun manifest GitHub chargé pour le moment.');
    }
    this.render();
  },

  allItems() {
    const map = new Map();
    [...this.githubItems, ...this.localItems].forEach(item => {
      if (item && item.id) map.set(item.id, item);
    });
    return Array.from(map.values());
  },

  setTab(tab, rerender = true) {
    this.tab = tab;
    this.openCardId = null;
    ['cours', 'sport', 'perso'].forEach(t => {
      const btn = document.getElementById('tab-' + t);
      if (!btn) return;
      if (t === tab) {
        btn.className = 'px-3 py-1.5 rounded-lg text-sm font-semibold bg-slate-800 text-white';
      } else {
        btn.className = 'px-3 py-1.5 rounded-lg text-sm font-medium text-slate-400 hover:text-white';
      }
    });
    if (rerender) this.render();
  },

  openImport() {
    document.getElementById('import-error').classList.add('hidden');
    document.getElementById('import-modal').classList.remove('hidden');
    document.getElementById('import-modal').classList.add('flex');
  },

  closeImport() {
    document.getElementById('import-modal').classList.add('hidden');
    document.getElementById('import-modal').classList.remove('flex');
  },

  handleImport() {
    const raw = document.getElementById('import-textarea').value.trim();
    const errEl = document.getElementById('import-error');
    try {
      const obj = JSON.parse(raw);
      if (!obj.type || !['cours', 'sport', 'perso'].includes(obj.type)) {
        throw new Error('Le champ "type" doit être "cours", "sport" ou "perso".');
      }
      if (!obj.id) obj.id = obj.type + '-' + Date.now();
      this.localItems = this.localItems.filter(i => i.id !== obj.id);
      this.localItems.unshift(obj);
      localStorage.setItem(LOCAL_KEY, JSON.stringify(this.localItems));
      document.getElementById('import-textarea').value = '';
      this.closeImport();
      this.setTab(obj.type);
    } catch (e) {
      errEl.textContent = 'Erreur JSON : ' + e.message;
      errEl.classList.remove('hidden');
    }
  },

  exportLocal() {
    const data = JSON.stringify(this.allItems(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mon-hub-sauvegarde.json';
    a.click();
  },

  toggleCard(id) {
    this.openCardId = this.openCardId === id ? null : id;
    this.render();
  },

  render() {
    const q = (document.getElementById('search-input')?.value || '').toLowerCase();
    const items = this.allItems().filter(i => {
      if (i.type !== this.tab) return false;
      return JSON.stringify(i).toLowerCase().includes(q);
    });

    const container = document.getElementById('app-content');
    if (items.length === 0) {
      container.innerHTML = `
        <div class="text-center py-16 border border-dashed border-slate-800 rounded-2xl text-slate-400">
          <p class="text-sm">Aucun élément dans <strong>${this.tab}</strong> pour le moment.</p>
          <button onclick="app.openImport()" class="mt-3 text-xs text-sky-400 hover:underline">+ Importer un bloc JSON</button>
        </div>`;
      return;
    }

    if (this.tab === 'cours') {
      container.innerHTML = `<div class="grid gap-4">${items.map(c => {
        const isOpen = this.openCardId === c.id;
        return `
          <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div class="flex flex-wrap items-start justify-between gap-2 cursor-pointer" onclick="app.toggleCard('${c.id}')">
              <div>
                <span class="text-xs px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">${c.matiere || 'Matière'}</span>
                <h2 class="text-lg font-semibold mt-1.5">${c.chapitre || c.titre || 'Sans titre'}</h2>
                <p class="text-xs text-slate-400 mt-1">${(c.flashcards || []).length} flashcards • ${(c.exercices || []).length} exercices</p>
              </div>
              <span class="text-xs text-slate-400">${isOpen ? 'Réduire ▲' : 'Ouvrir ▼'}</span>
            </div>
            ${isOpen ? `
              <div class="mt-5 pt-4 border-t border-slate-800 space-y-5 text-sm">
                ${c.fiche ? `
                  <div>
                    <h3 class="font-semibold text-emerald-400 mb-1">Fiche de révision</h3>
                    <p class="text-slate-300 leading-relaxed">${c.fiche.resume || ''}</p>
                    ${(c.fiche.formules || []).length ? `<ul class="mt-2 space-y-1 font-mono text-xs text-amber-300 bg-slate-950 p-3 rounded-xl border border-slate-800">${c.fiche.formules.map(f => `<li>• ${f}</li>`).join('')}</ul>` : ''}
                  </div>` : ''}
                ${(c.flashcards || []).length ? `
                  <div>
                    <h3 class="font-semibold text-sky-400 mb-2">Flashcards (clique pour révéler)</h3>
                    <div class="grid sm:grid-cols-2 gap-2">
                      ${c.flashcards.map(fc => `
                        <details class="bg-slate-950 border border-slate-800 rounded-xl p-3 cursor-pointer">
                          <summary class="font-medium text-slate-200">${fc.q}</summary>
                          <p class="mt-2 text-emerald-300 text-xs">${fc.a}</p>
                        </details>`).join('')}
                    </div>
                  </div>` : ''}
                ${(c.exercices || []).length ? `
                  <div>
                    <h3 class="font-semibold text-rose-400 mb-2">Exercices</h3>
                    <div class="space-y-2">
                      ${c.exercices.map(ex => `
                        <details class="bg-slate-950 border border-slate-800 rounded-xl p-3 cursor-pointer">
                          <summary class="text-slate-200"><span class="text-[11px] uppercase px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 mr-2">${ex.niveau || 'exo'}</span>${ex.enonce}</summary>
                          <p class="mt-2 text-slate-400 text-xs border-t border-slate-800 pt-2"><strong>Corrigé :</strong> ${ex.corrige}</p>
                        </details>`).join('')}
                    </div>
                  </div>` : ''}
              </div>
            ` : ''}
          </div>`;
      }).join('')}</div>`;
      return;
    }

   if (this.tab === 'sport') {
      const badge = (label, val) => {
        if (!val) return '';
        const v = String(val).toLowerCase();
        const style =
          v === 'ok' || v === 'oui'
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
            : v === 'partiel' || v === 'moyen'
              ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
              : 'bg-slate-800 text-slate-400 border-slate-700';
        return `<span class="text-xs px-2 py-0.5 rounded-full border ${style}">${label} : ${val}</span>`;
      };

      container.innerHTML = `<div class="grid gap-4">${items.map(s => `
        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div class="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">${s.discipline || 'Bilan hebdo'}</span>
            <span>${s.date || ''}</span>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="font-semibold text-base">${s.support || s.titre || 'Semaine'}</h3>
            <div class="flex items-center gap-1.5">
              ${badge('PPG', s.ppg)}
              ${badge('Krav', s.krav)}
            </div>
          </div>
          ${s.notes ? `<p class="text-sm text-slate-300 mt-3 leading-relaxed">${s.notes}</p>` : ''}
        </div>`).join('')}</div>`;
      return;
     // Onglet Perso : notes classiques + sous-dossier "Orientation"
    const badgeCat = (cat) => {
      const c = String(cat || '').toLowerCase();
      if (c.includes('priorit')) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30';
      if (c.includes('secours')) return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
      if (c.includes('sécurit') || c.includes('securit')) return 'bg-sky-500/20 text-sky-300 border-sky-500/30';
      return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
    };

    const getLocalEdits = () => JSON.parse(localStorage.getItem('orientation_edits') || '{}');
    const edits = getLocalEdits();

    const isOrientation = (item) =>
      item.dossier === 'orientation' ||
      Boolean(item.voie || item.statut_shn || Array.isArray(item.liens));

    const notesPerso = items.filter(i => !isOrientation(i));
    const fichesOrientation = items.filter(i => isOrientation(i));

    const notesHtml = notesPerso.length
      ? `<div class="grid sm:grid-cols-2 gap-4 mb-6">${notesPerso.map(p => `
          <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div class="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">${p.categorie || 'Note'}</span>
              <span>${p.date || ''}</span>
            </div>
            <h3 class="font-semibold text-base mt-1">${p.titre || 'Sans titre'}</h3>
            <p class="text-sm text-slate-300 mt-2 leading-relaxed">${p.texte || ''}</p>
          </div>`).join('')}</div>`
      : '';

    const schemaSvg = `
      <div class="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 mb-5 overflow-x-auto">
        <div class="flex items-center justify-between mb-3">
          <span class="font-medium text-sm text-slate-200">Carte des voies post-bac</span>
          <span class="text-xs text-slate-400">Bac général → Ingénieur / Passerelles</span>
        </div>
        <svg viewBox="0 0 920 310" class="w-full min-w-[700px] h-auto text-xs font-sans">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
            </marker>
          </defs>
          <g fill="none" stroke="#475569" stroke-width="1.5" marker-end="url(#arrow)">
            <path d="M 155 155 C 200 155, 195 55, 240 55" />
            <path d="M 155 155 C 200 155, 195 130, 240 130" />
            <path d="M 155 155 C 200 155, 195 205, 240 205" />
            <path d="M 155 155 C 200 155, 195 270, 240 270" />
            <path d="M 465 55 C 510 55, 515 115, 560 115" />
            <path d="M 465 130 C 510 130, 515 125, 560 125" />
            <path d="M 465 205 C 515 205, 515 140, 560 140" />
            <path d="M 465 270 C 515 270, 515 150, 560 150" />
            <path d="M 465 205 C 515 205, 520 235, 560 235" />
            <path d="M 730 130 L 765 130" />
          </g>
          <rect x="10" y="120" width="145" height="70" rx="10" fill="#1e293b" stroke="#475569" />
          <text x="82" y="148" fill="#f8fafc" text-anchor="middle" font-weight="600">Bac Général</text>
          <text x="82" y="166" fill="#94a3b8" text-anchor="middle" font-size="10">Maths • PC</text>
          <text x="82" y="180" fill="#94a3b8" text-anchor="middle" font-size="10">+ Maths Expertes</text>
          <rect x="240" y="25" width="225" height="58" rx="10" fill="#064e3b" fill-opacity="0.35" stroke="#10b981" />
          <text x="352" y="48" fill="#6ee7b7" text-anchor="middle" font-weight="600">Publiques (Priorités)</text>
          <text x="352" y="66" fill="#cbd5e1" text-anchor="middle" font-size="10">INSA Rouen • UTC • Geipi Polytech</text>
          <rect x="240" y="100" width="225" height="58" rx="10" fill="#78350f" fill-opacity="0.35" stroke="#f59e0b" />
          <text x="352" y="123" fill="#fcd34d" text-anchor="middle" font-weight="600">Privées (Secours)</text>
          <text x="352" y="141" fill="#cbd5e1" text-anchor="middle" font-size="10">ESIGELEC • BUILDERS • ESIEA</text>
          <rect x="240" y="175" width="225" height="58" rx="10" fill="#0c4a6e" fill-opacity="0.35" stroke="#38bdf8" />
          <text x="352" y="198" fill="#7dd3fc" text-anchor="middle" font-weight="600">Voie courte (Sécurité)</text>
          <text x="352" y="216" fill="#cbd5e1" text-anchor="middle" font-size="10">BUT GMP (Évreux, Rouen, Cergy)</text>
          <rect x="240" y="245" width="225" height="48" rx="10" fill="#3b0764" fill-opacity="0.35" stroke="#a855f7" />
          <text x="352" y="266" fill="#d8b4fe" text-anchor="middle" font-weight="600">Voie théorique (Option)</text>
          <text x="352" y="282" fill="#cbd5e1" text-anchor="middle" font-size="10">CPGE MPSI (Rouen / Yvelines)</text>
          <rect x="560" y="95" width="170" height="72" rx="10" fill="#1e293b" stroke="#64748b" />
          <text x="645" y="123" fill="#f8fafc" text-anchor="middle" font-weight="600">Cycle Ingénieur</text>
          <text x="645" y="141" fill="#94a3b8" text-anchor="middle" font-size="10">Passerelles / Concours</text>
          <text x="645" y="155" fill="#94a3b8" text-anchor="middle" font-size="10">(Bac +3 → Bac +5)</text>
          <rect x="560" y="205" width="170" height="54" rx="10" fill="#1e293b" stroke="#475569" />
          <text x="645" y="229" fill="#e2e8f0" text-anchor="middle" font-weight="600">Insertion Pro</text>
          <text x="645" y="246" fill="#94a3b8" text-anchor="middle" font-size="10">Après BUT GMP (Bac +3)</text>
          <rect x="765" y="95" width="145" height="72" rx="10" fill="#065f46" fill-opacity="0.5" stroke="#34d399" />
          <text x="837" y="126" fill="#ecfdf5" text-anchor="middle" font-weight="600">Diplôme</text>
          <text x="837" y="144" fill="#a7f3d0" text-anchor="middle" font-weight="600">d'Ingénieur</text>
          <text x="837" y="158" fill="#6ee7b7" text-anchor="middle" font-size="10">Bac +5</text>
        </svg>
      </div>
    `;

    const fichesHtml = fichesOrientation.map(raw => {
      const p = edits[raw.id] ? { ...raw, ...edits[raw.id] } : raw;
      const liensHtml = Array.isArray(p.liens) && p.liens.length
        ? `<div class="flex flex-wrap gap-2 mt-3">${p.liens.map(l => `<a href="${l.url}" target="_blank" rel="noopener" class="text-xs px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700">${l.label} ↗</a>`).join('')}</div>`
        : '';
      return `
        <div class="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between gap-2 text-xs mb-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="px-2 py-0.5 rounded-full border ${badgeCat(p.categorie)}">${p.categorie || 'École'}</span>
                ${p.statut_shn ? `<span class="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">SHN : ${p.statut_shn}</span>` : ''}
              </div>
              <button onclick="window.editOrientation('${p.id}')" class="text-slate-400 hover:text-white text-xs underline">Modifier</button>
            </div>
            <h3 class="font-semibold text-base mt-1">${p.titre || 'Sans titre'}</h3>
            ${p.voie || p.ville || p.admission ? `<p class="text-xs text-slate-400 mt-1">${[p.voie, p.ville, p.admission].filter(Boolean).join(' • ')}</p>` : ''}
            <p class="text-sm text-slate-300 mt-3 leading-relaxed">${p.texte || ''}</p>
            ${liensHtml}
          </div>
        </div>`;
    }).join('');

    const dossierOrientationHtml = `
      <details class="bg-slate-900 border border-slate-800 rounded-2xl p-5" open>
        <summary class="cursor-pointer font-semibold text-base flex items-center justify-between">
          <span>📁 Orientation</span>
          <span class="text-xs font-normal text-slate-400">${fichesOrientation.length} fiche(s)</span>
        </summary>
        <div class="mt-4">
          ${schemaSvg}
          <div class="grid sm:grid-cols-2 gap-4">${fichesHtml}</div>
        </div>
      </details>
    `;

    container.innerHTML = notesHtml + (fichesOrientation.length ? dossierOrientationHtml : '');

    window.editOrientation = (id) => {
      const base = items.find(i => i.id === id);
      if (!base) return;
      const current = { ...base, ...(getLocalEdits()[id] || {}) };
      document.getElementById('edit-ori-modal')?.remove();

      const modal = document.createElement('div');
      modal.id = 'edit-ori-modal';
      modal.className = 'fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50';
      modal.innerHTML = `
        <div class="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-lg space-y-3">
          <h3 class="font-semibold text-base">Modifier : ${current.titre || id}</h3>
          <div class="grid sm:grid-cols-2 gap-2 text-xs">
            <label class="block">Catégorie
              <input id="eo-cat" class="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5" value="${current.categorie || ''}">
            </label>
            <label class="block">Statut SHN
              <input id="eo-shn" class="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5" value="${current.statut_shn || ''}">
            </label>
            <label class="block">Ville
              <input id="eo-ville" class="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5" value="${current.ville || ''}">
            </label>
            <label class="block">Admission
              <input id="eo-adm" class="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5" value="${current.admission || ''}">
            </label>
          </div>
          <label class="block text-xs">Notes / détails
            <textarea id="eo-texte" rows="4" class="mt-1 w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm">${current.texte || ''}</textarea>
          </label>
          <div class="flex flex-wrap justify-between gap-2 pt-2">
            <button id="eo-copy" class="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700">Copier JSON (pour GitHub)</button>
            <div class="flex gap-2">
              <button id="eo-cancel" class="text-xs px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700">Annuler</button>
              <button id="eo-save" class="text-xs px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold">Enregistrer</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      const getUpdated = () => ({
        ...current,
        categorie: document.getElementById('eo-cat').value,
        statut_shn: document.getElementById('eo-shn').value,
        ville: document.getElementById('eo-ville').value,
        admission: document.getElementById('eo-adm').value,
        texte: document.getElementById('eo-texte').value
      });

      document.getElementById('eo-cancel').onclick = () => modal.remove();
      document.getElementById('eo-copy').onclick = () => {
        navigator.clipboard.writeText(JSON.stringify(getUpdated(), null, 2));
        document.getElementById('eo-copy').textContent = 'JSON copié !';
      };
      document.getElementById('eo-save').onclick = () => {
        const all = getLocalEdits();
        all[id] = getUpdated();
        localStorage.setItem('orientation_edits', JSON.stringify(all));
        modal.remove();
        this.render();
      };
    };
  }
};
    }

    container.innerHTML = `<div class="grid sm:grid-cols-2 gap-4">${items.map(p => `
      <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5">
        <div class="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span class="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">${p.categorie || 'Note'}</span>
          <span>${p.date || ''}</span>
        </div>
        <h3 class="font-semibold text-base mt-1">${p.titre || 'Sans titre'}</h3>
        <p class="text-sm text-slate-300 mt-2 leading-relaxed">${p.texte || ''}</p>
      </div>`).join('')}</div>`;
  }
};

app.init();
