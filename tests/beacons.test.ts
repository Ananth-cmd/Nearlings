import { describe, expect, it } from 'vitest';
import { closeness, geohash } from '../src/net/beacons';

describe('geohash', () => {
  it('matches a known reference value', () => {
    // Reference: 57.64911, 10.40744 -> u4pruydqqvj (geohash.org)
    expect(geohash(57.64911, 10.40744, 11)).toBe('u4pruydqqvj');
  });
  it('defaults to precision 6', () => expect(geohash(1.35, 103.94)).toHaveLength(6));
});

describe('closeness', () => {
  it('ranks shared prefixes', () => {
    expect(closeness('w21z7m', 'w21z7m')).toBe('very close');
    expect(closeness('w21z7m', 'w21z7q')).toBe('in your area');
    expect(closeness('w21z7m', 'w21zxx')).toBe('nearby');
  });
});
