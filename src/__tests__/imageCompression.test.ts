import { describe, expect, it } from 'vitest';
import { getExtensionForMime } from '../services/image/imageCompressionService';
import {
  canAccessPlatformFeature,
  getRequiredPlanForTool,
  isFreeFeature,
} from '../data/subscriptionPlans';
import { PLATFORM_TOOLS } from '../data/platformTools';

describe('Homepage Free Image Compressor configuration & helpers', () => {
  it('maps mime types cleanly to downloadable image extensions', () => {
    expect(getExtensionForMime('image/webp')).toBe('webp');
    expect(getExtensionForMime('image/jpeg')).toBe('jpg');
    expect(getExtensionForMime('image/png')).toBe('png');
    expect(getExtensionForMime('image/avif')).toBe('avif');
  });

  it('keeps image-compressor in the Free Forever (₹0) tier and open to guests & authenticated users', () => {
    const tool = PLATFORM_TOOLS.find(t => t.id === 'image-compressor');
    expect(tool).toBeDefined();
    expect(isFreeFeature('image-compressor')).toBe(true);
    expect(getRequiredPlanForTool('image-compressor')).toBe('free');

    // Guests can use image-compressor and demo without logging in
    expect(
      canAccessPlatformFeature({ toolId: 'image-compressor', isAuthenticated: false })
    ).toBe(true);

    // Authenticated users across every plan (Free Forever through Zailo Pro) unlock it immediately
    expect(
      canAccessPlatformFeature({ toolId: 'image-compressor', isAuthenticated: true, planId: 'free', status: 'active' })
    ).toBe(true);
    expect(
      canAccessPlatformFeature({ toolId: 'image-compressor', isAuthenticated: true, planId: 'starter', status: 'active', expiresAt: '2099-01-01T00:00:00.000Z' })
    ).toBe(true);
    expect(
      canAccessPlatformFeature({ toolId: 'image-compressor', isAuthenticated: true, planId: 'full_access', status: 'active', expiresAt: '2099-01-01T00:00:00.000Z' })
    ).toBe(true);
  });
});
