import type { SiteClassRow } from '../lib/supabase';

export interface ChapterVideo {
  label: string;
  url: string;
}

export interface ChapterItem {
  number: number;
  title: string;
  videos: ChapterVideo[];
  thumb?: string;
  aliases?: string[];
}

export interface SubjectData {
  key: string;
  bn: string;
  t: string;
  sh?: string;
  en: string;
  ic: string;
  g: [string, string];
  ch: ChapterItem[];
}

export const toBanglaDigits = (n: number | string): string =>
  String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

const xfu = (u: string): string =>
  !u ? '' : /^http/.test(u) ? u : `https://www.facebook.com/share/v/${u}/`;

const makeChapter = (
  number: number,
  title: string | null,
  rawVideos: Array<string | [string, string]>,
): ChapterItem => ({
  number,
  title: title || `অধ্যায় ${toBanglaDigits(number)}`,
  videos: rawVideos.map((v, i) =>
    Array.isArray(v)
      ? { label: v[0], url: xfu(v[1]) }
      : { label: `Part ${i + 1}`, url: xfu(v) },
  ),
});

const GP = 'https://www.facebook.com/groups/1895542591121733/permalink/';

export function getBaseSubjects(): Record<string, SubjectData> {
  return {
    Physics: {
      key: 'Physics',
      bn: 'পদার্থবিজ্ঞান',
      t: 'পদার্থবিজ্ঞান',
      en: 'PHYSICS',
      ic: '⚛',
      g: ['#2563eb', '#0f172a'],
      ch: [
        makeChapter(5, 'পদার্থের অবস্থা ও চাপ', ['1Hn1zoQ6Sh', '1AfAa58ohN']),
        makeChapter(6, 'বস্তুর উপর তাপের প্রভাব', ['1EqUvRjcQw']),
        makeChapter(9, 'আলোর প্রতিসরণ', ['1J524aAi1N']),
        makeChapter(11, 'চলবিদ্যুৎ', [
          '1C1B94Lqwk',
          '19k41ygiVp',
          '1DdMBY7Xu5',
          ['Part 4 · MCQ, SQ', '1HJdg3J9w3'],
        ]),
        makeChapter(12, 'বিদ্যুতের চৌম্বক ক্রিয়া', [`${GP}1962432461099412/`]),
        makeChapter(2, 'গতি', [
          'https://www.facebook.com/61573668537275/videos/1040134332431892/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(3, 'বল', [
          'https://www.facebook.com/61573668537275/videos/1139196462224970/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
          'https://www.facebook.com/61573668537275/videos/1590562116214208/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
          'https://www.facebook.com/61573668537275/videos/1561981292423138/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(7, 'তরঙ্গ ও শব্দ', [
          'https://www.facebook.com/61573668537275/videos/1515928664058817/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    Chemistry: {
      key: 'Chemistry',
      bn: 'রসায়ন',
      t: 'রসায়ন',
      en: 'CHEMISTRY',
      ic: '⚗',
      g: ['#7c3aed', '#1e1b4b'],
      ch: [
        makeChapter(4, 'পর্যায় সারণি', ['19KfZ7pLHh']),
        makeChapter(5, 'রাসায়নিক বন্ধন', ['1DqRdxtUtt']),
        makeChapter(6, 'মোলের ধারণা ও রাসায়নিক গননা', ['1F5Uj3WsvW']),
        makeChapter(7, 'রাসায়নিক বিক্রিয়া', ['1gB3Wyyt4t']),
        makeChapter(11, 'খনিজ সম্পদঃ জীবাশ্ম', ['19DbmYzEMH']),
        makeChapter(12, 'আমাদের জীবনে রসায়ন', ['1JbV9EaoLF']),
        makeChapter(8, 'রসায়ন ও শক্তি', [
          'https://www.facebook.com/61573668537275/videos/1206218352349872/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(9, 'এসিড-ক্ষারক সমতা', [
          'https://www.facebook.com/61573668537275/videos/965267333333101/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(10, 'খনিজ সম্পদঃ ধাতু-অধাতু', [
          'https://www.facebook.com/61573668537275/videos/1462083952181903/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    Math: {
      key: 'Math',
      bn: 'সাধারণ গণিত',
      t: 'সাধারণ গণিত',
      en: 'GENERAL MATH',
      ic: '∑',
      g: ['#15803d', '#052e16'],
      ch: [
        makeChapter(2, 'সেট ও ফাংশন', ['14yxs9TyjCq']),
        makeChapter(0, 'বীজগাণিতিক রাশি', ['1N23wAARvu']),
        makeChapter(4, 'সূচকীয় ও লগারিদমীয় ফাংশন', [
          '14vT8Lqd4ot',
          'https://www.facebook.com/61573668537275/videos/2136578256944021/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(8, 'বৃত্ত', [
          ['Lec 1', '1CJiWBKep6'],
          ['Lec 2', '1Dys87gFAm'],
          ['CQ', '19jfwgdqq3'],
        ]),
        makeChapter(9, 'ত্রিকোনমিতিক অনুপাত', ['1DNGUSZpYr', '1CJJn6wPsX', '1SR3yjGwpC']),
        makeChapter(11, 'বীজগাণিতীয় অনুপাত ও সমানুপাত', ['19CbrrJ6NM', '19qvpaDJTw']),
        makeChapter(12, 'দুই চলক বিশিষ্ট সরল সমীকরণ', [
          'https://www.facebook.com/61573668537275/videos/2732751047166559/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(16, 'পরিমিতি', ['1EYv1b428o']),
        makeChapter(6, 'রেখা, কোণ ও ত্রিভুজ', [
          'https://www.facebook.com/61573668537275/videos/2178338016389758/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(7, 'ব্যবহারিক জ্যামিতি', [
          'https://www.facebook.com/61573668537275/videos/1514027174155576/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    'Higher Math': {
      key: 'Higher Math',
      bn: 'উচ্চতর গণিত',
      t: 'উচ্চতর গণিত',
      en: 'HIGHER MATH',
      ic: '∫',
      g: ['#b45309', '#451a03'],
      ch: [
        makeChapter(1, 'সেট ও ফাংশন', ['1GaPWuw8tX', '1bDFNCwvpv']),
        makeChapter(0, 'বীজগাণিতিক রাশি', [`${GP}1963742974301694/?mibextid=Nif5oz`]),
        makeChapter(9, null, ['']),
        makeChapter(10, 'দ্বিপদী বিস্তৃতি', [
          '1DsWRz7xnS',
          'https://www.facebook.com/61573668537275/videos/29456947513963292/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
          'https://www.facebook.com/asiffaysal.rifat/videos/1131897949819331/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(8, 'ত্রিকোণমিতি', [
          'https://www.facebook.com/61573668537275/videos/4519867728277504/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
          'https://www.facebook.com/61573668537275/videos/1781929719576002/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(12, 'সমতলীয় ভেক্টর', [
          'https://www.facebook.com/61573668537275/videos/1632906291189377/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    Biology: {
      key: 'Biology',
      bn: 'জীববিজ্ঞান',
      t: 'জীববিজ্ঞান',
      en: 'BIOLOGY',
      ic: '❋',
      g: ['#0f766e', '#042f2e'],
      ch: [
        makeChapter(4, 'জীবনীশক্তি', ['1Wr5yPxa7M']),
        makeChapter(5, 'খাদ্য পুষ্টি ও পরিপাক', ['1FFydAmcoQ']),
        makeChapter(6, 'জীবে পরিবহন', ['1Hp32CeZQk']),
        makeChapter(8, 'রেচন প্রক্রিয়া', ['1bwfGzAiEC']),
        makeChapter(9, 'দৃঢ়তা প্রদান ও চলন', ['1D1Nu68QNL']),
        makeChapter(10, 'সমন্বয়', ['1EDEQQ4VJW']),
        makeChapter(1, 'জীবন পাঠ', [
          'https://www.facebook.com/61573668537275/videos/898682786640486/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(2, 'জীবকোষ ও টিস্যু', [
          'https://www.facebook.com/61573668537275/videos/1145046894784604/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(3, 'কোষ বিভাজন', [
          'https://www.facebook.com/61573668537275/videos/1237525895505786/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
        makeChapter(11, 'জীবের প্রজনন', [
          'https://www.facebook.com/61573668537275/videos/1737056961113732/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    ICT: {
      key: 'ICT',
      bn: 'তথ্য ও যোগাযোগ প্রযুক্তি',
      t: 'আইসিটি',
      en: 'ICT',
      ic: '{ }',
      g: ['#0369a1', '#082f49'],
      ch: [
        makeChapter(2, 'কম্পিউটারের রক্ষনাবেক্ষণ ও সাইবার নিরাপত্তা', ['1CQXoAqmJB']),
        makeChapter(3, 'ইন্টারনেট ও ওয়েব', ['18v2jtU7cf']),
        makeChapter(6, 'প্রোগ্রামিংয়ের মাধ্যমে সমস্যার সমাধান', ['1GUkzoxGZb']),
        makeChapter(4, null, [
          'https://www.facebook.com/61573668537275/videos/1222752680074461/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    BGS: {
      key: 'BGS',
      bn: 'বাংলাদেশ ও বিশ্বপরিচয়',
      t: 'বাংলাদেশ ও বিশ্বপরিচয়',
      sh: 'বিশ্বপরিচয়',
      en: 'BGS',
      ic: '🌍',
      g: ['#c2410c', '#431407'],
      ch: [
        makeChapter(1, null, ['18mdBeGRRD']),
        makeChapter(2, null, ['1CEtWzCxGc']),
        makeChapter(3, 'সৌরজগৎ ও ভূমন্ডল', ['1JBW4p2fgn']),
        makeChapter(6, null, ['1Dj4QDkrg4']),
        makeChapter(7, 'বাংলাদেশ সরকারের বিভিন্ন অঙ্গ ও প্রশাসন ব্যবস্থা', ['1HbUDvS6Hm']),
      ],
    },
    Agriculture: {
      key: 'Agriculture',
      bn: 'কৃষিশিক্ষা',
      t: 'কৃষিশিক্ষা',
      en: 'AGRICULTURE',
      ic: '❦',
      g: ['#4d7c0f', '#1a2e05'],
      ch: [
        makeChapter(1, 'কৃষি প্রযুক্তি', ['19FLcgYMB2']),
        makeChapter(3, 'কৃষি ও জলবায়ু', [`${GP}1963753524300639/?mibextid=Nif5oz`]),
        makeChapter(6, 'কৃষি সমবায়', [`${GP}1980329762643015/?mibextid=Nif5oz`]),
        makeChapter(7, 'পারিবারিক খামার', ['1HHHRFzxLe']),
      ],
    },
    'Bangla 1st': {
      key: 'Bangla 1st',
      bn: 'বাংলা ১ম পত্র',
      t: 'বাংলা ১ম পত্র',
      en: 'BANGLA 1ST',
      ic: 'অ',
      g: ['#be185d', '#500724'],
      ch: [
        makeChapter(0, 'অভাগীর সর্গ ও ঝর্নার গান', ['1cczivnu1B']),
        makeChapter(0, 'প্রত্যুপকার + তোমাকে পাওয়ার জন্য হে স্বাধীনতা', ['1BeAW3qZL3']),
        makeChapter(0, 'উপেক্ষিত শক্তির উদ্ভোদন + রানার', ['19fXySZr3J']),
        makeChapter(0, 'ফুলের বিবাহ ও বন্ধনা', ['18tfcsCHuR']),
        makeChapter(0, 'পল্লি সাহিত্য + যাব আমি তোনার সাথে', ['18Q6H7fSax']),
      ],
    },
    'Bangla 2nd': {
      key: 'Bangla 2nd',
      bn: 'বাংলা ২য় পত্র',
      t: 'বাংলা ২য় পত্র',
      en: 'BANGLA 2ND',
      ic: 'আ',
      g: ['#b91c1c', '#450a0a'],
      ch: [
        makeChapter(0, 'পরিচ্ছেদ (১-৫)', ['1PazrdRaHq']),
        makeChapter(0, 'পরিচ্ছেদ (৬-১০)', ['19btZPQrNv']),
        makeChapter(0, 'পরিচ্ছেদ (১৭-২৫)', ['1LMHDJnW5s']),
        makeChapter(0, 'পরিচ্ছেদ (৩১-৩৪)', ['1KkiV55FtB']),
      ],
    },
    'English 1st': {
      key: 'English 1st',
      bn: 'ইংরেজি ১ম পত্র',
      t: 'ইংরেজি ১ম পত্র',
      en: 'ENGLISH 1ST',
      ic: 'Aa',
      g: ['#4338ca', '#1e1b4b'],
      ch: [
        makeChapter(0, 'Seen passage', ['19d5XtoQD1']),
        makeChapter(0, 'Unseen passage', ['1QpkKViiF2']),
        makeChapter(0, 'Matching & substitution table', ['1BvbEsbE6T']),
        makeChapter(0, 'Answers from stories', [
          'https://www.facebook.com/61573668537275/videos/1197123539323160/?idorvanity=1895542591121733&mibextid=rS40aB7S9Ucbxw6v',
        ]),
      ],
    },
    'English 2nd': {
      key: 'English 2nd',
      bn: 'ইংরেজি ২য় পত্র',
      t: 'ইংরেজি ২য় পত্র',
      en: 'ENGLISH 2ND',
      ic: 'Bb',
      g: ['#86198f', '#4a044e'],
      ch: [
        makeChapter(0, 'Suffix - prefix', ['1LMgBbXcw7']),
        makeChapter(0, 'Preposition', ['19sQmCECbR']),
        makeChapter(0, 'Tag question', ['https://fb.watch/KKPWkfR7js/']),
        makeChapter(0, 'Right form of verb', ['1DTUXSBQQs']),
        makeChapter(0, 'Changing sentence', ['14sjN18Jcho']),
      ],
    },
    Islam: {
      key: 'Islam',
      bn: 'ইসলাম ও নৈতিক শিক্ষা',
      t: 'ইসলাম ও নৈতিক শিক্ষা',
      sh: 'ইসলাম শিক্ষা',
      en: 'ISLAM',
      ic: '☪',
      g: ['#047857', '#022c22'],
      ch: [
        makeChapter(1, 'আকাইদ', ['1JZquKm1xj']),
        makeChapter(0, 'ইবাদত', ['1d4eFYEuKG']),
        makeChapter(2, null, ['19oZUmsEM4']),
        makeChapter(4, null, ['1KFCEXJxVp']),
      ],
    },
    Hindu: {
      key: 'Hindu',
      bn: 'হিন্দুধর্ম ও নৈতিক শিক্ষা',
      t: 'হিন্দুধর্ম ও নৈতিক শিক্ষা',
      sh: 'হিন্দুধর্ম',
      en: 'HINDU DHARMA',
      ic: 'ॐ',
      g: ['#c2410c', '#431407'],
      ch: [
        makeChapter(2, null, ['1KmpyFGk7x']),
        makeChapter(3, null, ['1FCxifdUs9']),
        makeChapter(4, null, ['1Bhomb7VYC']),
      ],
    },
  };
}

export function mergeSubjectsWithSiteClasses(
  dynamicRows: SiteClassRow[],
): Record<string, SubjectData> {
  const subjects = getBaseSubjects();
  for (const row of dynamicRows) {
    const sub = subjects[row.subject];
    if (!sub) continue;
    const no = Number(row.chapter) || 0;
    let ch = sub.ch.find((x) => (no ? x.number === no : x.title === row.title));
    if (!ch) {
      ch = {
        number: no,
        title: row.title || `অধ্যায় ${toBanglaDigits(no)}`,
        videos: [],
      };
      sub.ch.push(ch);
    }
    ch.videos = ch.videos.filter((v) => v.url);
    ch.videos.push({
      label: row.label || `Part ${ch.videos.length + 1}`,
      url: row.url,
    });
    if (row.title) ch.title = row.title;
    if (row.label) {
      ch.aliases = [...(ch.aliases || []), row.label];
    }
    if (row.thumb && /^data:image\//.test(row.thumb)) {
      ch.thumb = row.thumb;
    }
  }
  return subjects;
}

export function getOrderedChapters(sub: SubjectData): Array<{ ch: ChapterItem; index: number }> {
  let prev = 0;
  return sub.ch
    .map((ch, index) => {
      prev = ch.number || prev + 0.01;
      return { ch, index, order: prev };
    })
    .sort((a, b) => a.order - b.order)
    .map(({ ch, index }) => ({ ch, index }));
}

export const chapterHeading = (ch: ChapterItem): string =>
  ch.number
    ? ch.title.startsWith('অধ্যায়')
      ? ch.title
      : `অধ্যায়ঃ ${toBanglaDigits(ch.number)} - ${ch.title}`
    : ch.title;

export const getDriveFileId = (u: string): string => {
  if (!/drive\.google\.com/.test(u)) return '';
  const m = String(u).match(/\/d\/([\w-]+)|[?&]id=([\w-]+)/);
  return m ? m[1] || m[2] : '';
};

/* Banglish phonetic search */
const BN_MAP: Record<string, string> = {
  ক: 'k', খ: 'kh', গ: 'g', ঘ: 'gh', ঙ: 'ng', চ: 'c', ছ: 'c', জ: 'j', ঝ: 'j', ঞ: 'n',
  ট: 't', ঠ: 't', ড: 'd', ঢ: 'd', ণ: 'n', ত: 't', থ: 't', দ: 'd', ধ: 'd', ন: 'n',
  প: 'p', ফ: 'f', ব: 'b', ভ: 'b', ম: 'm', য: 'j', র: 'r', ল: 'l', শ: 's', ষ: 's',
  স: 's', হ: 'h', 'ড়': 'r', 'ঢ়': 'r', 'য়': 'y', 'ৎ': 't', 'ং': 'ng',
  অ: 'o', আ: 'a', 'া': 'a', ই: 'i', ঈ: 'i', 'ি': 'i', 'ী': 'i',
  উ: 'u', ঊ: 'u', 'ু': 'u', 'ূ': 'u', এ: 'e', 'ে': 'e', ঐ: 'oi', 'ৈ': 'oi',
  ও: 'o', 'ো': 'o', ঔ: 'ou', 'ৌ': 'ou', ঋ: 'ri', 'ৃ': 'ri',
};

const romanize = (t: string): string =>
  String(t)
    .normalize('NFD')
    .replace(/\u09a1\u09bc|\u09a2\u09bc/g, 'r')
    .replace(/\u09af\u09bc/g, 'y')
    .normalize('NFC')
    .replace(/জ্ঞ/g, 'gg')
    .replace(/ক্ষ/g, 'kkh')
    .replace(/(?<!র)্[যব]/g, '')
    .split('')
    .map((c) => (c in BN_MAP ? BN_MAP[c] : /[\u0980-\u09ff]/.test(c) ? '' : c))
    .join('');

const skeleton = (w: string): string =>
  w
    .replace(/nction/g, 'nsn')
    .replace(/tion/g, 'sn')
    .replace(/x/g, 'ks')
    .replace(/ph/g, 'f')
    .replace(/ch+/g, 'c')
    .replace(/([kgtdbjs])h/g, '$1')
    .replace(/[vw]/g, 'b')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/ng+/g, 'n')
    .replace(/(?!^)[aeiouyh]/g, '')
    .replace(/^[aeiou]/, 'a')
    .replace(/(.)\1+/g, '$1');

const ALIASES: Record<string, string> = {
  Physics: 'podartho bigyan poda',
  Chemistry: 'rosayon rasayan',
  Math: 'onko ongko gonit math',
  'Higher Math': 'uccotor gonit hm',
  Biology: 'jib bigyan biggan bio',
  ICT: 'tottho projukti computer',
  BGS: 'bangladesh bissho porichoy',
  Agriculture: 'krishi shikkha agri',
  Islam: 'islam dhormo',
  Hindu: 'hindu dhormo',
};

const normText = (t: string) =>
  String(t)
    .normalize('NFC')
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .trim();

export interface SearchResult {
  subjectKey: string;
  chapterIndex: number;
  title: string;
  subjectBn: string;
}

export function searchChapters(
  query: string,
  subjects: Record<string, SubjectData>,
): SearchResult[] {
  const words = normText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const entries = Object.keys(subjects).flatMap((s) => {
    const S = subjects[s];
    return S.ch.map((h, c) => {
      const key = normText(
        [
          s,
          S.bn,
          S.en,
          S.t,
          h.title,
          h.number ? `অধ্যায় ${h.number}` : '',
          ...(h.aliases || []),
        ].join(' '),
      );
      return {
        subjectKey: s,
        chapterIndex: c,
        title: chapterHeading(h),
        subjectBn: S.bn,
        key,
        rom: `${romanize(key)} ${(ALIASES[s] || '').toLowerCase()} chapter oddhay`,
      };
    });
  });

  let hits = entries.filter((x) => words.every((w) => x.key.includes(w)));
  if (!hits.length) {
    const rw = words.map(romanize).filter((w) => w && !/^(o|and|r)$/.test(w));
    if (rw.length) {
      hits = entries.filter((x) => {
        const toks = x.rom.split(/[^a-z0-9]+/).filter(Boolean).map(skeleton);
        return rw.every((w) => {
          if (/^\d+$/.test(w)) return toks.includes(w);
          const k = skeleton(w);
          return toks.some((t) =>
            k.length < 2 ? t === k : t.startsWith(k) || (k.length > 2 && t.includes(k)),
          );
        });
      });
    }
  }
  return hits.slice(0, 8).map(({ subjectKey, chapterIndex, title, subjectBn }) => ({
    subjectKey,
    chapterIndex,
    title,
    subjectBn,
  }));
}

export const ROUTINE = {
  time: 'বিকাল ৫:০০ টা',
  at: '17:00',
  rows: [
    ['2026-12-19', 'বাংলা ১ম পত্র', 'নিমগাছ + কপোতাক্ষ নদ + আমার দেশ', 'জিলানী স্যার'],
    ['2026-12-20', 'সাধারণ গণিত', 'দুই চলকবিশিষ্ট সরল সহসমীকরণ', 'সাজান স্যার'],
    ['2026-12-21', 'রসায়ন', 'পদার্থের অবস্থা', 'এনাম স্যার'],
    ['2026-12-22', 'জীববিজ্ঞান', 'জীবের প্রজনন', 'জুন্নুরাইন স্যার'],
    ['2026-12-23', 'রসায়ন', 'রসায়ন ও শক্তি', 'শান্ত স্যার'],
    ['2026-12-24', 'বাংলাদেশ ও বিশ্ব পরিচয়', 'বাংলাদেশ সরকারের অর্থ ও ব্যাংক ব্যবস্থা', 'কাউসার স্যার'],
    ['2026-12-25', 'সাধারণ গণিত', 'ক্ষেত্রফল সম্পর্কিত উপপাদ্য ও সম্পাদ্য', 'ফাহিম স্যার'],
  ] as Array<[string, string, string, string]>,
};

const BN_MONTH_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];

export function formatRoutineDateBn(isoDate: string): { day: string; mon: string } {
  const parts = isoDate.split('-');
  const m = Math.max(0, Math.min(11, Number(parts[1] || 1) - 1));
  const d = Number(parts[2] || 1);
  return {
    day: toBanglaDigits(d),
    mon: BN_MONTH_SHORT[m] || '',
  };
}

export const PRACTICE_SHEETS = [
  { sub: 'পদার্থবিজ্ঞান', ch: 'অধ্যায় ৩', cq: 25, mcq: 15 },
  { sub: 'রসায়ন', ch: 'অধ্যায় ২', cq: 30, mcq: 15 },
  { sub: 'জীববিজ্ঞান', ch: 'অধ্যায় ৪', cq: 20, mcq: 30 },
  { sub: 'গণিত', ch: 'অধ্যায় ৫', cq: 20, mcq: 25 },
];

export const TEACHERS = [
  { name: 'Samiul Sir', role: 'Owner of SM', img: '/assets/media/teacher_1.jpg' },
  { name: 'Tawhid Sir', role: 'Founder of T.S.Z', img: '/assets/media/teacher_2.jpg' },
  { name: 'নায়ক রিয়াজ (জবা)', role: 'Teacher', img: '/assets/media/teacher_3.jpg' },
  { name: 'Mohammod', role: 'বটগাছতলার শিক্ষক', img: '/assets/media/teacher_4.jpg' },
];

export const FAQ_ITEMS = [
  {
    q: 'পেমেন্ট কীভাবে করব?',
    a: 'Payment অংশে bKash বা Nagad বেছে নাও। দেখানো number-এ Send Money করে তোমার তথ্য ও Transaction ID (TrxID) জমা দাও।',
  },
  {
    q: 'পেমেন্ট জমা দেওয়ার পর কী হবে?',
    a: 'তথ্য যাচাই করার পর তোমাকে জানানো হবে এবং সাথে সাথেই তোমার অ্যাকাউন্টে কোর্স চালু হয়ে যাবে।',
  },
  {
    q: 'নতুন ক্লাস কখন আপলোড হয়?',
    a: `রুটিন অনুযায়ী আপলোডের সময় ${ROUTINE.time}।`,
  },
  {
    q: 'রুটিন ডাউনলোড করব কীভাবে?',
    a: 'ক্লাস রুটিনের ওপর ট্যাপ করো, তারপর Download Routine বাটনে চাপ দাও।',
  },
  {
    q: 'SSC 2027 পরীক্ষা কবে শুরু?',
    a: 'প্রকাশিত রুটিন অনুযায়ী ১৪ মার্চ ২০২৭, সকাল ১০টায়। বোর্ড প্রয়োজনে সময়সূচি বদলাতে পারে।',
  },
  {
    q: 'অন্য ফোনে আমার progress দেখা যাবে?',
    a: 'হ্যাঁ! লগইন করা থাকলে তোমার ক্লাস প্রগ্রেস, স্ট্রিক, প্র্যাকটিস শিট এবং প্রোফাইল লাইভ Supabase-এ সংরক্ষিত থাকে।',
  },
];

export interface MockQuestion {
  q: string;
  options: string[];
  correctIndex: number;
  subject: string;
}

const rn = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
const pk = <T,>(a: T[]): T => a[rn(0, a.length - 1)];
const shuf = <T,>(a: T[]): T[] => {
  const c = a.slice();
  for (let i = c.length - 1; i > 0; i--) {
    const j = rn(0, i);
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
};
const ask = (q: string, correct: string, wrong: string[], subject: string): MockQuestion => {
  const options = shuf([correct, ...wrong]);
  return { q, options, correctIndex: options.indexOf(correct), subject };
};
const nd = (c: number, pool: number[]): number[] => {
  const s = new Set<number>();
  for (const x of shuf(pool)) {
    if (x !== c && x > 0 && s.size < 3) s.add(x);
  }
  for (let k = 1; s.size < 3; k++) {
    if (c + k !== c) s.add(c + k);
  }
  return [...s];
};
const numQ = (
  q: string,
  c: number,
  pool: number[],
  sub: string,
  fmt: (n: number) => string,
): MockQuestion => ask(q, fmt(c), nd(c, pool).map(fmt), sub);

export function generateRandomMockQuiz(): MockQuestion[] {
  const ph = [
    () => {
      const m = rn(2, 10),
        a = rn(2, 9),
        F = m * a;
      return numQ(
        `${toBanglaDigits(m)} কেজি ভরের একটি বস্তুকে ${toBanglaDigits(F)} N বল প্রয়োগ করলে এর ত্বরণ কত?`,
        a,
        [a + 1, a + 2, a - 1, a * 2, a + 3],
        'পদার্থবিজ্ঞান',
        (n) => `${toBanglaDigits(n)} m/s²`,
      );
    },
    () => {
      const u = rn(0, 10),
        a = rn(2, 6),
        t = rn(2, 8),
        v = u + a * t;
      return numQ(
        `একটি বস্তু ${toBanglaDigits(u)} m/s বেগে যাত্রা শুরু করে ${toBanglaDigits(a)} m/s² ত্বরণে ${toBanglaDigits(t)} সেকেন্ড চললে শেষ বেগ কত?`,
        v,
        [u + a, a * t, v + a, v - a, v + t, u + t],
        'পদার্থবিজ্ঞান',
        (n) => `${toBanglaDigits(n)} m/s`,
      );
    },
    () => {
      const F = rn(2, 20),
        d = rn(2, 15),
        W = F * d;
      return numQ(
        `${toBanglaDigits(F)} N বল প্রয়োগে একটি বস্তু বলের দিকে ${toBanglaDigits(d)} m সরণ হলে কৃতকাজ কত?`,
        W,
        [F + d, W + F, W - d, W + d, F * 2],
        'পদার্থবিজ্ঞান',
        (n) => `${toBanglaDigits(n)} J`,
      );
    },
  ];
  const EL: Array<[string, number]> = [
    ['হাইড্রোজেন', 1],
    ['হিলিয়াম', 2],
    ['লিথিয়াম', 3],
    ['কার্বন', 6],
    ['নাইট্রোজেন', 7],
    ['অক্সিজেন', 8],
    ['ফ্লোরিন', 9],
    ['সোডিয়াম', 11],
    ['ম্যাগনেসিয়াম', 12],
    ['অ্যালুমিনিয়াম', 13],
    ['ক্লোরিন', 17],
    ['পটাশিয়াম', 19],
    ['ক্যালসিয়াম', 20],
  ];
  const ch = [
    () => {
      const el = pk(EL);
      return numQ(
        `${el[0]}-এর পারমাণবিক সংখ্যা কত?`,
        el[1],
        EL.map((x) => x[1]),
        'রসায়ন',
        toBanglaDigits,
      );
    },
    () => ask('পানির রাসায়নিক সংকেত কোনটি?', 'H₂O', ['CO₂', 'NaCl', 'O₂'], 'রসায়ন'),
    () =>
      ask(
        'কোনটি নিষ্ক্রিয় গ্যাস?',
        'হিলিয়াম',
        ['অক্সিজেন', 'নাইট্রোজেন', 'হাইড্রোজেন'],
        'রসায়ন',
      ),
    () => ask('খাবার লবণের রাসায়নিক সংকেত কোনটি?', 'NaCl', ['KCl', 'NaOH', 'HCl'], 'রসায়ন'),
  ];
  const ma = [
    () => {
      const n = rn(3, 15);
      return numQ(
        `√${toBanglaDigits(n * n)} এর মান কত?`,
        n,
        [n + 1, n - 1, n + 2, n + 3, n * 2],
        'গণিত',
        toBanglaDigits,
      );
    },
    () => {
      const x = rn(2, 12),
        a = rn(1, 9),
        k = rn(2, 5);
      return numQ(
        `${toBanglaDigits(k)}x + ${toBanglaDigits(a)} = ${toBanglaDigits(k * x + a)} হলে x এর মান কত?`,
        x,
        [x + 1, x - 1, x + 2, x * 2, x + k],
        'গণিত',
        toBanglaDigits,
      );
    },
    () => {
      const a = rn(6, 15),
        b = rn(2, 5),
        r = a * a - b * b;
      return numQ(
        `${toBanglaDigits(a)}² − ${toBanglaDigits(b)}² এর মান কত?`,
        r,
        [a * a + b * b, (a - b) * (a - b), r + b, r - b, a * a],
        'গণিত',
        toBanglaDigits,
      );
    },
  ];
  const bi = [
    () =>
      ask(
        'কোষের কোন অংশকে শক্তিঘর বলা হয়?',
        'মাইটোকন্ড্রিয়া',
        ['নিউক্লিয়াস', 'রাইবোজোম', 'গলগি বস্তু'],
        'জীববিজ্ঞান',
      ),
    () =>
      ask(
        'সালোকসংশ্লেষণ কোথায় ঘটে?',
        'ক্লোরোপ্লাস্ট',
        ['মাইটোকন্ড্রিয়া', 'ভ্যাকুওল', 'নিউক্লিয়াস'],
        'জীববিজ্ঞান',
      ),
    () =>
      ask(
        'রক্তে অক্সিজেন বহন করে কোনটি?',
        'লোহিত রক্তকণিকা',
        ['শ্বেত রক্তকণিকা', 'অণুচক্রিকা', 'রক্তরস'],
        'জীববিজ্ঞান',
      ),
    () =>
      ask(
        'মানবদেহের সবচেয়ে বড় অঙ্গ কোনটি?',
        'ত্বক',
        ['যকৃত', 'ফুসফুস', 'হৃৎপিণ্ড'],
        'জীববিজ্ঞান',
      ),
    () =>
      ask(
        'মানবদেহের প্রধান রেচন অঙ্গ কোনটি?',
        'বৃক্ক',
        ['হৃৎপিণ্ড', 'পাকস্থলী', 'অগ্ন্যাশয়'],
        'জীববিজ্ঞান',
      ),
  ];
  const ict = [
    () => {
      const n = rn(3, 15);
      return numQ(
        `দশমিক সংখ্যা ${toBanglaDigits(n)} এর বাইনারি রূপ কোনটি?`,
        n,
        [n + 1, n - 1, n + 2, n - 2, n + 3],
        'আইসিটি',
        (x) => toBanglaDigits(x.toString(2)),
      );
    },
    () =>
      ask('১ বাইটে কয়টি বিট থাকে?', '৮টি', ['২টি', '৪টি', '১৬টি'], 'আইসিটি'),
    () =>
      ask(
        'ওয়েব পেজ দেখার সফটওয়্যারকে কী বলে?',
        'ব্রাউজার',
        ['কম্পাইলার', 'অ্যান্টিভাইরাস', 'অপারেটিং সিস্টেম'],
        'আইসিটি',
      ),
  ];

  return shuf([pk(ph)(), pk(ch)(), pk(ma)(), pk(bi)(), pk(ict)()]);
}

export const CHAPTER_EXAM_BANK: Record<string, string> = {
  'জীবের প্রজনন': `প্রজনন কী?|বংশধর সৃষ্টি|খাদ্য তৈরি|বর্জ্য ত্যাগ|শক্তি উৎপাদন
ফুলের পুরুষ স্তবক কোনটি?|পুংকেশর|গর্ভকেশর|দল|বৃতি
ফুলের স্ত্রী স্তবক কোনটি?|গর্ভকেশর|পুংকেশর|দল|বৃতি
পরাগরেণু কোথায় উৎপন্ন হয়?|পরাগধানী|গর্ভমুণ্ড|ডিম্বাশয়|গর্ভদণ্ড
ডিম্বক কোথায় থাকে?|ডিম্বাশয়ে|পরাগধানীতে|বৃতিতে|দলে
নিষেকের পর ডিম্বাশয় কীসে পরিণত হয়?|ফল|বীজ|ফুল|পাতা
নিষেকের পর ডিম্বক কীসে পরিণত হয়?|বীজ|ফল|ভ্রূণথলি|মূল
পরাগায়ন কী?|পরাগরেণু গর্ভমুণ্ডে স্থানান্তর|শুক্রাণু ও ডিম্বাণুর মিলন|বীজের অঙ্কুরোদগম|ফলের বিস্তার
বায়ুপরাগী ফুল কোনটি?|ধান|জবা|সরিষা|কুমড়া
পানিপরাগী উদ্ভিদ কোনটি?|পাতাশ্যাওলা|ধান|শিমুল|আম
প্রাণীপরাগী ফুল কোনটি?|শিমুল|ধান|গম|পাতাশ্যাওলা
পতঙ্গপরাগী ফুলের বৈশিষ্ট্য কোনটি?|রঙিন ও সুগন্ধযুক্ত|বর্ণ ও গন্ধহীন|হালকা পালকের মতো গর্ভমুণ্ড|পানিতে ভাসমান
স্ব-পরাগায়ন কোনটিতে ঘটে?|একই গাছের ফুলে|ভিন্ন প্রজাতির ফুলে|ভিন্ন দুটি গাছের ফুলে|শুধু বীজে
পর-পরাগায়নের সুবিধা কোনটি?|নতুন বৈশিষ্ট্য আসে|পরাগরেণুর অপচয় হয় না|বাহক লাগে না|প্রজাতির বিশুদ্ধতা থাকে
দ্বিনিষেক দেখা যায় কোন উদ্ভিদে?|আবৃতবীজী|মস|ফার্ন|শৈবাল
সস্য নিউক্লিয়াস সাধারণত কেমন?|ট্রিপ্লয়েড|হ্যাপ্লয়েড|ডিপ্লয়েড|টেট্রাপ্লয়েড
প্রকৃত ফল কোনটি?|আম|আপেল|চালতা|কাঁঠাল
অপ্রকৃত ফল কোনটি?|আপেল|আম|কাঁঠাল|কলা
যৌগিক ফল কোনটি?|আনারস|আম|লিচু|কলা
অযৌন প্রজনন কোনটিতে গ্যামেট লাগে না?|স্পোর উৎপাদন|দ্বিনিষেক|সংশ্লেষ|নিষেক
পাতার মাধ্যমে বংশবিস্তার করে কোনটি?|পাথরকুচি|আলু|আদা|ধান
কন্দের মাধ্যমে বংশবিস্তার করে কোনটি?|আলু|পাথরকুচি|ধান|আম
পুরুষের জনন অঙ্গ (গোনাড) কোনটি?|শুক্রাশয়|ডিম্বাশয়|জরায়ু|অমরা
নারীর গোনাড কোনটি?|ডিম্বাশয়|শুক্রাশয়|জরায়ু|যোনি
মানুষের নিষেক সাধারণত কোথায় ঘটে?|ডিম্বনালিতে|জরায়ুতে|ডিম্বাশয়ে|যোনিতে
ভ্রূণ কোথায় বেড়ে ওঠে?|জরায়ুতে|ডিম্বাশয়ে|মূত্রথলিতে|ডিম্বনালিতে
মা ও ভ্রূণের মধ্যে পুষ্টি আদান-প্রদান করে কোনটি?|অমরা|যকৃৎ|বৃক্ক|ডিম্বাশয়
টেস্টোস্টেরন কোথা থেকে নিঃসৃত হয়?|শুক্রাশয়|অগ্ন্যাশয়|থাইরয়েড|ডিম্বাশয়
AIDS-এর জীবাণু কোনটি?|HIV|HBV|TMV|HPV
HIV প্রধানত কোন কোষ ধ্বংস করে?|সাহায্যকারী T-কোষ|লোহিত রক্তকণিকা|অণুচক্রিকা|স্নায়ুকোষ`,
};

export function parseChapterExam(chapterTitle: string): MockQuestion[] | null {
  const key = Object.keys(CHAPTER_EXAM_BANK).find((k) => chapterTitle.includes(k));
  if (!key) return null;
  return shuf(
    CHAPTER_EXAM_BANK[key].split('\n').map((line) => {
      const [q, correct, ...wrong] = line.split('|');
      return ask(q, correct, wrong, key);
    }),
  );
}
