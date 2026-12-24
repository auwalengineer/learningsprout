import { beforeEach, describe, expect, it } from 'vitest';
import {
  LOCAL_ATTEMPT_LIMIT,
  appendLocalAttempt,
  loadLocalAttempts,
  sanitizeAttempt,
  speechCheckLevel,
} from './speechAttempts';

const attempt = (n: number) => ({
  target: 'CAT',
  accuracy: n % 101,
  weakGrapheme: 'c',
  passed: false,
  source: 'word' as const,
});

describe('guest speech attempts', () => {
  beforeEach(() => localStorage.clear());

  it('keeps only the last 200 attempts per profile, newest last', () => {
    for (let i = 0; i < 201; i++) appendLocalAttempt('p1', attempt(i));
    const saved = loadLocalAttempts('p1');
    expect(LOCAL_ATTEMPT_LIMIT).toBe(200);
    expect(saved).toHaveLength(200);
    expect(saved[0].accuracy).toBe(1);
    expect(saved[199].accuracy).toBe(200 % 101);
    expect(loadLocalAttempts('p2')).toEqual([]);
  });

  it('survives corrupt storage', () => {
    localStorage.setItem('phonics.speechAttempts.p1', '{not json');
    expect(loadLocalAttempts('p1')).toEqual([]);
    appendLocalAttempt('p1', attempt(5));
    expect(loadLocalAttempts('p1')).toHaveLength(1);
  });
});

describe('sanitizeAttempt', () => {
  it('clamps to what the Firestore rules accept', () => {
    expect(
      sanitizeAttempt({ target: 'A'.repeat(30), accuracy: 140.6, weakGrapheme: 'abcd', passed: true, source: 'quiz' })
    ).toEqual({ target: 'A'.repeat(20), accuracy: 100, weakGrapheme: 'abc', passed: true, source: 'quiz' });
    expect(sanitizeAttempt({ ...attempt(0), accuracy: -3, weakGrapheme: null }).accuracy).toBe(0);
  });
});

describe('spelling attempts', () => {
  it('keeps the spell source', () => {
    expect(sanitizeAttempt({ ...attempt(1), source: 'spell' }).source).toBe('spell');
  });
});

describe('speechCheckLevel', () => {
  it('defaults to gentle', () => {
    expect(speechCheckLevel({})).toBe('gentle');
    expect(speechCheckLevel({ speechCheck: 'normal' })).toBe('normal');
  });
});
