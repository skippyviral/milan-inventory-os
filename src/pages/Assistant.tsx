import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { AssistantMessage, AssistantSession, AssistantTurnResponse, DraftImpact, PublicPending } from '../../shared/types';
import { api, errorMessage } from '../lib/api';
import { useToast } from '../lib/toast';
import { useSpeech } from '../lib/useSpeech';
import { fmtMtr } from '../lib/format';
import { AssistantText, Badge, Button, LoadingBlock, cx } from '../components/ui';

const EXAMPLES: Array<{ label: string; text: string }> = [
  { label: 'Incoming', text: 'Received 300 Mtr Nylon 150 mesh from Shree Ram Polymers at ₹205 per Mtr, invoice SRP-9010' },
  { label: 'Outgoing · substitution', text: 'Sold 200 Mtr Nylon 150 mesh as 180 mesh to Kiran Traders at ₹310 per Mtr' },
  { label: 'Stock question', text: 'How much Nylon 150 mesh is in stock?' },
  { label: 'Correct an entry', text: 'Correct the last dispatch: quantity 180 Mtr because the customer returned 20 Mtr' },
  { label: 'Void a sale', text: 'Void the last sale because the order was cancelled' },
];

const SPEAKER_PREF_KEY = 'milan-copilot-speak';

function speak(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-IN';
    utter.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) => v.lang === 'en-IN') ?? voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferred) utter.voice = preferred;
    window.speechSynthesis.speak(utter);
  } catch {
    /* speech synthesis is optional */
  }
}

function spokenSummary(session: AssistantSession, result?: AssistantTurnResponse['result']): string {
  if (result) {
    const last = session.messages.at(-1)?.text ?? '';
    return last.length > 240 ? `${last.slice(0, 240)}…` : last;
  }
  const pending = session.pending;
  const last = session.messages.at(-1)?.text ?? '';
  if (pending && pending.preview.callout) {
    return `${last} ${pending.preview.callout.title}.`.slice(0, 260);
  }
  return last.slice(0, 260);
}

export function AssistantPage() {
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [session, setSession] = useState<AssistantSession | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [acting, setActing] = useState<'confirm' | 'cancel' | 'reset' | null>(null);
  const [speakReplies, setSpeakReplies] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SPEAKER_PREF_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [lastMode, setLastMode] = useState<'text' | 'voice'>('text');
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoStarted = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await api<{ session: AssistantSession }>('/assistant/current');
      setSession(res.session);
      setLoadError(null);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const send = useCallback(
    async (raw: string, mode: 'text' | 'voice', existing?: AssistantSession | null) => {
      const message = raw.trim();
      if (!message || sending) return;
      const sid = existing?.id ?? session?.id;
      setSending(true);
      setError(null);
      setLastMode(mode);
      // Optimistically show the user's message so the conversation feels instant.
      if (session) {
        const optimistic: AssistantMessage = {
          id: `local-${Date.now()}`,
          role: 'user',
          text: message,
          at: new Date().toISOString(),
          inputMode: mode,
        };
        setSession({ ...session, messages: [...session.messages, optimistic] });
      }
      setText('');
      try {
        const res = await api<AssistantTurnResponse>('/assistant/message', {
          method: 'POST',
          body: { sessionId: sid, text: message, mode },
        });
        setSession(res.session);
        if (res.result) {
          toast(`${res.result.entityNo} saved.`, 'success');
        }
        if (mode === 'voice' && speakReplies) {
          speak(spokenSummary(res.session, res.result));
        }
      } catch (err) {
        const msg = errorMessage(err);
        setError(msg);
        // Re-sync with the server; the optimistic message was never stored.
        void load();
      } finally {
        setSending(false);
      }
    },
    [load, sending, session, speakReplies, toast],
  );

  const { supported, listening, interim, start, stop } = useSpeech({
    onFinal: (transcript) => {
      void send(transcript, 'voice');
    },
    onError: (message) => {
      if (message) setError(message);
    },
  });

  // Auto-start the microphone when arriving from a "Record by voice" button.
  useEffect(() => {
    if (!session || autoStarted.current) return;
    if (params.get('voice') === '1') {
      autoStarted.current = true;
      const p = new URLSearchParams(params);
      p.delete('voice');
      setParams(p, { replace: true });
      // Slight delay so the page has painted and the tap still counts as the user gesture.
      window.setTimeout(() => {
        if (!supported) {
          setError("Voice input isn't supported in this browser. Please type your entry instead — Chrome or Edge works best.");
          inputRef.current?.focus();
          return;
        }
        start();
      }, 180);
    }
  }, [session, params, setParams, supported, start]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session?.messages.length, session?.pending, sending, listening]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SPEAKER_PREF_KEY, speakReplies ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (!speakReplies && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [speakReplies]);

  // Stop speaking and listening when leaving the page.
  useEffect(() => {
    return () => {
      try {
        window.speechSynthesis?.cancel();
      } catch {
        /* ignore */
      }
    };
  }, []);

  function toggleMic() {
    setError(null);
    if (listening) {
      stop();
    } else {
      if (!session) return;
      start();
    }
  }

  function submitText(e: FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    if (listening) stop();
    void send(text, 'text');
  }

  async function confirm() {
    if (!session || acting) return;
    setActing('confirm');
    setError(null);
    try {
      const res = await api<AssistantTurnResponse>('/assistant/confirm', {
        method: 'POST',
        body: { sessionId: session.id },
      });
      setSession(res.session);
      if (res.result) {
        toast(`${res.result.entityNo} saved.`, 'success');
        if (speakReplies) speak(spokenSummary(res.session, res.result));
      } else {
        const last = res.session.messages.at(-1)?.text ?? 'A few details are still needed before saving.';
        toast(last, 'info');
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActing(null);
    }
  }

  async function cancelDraft() {
    if (!session || acting) return;
    setActing('cancel');
    setError(null);
    try {
      const res = await api<{ session: AssistantSession }>('/assistant/cancel', {
        method: 'POST',
        body: { sessionId: session.id },
      });
      setSession(res.session);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActing(null);
    }
  }

  async function reset() {
    if (acting) return;
    if (listening) stop();
    setActing('reset');
    setError(null);
    try {
      const res = await api<{ session: AssistantSession }>('/assistant/reset', { method: 'POST', body: {} });
      setSession(res.session);
      setText('');
      inputRef.current?.focus();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActing(null);
    }
  }

  if (loadError && !session) {
    return (
      <div className="page-stack">
        <div className="form-alert form-alert--error" role="alert">{loadError}</div>
        <div>
          <Button onClick={() => load()} variant="dark">Try again</Button>
        </div>
      </div>
    );
  }

  if (!session) return <LoadingBlock label="Opening Milan Copilot…" />;

  const pending = session.pending;
  const messages = session.messages;

  return (
    <div className="page-stack copilot-page">
      <div className="page-head copilot-head">
        <div>
          <div className="eyebrow">Intelligence</div>
          <h1 className="page-title">Milan <em>Copilot</em></h1>
          <p className="page-sub">Speak or type. Copilot drafts the entry, shows the stock impact, and saves only when you confirm.</p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className={cx('chip chip--toggle', speakReplies && 'is-active')}
            aria-pressed={speakReplies}
            onClick={() => setSpeakReplies((v) => !v)}
            title="Read Copilot replies aloud"
          >
            <Volume2 size={14} aria-hidden="true" /> Read replies aloud
          </button>
          <Button variant="outline" icon={<RotateCcw size={15} />} onClick={reset} loading={acting === 'reset'} disabled={sending}>
            New conversation
          </Button>
        </div>
      </div>

      <div className="copilot-layout">
        <section className="copilot-chat" aria-label="Conversation with Milan Copilot">
          <div className="chat-scroll">
            {messages.length === 0 && !pending ? (
              <div className="chat-empty">
                <span className="chat-empty__mark"><Sparkles size={24} /></span>
                <h2>Namaste! What should we record?</h2>
                <p>
                  Tell me about an incoming lot, an outgoing sale, a correction or a void — in your own words, by voice or
                  typing. For sales, mention the mesh on the invoice and the mesh stock should leave from.
                </p>
                <div className="chat-empty__examples">
                  {EXAMPLES.slice(0, 3).map((ex) => (
                    <button key={ex.label} type="button" className="example-btn example-btn--start" onClick={() => void send(ex.text, 'text')}>
                      <span className="example-btn__label">{ex.label}</span>
                      <span className="example-btn__text">“{ex.text}”</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="messages" aria-live="polite">
                {messages.map((m) => (
                  <MessageBubble key={m.id} message={m} onSpeak={() => speak(m.text)} canSpeak={speakReplies && m.role === 'assistant'} />
                ))}
                {sending ? (
                  <div className="msg msg--assistant">
                    <span className="msg__avatar" aria-hidden="true"><Sparkles size={15} /></span>
                    <div className="msg__bubble msg__bubble--typing" aria-label="Copilot is thinking">
                      <span /><span /><span />
                    </div>
                  </div>
                ) : null}
              </div>
            )}
            {pending ? (
              <DraftCard
                pending={pending}
                busy={acting === 'confirm' || acting === 'cancel' || sending}
                confirming={acting === 'confirm'}
                onConfirm={confirm}
                onCancel={cancelDraft}
                onQuickReply={(value) => void send(value, 'text')}
              />
            ) : null}
            <div ref={endRef} />
          </div>

          {error ? (
            <div className="form-alert form-alert--error copilot-error" role="alert">
              <span>{error}</span>
              <button type="button" className="icon-btn icon-btn--sm" onClick={() => setError(null)} aria-label="Dismiss message">
                <X size={15} />
              </button>
            </div>
          ) : null}

          {listening ? (
            <div className="listening-bar" role="status">
              <span className="listening-bar__pulse" aria-hidden="true" />
              <span className="listening-bar__text">
                {interim ? <em>“{interim}”</em> : 'Listening… speak in English or Hinglish, then pause.'}
              </span>
              <button type="button" className="btn btn--dark btn--sm" onClick={stop}>
                <Square size={13} aria-hidden="true" /> Done
              </button>
            </div>
          ) : null}

          <form className="composer" onSubmit={submitText}>
            <button
              type="button"
              className={cx('composer__mic', listening && 'is-listening')}
              onClick={toggleMic}
              disabled={sending || acting !== null}
              aria-label={listening ? 'Stop listening' : 'Record by voice'}
              title={supported ? (listening ? 'Stop listening' : 'Speak instead of typing') : 'Voice input is not supported in this browser'}
            >
              {listening ? <MicOff size={21} /> : <Mic size={21} />}
            </button>
            <input
              ref={inputRef}
              className="composer__input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={pending ? 'Answer or change a detail, e.g. “qty 180 Mtr”…' : 'Type an entry, correction or stock question…'}
              aria-label="Message Milan Copilot"
              autoComplete="off"
              disabled={sending || acting !== null}
            />
            <button type="submit" className="composer__send" disabled={!text.trim() || sending || acting !== null} aria-label="Send message">
              <Send size={18} />
            </button>
          </form>
          <div className="composer__hint">
            {!supported
              ? 'Voice input is not available in this browser — typing works everywhere.'
              : 'Voice: English (India). Nothing is saved until you press Confirm & save.'}
          </div>
        </section>

        <aside className="copilot-side" aria-label="Copilot tips">
          <div className="side-card side-card--dark">
            <div className="eyebrow eyebrow--lime"><Sparkles size={13} aria-hidden="true" /> The source-mesh rule</div>
            <h3>“Sold as 180, deduct 150.”</h3>
            <p>
              In a sale, the first mesh is what the customer is billed for. If you say “as 180 mesh”, Copilot treats 180 as
              the sold-as mesh. If you say “from 150 mesh” (or it asks you), 150 becomes the stock deduction.
            </p>
            <div className="side-card__pills">
              <span className="mesh-pill mesh-pill--sold">Sold as 180</span>
              <ArrowRight size={14} aria-hidden="true" />
              <span className="mesh-pill mesh-pill--source">Deduct 150</span>
            </div>
          </div>

          <div className="side-card">
            <h3>Try saying</h3>
            <div className="side-examples">
              {EXAMPLES.map((ex) => (
                <button key={ex.label} type="button" className="example-btn" onClick={() => void send(ex.text, 'text')} disabled={sending || acting !== null}>
                  <span className="example-btn__label">{ex.label}</span>
                  <span className="example-btn__text">“{ex.text}”</span>
                </button>
              ))}
            </div>
          </div>

          <div className="side-card side-card--quiet">
            <h3><Info size={15} aria-hidden="true" /> Good to know</h3>
            <ul className="side-tips">
              <li>Copilot checks stock first. If the exact mesh is short, it offers meshes that have enough — it never swaps silently.</li>
              <li>To fix an entry: “Correct the last receipt: quantity 280 Mtr because the invoice said 280.”</li>
              <li>To cancel a sale: “Void the last sale because the customer cancelled.”</li>
              <li>New supplier or customer names are created automatically when you confirm.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------ Message bubble ----------------------------- */

function MessageBubble({ message, onSpeak, canSpeak }: { message: AssistantMessage; onSpeak: () => void; canSpeak: boolean }) {
  const isUser = message.role === 'user';
  return (
    <div className={cx('msg', isUser ? 'msg--user' : 'msg--assistant')}>
      {!isUser ? (
        <span className="msg__avatar" aria-hidden="true"><Sparkles size={15} /></span>
      ) : null}
      <div className={cx('msg__bubble', message.meta?.tone === 'success' && 'msg__bubble--success')}>
        {isUser ? (
          <p className="msg__text">{message.text}</p>
        ) : (
          <AssistantText text={message.text} />
        )}
        {message.meta?.href && message.meta.entityNo ? (
          <Link to={message.meta.href} className="msg__receipt-link">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>View {message.meta.entityNo}</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        ) : null}
        <div className="msg__foot">
          {isUser && message.inputMode === 'voice' ? <span className="msg__voice"><Mic size={12} aria-hidden="true" /> Voice</span> : null}
          {canSpeak ? (
            <button type="button" className="msg__speak" onClick={onSpeak} aria-label="Read this reply aloud">
              <Volume2 size={13} />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- Draft card -------------------------------- */

const CALLOUT_ICON = {
  info: Info,
  lime: CheckCircle2,
  orange: AlertCircle,
  red: AlertCircle,
};

function impactText(i: DraftImpact): string {
  if (Math.abs(i.deltaMtr) < 0.0005) return 'No change';
  return `${i.deltaMtr > 0 ? '+' : '−'}${fmtMtr(Math.abs(i.deltaMtr))} Mtr`;
}

function DraftCard({
  pending,
  busy,
  confirming,
  onConfirm,
  onCancel,
  onQuickReply,
}: {
  pending: PublicPending;
  busy: boolean;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onQuickReply: (value: string) => void;
}) {
  const p = pending.preview;
  const CalloutIcon = p.callout ? CALLOUT_ICON[p.callout.tone] : Info;
  const changed = useMemo(() => p.diff.filter((d) => d.changed), [p.diff]);
  const diffs = changed.length > 0 ? changed : p.diff.slice(0, 6);

  const kindLabel =
    pending.kind === 'receipt'
      ? 'Incoming draft'
      : pending.kind === 'dispatch'
        ? 'Outgoing draft'
        : pending.kind === 'correction'
          ? 'Correction draft'
          : 'Void draft';

  return (
    <section className={cx('draft', p.ready && 'draft--ready')} aria-label={`${kindLabel} awaiting confirmation`}>
      <header className="draft__head">
        <div className="draft__head-top">
          <span className="draft__kind"><Badge tone="ink">{kindLabel}</Badge></span>
          <Badge tone={p.ready ? 'lime' : 'orange'}>{p.ready ? 'Ready to save' : 'Needs details'}</Badge>
        </div>
        <div className="draft__title-row">
          <h3 className="draft__title">{p.title}</h3>
          <span className="draft__badge">{p.badge}</span>
        </div>
        <p className="draft__sub">{p.subtitle}</p>
      </header>

      <div className="draft__body">
        {p.lines.length > 0 ? (
          <dl className="draft__lines">
            {p.lines.map((l, idx) => (
              <div key={`${l.label}-${idx}`} className="draft__line">
                <dt>{l.label}</dt>
                <dd className={cx(l.tone && l.tone !== 'default' && `tone-${l.tone}`)}>{l.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {diffs.length > 0 ? (
          <div className="draft__diff">
            <div className="draft__section-label">What changes</div>
            {diffs.map((d) => (
              <div key={d.field} className="diff-row">
                <span className="diff-row__label">{d.label}</span>
                <span className="diff-row__before">{d.before}</span>
                <ArrowRight size={13} aria-hidden="true" />
                <span className="diff-row__after">{d.after}</span>
              </div>
            ))}
          </div>
        ) : null}

        {p.impact.length > 0 ? (
          <div className="draft__impact">
            <div className="draft__section-label">Stock impact after saving</div>
            {p.impact.map((i) => (
              <div key={`${i.material}-${i.mesh}-${i.label ?? ''}`} className="impact-row">
                <span className="impact-row__spec">
                  <strong>{i.material} · {i.mesh} mesh</strong>
                  {i.label ? <small>{i.label}</small> : null}
                </span>
                <span className={cx('impact-row__delta', i.deltaMtr > 0 ? 'num--in' : i.deltaMtr < 0 ? 'num--out' : 'muted')}>
                  {impactText(i)}
                </span>
                <span className="impact-row__after">
                  <ArrowRight size={13} aria-hidden="true" />
                  {fmtMtr(i.afterMtr)} Mtr on hand
                </span>
              </div>
            ))}
          </div>
        ) : null}

        {p.callout ? (
          <div className={cx('callout', `callout--${p.callout.tone}`, 'draft__callout')}>
            <CalloutIcon size={18} aria-hidden="true" />
            <div>
              <strong>{p.callout.title}</strong>
              <p>{p.callout.text}</p>
            </div>
          </div>
        ) : null}

        {p.missing.length > 0 ? (
          <div className="draft__missing">
            <div className="draft__section-label">Still needed</div>
            {p.missing.map((m) => (
              <div key={m.key} className="missing-row">
                <span className="missing-row__dot" aria-hidden="true" />
                <span><strong>{m.label}</strong> — {m.prompt}</span>
              </div>
            ))}
          </div>
        ) : null}

        {p.issues.length > 0 ? (
          <div className="draft__issues" role="alert">
            {p.issues.map((issue, i) => (
              <div key={i} className="issue-row">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{issue}</span>
              </div>
            ))}
          </div>
        ) : null}

        {p.suggestions.length > 0 ? (
          <div className="draft__suggestions">
            <div className="draft__section-label">Quick replies</div>
            <div className="chip-row">
              {p.suggestions.map((s) => (
                <button key={s} type="button" className="chip chip--action" onClick={() => onQuickReply(s)} disabled={busy}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <footer className="draft__foot">
        <Button variant="ghost" onClick={onCancel} disabled={busy} icon={<Trash2 size={15} />}>
          Cancel draft
        </Button>
        <Button
          variant="dark"
          size="lg"
          onClick={onConfirm}
          loading={confirming}
          disabled={!p.ready || busy}
          icon={<Check size={17} />}
          title={!p.ready ? 'Answer the missing details or issues first' : 'Save this entry'}
        >
          {pending.kind === 'void' ? 'Confirm void' : pending.kind === 'correction' ? 'Confirm correction' : 'Confirm & save'}
        </Button>
      </footer>
      {!p.ready ? (
        <div className="draft__foot-note">
          You can’t confirm yet — reply to Copilot above{changed.length ? '' : ''}, or use a quick reply.
        </div>
      ) : (
        <div className="draft__foot-note draft__foot-note--ok">
          <CheckCircle2 size={13} aria-hidden="true" /> Review the details, then confirm. Nothing has been saved yet.
        </div>
      )}
    </section>
  );
}
