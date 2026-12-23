import { describe, expect, it } from 'vitest';
import { SPELL_STARTERS, WORD_CURRICULUM, spellStageWords } from './curriculum';
import { spellMissLine, spellPromptLine } from './voiceLines';

describe('spelling ladder start', () => {
  it('starts with single sounds, then two-letter words', () => {
    const lengths = SPELL_STARTERS.map((w) => w.word.length);
    expect(SPELL_STARTERS.slice(0, 8).map((w) => w.word)).toEqual(['S', 'A', 'T', 'P', 'I', 'N', 'M', 'D']);
    expect(lengths.slice(8).every((n) => n === 2)).toBe(true);
    expect(SPELL_STARTERS.slice(8).map((w) => w.word)).toEqual(['AT', 'IN', 'ON', 'UP', 'IT', 'OX']);
  });

  it('gives each sound its letter picture and one grapheme per letter', () => {
    const s = SPELL_STARTERS[0];
    expect(s).toMatchObject({ word: 'S', emoji: '☀️', phonemes: ['s'], stage: 3 });
    expect(SPELL_STARTERS.find((w) => w.word === 'UP')!.phonemes).toEqual(['u', 'p']);
  });

  it('has ids of its own', () => {
    const ids = [...SPELL_STARTERS, ...WORD_CURRICULUM].map((w) => w.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('puts the starters before the three-letter words in Stage 3 only', () => {
    const stage3 = spellStageWords(3);
    expect(stage3.slice(0, SPELL_STARTERS.length)).toEqual(SPELL_STARTERS);
    expect(stage3[SPELL_STARTERS.length].word).toBe('CAT');
    expect(spellStageWords(4).some((w) => w.word.length < 3)).toBe(false);
  });
});

describe('spelling ladder lines', () => {
  const s = SPELL_STARTERS[0];
  const up = SPELL_STARTERS.find((w) => w.word === 'UP')!;
  it('asks which letter makes a sound, and to spell a word', () => {
    expect(spellPromptLine(s)).toBe('Which letter says suh?');
    expect(spellPromptLine(up)).toBe('Spell UP!');
  });
  it('after a miss, says the letter and its sound, or spells the word', () => {
    expect(spellMissLine(s)).toBe('S says sss');
    expect(spellMissLine(up)).toBe('Almost! U, P.');
  });
});
