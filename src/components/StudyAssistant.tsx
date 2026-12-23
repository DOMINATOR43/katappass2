import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, Send, Trash2, Copy, Check, AlertCircle } from 'lucide-react';
import { playSfx } from '../lib/sound';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

const STARTER_PROMPTS = [
  'নিউটনের ২য় সূত্র সহজ করে বুঝাও',
  'জারণ-বিজারণ মনে রাখার ট্রিক দাও',
  'SSC 2027 রিভিশন রুটিন টিপস',
  'ত্রিকোণমিতির জরুরি সূত্রগুলো লিখো',
];

export function StudyAssistant({
  studentName,
}: {
  studentName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [messages, loading, open]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    playSfx('send');
    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.slice(-10).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'এই হোস্টিং-এ AI সার্ভার সংযুক্ত নেই। AI Study Assistant ব্যবহার করতে ফুল-স্ট্যাক প্রিভিউ অথবা সার্ভার হোস্টিং ব্যবহার করুন।',
        );
      }

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'AI উত্তর দিতে পারেনি। একটু পরে আবার চেষ্টা করো।');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply!,
        },
      ]);
      playSfx('win');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'সংযোগে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করো।';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      playSfx('tap');
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const greetingName = (studentName || '').trim().split(/\s+/)[0];

  return (
    <>
      {/* Floating Launcher Button (positioned above Mobile Bottom Nav) */}
      {!open && (
        <button
          type="button"
          onClick={() => {
            playSfx('open');
            setOpen(true);
          }}
          aria-label="Open AI Study Assistant"
          className="fixed bottom-20 right-3.5 lg:bottom-6 lg:right-6 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-xs sm:text-sm font-extrabold shadow-xl shadow-[#90507d]/35 hover:scale-[1.03] active:scale-[0.97] transition-all"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="hidden min-[390px]:inline">AI Assistant</span>
        </button>
      )}

      {/* Chat Drawer */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="AI Study Assistant"
          className="fixed bottom-20 right-3 left-3 sm:left-auto sm:right-5 lg:bottom-6 lg:right-6 z-50 sm:w-[390px] h-[min(68vh,540px)] flex flex-col rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.22)] dark:border-[rgba(232,205,224,0.2)] shadow-2xl overflow-hidden animate-sm-pop"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#6b3f62] via-[#90507d] to-[#6b3f62] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/18 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold truncate">
                  Samiul Study Assistant
                </div>
                <div className="text-[10px] text-white/80 truncate">
                  SSC 2027 পড়াশোনায় তাৎক্ষণিক সাহায্য
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('tap');
                    setMessages([]);
                    setError(null);
                  }}
                  title="Clear chat"
                  aria-label="Clear chat"
                  className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playSfx('close');
                  setOpen(false);
                }}
                aria-label="Close AI assistant"
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Body */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#faf6f9] dark:bg-[#0f0b10]"
          >
            {messages.length === 0 ? (
              <div className="space-y-3 py-2">
                <div className="p-3.5 rounded-2xl bg-white dark:bg-[#1a131c] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] text-xs sm:text-sm text-[#24171f] dark:text-[#f6f0f4] leading-relaxed">
                  আসসালামু আলাইকুম{greetingName ? ` ${greetingName}` : ''}! Physics, Chemistry, Math, Biology বা যেকোনো SSC 2027 টপিকে আটকে গেলে এখানে প্রশ্ন করো — বাংলা, Banglish বা English যেভাবে খুশি লিখো।
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#766671] dark:text-[#a3959f] px-1">
                    দ্রুত শুরু করো:
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="text-left px-3 py-2 rounded-xl bg-white dark:bg-[#1a131c] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:border-[#90507d] dark:hover:border-[#d5a3c6] text-xs font-semibold text-[#5b4553] dark:text-[#dcd0d8] transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                      m.role === 'user'
                        ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] font-medium'
                        : 'bg-white dark:bg-[#1a131c] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] text-[#24171f] dark:text-[#f6f0f4]'
                    }`}
                  >
                    <div>{m.text}</div>
                    {m.role === 'assistant' && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(m.id, m.text)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#766671] dark:text-[#a3959f] hover:text-[#90507d] dark:hover:text-[#d9a7ca]"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3 h-3" /> কপি হয়েছে
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" /> কপি
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#1a131c] border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] text-xs text-[#766671] dark:text-[#a3959f] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#90507d] dark:bg-[#d5a3c6] animate-bounce" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#90507d] dark:bg-[#d5a3c6] animate-bounce"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#90507d] dark:bg-[#d5a3c6] animate-bounce"
                    style={{ animationDelay: '0.3s' }}
                  />
                  <span className="ml-1">উত্তর তৈরি হচ্ছে...</span>
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words">{error}</span>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-2.5 bg-white dark:bg-[#151016] border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="যেকোনো পড়াশোনার প্রশ্ন লিখো..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.18)] text-xs sm:text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d5a3c6]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="p-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] disabled:opacity-45 shrink-0 transition-opacity"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
