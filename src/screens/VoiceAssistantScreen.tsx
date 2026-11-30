import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus, Trash2, Mic, Edit3, Loader2, Save, X } from 'lucide-react';
import { supabase, type VoiceInstruction } from '@/lib/supabase';

type Props = { onBack: () => void };

export function VoiceAssistantScreen({ onBack }: Props) {
  const [items, setItems] = useState<VoiceInstruction[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [label, setLabel] = useState('');
  const [instruction, setInstruction] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editText, setEditText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('voice_instructions')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setItems(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    if (!label.trim() || !instruction.trim()) {
      setError('Add both a label and the instruction text.');
      return;
    }
    setSaving(true);
    setError(null);
    const { error } = await supabase.from('voice_instructions').insert({
      label: label.trim(),
      instruction: instruction.trim(),
    });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setLabel('');
    setInstruction('');
    setShowAdd(false);
    load();
  }

  async function update(id: string) {
    if (!editLabel.trim() || !editText.trim()) return;
    const { error } = await supabase
      .from('voice_instructions')
      .update({ label: editLabel.trim(), instruction: editText.trim() })
      .eq('id', id);
    if (error) setError(error.message);
    setEditingId(null);
    load();
  }

  async function remove(id: string) {
    await supabase.from('voice_instructions').delete().eq('id', id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <div className="relative min-h-screen flex flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-xs text-royal-200/70 hover:text-white transition">
          <ArrowLeft size={14} /> Back
        </button>
        <h1 className="font-display text-sm font-semibold text-white tracking-wide">VOICE ASSISTANT</h1>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-1 text-xs glass rounded-full px-3 py-1.5 hover:bg-galaxy-700/60 transition"
        >
          <Plus size={12} /> Add
        </button>
      </header>

      <p className="mt-4 text-sm text-royal-100/70 max-w-md">
        Instructions you save here are remembered by the VISION AI assistant. Manage, edit, or remove them anytime.
      </p>

      {/* List */}
      <div className="mt-6 flex-1 space-y-3 max-w-2xl w-full">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="animate-spin text-gold-300" size={24} />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16">
            <Mic className="mx-auto text-royal-300/40 mb-3" size={36} />
            <p className="text-sm text-royal-200/60">No saved instructions yet. Tap "Add" to create one.</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="glass rounded-2xl p-4 card-hover">
              {editingId === item.id ? (
                <div className="space-y-2">
                  <input
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className="w-full rounded-lg bg-galaxy-900/70 border border-gold-400/40 px-3 py-2 text-sm text-white focus:outline-none"
                  />
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={3}
                    className="w-full rounded-lg bg-galaxy-900/70 border border-gold-400/40 px-3 py-2 text-sm text-white focus:outline-none resize-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingId(null)}
                      className="flex-1 py-2 rounded-lg glass text-xs text-royal-200/70 flex items-center justify-center gap-1"
                    >
                      <X size={12} /> Cancel
                    </button>
                    <button
                      onClick={() => update(item.id)}
                      className="flex-1 py-2 rounded-lg bg-royal-500 text-white text-xs flex items-center justify-center gap-1"
                    >
                      <Save size={12} /> Save
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-xl bg-royal-500/20 ring-1 ring-gold-400/30 flex items-center justify-center shrink-0">
                    <Mic className="text-gold-300" size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-sm font-semibold text-white">{item.label}</h3>
                    <p className="text-xs text-royal-100/70 mt-1 leading-relaxed">{item.instruction}</p>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      onClick={() => {
                        setEditingId(item.id);
                        setEditLabel(item.label);
                        setEditText(item.instruction);
                      }}
                      className="h-8 w-8 rounded-lg glass flex items-center justify-center hover:bg-galaxy-700/60 transition"
                    >
                      <Edit3 size={13} className="text-royal-200/80" />
                    </button>
                    <button
                      onClick={() => remove(item.id)}
                      className="h-8 w-8 rounded-lg bg-error/20 flex items-center justify-center hover:bg-error/40 transition"
                    >
                      <Trash2 size={13} className="text-red-300" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-galaxy-900/80 backdrop-blur-sm px-5">
          <div className="w-full max-w-md glass-strong rounded-3xl p-6">
            <h2 className="font-display text-base font-semibold text-white">Add Instruction</h2>

            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Short label (e.g. Morning Route)"
              className="mt-4 w-full rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2.5 text-sm text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60"
            />
            <textarea
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              rows={4}
              placeholder="Full instruction the assistant should remember…"
              className="mt-3 w-full rounded-xl bg-galaxy-900/70 border border-royal-300/15 px-3 py-2.5 text-sm text-white placeholder:text-royal-300/30 focus:outline-none focus:border-gold-400/60 resize-none"
            />

            {error && <p className="mt-3 text-xs text-red-300">{error}</p>}

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  setShowAdd(false);
                  setError(null);
                  setLabel('');
                  setInstruction('');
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
