import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  Play,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Send,
  GraduationCap,
} from 'lucide-react';
import {
  type SubjectData,
  getOrderedChapters,
  chapterHeading,
  getDriveFileId,
  toBanglaDigits,
} from '../data/courses';
import type { AppUser, UserLiveData, ClassComment } from '../lib/supabase';
import { playSfx } from '../lib/sound';

interface CoursePlayerModalProps {
  subject: SubjectData | null;
  initialChapterIndex: number | null;
  initialVideoIndex?: number;
  user: AppUser | null;
  liveData: UserLiveData;
  onClose: () => void;
  onUpdateLiveData: (updater: (prev: UserLiveData) => UserLiveData) => void;
  onLaunchExam: (chapterTitle: string) => void;
  onRequireLogin: (msg: string) => void;
}

export function CoursePlayerModal({
  subject,
  initialChapterIndex,
  initialVideoIndex = 0,
  user,
  liveData,
  onClose,
  onUpdateLiveData,
  onLaunchExam,
  onRequireLogin,
}: CoursePlayerModalProps) {
  const [chapterIdx, setChapterIdx] = useState<number | null>(initialChapterIndex);
  const [videoIdx, setVideoIdx] = useState<number>(initialVideoIndex);
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    setChapterIdx(initialChapterIndex);
    setVideoIdx(initialVideoIndex || 0);
  }, [subject?.key, initialChapterIndex, initialVideoIndex]);

  if (!subject) return null;

  const ordered = getOrderedChapters(subject);
  const vpMap = liveData['sm-vp2'] || {};
  const commentsMap = liveData['sm-cm2'] || {};

  const completedInSubject = subject.ch.filter(
    (_, idx) => vpMap[`${subject.key}:${idx}`] === 1,
  ).length;
  const pct = subject.ch.length
    ? Math.round((completedInSubject / subject.ch.length) * 100)
    : 0;

  const activeChapter = chapterIdx !== null ? subject.ch[chapterIdx] : null;
  const videos = activeChapter?.videos || [];
  const activeVideo = videos[videoIdx] || videos[0];

  const isChapterDone =
    chapterIdx !== null && vpMap[`${subject.key}:${chapterIdx}`] === 1;

  const selectChapter = (idx: number, vIdx = 0) => {
    playSfx('open');
    setChapterIdx(idx);
    setVideoIdx(vIdx);
    onUpdateLiveData((prev) => ({
      ...prev,
      'sm-last2': { s: subject.key, c: idx, i: vIdx },
    }));
  };

  const selectPart = (vIdx: number) => {
    if (chapterIdx === null) return;
    playSfx('tap');
    setVideoIdx(vIdx);
    onUpdateLiveData((prev) => ({
      ...prev,
      'sm-last2': { s: subject.key, c: chapterIdx, i: vIdx },
    }));
  };

  const toggleDone = () => {
    if (chapterIdx === null) return;
    const key = `${subject.key}:${chapterIdx}`;
    const nextDone = vpMap[key] !== 1;
    playSfx(nextDone ? 'win' : 'tap');
    onUpdateLiveData((prev) => ({
      ...prev,
      'sm-vp2': {
        ...prev['sm-vp2'],
        [key]: nextDone ? 1 : 0,
      },
    }));
  };

  const commentKey =
    chapterIdx !== null ? `${subject.key}:${chapterIdx}:${videoIdx}` : '';
  const comments: ClassComment[] = commentKey ? commentsMap[commentKey] || [] : [];

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin('কমেন্ট করতে আগে লগইন করো।');
      return;
    }
    const body = commentText.trim();
    if (!body || !commentKey) return;
    playSfx('send');
    const author = liveData['sm-prof']?.nm || user.name || 'Student';
    onUpdateLiveData((prev) => ({
      ...prev,
      'sm-cm2': {
        ...prev['sm-cm2'],
        [commentKey]: [
          ...(prev['sm-cm2'][commentKey] || []),
          { n: author, t: body, ts: Date.now() },
        ],
      },
    }));
    setCommentText('');
  };

  const driveId = activeVideo?.url ? getDriveFileId(activeVideo.url) : '';

  return (
    <div
      className="animate-sm-fade fixed inset-0 z-[72] bg-[#0d0a0e]/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={subject.bn}
    >
      <div className="animate-sm-pop w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#151016] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.16)] shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-4 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${subject.g[0]}, ${subject.g[1]})`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            {activeChapter && (
              <button
                type="button"
                onClick={() => {
                  playSfx('tap');
                  setChapterIdx(null);
                }}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors shrink-0"
                aria-label="Back to chapters"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                <span>{subject.en}</span>
                <span>·</span>
                <span className="tabular-nums">
                  {toBanglaDigits(completedInSubject)}/{toBanglaDigits(subject.ch.length)}{' '}
                  সম্পন্ন ({toBanglaDigits(pct)}%)
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold truncate">
                {activeChapter ? chapterHeading(activeChapter) : subject.bn}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('close');
              onClose();
            }}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors shrink-0"
            aria-label="Close course player"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {!activeChapter ? (
            /* Chapters Grid */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#766671] dark:text-[#a3959f]">
                <span>মোট {toBanglaDigits(subject.ch.length)}টি অধ্যায়</span>
                <span className="tabular-nums">{toBanglaDigits(pct)}% কমপ্লিট</span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#ecdfe8] dark:bg-[#2a212b] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5 pt-2">
                {ordered.map(({ ch, index }, orderIdx) => {
                  const done = vpMap[`${subject.key}:${index}`] === 1;
                  const partCount = ch.videos.filter((v) => v.url).length;
                  return (
                    <button
                      key={`${subject.key}-${index}`}
                      type="button"
                      onClick={() => selectChapter(index, 0)}
                      style={{ '--stagger': Math.min(orderIdx, 10) } as React.CSSProperties}
                      className={`animate-sm-stagger sm-card-lift text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 group ${
                        done
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                          : 'bg-[#f4eef2]/80 dark:bg-[#0d0a0e]/60 border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)] hover:border-[#90507d] dark:hover:border-[#d5a3c6]'
                      }`}
                    >
                      {ch.thumb ? (
                        <img
                          src={ch.thumb}
                          alt={ch.title}
                          className="w-16 h-11 rounded-lg object-cover shrink-0 border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)]"
                        />
                      ) : (
                        <div
                          className="w-11 h-11 rounded-lg flex items-center justify-center text-white font-bold text-sm shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${subject.g[0]}, ${subject.g[1]})`,
                          }}
                        >
                          {ch.number ? toBanglaDigits(ch.number) : subject.ic}
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-sm text-[#24171f] dark:text-[#f6f0f4] group-hover:text-[#90507d] dark:group-hover:text-[#d9a7ca] transition-colors line-clamp-2">
                            {chapterHeading(ch)}
                          </h3>
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                          ) : (
                            <Play className="w-4 h-4 text-[#766671] dark:text-[#a3959f] group-hover:text-[#90507d] dark:group-hover:text-[#d9a7ca] shrink-0 mt-0.5" />
                          )}
                        </div>
                        <p className="text-xs text-[#766671] dark:text-[#a3959f] mt-1">
                          {partCount > 0
                            ? `${toBanglaDigits(partCount)}টি ক্লাস ভিডিও`
                            : 'শীঘ্রই আসছে'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Video Player + Actions + Comments */
            <div key={`${chapterIdx}-${videoIdx}`} className="animate-sm-rise space-y-5">
              {/* Video Area */}
              {activeVideo?.url ? (
                driveId ? (
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-[#0d0a0e] border border-[rgba(90,40,75,0.16)] dark:border-[rgba(232,205,224,0.14)]">
                    <iframe
                      title={activeVideo.label}
                      src={`https://drive.google.com/file/d/${driveId}/preview`}
                      className="w-full h-full"
                      allow="autoplay; fullscreen"
                    />
                  </div>
                ) : (
                  <div
                    className="rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5"
                    style={{
                      background: `linear-gradient(135deg, ${subject.g[0]}, ${subject.g[1]})`,
                    }}
                  >
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                        {subject.en} · {activeVideo.label}
                      </span>
                      <h3 className="text-xl font-extrabold">{chapterHeading(activeChapter)}</h3>
                      <p className="text-sm text-white/80">
                        ফেসবুক প্রাইভেট গ্রুপ / রেকর্ডেড ভিডিও প্লেয়ারে ক্লাসটি দেখো।
                      </p>
                    </div>
                    <a
                      href={activeVideo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playSfx('open')}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#24171f] font-extrabold text-sm hover:bg-[#f4eef2] transition-colors shrink-0 shadow-lg"
                    >
                      <Play className="w-4 h-4 fill-[#24171f]" />
                      <span>ক্লাসটি দেখো</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                )
              ) : (
                <div className="rounded-xl p-6 bg-[#ecdfe8] dark:bg-[#2a212b] text-center text-sm text-[#5b4553] dark:text-[#dcd0d8]">
                  এই অধ্যায়ের ক্লাস লিংক শীঘ্রই যুক্ত হবে।
                </div>
              )}

              {/* Part Selector & Done/Exam Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {videos.map((v, idx) => (
                    <button
                      key={`${v.label}-${idx}`}
                      type="button"
                      onClick={() => selectPart(idx)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        idx === videoIdx
                          ? 'bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19]'
                          : 'bg-[#ecdfe8] dark:bg-[#2a212b] text-[#5b4553] dark:text-[#dcd0d8] hover:opacity-85'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {videos.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={videoIdx <= 0}
                        onClick={() => selectPart(videoIdx - 1)}
                        className="p-2 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] disabled:opacity-40 hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
                        aria-label="Previous part"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={videoIdx >= videos.length - 1}
                        onClick={() => selectPart(videoIdx + 1)}
                        className="p-2 rounded-lg border border-[rgba(90,40,75,0.18)] dark:border-[rgba(232,205,224,0.16)] disabled:opacity-40 hover:bg-[#ecdfe8] dark:hover:bg-[#2a212b]"
                        aria-label="Next part"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={toggleDone}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                      isChapterDone
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'bg-[#24171f] dark:bg-[#f6f0f4] text-white dark:text-[#151016] hover:opacity-90'
                    }`}
                  >
                    {isChapterDone ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                    <span>{isChapterDone ? 'সম্পন্ন হয়েছে' : 'সম্পন্ন হিসেবে চিহ্নিত করো'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onLaunchExam(activeChapter.title);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1d0f19] text-xs font-bold transition-colors"
                  >
                    <GraduationCap className="w-4 h-4" />
                    <span>এই অধ্যায়ের Exam</span>
                  </button>
                </div>
              </div>

              {/* Class Notes / Comments */}
              <div className="pt-4 border-t border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.14)] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#24171f] dark:text-[#f6f0f4] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#90507d] dark:text-[#d9a7ca]" />
                    <span>ক্লাস নোট ও মন্তব্য ({toBanglaDigits(comments.length)})</span>
                  </h4>
                  <span className="text-xs text-[#766671] dark:text-[#a3959f]">লাইভ সিঙ্ক</span>
                </div>

                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="তোমার প্রশ্ন বা ক্লাস নোট লিখো..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e] border border-[rgba(90,40,75,0.2)] dark:border-[rgba(232,205,224,0.16)] text-sm text-[#24171f] dark:text-[#f6f0f4] focus:outline-none focus:ring-2 focus:ring-[#90507d] dark:focus:ring-[#d9a7ca]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#8d6c88] to-[#90507d] dark:from-[#8d6c88] dark:to-[#d5a3c6] text-white dark:text-[#1d0f19] text-sm font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">যোগ করো</span>
                  </button>
                </form>

                {comments.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {comments.map((cm, i) => (
                      <div
                        key={`${cm.ts}-${i}`}
                        className="p-3 rounded-xl bg-[#f4eef2] dark:bg-[#0d0a0e]/70 border border-[rgba(90,40,75,0.14)] dark:border-[rgba(232,205,224,0.12)] text-sm"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-xs text-[#24171f] dark:text-[#f6f0f4]">
                            {cm.n}
                          </span>
                          <span className="text-[11px] text-[#766671] dark:text-[#a3959f] tabular-nums">
                            {new Date(cm.ts).toLocaleDateString('bn-BD')}
                          </span>
                        </div>
                        <p className="text-[#5b4553] dark:text-[#dcd0d8] text-xs sm:text-sm">
                          {cm.t}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
