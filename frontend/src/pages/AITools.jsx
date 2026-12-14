import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { downloadBlob, logActivity } from '../lib/files.js';

/*
 * Text assistant — five tools, all transparent browser-side algorithms:
 * summarizer (frequency-based extractive), grammar rules, synonym
 * paraphrase, filler-tightening improver and template-based generation.
 * HONESTY LOCK: this is NOT a live neural model and the UI never claims it is.
 */

const STOPWORDS = new Set(
  `a about above after again against all am an and any are as at be because been before being below between both but by can did do does doing down during each few for from further had has have having he her here hers herself him himself his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours ourselves out over own same she should so some such than that the their theirs them themselves then there these they this those through to too under until up very was we were what when where which while who whom why will with you your yours yourself yourselves`.split(
    /\s+/
  )
);

const FILLERS = /\b(?:really|very|quite|basically|actually|literally|simply|just|somewhat|rather|in order to|due to the fact that|a lot of|kind of|sort of)\b/gi;

const MISSPELLINGS = {
  teh: 'the', adn: 'and', recieve: 'receive', recieved: 'received', definately: 'definitely',
  seperate: 'separate', occurence: 'occurrence', alot: 'a lot',
  "its'": "it's", dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't",
  wont: "won't", ive: "I've", im: "I'm", youre: "you're", thr: "the", thier: "their",
  beleive: 'believe', acheive: 'achieve', enviroment: 'environment', occured: 'occurred',
  neccessary: 'necessary', accomodate: 'accommodate', independant: 'independent'
};

/* ---------- helpers ---------- */

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function wordFreq(text) {
  const freq = new Map();
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  for (const w of words) {
    if (STOPWORDS.has(w) || w.length < 3) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  return freq;
}

/* ---------- tools ---------- */

function summarize(text, ratio) {
  const sentences = splitSentences(text);
  if (sentences.length <= 2) return text.trim();
  const freq = wordFreq(text);
  const scored = sentences.map((s, i) => {
    const words = s.toLowerCase().match(/[a-z']+/g) || [];
    const score = words.reduce((acc, w) => acc + (freq.get(w) || 0), 0) / Math.sqrt(words.length || 1);
    return { s, i, score };
  });
  const keepCount = Math.max(1, Math.round(sentences.length * (ratio / 100)));
  const top = [...scored].sort((a, b) => b.score - a.score).slice(0, keepCount);
  return top
    .sort((a, b) => a.i - b.i)
    .map((t) => t.s)
    .join(' ');
}

function fixGrammar(text) {
  let out = text.replace(/\r\n/g, '\n');

  // spacing fixes
  out = out.replace(/[ \t]+/g, ' ');
  out = out.replace(/\s+([,.;:!?])/g, '$1');
  out = out.replace(/([,.;:!?])(?=[A-Za-z])/g, '$1 ');
  out = out.replace(/,{2,}/g, ',');
  out = out.replace(/ {2,}/g, ' ');

  // repeated words ("the the" → "the")
  out = out.replace(/\b(\w+)\s+\1\b/gi, (m, w) => (STOPWORDS.has(w.toLowerCase()) && w.length > 3 ? w : w));

  // misspellings
  out = out.replace(/\b[\w']+\b/g, (w) => {
    const key = w.toLowerCase();
    const fix = MISSPELLINGS[key];
    if (!fix) return w;
    if (w === w.toUpperCase() && w.length > 1) return fix.toUpperCase();
    if (w[0] === w[0].toUpperCase()) return fix.charAt(0).toUpperCase() + fix.slice(1);
    return fix;
  });

  // lowercase standalone i → I
  out = out.replace(/\bi\b/g, 'I');

  // capitalise sentence starts (after . ! ? and line breaks)
  out = out.replace(/(^|[.!?]\s+|\n+)([a-z])/g, (m, pre, ch) => pre + ch.toUpperCase());

  // ensure terminal punctuation
  out = out.trim();
  if (out && !/[.!?:)"']$/.test(out)) out += '.';

  return out;
}

const SYNONYMS = {
  big: ['large', 'substantial'], large: ['big', 'considerable'], small: ['minor', 'compact'],
  good: ['solid', 'effective'], bad: ['poor', 'subpar'], great: ['excellent', 'strong'],
  important: ['critical', 'essential'], show: ['demonstrate', 'reveal'], shows: ['demonstrates', 'reveals'],
  make: ['produce', 'create'], makes: ['produces', 'creates'], use: ['employ', 'utilize'],
  uses: ['employs', 'utilizes'], help: ['assist', 'support'], helps: ['assists', 'supports'],
  start: ['begin', 'commence'], starts: ['begins', 'commences'], end: ['finish', 'conclude'],
  change: ['modify', 'alter'], changes: ['modifies', 'alters'], problem: ['issue', 'challenge'],
  problems: ['issues', 'challenges'], solution: ['fix', 'resolution'], way: ['method', 'approach'],
  ways: ['methods', 'approaches'], thing: ['element', 'aspect'], things: ['elements', 'aspects'],
  very: ['highly', 'exceptionally'], also: ['additionally', 'furthermore'], but: ['however', 'nevertheless'],
  because: ['since', 'given that'], so: ['therefore', 'thus'], about: ['regarding', 'concerning'],
  increase: ['boost', 'expand'], decrease: ['reduce', 'lower'], improve: ['enhance', 'refine'],
  improves: ['enhances', 'refines'], fast: ['rapid', 'swift'], quick: ['rapid', 'prompt'],
  look: ['appear', 'seem'], looks: ['appears', 'seems'], want: ['seek', 'desire'],
  wants: ['seeks', 'desires'], need: ['require', 'demand'], needs: ['requires', 'demands']
};

function paraphrase(text, intensity) {
  let out = text;
  const swaps = Object.entries(SYNONYMS);
  const limit = intensity >= 2 ? swaps.length : Math.ceil(swaps.length * 0.55);
  let i = 0;
  for (const [word, options] of swaps) {
    if (i >= limit) break;
    i++;
    const opts = Array.isArray(options) ? options : [options];
    const choice = opts[0];
    out = out.replace(new RegExp(`\\b${word}\\b`, 'gi'), (m) => {
      if (m === m.toUpperCase() && m.length > 1) return choice.toUpperCase();
      if (m[0] === m[0].toUpperCase()) return choice.charAt(0).toUpperCase() + choice.slice(1);
      return choice;
    });
  }
  // structural pass: openers and connectors
  out = out.replace(/\bbut\b/gi, 'however,');
  out = out.replace(/\bso\b/gi, 'therefore,');
  out = out.replace(/\bvery\s+/gi, '');
  if (intensity >= 2) {
    out = out.replace(/\bIn addition,\s*/gi, 'Also, ');
    out = out.replace(/\bFor example,\s*/gi, 'To illustrate, ');
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

function improve(text) {
  let out = fixGrammar(text);
  out = out.replace(FILLERS, '');
  out = out.replace(/\s{2,}/g, ' ');
  out = out.replace(/\s+([.!?])/g, '$1');
  // tighten "which is" style redundancy lightly
  out = out.replace(/\bin order to\b/gi, 'to');
  out = out.replace(/\bdue to the fact that\b/gi, 'because');
  out = out.replace(/\bthere is no need to\b/gi, "you don't need to");
  return out.trim();
}

const TEMPLATES = {
  paragraph: (t) =>
    `{{T}} sits at the center of the discussion, and understanding it starts with a clear view of what it actually changes. At its core, {{T}} reshapes how people approach the problem: what used to take manual effort becomes automatic, and what used to be guesswork becomes measurable. The practical impact shows up in three places — speed, consistency, and the ability to scale without adding overhead. \n\nOf course, {{T}} is not a silver bullet. It works best when the underlying process is well defined, the data is clean, and the people using it understand its limits. Used with those conditions in mind, {{T}} becomes less of a novelty and more of a dependable part of the workflow.`,
  email: (t) =>
    `Subject: Quick update on {{T}}\n\nHi all,\n\nI wanted to share a short update regarding {{T}}. We've made solid progress this week, and the current results are looking promising.\n\nHere's where things stand:\n- The main workstream is on track and moving forward.\n- The open questions we flagged earlier are now resolved.\n- The next milestone is scheduled for the coming days.\n\nPlease review the details when you have a moment and send over any feedback. If anything needs prioritising, let me know and I'll adjust the plan accordingly.\n\nThanks,\n[Your name]`,
  blog: (t) =>
    `# {{T}}: What Actually Matters\n\nEvery few years a new term takes over the conversation, and {{T}} is the latest one. Most of the noise around it is easy to ignore — what's worth your attention is how it changes day-to-day work.\n\n## The short version\n\n{{T}} matters because it removes friction. Tasks that used to require context-switching, manual checks, and repeated effort become a single, repeatable step.\n\n## Where it delivers\n\n1. **Speed** — less time between intent and result.\n2. **Consistency** — the same outcome every run, not just a good one.\n3. **Leverage** — one setup that keeps paying off.\n\n## The honest caveat\n\n{{T}} is only as good as the process underneath it. Garbage input still produces garbage output — the tool just gets you there faster.\n\n## Bottom line\n\nStart small, measure the difference, and keep what works.`,
  list: (t) =>
    `Key points about {{T}}:\n\n1. Definition — what {{T}} actually is, in plain language.\n2. Benefit — the concrete problem it removes.\n3. Requirement — what you need in place before it works.\n4. Risk — the most common way people misuse it.\n5. First step — the smallest useful way to try it today.\n6. Metric — how you'll know it made a difference.\n7. Limit — what it will never do for you.\n8. Next move — the follow-up worth doing after the first win.`
};

function generate(topic, kind) {
  const t = topic.trim() || 'this topic';
  return (TEMPLATES[kind] || TEMPLATES.paragraph)(t).replace(/\{\{T\}\}/g, t);
}

/* ---------- UI ---------- */

const TOOLS = [
  { id: 'summarize', label: 'Summarize', icon: '📝' },
  { id: 'grammar', label: 'Grammar fix', icon: '✅' },
  { id: 'paraphrase', label: 'Paraphrase', icon: '🔀' },
  { id: 'improve', label: 'Improve text', icon: '✨' },
  { id: 'generate', label: 'Generate draft', icon: '🛠️' }
];

export default function AITools() {
  const [tool, setTool] = useState('summarize');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [ratio, setRatio] = useState(35);
  const [intensity, setIntensity] = useState(1);
  const [topic, setTopic] = useState('');
  const [kind, setKind] = useState('paragraph');
  const [status, setStatus] = useState(null);

  /* Voice deep-link: /ai-tools?voiceTool=summarize preselects the text tool. */
  const location = useLocation();
  useEffect(() => {
    const want = new URLSearchParams(location.search).get('voiceTool');
    if (want && TOOLS.some((t) => t.id === want)) {
      setTool(want);
      setStatus(null);
      setOutput('');
    }
  }, [location]);

  const counts = useMemo(() => {
    const words = (input.trim().match(/\S+/g) || []).length;
    const outWords = (output.trim().match(/\S+/g) || []).length;
    return { words, chars: input.length, outWords };
  }, [input, output]);

  function run() {
    setStatus(null);
    if (tool === 'generate') {
      if (!topic.trim()) {
        setStatus({ type: 'error', message: 'Enter a topic to generate a draft.' });
        return;
      }
      setOutput(generate(topic, kind));
      logActivity({ name: `Draft: ${topic.slice(0, 40)}`, tool: 'Text · Generate', category: 'text' });
      return;
    }
    if (!input.trim()) {
      setStatus({ type: 'error', message: 'Paste or type some text first.' });
      return;
    }
    let result = '';
    if (tool === 'summarize') result = summarize(input, ratio);
    else if (tool === 'grammar') result = fixGrammar(input);
    else if (tool === 'paraphrase') result = paraphrase(input, intensity);
    else if (tool === 'improve') result = improve(input);

    if (!result.trim()) {
      setStatus({ type: 'error', message: 'The tool returned no text — check your input.' });
      return;
    }
    setOutput(result);
    logActivity({ name: `${TOOLS.find((t) => t.id === tool)?.label}: ${input.slice(0, 32)}…`, tool: 'Text Assistant', category: 'text' });
  }

  async function copy() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setStatus({ type: 'success', message: 'Copied to clipboard.' });
    } catch {
      setStatus({ type: 'error', message: 'Clipboard access was blocked — select the text and copy manually (Ctrl+C).' });
    }
  }

  function downloadText() {
    if (!output) return;
    downloadBlob(new Blob([output], { type: 'text/plain' }), `omniconvert-${tool}.txt`);
    setStatus({ type: 'success', message: 'Downloaded as a .txt file.' });
  }

  return (
    <div className="container">
      <div className="page-head">
        <span className="eyebrow">Productivity</span>
        <h1>Text Assistant</h1>
        <p>Summarize, correct, paraphrase, improve and draft text — deterministic tools that run entirely in this tab.</p>
      </div>

      <div className="callout warn">
        🧠 <span><strong>Honesty note:</strong> these are transparent browser-based text algorithms (extractive
        summarization, rule-based grammar fixes, a synonym lexicon and structured templates) — <u>not</u> a live
        AI model or external API. No text ever leaves your device.</span>
      </div>

      <div className="tabs" role="tablist">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tool === t.id}
            className={tool === t.id ? 'tab active' : 'tab'}
            onClick={() => {
              setTool(t.id);
              setStatus(null);
              setOutput('');
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      <div className="grid grid-2">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Input</h2>
              <p className="panel-sub">
                {counts.words} words · {counts.chars} characters
              </p>
            </div>
            {tool !== 'generate' && (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setInput('');
                  setOutput('');
                  setStatus(null);
                }}
              >
                Clear
              </button>
            )}
          </div>

          {tool === 'generate' ? (
            <>
              <div className="field">
                <label className="label" htmlFor="gen-topic">Topic</label>
                <input
                  id="gen-topic"
                  className="input"
                  placeholder="e.g. renewable energy in cities"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="gen-kind">Draft type</label>
                <select id="gen-kind" className="select" value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="paragraph">Article paragraphs</option>
                  <option value="email">Professional email</option>
                  <option value="blog">Blog post outline</option>
                  <option value="list">Structured point list</option>
                </select>
              </div>
              <p className="muted">
                Template-based drafting: the structure is fixed and your topic is slotted in. Great as a
                starting point, clearly not machine-generated prose.
              </p>
            </>
          ) : (
            <>
              <textarea
                className="textarea"
                placeholder="Paste the text you want to work on…"
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <div style={{ marginTop: 14 }}>
                {tool === 'summarize' && (
                  <div className="field">
                    <label className="label" htmlFor="sum-ratio">Keep {ratio}% of sentences</label>
                    <div className="range-row">
                      <input id="sum-ratio" type="range" min="10" max="80" value={ratio} onChange={(e) => setRatio(Number(e.target.value))} />
                      <span className="range-val">{ratio}%</span>
                    </div>
                  </div>
                )}
                {tool === 'paraphrase' && (
                  <div className="field">
                    <label className="label" htmlFor="par-intensity">Rewrite intensity</label>
                    <select id="par-intensity" className="select" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))}>
                      <option value={1}>Light — swap some words</option>
                      <option value={2}>Strong — words + connectors</option>
                    </select>
                  </div>
                )}
              </div>
            </>
          )}

          <div className="btn-row" style={{ marginTop: 6 }}>
            <button className="btn btn-primary" onClick={run}>
              {tool === 'generate' ? 'Generate draft' : `Run ${TOOLS.find((t) => t.id === tool)?.label.toLowerCase()}`}
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Output</h2>
              <p className="panel-sub">{counts.outWords} words</p>
            </div>
            <div className="btn-row">
              <button className="btn btn-ghost btn-sm" onClick={copy} disabled={!output}>
                📋 Copy
              </button>
              <button className="btn btn-ghost btn-sm" onClick={downloadText} disabled={!output}>
                ⬇ .txt
              </button>
            </div>
          </div>

          {output ? (
            <textarea
              className="textarea"
              style={{ minHeight: 320 }}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              aria-label="Output text"
            />
          ) : (
            <div className="empty" style={{ minHeight: 320, display: 'grid', placeItems: 'center' }}>
              Result appears here — editable before you copy or download.
            </div>
          )}

          {status && (
            <div className={`status ${status.type}`} role="alert">
              {status.message}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
