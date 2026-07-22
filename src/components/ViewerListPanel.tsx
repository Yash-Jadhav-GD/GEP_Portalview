import React, { useState, useRef } from 'react';
import { Upload, X } from 'lucide-react';

/** Parse a CSV / plain-text file into a deduplicated list of names.
 *
 *  Supported formats:
 *    • Single column  : one name per line
 *    • Multi-column   : first column used as the name
 *    • Header row     : skipped when first cell contains "name"
 *    • Quoted fields  : surrounding quotes stripped
 */
function parseCSVNames(text: string): string[] {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  const firstLower = lines[0].toLowerCase().replace(/["']/g, '');
  const start =
    firstLower === 'name' || firstLower === 'names' || firstLower.startsWith('name,')
      ? 1
      : 0;

  const names = lines.slice(start).map(line => {
    const first = line.split(',')[0];
    return first.replace(/^["'\s]+|["'\s]+$/g, '');
  }).filter(Boolean);

  return [...new Set(names)]; // deduplicate, preserve order
}

interface ViewerListPanelProps {}

const ViewerListPanel: React.FC<ViewerListPanelProps> = () => {
  const [names, setNames] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const parsed = parseCSVNames(ev.target?.result as string);
      setNames(parsed);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClear = () => setNames([]);

  return (
    <div className="group relative w-full px-8 pb-5 pt-8">

      {/* Icon-only controls — fade in on hover */}
      <div className="pointer-events-auto absolute right-4 top-1 flex items-center gap-1 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
        <button
          onClick={() => fileInputRef.current?.click()}
          className="grid h-7 w-7 place-items-center rounded-lg bg-black/40 text-white/70 transition-colors hover:bg-black/60 hover:text-white"
          aria-label="Import names"
        >
          <Upload size={13} />
        </button>
        {names.length > 0 && (
          <button
            onClick={handleClear}
            className="grid h-7 w-7 place-items-center rounded-lg bg-black/40 text-white/70 transition-colors hover:bg-black/60 hover:text-rose-300"
            aria-label="Clear names"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {names.length === 0 ? (
        <div className="flex justify-center">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="pointer-events-auto flex items-center gap-2 rounded-full bg-black/40 px-4 py-2 text-xs font-medium text-white/70 transition-colors hover:bg-black/60 hover:text-white"
          >
            <Upload size={13} />
            Import client list
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-baseline justify-center gap-x-10 gap-y-3">
          {names.map((name, i) => (
            <span
              key={i}
              className="max-w-[90vw] break-words text-center text-4xl font-bold text-white [text-shadow:0_2px_18px_rgba(0,0,0,0.85),0_0_4px_rgba(0,0,0,0.6)]"
            >
              {name}
            </span>
          ))}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.txt"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
};

export default ViewerListPanel;
