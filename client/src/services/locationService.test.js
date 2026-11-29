
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import { getCurrentLocation } from './locationService.js';

describe('getCurrentLocation', () => {
  let getCurrentPosition;

  beforeEach(() => {
    getCurrentPosition = vi.fn();

    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition,
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns coordinates when location is successfully detected', async () => {
    getCurrentPosition.mockImplementation((success) => {
      success({
        coords: {
          latitude: 12.9716,
          longitude: 77.5946,
          accuracy: 20,
        },
      });
    });

    await expect(getCurrentLocation()).resolves.toEqual({
      latitude: 12.9716,
      longitude: 77.5946,
      accuracy: 20,
    });
  });

  it('requests high-accuracy location with the correct options', async () => {
    getCurrentPosition.mockImplementation((success) => {
      success({
        coords: {
          latitude: 12.9716,
          longitude: 77.5946,
          accuracy: 20,
        },
      });
    });

    await getCurrentLocation();

    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      }
    );
  });

  it('rejects when browser geolocation is unsupported', async () => {
    vi.stubGlobal('navigator', {
      geolocation: undefined,
    });

    await expect(getCurrentLocation()).rejects.toThrow(
      'Geolocation is not supported by this browser.'
    );
  });

  it('handles denied location permission', async () => {
    getCurrentPosition.mockImplementation((success, error) => {
      error({
        code: 1,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    await expect(getCurrentLocation()).rejects.toThrow(
      'Location permission was denied. Please allow location access.'
    );
  });

  it('handles unavailable location', async () => {
    getCurrentPosition.mockImplementation((success, error) => {
      error({
        code: 2,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    await expect(getCurrentLocation()).rejects.toThrow(
      'Your current location is unavailable.'
    );
  });

  it('handles location request timeout', async () => {
    getCurrentPosition.mockImplementation((success, error) => {
      error({
        code: 3,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    await expect(getCurrentLocation()).rejects.toThrow(
      'Location request timed out. Please try again.'
    );
  });

  it('handles unknown geolocation errors', async () => {
    getCurrentPosition.mockImplementation((success, error) => {
      error({
        code: 99,
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });

    await expect(getCurrentLocation()).rejects.toThrow(
      'Unable to detect your location.'
    );
  });
});
