
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import { fetchAirQuality } from './airQualityApi.js';

describe('fetchAirQuality', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('fetches air quality data successfully', async () => {
    const mockResult = {
      success: true,
      data: {
        aqi: 75,
        pm2_5: 25,
      },
    };

    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(mockResult),
    });

    const result = await fetchAirQuality(12.9716, 77.5946);

    expect(result).toEqual(mockResult);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sends the correct latitude and longitude', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
      }),
    });

    await fetchAirQuality(12.9716, 77.5946);

    const requestedUrl = fetch.mock.calls[0][0];
    const url = new URL(requestedUrl, 'http://localhost');

    expect(url.searchParams.get('latitude')).toBe('12.9716');
    expect(url.searchParams.get('longitude')).toBe('77.5946');
    expect(url.pathname).toBe('/api/air-quality');
  });

  it('throws an error when the API returns an unsuccessful response', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: vi.fn().mockResolvedValue({
        success: false,
        message: 'Air quality service unavailable',
      }),
    });

    await expect(
      fetchAirQuality(12.9716, 77.5946)
    ).rejects.toThrow('Air quality service unavailable');
  });

  it('throws a default error when the API response has no message', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: false,
      }),
    });

    await expect(
      fetchAirQuality(12.9716, 77.5946)
    ).rejects.toThrow('Unable to fetch air quality data');
  });

  it('handles network failures', async () => {
    fetch.mockRejectedValue(new Error('Network connection failed'));

    await expect(
      fetchAirQuality(12.9716, 77.5946)
    ).rejects.toThrow('Network connection failed');
  });

  it('handles invalid JSON responses', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(
        new Error('Invalid JSON response')
      ),
    });

    await expect(
      fetchAirQuality(12.9716, 77.5946)
    ).rejects.toThrow('Invalid JSON response');
  });
});
