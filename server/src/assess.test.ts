// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import {
  allowRequest,
  buildAzureRequest,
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

  it('rejects a body over 200 KB or an empty one', () => {
    expect(validateRequest('cat', 200 * 1024 + 1)).toEqual(expect.any(String));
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
