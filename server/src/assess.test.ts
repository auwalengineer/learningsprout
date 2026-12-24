// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import {
  allowRequest,
  buildAzureRequest,
  buildPlainRequest,
  heardText,
  unguidedOutcome,
  corsHeaders,
  resetRateLimit,
  trimAzureResult,
  validateRequest,
} from './assess';

describe('validateRequest', () => {
  it('accepts a short word and a small body', () => {
    expect(validateRequest('cat', 1000)).toBeNull();
  });

  it('rejects text that is not 1-20 letters', () => {
    for (const bad of ['ca t', '', null, 'a'.repeat(21), 'cat1']) {
      expect(validateRequest(bad, 1000), String(bad)).toEqual(expect.any(String));
    }
  });

  it('rejects a body over 320 KB or an empty one', () => {
    expect(validateRequest('cat', 320 * 1024 + 1)).toEqual(expect.any(String));
    expect(validateRequest('cat', 0)).toEqual(expect.any(String));
  });
});

describe('buildAzureRequest', () => {
  it('targets the short-audio endpoint with a phoneme-level assessment header', () => {
    const { url, headers } = buildAzureRequest('Cat', 'eastus', 'k');
    expect(url).toBe(
      'https://eastus.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=en-US&format=detailed'
    );
    expect(headers['Ocp-Apim-Subscription-Key']).toBe('k');
    expect(headers['Content-Type']).toBe('audio/wav; codecs=audio/pcm; samplerate=16000');
    expect(JSON.parse(atob(headers['Pronunciation-Assessment']))).toEqual({
      ReferenceText: 'Cat',
      GradingSystem: 'HundredMark',
      Granularity: 'Phoneme',
      PhonemeAlphabet: 'IPA',
    });
  });
});

describe('trimAzureResult', () => {
  it('keeps the word and phoneme scores', () => {
    const azure = {
      RecognitionStatus: 'Success',
      DisplayText: 'Cat.',
      NBest: [
        {
          Lexical: 'cat',
          PronunciationAssessment: { AccuracyScore: 71 },
          Words: [
            {
              Word: 'cat',
              PronunciationAssessment: { AccuracyScore: 71 },
              Phonemes: [
                { Phoneme: 'k', PronunciationAssessment: { AccuracyScore: 35 } },
                { Phoneme: 'æ', PronunciationAssessment: { AccuracyScore: 90 } },
                { Phoneme: 't', PronunciationAssessment: { AccuracyScore: 88 } },
              ],
            },
          ],
        },
      ],
    };
    expect(trimAzureResult(azure)).toEqual({
      recognized: 'cat',
      accuracy: 71,
      words: [
        {
          word: 'cat',
          accuracy: 71,
          phonemes: [
            { ipa: 'k', accuracy: 35 },
            { ipa: 'æ', accuracy: 90 },
            { ipa: 't', accuracy: 88 },
          ],
        },
      ],
    });
  });

  it('reports nothing recognized when Azure heard no speech', () => {
    expect(trimAzureResult({ RecognitionStatus: 'NoMatch' })).toEqual({
      recognized: '',
      accuracy: 0,
      words: [],
    });
    expect(trimAzureResult(null)).toEqual({ recognized: '', accuracy: 0, words: [] });
  });
});

describe('corsHeaders', () => {
  it('allows the Capacitor app origin', () => {
    expect(corsHeaders('https://localhost', [])['Access-Control-Allow-Origin']).toBe(
      'https://localhost'
    );
  });

  it('allows a configured origin and refuses others', () => {
    expect(corsHeaders('https://app.test', ['https://app.test'])['Access-Control-Allow-Origin']).toBe(
      'https://app.test'
    );
    expect(corsHeaders('https://evil.test', ['https://app.test'])).not.toHaveProperty(
      'Access-Control-Allow-Origin'
    );
  });
});

describe('allowRequest', () => {
  beforeEach(() => resetRateLimit());

  it('allows 30 requests a minute per IP', () => {
    for (let i = 0; i < 30; i++) expect(allowRequest('1.1.1.1', 0)).toBe(true);
    expect(allowRequest('1.1.1.1', 0)).toBe(false);
    expect(allowRequest('2.2.2.2', 0)).toBe(true);
    expect(allowRequest('1.1.1.1', 60_001)).toBe(true);
  });
});

describe('spell mode', () => {
  const decode = (h: Record<string, string>) =>
    JSON.parse(Buffer.from(h['Pronunciation-Assessment'], 'base64').toString('utf8'));

  it('scores each letter name and reports skipped or extra letters', () => {
    const spell = decode(buildAzureRequest('cat', 'eastus', 'k', 'spell').headers);
    expect(spell.ReferenceText).toBe('C A T');
    expect(spell.EnableMiscue).toBe(true);
    // Azure only marks skipped/extra words (ErrorType) with the comprehensive assessment.
    expect(spell.Dimension).toBe('Comprehensive');
    const word = decode(buildAzureRequest('cat', 'eastus', 'k').headers);
    expect(word.ReferenceText).toBe('cat');
    expect('EnableMiscue' in word).toBe(false);
    expect('Dimension' in word).toBe(false);
  });

  it('passes each word\'s error type through', () => {
    const trimmed = trimAzureResult({
      RecognitionStatus: 'Success',
      NBest: [{
        Lexical: 'c t',
        PronunciationAssessment: { AccuracyScore: 60 },
        Words: [
          { Word: 'c', PronunciationAssessment: { AccuracyScore: 95, ErrorType: 'None' }, Phonemes: [] },
          { Word: 'a', PronunciationAssessment: { AccuracyScore: 0, ErrorType: 'Omission' } },
          { Word: 't', PronunciationAssessment: { AccuracyScore: 90 }, Phonemes: [] },
        ],
      }],
    });
    expect(trimmed.words.map((w) => w.errorType)).toEqual(['None', 'Omission', undefined]);
    expect('errorType' in trimmed.words[2]).toBe(false);
    expect(trimmed.words[1].phonemes).toEqual([]);
  });

  it('accepts recordings up to 320 KB', () => {
    expect(validateRequest('cat', 300 * 1024)).toBeNull();
    expect(validateRequest('cat', 321 * 1024)).not.toBeNull();
  });
});

describe('error type in either Azure answer layout', () => {
  it('reads ErrorType set directly on the word', () => {
    const out = trimAzureResult({
      RecognitionStatus: 'Success',
      NBest: [{ Lexical: 'c t', AccuracyScore: 65, Words: [{ Word: 'A', AccuracyScore: 0, ErrorType: 'Omission' }] }],
    });
    expect(out.words[0].errorType).toBe('Omission');
  });
});

describe('second, unguided listen (spell mode)', () => {
  it('asks Azure to recognize freely: same endpoint and key, no answer given', () => {
    const { url, headers } = buildPlainRequest('eastus', 'k');
    expect(url).toBe(buildAzureRequest('cat', 'eastus', 'k').url);
    expect(headers['Ocp-Apim-Subscription-Key']).toBe('k');
    expect('Pronunciation-Assessment' in headers).toBe(false);
  });

  it('takes what was heard from the best result', () => {
    expect(heardText({ RecognitionStatus: 'Success', NBest: [{ Lexical: 'c o t' }, { Lexical: 'cot' }] })).toBe('c o t');
    expect(heardText({ RecognitionStatus: 'Success', DisplayText: 'C O T.' })).toBe('C O T.');
  });

  it('heard nothing usable: undefined', () => {
    expect(heardText({ RecognitionStatus: 'NoMatch' })).toBeUndefined();
    expect(heardText(null)).toBeUndefined();
  });
});

describe('unguidedOutcome: why the second listen gave nothing', () => {
  it('heard something', () => {
    expect(unguidedOutcome(200, { RecognitionStatus: 'Success', NBest: [{ Lexical: 'c o t' }] })).toEqual({ heard: 'c o t' });
  });
  it('a failed request names its status', () => {
    expect(unguidedOutcome(429, null)).toEqual({ heardError: 'http 429' });
  });
  it('a recognition with no result names the recognition status', () => {
    expect(unguidedOutcome(200, { RecognitionStatus: 'NoMatch' })).toEqual({ heardError: 'NoMatch' });
    expect(unguidedOutcome(200, {})).toEqual({ heardError: 'no status' });
  });
});
