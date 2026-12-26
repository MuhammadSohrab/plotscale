import { useState, useMemo, useRef, useEffect } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { getUnitCategory, UNIT_CATEGORY_ORDER } from '../../lib/unitConversion';

export default function UnitDropdown({
  units = [], value, onChange,
  open, onOpenChange,
  label, placeholder = 'Unit, state or district...',
  buttonClassName, renderButton,
  title = 'Select unit',
}) {
  const [search, setSearch] = useState('');
  const [internalOpen, setInternalOpen] = useState(false);
  const dialog = useRef(null);
  const isOpen = open !== undefined ? open : internalOpen;
  const setOpen = (v) => { if (open !== undefined) onOpenChange?.(v); else setInternalOpen(v); };

  useEffect(() => {
    const el = dialog.current;
    if (!isOpen) {
      el.close();
      return;
    }
    el.showModal();
    const viewport = window.visualViewport;
    const resize = () => {
      el.style.setProperty('--picker-height', (viewport?.height ?? window.innerHeight) + 'px');
      el.style.setProperty('--picker-top', (viewport?.offsetTop ?? 0) + 'px');
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    el.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'center' });
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
    };
  }, [isOpen]);

  const filtered = useMemo(() => {
    if (!search) return units;
    const terms = search.trim().toLowerCase().split(/\s+/);
    return units.filter(u => {
      const index = [u.unit_name, u.label, u.unit_symbol, u.country_code,
        u.admin1, u.aliases, u.basis].join(" ").toLowerCase();
      return terms.every(term => index.includes(term));
    });
  }, [units, search]);

  const grouped = useMemo(() => {
    const g = {};
    filtered.forEach(u => {
      const cat = getUnitCategory(u);
      if (!g[cat]) g[cat] = [];
      g[cat].push(u);
    });
    return g;
  }, [filtered]);

  const selected = units.find(u => (u.unit_id || u.id) === value);

  const handleClose = () => { setOpen(false); setSearch(''); };

  const listContent = (
    <div className="unit-options">
      {UNIT_CATEGORY_ORDER.filter(cat => grouped[cat]).map(cat => (
        <div key={cat}>
          <div className="px-3 py-1.5 bg-slate-100 sticky top-0">
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">{cat}</p>
          </div>
          {grouped[cat].map(u => {
            const key = u.unit_id || u.id;
            const isSelected = key === value;
              const district = u.districts?.find(d => search.toLowerCase().includes(d.toLowerCase()));
              const context = u.districtNotes?.[district];
            return (
              <button
                key={key} type="button" aria-pressed={isSelected}
                onClick={() => { onChange(u); handleClose(); }}
                className={`w-full text-left px-4 py-2.5 hover:bg-slate-100 transition-colors ${isSelected ? 'bg-blue-50 text-blue-600 font-bold' : 'text-slate-800'}`}
              >
                <p className="text-sm font-semibold">{u.unit_name || u.label}</p>
                <p className="text-xs text-slate-500">
                  {u.unit_symbol}{u.basis && ` · 1 = ${u.basis}`}
                  {u.country_code && u.country_code !== 'GLOBAL' ? ` · ${u.country_code}` : ''}
                  {u.admin1 ? ` · ${u.admin1}` : ''}
                </p>
                {context && <p className="text-xs text-blue-800 mt-1">{district} · {context}</p>}
                {u.warning && <p className="text-xs text-slate-600 mt-1">{u.warning}</p>}
              </button>
            );
          })}
        </div>
      ))}
      {filtered.length === 0 && (
        <p className="px-4 py-6 text-center text-sm text-slate-600">No match. Try a state or unit name and check the survey system on your land record.</p>
      )}
    </div>
  );

  const searchBox = (
    <div className="p-2 border-b border-slate-200">
      <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg">
        <Search className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
        <input
          type="search" aria-label={placeholder}
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder={placeholder}
          className="bg-transparent text-base outline-none w-full text-slate-800 placeholder:text-slate-400"
        />
      </div>
    </div>
  );

  return (
    <div className="relative">
      {label && <label className="text-xs font-bold text-slate-500 mb-1.5 block">{label}</label>}
      <button
        type="button" aria-haspopup="dialog" aria-expanded={isOpen} title={title}
        onClick={() => setOpen(!isOpen)}
        className={buttonClassName || 'flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 hover:border-blue-500/40 transition-colors shadow-sm'}
      >
        {renderButton ? renderButton(selected) : (
          <span className="truncate">{selected?.unit_name || selected?.label || 'Select unit'}</span>
        )}
        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {createPortal(
        <dialog ref={dialog} className="unit-picker" aria-label={title}
          onCancel={handleClose}
          onClick={event => { if (event.target === dialog.current) handleClose(); }}>
          {isOpen && <div className="unit-sheet">
            <div className="flex items-center justify-between pl-4 pr-1 border-b border-slate-200">
              <strong>{title}</strong>
              <button type="button" aria-label="Close unit picker" className="p-3" onClick={handleClose}><X size={20}/></button>
            </div>
            {searchBox}
            {listContent}
          </div>}
        </dialog>, document.body
      )}
    </div>
  );
}
