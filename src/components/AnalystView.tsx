import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { Mascot } from './Mascot';
import { AnalystContext, answerAnalystQuery, buildBriefing } from '../lib/analyst';

interface Msg {
  id: string;
  role: 'bot' | 'user';
  text: string;
}

const CHIPS = [
  'What did I do today?',
  'What is on my schedule today?',
  'What did I do yesterday?',
  'Give me my 7-day summary',
  'How much did I spend?',
  'What did I study and learn?',
  'What mistakes did I make?',
  'What do I need to do tomorrow?',
];

export function AnalystView({ ctx }: { ctx: AnalystContext }) {
  const [messages, setMessages] = useState<Msg[]>(() => [
    { id: 'init', role: 'bot', text: buildBriefing(ctx) },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const ask = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: clean },
      { id: `b_${Date.now() + 1}`, role: 'bot', text: answerAnalystQuery(ctx, clean) },
    ]);
    setInput('');
  };

  return (
    <div className="surface-card rounded-3xl overflow-hidden flex flex-col h-[min(72vh,680px)] min-h-[480px] animate-page">
      <div className="px-5 py-4 border-b border-[var(--line)] bg-[var(--surface-sub)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-11 rounded-xl bg-[var(--panel-2)] border border-[var(--lime)]/60 flex items-center justify-center shrink-0">
            <Mascot mood="study" className="w-10 h-10" />
          </div>
          <div>
            <p className="font-mono-data text-[10px] text-[var(--lime)] tracking-wider">Private data analyst</p>
            <h2 className="text-base font-bold text-[var(--ink-strong)]">
              Query your journals, calendar &amp; day sheet
            </h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setMessages((p) => [...p, { id: `br_${Date.now()}`, role: 'bot', text: buildBriefing(ctx) }])
            }
            className="btn-primary px-3.5 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            Analyze all data
          </button>
          <button
            type="button"
            onClick={() =>
              setMessages([
                {
                  id: `cl_${Date.now()}`,
                  role: 'bot',
                  text: `Chat cleared. Ask anything about your ${ctx.workspaceName} records.`,
                },
              ])
            }
            className="btn-secondary px-3.5 py-1.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[var(--input-bg)]/70">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
              m.role === 'user'
                ? 'ml-auto bg-gradient-to-r from-[var(--lime)] to-[var(--blue)] text-[#111526] font-semibold rounded-br-sm'
                : 'mr-auto surface-sub text-[var(--ink-strong)] rounded-bl-sm'
            }`}
          >
            {m.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <div className="px-4 py-2.5 border-t border-[var(--line)]/60 flex flex-wrap gap-1.5 bg-[var(--surface-sub)]">
        {CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => ask(c)}
            className="btn-secondary px-2.5 py-1 rounded-lg text-[11px] hover:text-[var(--lime)] cursor-pointer transition whitespace-nowrap"
          >
            {c}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="flex gap-2.5 px-4 py-3 border-t border-[var(--line)] bg-[var(--panel)]"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about today, schedule, .ics events, spending, study, or any YYYY-MM-DD date..."
          className="vdm-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
        />
        <button
          type="submit"
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs cursor-pointer whitespace-nowrap"
        >
          Ask <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
