import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plus, Trash2, User, Box, Search, Camera, Loader2, Image as ImageIcon } from 'lucide-react';
import { supabase, type KnownObject } from '@/lib/supabase';

type Props = { onBack: () => void };

export function KnownObjectsScreen({ onBack }: Props) {
  const [items, setItems] = useState<KnownObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [tagName, setTagName] = useState('');
  const [category, setCategory] = useState<'person' | 'object'>('object');
  const [imageData, setImageData] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('known_objects')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setItems(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function handleFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => setImageData(reader.result as string);
    reader.readAsDataURL(file);
  }

  async function save() {
    if (!tagName.trim() || !imageData) {
      setError('Provide a tag name and an image.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('known_objects').insert({
      tag_name: tagName.trim(),
      category,
      image_data: imageData,
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setTagName('');
    setImageData(null);
    setShowAdd(false);
    load();
  }

  async function remove(id: string) {
    await supabase.from('known_objects').delete().eq('id', id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  const filtered = items.filter((i) => i.tag_name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="relative min-h-screen flex flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white transition">
          <ArrowLeft size={14} /> Back
        </button>
        <h1 className="font-display text-sm font-semibold text-white tracking-wide">KNOWN OBJECTS</h1>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1 text-xs glass rounded-full px-3 py-1.5 hover:bg-galaxy-700/60 transition"
        >
          <Plus size={12} /> Add
        </button>
      </header>

      <p className="mt-4 text-sm text-royal-100/70 max-w-md">
        Add photos of people and objects with a tag name. The AI uses these to recognise and announce them during
        live guidance.
      </p>

      {/* Search */}
      <div className="mt-5 relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-royal-300/50" size={14} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search saved objects…"
          className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-galaxy-900/70 border border-royal-300/15 text-sm text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60"
        />
      </div>

      {/* Grid */}
      <div className="mt-5 flex-1">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="animate-spin text-gold-300" size={24} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <ImageIcon className="mx-auto text-royal-300/40 mb-3" size={36} />
            <p className="text-sm text-royal-200/60">No saved objects yet. Tap "Add" to begin.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-2xl">
            {filtered.map((item) => (
              <div key={item.id} className="glass rounded-2xl overflow-hidden card-hover group relative">
                <div className="aspect-square bg-galaxy-900/60 relative overflow-hidden">
                  <img src={item.image_data} alt={item.tag_name} className="w-full h-full object-cover" />
                  <button
                    onClick={() => remove(item.id)}
                    className="absolute top-2 right-2 h-7 w-7 rounded-full bg-error/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="p-2.5">
                  <div className="flex items-center gap-1.5">
                    {item.category === 'person' ? (
                      <User className="text-gold-300" size={12} />
                    ) : (
                      <Box className="text-accent-cyan" size={12} />
                    )}
                    <p className="text-xs font-display text-white truncate">{item.tag_name}</p>
                  </div>
                  <p className="text-[9px] text-royal-200/50 uppercase tracking-wide mt-0.5">{item.category}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-galaxy-900/80 backdrop-blur-sm px-5">
          <div className="w-full max-w-md glass-strong rounded-3xl p-6">
            <h2 className="font-display text-base font-semibold text-white">Add Known Object</h2>

            <div className="mt-4 grid grid-cols-2 gap-2">
              {(['object', 'person'] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`py-2.5 rounded-xl text-xs font-display tracking-wide flex items-center justify-center gap-1.5 transition ${
                    category === c ? 'bg-royal-500 text-white' : 'glass text-royal-200/70 hover:bg-galaxy-700/60'
                  }`}
                >
                  {c === 'person' ? <User size={13} /> : <Box size={13} />}
                  {c === 'person' ? 'PERSON' : 'OBJECT'}
                </button>
              ))}
            </div>

            <input
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="Tag name (e.g. Mom, Front Door)"
              className="mt-3 w-full rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2.5 text-sm text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60"
            />

            <button
              onClick={() => fileRef.current?.click()}
              className="mt-3 w-full rounded-xl border-2 border-dashed border-royal-300/25 py-6 flex flex-col items-center gap-2 hover:border-gold-400/50 transition"
            >
              {imageData ? (
                <img src={imageData} alt="preview" className="h-32 w-full object-cover rounded-lg" />
              ) : (
                <>
                  <Camera className="text-gold-300" size={24} />
                  <span className="text-xs text-royal-200/60">Choose or capture photo</span>
                </>
              )}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />

            {error && <p className="mt-3 text-xs text-red-300">{error}</p>}

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setShowAdd(false);
                  setError(null);
                  setImageData(null);
                  setTagName('');
                }}
                className="flex-1 py-2.5 rounded-xl glass text-xs text-royal-200/70 hover:bg-galaxy-700/60 transition"
              >
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-royal-500 text-white text-xs font-display flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {saving ? <Loader2 className="animate-spin" size={13} /> : <Plus size={13} />}
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
