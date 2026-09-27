import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY_FORM = {
  name: '',
  age_label: '18 tahun',
  appearance: '',
  traits: '',
  personality: '',
  background_story: '',
  greeting: '',
  tags: '',
  avatar_url: '',
};

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const msg =
      data?.error?.message || data?.message || text || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

function renderContent(content) {
  const parts = [];
  const re = /(\*[^*]+\*)/g;
  let last = 0;
  let m;
  while ((m = re.exec(content))) {
    if (m.index > last) parts.push(content.slice(last, m.index));
    parts.push(<em key={m.index}>{m[1].slice(1, -1)}</em>);
    last = m.index + m[1].length;
  }
  if (last < content.length) parts.push(content.slice(last));
  return parts;
}

function Field({ label, hint, value, onChange, rows = 1 }) {
  return (
    <label className="field">
      <span>
        {label}
        {hint ? <small> {hint}</small> : null}
      </span>
      {rows > 1 ? (
        <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

export default function App() {
  const [view, setView] = useState('home');
  const [characters, setCharacters] = useState([]);
  const [chats, setChats] = useState([]);
  const [character, setCharacter] = useState(null);
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [health, setHealth] = useState(null);
  const [memories, setMemories] = useState([]);
  const [showMemories, setShowMemories] = useState(false);
  const [showBgSettings, setShowBgSettings] = useState(false);
  const [chatOpacity, setChatOpacity] = useState(() => {
    const saved = Number(localStorage.getItem('chatOpacity'));
    return Number.isFinite(saved) ? Math.min(100, Math.max(10, saved)) : 55;
  });
  const threadRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('chatOpacity', String(chatOpacity));
  }, [chatOpacity]);

  const loadHome = useCallback(async () => {
    const [h, c, t] = await Promise.all([
      fetch('/health').then((r) => r.json()),
      api('GET', '/characters'),
      api('GET', '/chats'),
    ]);
    setHealth(h);
    setCharacters(c.data || []);
    setChats(t.data || []);
  }, []);

  useEffect(() => {
    loadHome().catch((e) => setError(e.message || 'Gagal memuat'));
  }, [loadHome]);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, busy]);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setView('form');
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      name: item.name || '',
      age_label: item.age_label || '18 tahun',
      appearance: item.appearance || '',
      traits: item.traits || '',
      personality: item.personality || '',
      background_story: item.background_story || '',
      greeting: item.greeting || '',
      tags: item.tags || '',
      avatar_url: item.avatar_url || '',
    });
    setError('');
    setView('form');
  }

  async function saveCharacter(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const payload = {
      ...form,
      avatar_url: form.avatar_url.trim() ? form.avatar_url.trim() : null,
    };
    try {
      const saved = editingId
        ? await api('PUT', `/characters/${editingId}`, payload)
        : await api('POST', '/characters', payload);
      setCharacter(saved.data);
      await loadHome();
      setView('character');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteCharacter() {
    if (!character) return;
    if (!window.confirm(`Hapus ${character.name}? Thread-nya ikut terhapus.`)) return;
    setBusy(true);
    setError('');
    try {
      await api('DELETE', `/characters/${character.id}`);
      setCharacter(null);
      await loadHome();
      setView('home');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openCharacter(item) {
    setError('');
    setCharacter(item);
    const list = await api('GET', `/chats?character_id=${item.id}`);
    setChats(list.data || []);
    setView('character');
  }

  async function openChat(thread) {
    setError('');
    setBusy(true);
    try {
      const detail = await api('GET', `/chats/${thread.id}`);
      setChat(detail.data.chat);
      setMessages(detail.data.messages || []);
      const mem = await api('GET', `/chats/${thread.id}/memories`);
      setMemories(mem.data || []);
      setShowMemories(false);
      setView('chat');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function newChat() {
    if (!character) return;
    setBusy(true);
    setError('');
    try {
      const created = await api('POST', '/chats', {
        character_id: character.id,
        title: character.name,
      });
      await openChat(created.data);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || !chat || busy) return;
    setDraft('');
    setBusy(true);
    setError('');
    setMessages((prev) => [
      ...prev,
      { id: `tmp-${Date.now()}`, role: 'user', content: text, kind: 'text' },
    ]);
    let acc = '';
    try {
      const res = await fetch(`/chats/${chat.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: text }),
      });
      if (!res.ok || !res.body) {
        const t = await res.text();
        throw new Error(t.slice(0, 300) || `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const tmpId = `ai-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        { id: tmpId, role: 'assistant', content: '', kind: 'text' },
      ]);
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n\n');
        buffer = chunks.pop() ?? '';
        for (const chunk of chunks) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          let obj;
          try {
            obj = JSON.parse(line.slice(5).trim());
          } catch {
            continue;
          }
          if (obj.error) throw new Error(obj.error);
          if (obj.token) {
            acc += obj.token;
            const snapshot = acc;
            setMessages((prev) =>
              prev.map((m) => (m.id === tmpId ? { ...m, content: snapshot } : m)),
            );
          }
        }
      }
      const fresh = await api('GET', `/chats/${chat.id}/messages`);
      setMessages(fresh.data || []);
      const mem = await api('GET', `/chats/${chat.id}/memories`);
      setMemories(mem.data || []);
    } catch (e) {
      setError(e.message);
      if (!acc) {
        setMessages((prev) => prev.filter((m) => m.role !== 'assistant' || m.content));
      }
    } finally {
      setBusy(false);
    }
  }

  async function makeImagePrompt() {
    if (!chat || busy) return;
    setBusy(true);
    setError('');
    try {
      const created = await api('POST', `/chats/${chat.id}/image-prompt`, {
        scene: draft.trim() || undefined,
      });
      if (created?.data) {
        setMessages((prev) => [...prev, created.data]);
        setDraft('');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function copyText(text) {
    navigator.clipboard?.writeText(text);
  }

  async function extractMemories() {
    if (!chat || busy) return;
    setBusy(true);
    setError('');
    try {
      const extracted = await api('POST', `/chats/${chat.id}/memories`);
      setMemories(extracted.data || []);
      setShowMemories(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (view === 'form') {
    return (
      <div className="app">
        <header className="top">
          <button
            className="back"
            onClick={() => setView(editingId && character ? 'character' : 'home')}
          >
            Kembali
          </button>
          <h2>{editingId ? 'Ubah karakter' : 'Karakter baru'}</h2>
        </header>
        {error ? <p className="err">{error}</p> : null}
        <form className="form" onSubmit={saveCharacter}>
          <Field label="Nama" value={form.name} onChange={(v) => setField('name', v)} />
          <Field
            label="Umur"
            hint="tetap 18 tahun"
            value={form.age_label}
            onChange={(v) => setField('age_label', v)}
          />
          <Field
            label="Penampilan"
            value={form.appearance}
            onChange={(v) => setField('appearance', v)}
            rows={3}
          />
          <Field
            label="Sifat"
            hint={`min 150 · ${form.traits.length}`}
            value={form.traits}
            onChange={(v) => setField('traits', v)}
            rows={5}
          />
          <Field
            label="Kepribadian"
            hint={`min 400 · ${form.personality.length}`}
            value={form.personality}
            onChange={(v) => setField('personality', v)}
            rows={7}
          />
          <Field
            label="Latar belakang"
            hint={`min 400 · ${form.background_story.length}`}
            value={form.background_story}
            onChange={(v) => setField('background_story', v)}
            rows={7}
          />
          <Field
            label="Greeting / skenario"
            value={form.greeting}
            onChange={(v) => setField('greeting', v)}
            rows={4}
          />
          <Field label="Tag" value={form.tags} onChange={(v) => setField('tags', v)} />
          <button className="send" type="submit" disabled={busy}>
            Simpan
          </button>
        </form>
      </div>
    );
  }

  if (view === 'chat' && chat) {
    return (
      <div className="app">
        <header className="top">
          <button className="back" onClick={() => setView('character')}>
            Kembali
          </button>
          <h2>{character?.name || chat.title}</h2>
          <button
            className="ghost"
            type="button"
            onClick={() => {
              setShowBgSettings((v) => !v);
              setShowMemories(false);
            }}
          >
            Latar
          </button>
          <button
            className="ghost"
            type="button"
            onClick={() => {
              setShowMemories((v) => !v);
              setShowBgSettings(false);
            }}
          >
            Memori{memories.length ? ` (${memories.length})` : ''}
          </button>
        </header>
        {error ? <p className="err">{error}</p> : null}
        {showBgSettings ? (
          <div className="bg-settings">
            <label className="field">
              <span>
                Opacity chat <small>{chatOpacity}%</small>
              </span>
              <input
                type="range"
                min="10"
                max="100"
                value={chatOpacity}
                onChange={(e) => setChatOpacity(Number(e.target.value))}
              />
            </label>
            <p className="hint">Turunkan supaya foto karakter kelihatan. Gambar ditampilkan utuh, tidak dipotong.</p>
          </div>
        ) : null}
        {showMemories ? (
          <div className="memories">
            <button className="ghost" type="button" disabled={busy} onClick={extractMemories}>
              Ekstrak dari riwayat
            </button>
            {memories.length === 0 ? (
              <p className="hint">Belum ada catatan. Extract jalan otomatis setelah reply, atau tekan tombol di atas.</p>
            ) : (
              memories.map((note) => (
                <p key={note.id} className="memory">
                  {note.content}
                </p>
              ))
            )}
          </div>
        ) : null}
        <div
          className="thread"
          style={{ '--chat-opacity': chatOpacity / 100 }}
        >
          {character?.avatar_url ? (
            <div
              className="thread-bg"
              style={{ backgroundImage: `url(${character.avatar_url})` }}
            />
          ) : null}
          <div className="thread-scroll" ref={threadRef}>
          {messages.map((m) => (
            <div
              key={m.id}
              className={`bubble ${m.role} ${m.kind === 'image_prompt' ? 'image_prompt' : ''}`}
            >
              {m.kind === 'image_prompt' ? (
                <span className="kind">Prompt gambar</span>
              ) : null}
              {renderContent(m.content || '')}
              {m.kind === 'image_prompt' ? (
                <button className="copy" onClick={() => copyText(m.content)}>
                  Salin
                </button>
              ) : null}
            </div>
          ))}
          {busy ? <p className="hint">Mengetik…</p> : null}
          </div>
        </div>
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="row">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Tulis pesan…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button className="send" type="submit" disabled={busy || !draft.trim()}>
              Kirim
            </button>
          </div>
          <button className="ghost" type="button" disabled={busy} onClick={makeImagePrompt}>
            Buat prompt gambar
          </button>
        </form>
      </div>
    );
  }

  if (view === 'character' && character) {
    const mine = chats.filter((c) => c.character_id === character.id);
    return (
      <div className="app">
        <header className="top">
          <button
            className="back"
            onClick={() => {
              setView('home');
              loadHome().catch((e) => setError(e.message));
            }}
          >
            Kembali
          </button>
          <h2>{character.name}</h2>
        </header>
        {error ? <p className="err">{error}</p> : null}
        <div className="list">
          {character.avatar_url ? (
            <img
              className="hero"
              src={character.avatar_url}
              alt=""
            />
          ) : null}
          <p className="meta" style={{ padding: '0 6px 8px', color: '#9a9aaa' }}>
            {character.age_label}
            {character.tags ? ` · ${character.tags}` : ''}
          </p>
          {character.greeting ? (
            <p className="snip" style={{ padding: '0 6px 12px' }}>
              {character.greeting}
            </p>
          ) : null}
          <div className="row" style={{ marginBottom: 12 }}>
            <button className="send" style={{ flex: 1 }} onClick={newChat} disabled={busy}>
              Chat baru
            </button>
            <button className="ghost" onClick={() => openEdit(character)}>
              Ubah
            </button>
            <button className="ghost danger" onClick={deleteCharacter} disabled={busy}>
              Hapus
            </button>
          </div>
          {mine.length === 0 ? (
            <p className="empty">Belum ada thread.</p>
          ) : (
            mine.map((c) => (
              <button key={c.id} className="card" onClick={() => openChat(c)}>
                <p className="name">{c.title || character.name}</p>
                <p className="meta">
                  {new Date(c.updated_at || c.created_at).toLocaleString('id-ID')}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="top">
        <h1>Fantasia</h1>
        {health?.model ? <span className="hint">{health.model}</span> : null}
      </header>
      {error ? <p className="err">{error}</p> : null}
      <div className="list">
        <button className="send" style={{ width: '100%', marginBottom: 12 }} onClick={openCreate}>
          Karakter baru
        </button>
        {characters.length === 0 ? (
          <p className="empty">Tidak ada karakter.</p>
        ) : (
          characters.map((c) => (
            <button key={c.id} className="card" onClick={() => openCharacter(c)}>
              {c.avatar_url ? (
                <img className="avatar" src={c.avatar_url} alt="" />
              ) : null}
              <div className="card-body">
              <p className="name">{c.name}</p>
              <p className="meta">
                {c.age_label}
                {c.tags ? ` · ${c.tags}` : ''}
              </p>
              <p className="snip">{c.greeting}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
