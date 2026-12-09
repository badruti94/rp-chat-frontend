import { useCallback, useEffect, useRef, useState } from 'react';
import api, { baseURL, refreshAccessToken } from './api/axios';
import { auth, authHeader } from './api/auth';
import ToastHost from './ToastHost';
import { toast } from './toast';
import AuthView from './AuthView';

function errMessage(error, fallback = 'Terjadi kesalahan') {
  return error?.response?.data?.message || error?.message || fallback;
}

function Loader({ label = 'Memuat…' }) {
  return (
    <p className="loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </p>
  );
}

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
  const [user, setUser] = useState(() => auth.user());
  const [view, setView] = useState('home');
  const [characters, setCharacters] = useState([]);
  const [chats, setChats] = useState([]);
  const [character, setCharacter] = useState(null);
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [pending, setPending] = useState(null);
  const [loadingHome, setLoadingHome] = useState(() => Boolean(auth.user()));
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingChat, setLoadingChat] = useState(false);
  const busy = pending !== null;
  const [health, setHealth] = useState(null);
  const [memories, setMemories] = useState([]);
  const [showMemories, setShowMemories] = useState(false);
  const [showBgSettings, setShowBgSettings] = useState(false);
  const [chatOpacity, setChatOpacity] = useState(() => {
    const saved = Number(localStorage.getItem('chatOpacity'));
    return Number.isFinite(saved) ? Math.min(100, Math.max(10, saved)) : 55;
  });
  const threadRef = useRef(null);
  const busyRef = useRef(false);
  const streamRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('chatOpacity', String(chatOpacity));
  }, [chatOpacity]);

  const loadHome = useCallback(async () => {
    setLoadingHome(true);
    try {
      const [h, c, t] = await Promise.all([
        api.get('health'),
        api.get('characters'),
        api.get('chats'),
      ]);
      setHealth(h.data);
      setCharacters(c.data.data || []);
      setChats(t.data.data || []);
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    loadHome().catch((e) => toast.error(errMessage(e, 'Gagal memuat')));
  }, [loadHome, user]);

  useEffect(() => {
    function forcedLogout() {
      setUser(null);
      setView('home');
      toast.error('Sesi berakhir, silakan masuk lagi.');
    }
    window.addEventListener('rp:logout', forcedLogout);
    return () => window.removeEventListener('rp:logout', forcedLogout);
  }, []);

  async function logout() {
    if (pending) return;
    setPending('logout');
    try {
      if (auth.refreshToken()) {
        await api.post('auth/logout', {
          refreshToken: auth.refreshToken(),
        });
      }
    } catch {
    } finally {
      setPending(null);
    }
    auth.clear();
    setUser(null);
    setCharacter(null);
    setChat(null);
    setMessages([]);
    setChats([]);
    setView('home');
  }

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, busy]);

  useEffect(() => {
    if (streamRef.current) streamRef.current.abort();
  }, [chat?.id]);

  useEffect(() => {
    return () => {
      if (streamRef.current) streamRef.current.abort();
    };
  }, []);

  function setField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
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
    setView('form');
  }

  async function saveCharacter(e) {
    e.preventDefault();
    if (pending) return;
    setPending('save');
    const payload = {
      ...form,
      avatar_url: form.avatar_url.trim() ? form.avatar_url.trim() : null,
    };
    try {
      const saved = editingId
        ? await api.put(`characters/${editingId}`, payload)
        : await api.post('characters', payload);
      setCharacter(saved.data.data);
      await loadHome();
      setView('character');
    } catch (err) {
      toast.error(errMessage(err));
    } finally {
      setPending(null);
    }
  }

  async function deleteCharacter() {
    if (!character) return;
    if (pending) return;
    if (!window.confirm(`Hapus ${character.name}? Thread-nya ikut terhapus.`)) return;
    setPending('delete');
    try {
      await api.delete(`characters/${character.id}`);
      setCharacter(null);
      await loadHome();
      setView('home');
    } catch (err) {
      toast.error(errMessage(err));
    } finally {
      setPending(null);
    }
  }

  async function deleteChat() {
    if (!chat || pending) return;
    if (!window.confirm('Hapus obrolan ini beserta seluruh pesannya?')) return;
    setPending('delete');
    try {
      await api.delete(`chats/${chat.id}`);
      setChat(null);
      setMessages([]);
      setMemories([]);
      setShowMemories(false);
      setDraft('');
      if (character) {
        const list = await api.get('chats', {
          params: { character_id: character.id },
        });
        setChats(list.data.data || []);
        setView('character');
      } else {
        await loadHome();
        setView('home');
      }
    } catch (err) {
      toast.error(errMessage(err));
    } finally {
      setPending(null);
    }
  }

  async function openCharacter(item) {
    setCharacter(item);
    setChats([]);
    setView('character');
    setLoadingChats(true);
    try {
      const list = await api.get('chats', { params: { character_id: item.id } });
      setChats(list.data.data || []);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setLoadingChats(false);
    }
  }

  async function openChat(thread) {
    setChat(thread);
    setMessages([]);
    setMemories([]);
    setShowMemories(false);
    setView('chat');
    setLoadingChat(true);
    try {
      const detail = await api.get(`chats/${thread.id}`);
      setChat(detail.data.data.chat);
      setMessages(detail.data.data.messages || []);
      const mem = await api.get(`chats/${thread.id}/memories`);
      setMemories(mem.data.data || []);
    } catch (e) {
      toast.error(errMessage(e));
      setChat(null);
      setView('character');
    } finally {
      setLoadingChat(false);
    }
  }

  async function newChat() {
    if (!character || pending) return;
    setPending('chat');
    try {
      const created = await api.post('chats', {
        character_id: character.id,
        title: character.name,
      });
      await openChat(created.data.data);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setPending(null);
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || !chat || busyRef.current || loadingChat) return;
    busyRef.current = true;
    setDraft('');
    setPending('send');
    setMessages((prev) => [
      ...prev,
      { id: `tmp-${Date.now()}`, role: 'user', content: text, kind: 'text' },
    ]);
    let acc = '';
    if (streamRef.current) streamRef.current.abort();
    const abortController = new AbortController();
    streamRef.current = abortController;
    const refreshMessages = async () => {
      try {
        const fresh = await api.get(`chats/${chat.id}/messages`);
        setMessages(fresh.data.data || []);
      } catch {
      }
    };
    try {
      const replyUrl = `${baseURL}/chats/${chat.id}/reply`;
      const requestReply = () =>
        fetch(replyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader() },
          body: JSON.stringify({ content: text }),
          signal: abortController.signal,
        });

      let res = await requestReply();

      if (res.status === 401 && (await refreshAccessToken())) {
        res = await requestReply();
      }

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
      const fresh = await api.get(`chats/${chat.id}/messages`);
      setMessages(fresh.data.data || []);
      const mem = await api.get(`chats/${chat.id}/memories`);
      setMemories(mem.data.data || []);
    } catch (e) {
      if (e?.name === 'AbortError') {
        await new Promise((r) => setTimeout(r, 350));
        await refreshMessages();
      } else {
        toast.error(errMessage(e));
        if (!acc) {
          setMessages((prev) => prev.filter((m) => m.role !== 'assistant' || m.content));
        }
      }
    } finally {
      if (streamRef.current === abortController) streamRef.current = null;
      busyRef.current = false;
      setPending(null);
    }
  }

  function stopStream() {
    if (streamRef.current) streamRef.current.abort();
    toast.info('Balasan dihentikan. Teks yang sudah muncul tetap tersimpan.');
  }

  async function makeImagePrompt() {
    if (!chat || pending || loadingChat) return;
    setPending('image');
    try {
      const created = await api.post(`chats/${chat.id}/image-prompt`, {
        scene: draft.trim() || undefined,
      });
      if (created?.data?.data) {
        setMessages((prev) => [...prev, created.data.data]);
        setDraft('');
      }
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setPending(null);
    }
  }

  function copyText(text) {
    navigator.clipboard?.writeText(text).then(
      () => toast.success('Teks disalin'),
      () => toast.error('Gagal menyalin teks'),
    );
  }

  async function extractMemories() {
    if (!chat || pending || loadingChat) return;
    setPending('memory');
    try {
      const extracted = await api.post(`chats/${chat.id}/memories`);
      setMemories(extracted.data.data || []);
      setShowMemories(true);
    } catch (e) {
      toast.error(errMessage(e));
    } finally {
      setPending(null);
    }
  }

  if (!user) {
    return (
      <>
        <AuthView onLogin={(data) => setUser(data)} />
        <ToastHost />
      </>
    );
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
            {pending === 'save' ? 'Menyimpan…' : 'Simpan'}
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
          <button
            className="ghost danger"
            type="button"
            disabled={busy}
            onClick={deleteChat}
          >
            {pending === 'delete' ? 'Menghapus…' : 'Hapus'}
          </button>
        </header>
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
              {pending === 'memory' ? 'Mengekstrak…' : 'Ekstrak dari riwayat'}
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
          {loadingChat ? <Loader label="Membuka obrolan…" /> : null}
          {!loadingChat &&
            messages.map((m) => (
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
          {pending === 'send' ? <p className="hint">Mengetik…</p> : null}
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
              aria-label="Tulis pesan"
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            {pending === 'send' ? (
              <button className="send stop" type="button" onClick={stopStream}>
                Hentikan
              </button>
            ) : (
              <button
                className="send"
                type="submit"
                disabled={!draft.trim() || loadingChat}
              >
                Kirim
              </button>
            )}
          </div>
          <button className="ghost" type="button" disabled={busy} onClick={makeImagePrompt}>
            {pending === 'image' ? 'Membuat prompt…' : 'Buat prompt gambar'}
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
              loadHome().catch((e) => toast.error(errMessage(e)));
            }}
          >
            Kembali
          </button>
          <h2>{character.name}</h2>
        </header>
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
          <p className="meta owner" style={{ padding: '0 6px 8px' }}>
            oleh {character.owner_name || 'sistem'}
            {character.is_owner ? ' · karaktermu' : ''}
          </p>
          {character.greeting ? (
            <p className="snip" style={{ padding: '0 6px 12px' }}>
              {character.greeting}
            </p>
          ) : null}
          <div className="row" style={{ marginBottom: 12 }}>
            <button
              className="send"
              style={{ flex: 1 }}
              onClick={newChat}
              disabled={busy || loadingChats}
            >
              {pending === 'chat' ? 'Membuka…' : 'Chat baru'}
            </button>
            {character.is_owner ? (
              <>
                <button
                  className="ghost"
                  onClick={() => openEdit(character)}
                  disabled={loadingChats}
                >
                  Ubah
                </button>
                <button className="ghost danger" onClick={deleteCharacter} disabled={busy}>
                  {pending === 'delete' ? 'Menghapus…' : 'Hapus'}
                </button>
              </>
            ) : null}
          </div>
          {loadingChats ? (
            <Loader label="Memuat thread…" />
          ) : mine.length === 0 ? (
            <p className="empty">Belum ada thread.</p>
          ) : (
            mine.map((c) => (
              <button
                key={c.id}
                className="card"
                onClick={() => openChat(c)}
                disabled={loadingChat}
              >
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
      <ToastHost />
      <header className="top">
        <h1>Fantasia</h1>
        {health?.model ? <span className="hint">{health.model}</span> : null}
        <span className="hint" style={{ marginLeft: 'auto' }}>
          {user.name}
        </span>
        <button
          className="ghost"
          type="button"
          onClick={logout}
          disabled={pending === 'logout'}
        >
          {pending === 'logout' ? 'Keluar…' : 'Keluar'}
        </button>
      </header>
      <div className="list">
        <button
          className="send"
          style={{ width: '100%', marginBottom: 12 }}
          onClick={openCreate}
          disabled={loadingHome || busy}
        >
          Karakter baru
        </button>
        {loadingHome ? (
          <Loader label="Memuat karakter…" />
        ) : characters.length === 0 ? (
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
              <p className="meta owner">
                oleh {c.owner_name || 'sistem'}
                {c.is_owner ? ' · karaktermu' : ''}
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
