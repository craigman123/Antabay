import { describe, expect, it } from 'vitest';
import { aboutContentText } from '../../resources/ts/aboutContent';

describe('About page content', () => {
  it('contains no planned items or confirmation markers', () => {
    expect(aboutContentText).not.toContain('[PLANNED]');
    expect(aboutContentText).not.toContain('[CONFIRM]');
  });

  it('keeps the public estimate disclaimer', () => {
    expect(aboutContentText).toContain('not an official warning');
  });
});
