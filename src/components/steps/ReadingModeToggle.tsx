type ReadingMode = 'plain' | 'syllables';

export function ReadingModeToggle({ mode, onChange }: { mode: ReadingMode; onChange: (mode: ReadingMode) => void }) {
  return <div role="group" aria-label="Режим чтения" className="mx-auto my-3 flex w-fit rounded-xl bg-slate-200 p-1">
    {([['syllables', 'По слогам'], ['plain', 'Целиком']] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} onClick={() => onChange(value)} className={`rounded-lg px-3 py-1.5 text-xs font-black ${mode === value ? 'bg-white text-pink-600 shadow' : 'text-slate-600'}`}>{label}</button>)}
  </div>;
}
