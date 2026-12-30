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
