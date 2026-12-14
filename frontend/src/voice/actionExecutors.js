// language: JavaScript (ESM), file: frontend/src/voice/actionExecutors.js
// The only bridge between a validated intent and the live app. Every executor
// drives real routes / real localStorage data. Missing features answer honestly —
// nothing here pretends to run a capability OmniConvert doesn't have.

import { REGISTRY } from './actionRegistry.js';
import { resolveRoute, ROUTE_LABELS, SPEECH_AUTO_SPEAK_MAX } from './constants.js';

/* Route + deep-link per target format — the query params preselect state on
   the destination page (?voiceFormat / ?voiceTarget / ?voiceTool / ?voiceTab). */
const TARGET_PAGE = {
  pdf: '/pdf-tools',
  png: '/image-converter?voiceFormat=png',
  jpg: '/image-converter?voiceFormat=jpg',
  jpeg: '/image-converter?voiceFormat=jpg',
  webp: '/image-converter?voiceFormat=webp',
  mp3: '/audio-tools?voiceTarget=mp3',
  wav: '/audio-tools?voiceTarget=wav',
  mp4: '/video-tools?voiceTarget=mp4',
  webm: '/video-tools?voiceTarget=webm'
};

function labelFor(routeWithQuery) {
  const path = String(routeWithQuery).split('?')[0];
  return ROUTE_LABELS[path] || 'tool page';
}

function requireUser(ctx) {
  const user = ctx.getUser();
  if (user) return true;
  ctx.navigate('/login');
  return false;
}

const EXECUTORS = {
  navigate(params, ctx, intent) {
    const route = resolveRoute(intent, params);
    if (!route) throw new Error('no-route-for-intent');
    ctx.navigate(route);
    return { response: `Opening ${ROUTE_LABELS[route] || 'the page'}.` };
  },

  dashboard(_params, ctx) {
    if (!requireUser(ctx)) {
      return { response: 'The dashboard lives behind the demo sign-in — opening the login page first.' };
    }
    ctx.navigate('/dashboard');
    return { response: 'Opening your dashboard.' };
  },

  history(_params, ctx) {
    if (!requireUser(ctx)) {
      return { response: 'Recent files live on your dashboard — opening the demo login first.' };
    }
    const recent = ctx.getRecent();
    ctx.navigate('/dashboard');
    if (!recent.length) {
      return { response: 'No recent files yet — process something and it will appear here.' };
    }
    const top = recent.slice(0, 3).map((r) => r.name).join(', ');
    return { response: `Showing your recent files. Latest: ${top}.` };
  },

  summarize(_params, ctx) {
    const here = ctx.activeRoute === '/ai-tools';
    ctx.navigate('/ai-tools?voiceTool=summarize');
    return {
      response: here
        ? 'Tool set to Summarize — paste your document text and press “Run summarize”. It runs entirely in your browser.'
        : 'Opening the Text Assistant — paste your text and press Summarize. Nothing leaves your device.'
    };
  },

  explain(_params, ctx) {
    const here = ctx.activeRoute === '/ai-tools';
    ctx.navigate('/ai-tools?voiceTool=summarize');
    return {
      response: here
        ? 'I can’t read a PDF’s text out of the box yet — paste the text here and use Summarize or Improve to break it down.'
        : 'Opening the Text Assistant. OmniConvert can’t extract PDF text automatically yet — paste the text and use Summarize or Improve.'
    };
  },

  keyPoints(_params, ctx) {
    const here = ctx.activeRoute === '/ai-tools';
    ctx.navigate('/ai-tools?voiceTool=summarize');
    return {
      response: here
        ? 'The extractive summarizer pulls the key points — paste your text and press “Run summarize”.'
        : 'Opening the Text Assistant — paste your text and run Summarize to pull out the key points.'
    };
  },

  mcqs(_params, ctx) {
    if (ctx.activeRoute !== '/ai-tools') ctx.navigate('/ai-tools');
    return {
      response: 'MCQ generation isn’t a built tool yet — I won’t fake it. What exists: Summarize, Grammar fix, Paraphrase, Improve and Draft generator.'
    };
  },

  convert(params, ctx) {
    const route = TARGET_PAGE[params.targetFormat] || '/image-tools';
    ctx.navigate(route);
    const label = labelFor(route);
    const src = params.sourceType ? `your ${params.sourceType} file` : 'your file';
    return {
      response: `Opening the ${label} — pick ${src} and set the target format to ${String(params.targetFormat).toUpperCase()}. Processing happens in your browser.`
    };
  },

  compress(params, ctx) {
    switch (params.sourceType) {
      case 'video':
        ctx.navigate('/video-tools');
        return { response: 'Opening the Video Converter — the CRF slider is your compression dial: higher values shrink the file. Everything runs locally.' };
      case 'image':
        ctx.navigate('/image-converter');
        return { response: 'Opening the Image Converter — lower the quality slider to shrink the file.' };
      case 'audio':
        ctx.navigate('/audio-tools');
        return { response: 'Opening the Audio Converter — converting WAV to MP3 is the fastest way to shrink audio.' };
      case 'pdf':
      case 'document':
        // Honesty lock: OmniConvert has no PDF compressor. Offer what really exists.
        return {
          response: 'OmniConvert doesn’t have a PDF compressor yet — I won’t pretend. Real options: Video Converter (CRF slider), Image Converter (quality slider), Audio Converter (WAV→MP3). Which one?',
          awaiting: { kind: 'file-type', intent: 'COMPRESS_FILE', params: {} }
        };
      default:
        return {
          response: 'Which file type — PDF, image, audio or video?',
          awaiting: { kind: 'file-type', intent: 'COMPRESS_FILE', params: {} }
        };
    }
  },

  read(_params, ctx) {
    let selection = '';
    try {
      selection = (window.getSelection && window.getSelection().toString()) || '';
    } catch {
      selection = '';
    }
    selection = String(selection).trim();
    if (selection) {
      // auto-speak caps at SPEECH_AUTO_SPEAK_MAX (see AssistantProvider) — promise
      // exactly what will actually be spoken, never more.
      const speakText = selection.slice(0, SPEECH_AUTO_SPEAK_MAX);
      return {
        response: speakText.length < selection.length
          ? `Reading the first ${speakText.length} characters of your selection aloud.`
          : 'Reading your selection aloud.',
        speakText
      };
    }
    return {
      response: 'I can read text that’s selected on the page — highlight it first, then say “read this”. For whole documents, open the Text Assistant and paste the text.'
    };
  },

  search(params, ctx) {
    const q = String(params.q || '').toLowerCase();
    const hits = ctx.getRecent().filter((r) =>
      `${r.name} ${r.tool} ${r.category}`.toLowerCase().includes(q)
    );
    if (!hits.length) {
      return { response: `Nothing in your recent files matches “${params.q}”.` };
    }
    const top = hits.slice(0, 3).map((h) => h.name).join(', ');
    return { response: `Found ${hits.length} match${hits.length > 1 ? 'es' : ''}: ${top}.` };
  },

  help(params) {
    if (params.topic === 'tools') {
      return {
        response: 'Eight tool pages plus your dashboard: PDF, Image Hub, Image Converter, Image Enhancer, Media Hub, Audio Converter, Video Converter and the Text Assistant.'
      };
    }
    if (params.topic === 'greeting') {
      return {
        response: 'I’m OmniVoice — your voice control for OmniConvert. Say “open PDF tools”, “compress this video”, “show recent files” or “what can you do”.'
      };
    }
    return {
      response: 'I control OmniConvert with your voice: open tools (PDF, image, audio, video), show recent files and stats, search your history, summarize pasted text, and read selected text aloud. Try “open PDF tools”.'
    };
  },

  clear(_params, ctx) {
    ctx.clearConversation();
    return { response: 'Conversation cleared.' };
  }
};

/**
 * Run a validated intent. Throws on any registry violation — the provider
 * converts that into the ERROR state, never into a silent failure.
 * @returns {{response: string, speakText?: string, awaiting?: object}}
 */
export function runAction(intent, parameters, ctx) {
  const entry = REGISTRY[intent];
  if (!entry) throw new Error('intent-not-allowlisted');
  const fn = EXECUTORS[entry.executor];
  if (!fn) throw new Error('executor-missing');
  if (entry.sensitive && !ctx.confirmed) {
    throw new Error('sensitive-action-unconfirmed');
  }
  const result = fn(parameters || {}, ctx, intent) || { response: 'Done.' };
  if (typeof result.response !== 'string' || !result.response) {
    throw new Error('executor returned no response');
  }
  return result;
}
