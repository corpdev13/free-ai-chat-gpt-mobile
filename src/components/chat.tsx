'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';

type Message = { role: 'user' | 'assistant'; content: string };
export default function Chat({ email }: { email: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [model, setModel] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  useEffect(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), [messages]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const content = input.trim();
    if (!content || busy) return;
    const history: Message[] = [...messages, { role: 'user', content }];
    setMessages([...history, { role: 'assistant', content: '' }]); setInput(''); setBusy(true); setNotice('');
    const controller = new AbortController(); abortRef.current = controller;
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history, ...(model ? { model } : {}) }), signal: controller.signal });
      if (!response.ok) { const result = await response.json().catch(() => ({})); throw new Error(result.error || 'Chat request failed.'); }
      if (!response.body) throw new Error('The server did not start a response stream.');
      const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ''; let answer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n'); buffer = events.pop() ?? '';
        for (const eventText of events) {
          for (const line of eventText.split('\n')) {
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim(); if (data === '[DONE]') continue;
            try {
              const chunk = JSON.parse(data) as { choices?: { delta?: { content?: string } }[] };
              answer += chunk.choices?.[0]?.delta?.content ?? '';
              setMessages((current) => current.map((message, index) => index === current.length - 1 ? { ...message, content: answer } : message));
            } catch { /* Ignore non-JSON SSE frames from providers. */ }
          }
        }
      }
      if (!answer) setNotice('The model returned an empty answer.');
    } catch (error) {
      const text = error instanceof Error && error.name === 'AbortError' ? 'Generation stopped.' : error instanceof Error ? error.message : 'Something went wrong.';
      setNotice(text);
      setMessages((current) => current.at(-1)?.content ? current : current.slice(0, -1));
    } finally { setBusy(false); abortRef.current = null; }
  }
  async function logout() { await fetch('/api/auth/logout', { method: 'POST' }); window.location.assign('/login'); }

  return <main className="chat-app"><aside className="chat-sidebar"><a className="brand" href="/"><span className="brand-mark">✦</span> orbit</a><button className="new-chat" onClick={() => { setMessages([]); setNotice(''); }}>＋ <span>New chat</span></button><div className="sidebar-label">WORKSPACE</div><button className="side-link" onClick={() => setNotice('Conversation search is not enabled yet.')}>⌕ <span>Search</span></button><button className="side-link" onClick={() => setNotice('Image tools are not configured yet.')}>▧ <span>Images</span></button><button className="side-link" onClick={() => setNotice('Scheduled jobs require a configured persistent worker.')}>◷ <span>Scheduled</span></button><button className="side-link" onClick={() => setNotice('Library storage is not configured yet.')}>▤ <span>My Library</span></button><button className="side-link" onClick={() => setNotice('Projects are not enabled in this deployment yet.')}>▱ <span>Projects</span></button><div className="sidebar-bottom"><span className="user-email">{email}</span><button className="side-link" onClick={logout}>↪ <span>Sign out</span></button></div></aside><section className="chat-main"><header className="chat-header"><button className="mobile-brand" onClick={() => document.body.classList.toggle('drawer-open')}>☰ <span>orbit</span></button><label className="model-choice">NVIDIA NIM <select aria-label="Model ID" value={model} onChange={(e) => setModel(e.target.value)}><option value="">Deployment default</option>{process.env.NEXT_PUBLIC_NVIDIA_MODEL && <option value={process.env.NEXT_PUBLIC_NVIDIA_MODEL}>{process.env.NEXT_PUBLIC_NVIDIA_MODEL}</option>}</select></label><span className="online-dot" title="Server ready" /></header>{messages.length === 0 ? <div className="welcome"><div className="welcome-spark">✦</div><p className="eyebrow">PRIVATE AI WORKSPACE</p><h1>What can I help with?</h1><p className="welcome-copy">Ask a question and get a response from your configured NVIDIA NIM model.</p><div className="suggestions">{['Explain a complex idea simply', 'Help me draft a project plan', 'Review a snippet of code'].map((prompt) => <button key={prompt} onClick={() => setInput(prompt)}>{prompt}<span>↗</span></button>)}</div></div> : <div className="messages">{messages.map((message, i) => <article className={`message ${message.role}`} key={i}><div className="message-badge">{message.role === 'user' ? 'Y' : '✦'}</div><div className="message-content"><strong>{message.role === 'user' ? 'You' : 'Orbit'}</strong><p>{message.content || (busy && i === messages.length - 1 ? <span className="typing">Thinking…</span> : '')}</p></div></article>)}<div ref={bottomRef} /></div>}{notice && <p className="notice" role="status">{notice}</p>}<form className="composer" onSubmit={send}><textarea aria-label="Message" rows={1} placeholder="Message Orbit…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} /><div className="composer-footer"><span>Responses depend on your provider’s availability and usage limits.</span>{busy ? <button className="stop-button" type="button" onClick={() => abortRef.current?.abort()}>Stop</button> : <button className="send-button" type="submit" disabled={!input.trim()} aria-label="Send message">↑</button>}</div></form><footer className="chat-footnote">Orbit is independent software and is not affiliated with OpenAI or NVIDIA. Avoid sharing sensitive information.</footer></section></main>;
}
