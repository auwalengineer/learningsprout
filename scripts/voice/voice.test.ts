// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ALPHABET_DATA, JOIN_STROKE_PAIRS, WORD_CURRICULUM } from '../../src/data/curriculum';
import * as V from '../../src/data/voiceLines';
import { normalizeVoiceText } from '../../src/utils/voiceText';
import { buildVoiceLines } from './lines';
import { buildSsml, lineToSsmlBody, stretchFor } from './ssml';

describe('voice line inventory', () => {
  const keys = new Set(buildVoiceLines().map(normalizeVoiceText));
  const has = (text: string) => keys.has(normalizeVoiceText(text));

  it('covers every curriculum letter', () => {
    for (const l of ALPHABET_DATA) {
      expect(has(l.letter), l.letter).toBe(true);
      expect(has(l.soundCue), l.soundCue).toBe(true);
      expect(has(V.letterLessonLine(l)), l.letter).toBe(true);
      expect(has(V.phonicsCueLine(l.letter, l.spokenHint, l.exampleWord)), l.letter).toBe(true);
      expect(has(V.popLetterLine(l)), l.letter).toBe(true);
    }
  });

  it('covers every curriculum word and its sound blocks', () => {
    for (const w of WORD_CURRICULUM) {
      expect(has(w.word), w.word).toBe(true);
      expect(has(V.spellWordLine(w.word)), w.word).toBe(true);
      expect(has(V.spellWordAloudLine(w.word)), w.word).toBe(true);
      expect(has(V.rocketSpellLine(w.word)), w.word).toBe(true);
      for (const ph of w.phonemes) expect(has(V.graphemeSound(ph)), ph).toBe(true);
    }
  });

  it('covers every Join pair and the fixed lines', () => {
    for (const p of JOIN_STROKE_PAIRS) expect(has(V.traceIntroLine(p.soundCue)), p.pair).toBe(true);
    for (const line of [...Object.values(V.LINES), ...Object.values(V.TAB_LINES)]) {
      expect(has(line), line).toBe(true);
    }
  });

  it('covers the Listen line for every checked sound', () => {
    for (const w of WORD_CURRICULUM) {
      for (const g of w.phonemes) {
        expect(has(V.listenSoundLine(V.graphemeSound(g), w.word)), `${w.word} ${g}`).toBe(true);
      }
    }
    for (const l of ALPHABET_DATA) {
      expect(has(V.listenSoundLine(l.soundCue, l.exampleWord)), l.letter).toBe(true);
    }
    for (const p of JOIN_STROKE_PAIRS) {
      expect(p.sampleGraphemes.join('')).toBe(p.sampleWord);
      for (const g of p.sampleGraphemes) {
        expect(has(V.listenSoundLine(V.graphemeSound(g), p.sampleWord)), `${p.sampleWord} ${g}`).toBe(true);
      }
    }
  });

  it('leaves lines with names or counts to the device voice', () => {
    expect(has(V.greetChildLine('Ada'))).toBe(false);
    expect(has(V.starsCountLine(3))).toBe(false);
  });

  it('stays within the audio size budget', () => {
    // ~1.5 s per line at 48 kbps is ~9 KB; 25 MB allows far more than this.
    expect(keys.size).toBeLessThan(1500);
  });
});

describe('SSML', () => {
  it('escapes XML special characters', () => {
    expect(lineToSsmlBody(`Let's spell <b> & "c"`)).toContain('Let&apos;s spell &lt;b&gt; &amp; &quot;c&quot;');
  });

  it('turns a lone sound cue into an IPA phoneme', () => {
    expect(lineToSsmlBody('sss')).toBe('<phoneme alphabet="ipa" ph="ssss">sss</phoneme>');
    expect(lineToSsmlBody('at')).toBe('<phoneme alphabet="ipa" ph="æt">at</phoneme>');
  });

  it('gives clipped sounds a light uh so they are audible', () => {
    expect(lineToSsmlBody('buh')).toBe('<phoneme alphabet="ipa" ph="bə">buh</phoneme>');
    expect(lineToSsmlBody('kuh')).toContain('ph="kə"');
  });

  it('slows vowel sounds down', () => {
    expect(lineToSsmlBody('ah')).toBe(
      '<prosody rate="-50%"><phoneme alphabet="ipa" ph="æ">ah</phoneme></prosody>'
    );
    expect(lineToSsmlBody('A says ah')).toContain('<prosody rate="-50%"><phoneme alphabet="ipa" ph="æ">ah</phoneme></prosody>');
  });

  it('stretches a lone held sound or vowel, but not a clipped one or a sentence', () => {
    expect(stretchFor('sss')).toBe(0.6);
    expect(stretchFor('mmm')).toBe(0.6);
    expect(stretchFor('ah')).toBe(0.6);
    expect(stretchFor('buh')).toBeNull();
    expect(stretchFor('S says sss')).toBeNull();
    expect(stretchFor('at')).toBeNull();
  });

  it('applies phonemes inside a sentence', () => {
    const body = lineToSsmlBody('S says sss');
    expect(body).toContain('<phoneme alphabet="ipa" ph="ssss">sss</phoneme>');
    expect(body).toContain('<say-as interpret-as="characters">S</say-as>');
  });

  it('only treats a real word as a sound when it is a blend step', () => {
    expect(lineToSsmlBody('kuh... at... CAT!')).toContain('ph="æt">at</phoneme>');
    expect(lineToSsmlBody('That is A.')).not.toContain('phoneme');
  });

  it('reads all-caps words as words', () => {
    expect(lineToSsmlBody('Spell CAT!')).toBe('Spell cat!');
  });

  it('wraps the body in the chosen voice', () => {
    const ssml = buildSsml('Hello', 'en-GB-SoniaNeural');
    expect(ssml).toContain('xml:lang="en-GB"');
    expect(ssml).toContain('<voice name="en-GB-SoniaNeural">');
    expect(ssml).toMatch(/Hello<\/voice><\/speak>$/);
  });

  it('trims the silence Azure adds around each clip', () => {
    const ssml = buildSsml('Hello', 'en-US-JennyNeural');
    expect(ssml).toContain('<mstts:silence type="Leading-exact" value="50ms"/>');
    expect(ssml).toContain('<mstts:silence type="Tailing-exact" value="150ms"/>');
  });
});

describe('voice spelling lines', () => {
  it('asks for a spelling and spells it back with letter names', () => {
    expect(V.spellItLine('CAT')).toBe('Spell CAT!');
    expect(V.almostSpellLine('CAT')).toBe('Almost! C, A, T.');
  });

  it('records both lines for every word', () => {
    const keys = new Set(buildVoiceLines().map(normalizeVoiceText));
    for (const w of WORD_CURRICULUM) {
      expect(keys.has(normalizeVoiceText(V.spellItLine(w.word))), w.word).toBe(true);
      expect(keys.has(normalizeVoiceText(V.almostSpellLine(w.word))), w.word).toBe(true);
    }
  });
});

describe('spelling ladder lines', () => {
  it('records the prompt, the miss line and the praise for every starter', async () => {
    const { SPELL_STARTERS } = await import('../../src/data/curriculum');
    const keys = new Set(buildVoiceLines().map(normalizeVoiceText));
    for (const w of SPELL_STARTERS) {
      for (const line of [V.spellPromptLine(w), V.spellMissLine(w), V.spelledWordLine(w.word)]) {
        expect(keys.has(normalizeVoiceText(line)), line).toBe(true);
      }
    }
  });
});
