import { describe, expect, it } from 'vite-plus/test';
import { deviceSupabaseUrl } from './dev-host';

describe('deviceSupabaseUrl', () => {
  it('points loopback at the host from the Android emulator', () => {
    expect(deviceSupabaseUrl('http://127.0.0.1:54421', 'android')).toBe(
      'http://10.0.2.2:54421'
    );
    expect(deviceSupabaseUrl('http://localhost:54421/', 'android')).toBe(
      'http://10.0.2.2:54421/'
    );
  });

  it('leaves iOS and non-loopback hosts alone', () => {
    expect(deviceSupabaseUrl('http://127.0.0.1:54421', 'ios')).toBe(
      'http://127.0.0.1:54421'
    );
    expect(deviceSupabaseUrl('http://192.168.1.20:54421', 'android')).toBe(
      'http://192.168.1.20:54421'
    );
    expect(deviceSupabaseUrl('https://abc.supabase.co', 'android')).toBe(
      'https://abc.supabase.co'
    );
    expect(deviceSupabaseUrl('http://localhost.example.com', 'android')).toBe(
      'http://localhost.example.com'
    );
  });
});
