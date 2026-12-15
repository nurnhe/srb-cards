import { describe, it, expect } from 'vitest';
import { readSignInError } from './Auth';

// What the address looks like when Supabase sends someone back from a failed
// Google sign-in.
const at = (search = '', hash = '') => ({ search, hash });

describe('readSignInError', () => {
  it('finds nothing in an ordinary address', () => {
    expect(readSignInError(at())).toBe(null);
    expect(readSignInError(at('', '#access_token=abc&type=recovery'))).toBe(null);
  });

  it('reads the reason after ?', () => {
    expect(readSignInError(at('?error=access_denied&error_description=User+cancelled'))).toBe('User cancelled');
  });

  it('reads the reason after #', () => {
    expect(readSignInError(at('', '#error=server_error&error_description=Signups%20not%20allowed'))).toBe(
      'Signups not allowed'
    );
  });

  it('falls back to the short error code', () => {
    expect(readSignInError(at('?error=access_denied'))).toBe('access_denied');
  });
});
