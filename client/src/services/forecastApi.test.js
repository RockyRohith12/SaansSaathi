
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import { fetchAirQualityForecast } from './forecastApi.js';

describe('fetchAirQualityForecast', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('fetches forecast data successfully', async () => {
    const mockForecast = {
      hourly: [
        { time: '10:00', aqi: 45 },
        { time: '11:00', aqi: 60 },
      ],
    };

    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
        data: mockForecast,
      }),
    });

    const result = await fetchAirQualityForecast(
      12.9716,
      77.5946
    );

    expect(result).toEqual(mockForecast);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('sends the correct latitude and longitude', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: true,
        data: {},
      }),
    });

    await fetchAirQualityForecast(12.9716, 77.5946);

    const requestedUrl = fetch.mock.calls[0][0];
    const url = new URL(requestedUrl, 'http://localhost');

    expect(url.pathname).toBe('/api/forecast');
    expect(url.searchParams.get('latitude')).toBe('12.9716');
    expect(url.searchParams.get('longitude')).toBe('77.5946');
  });

  it.each([
    [NaN, 77.5946],
    [12.9716, NaN],
    [Infinity, 77.5946],
    [12.9716, -Infinity],
    [undefined, 77.5946],
    [12.9716, undefined],
  ])(
    'rejects invalid coordinates: latitude=%s, longitude=%s',
    async (latitude, longitude) => {
      await expect(
        fetchAirQualityForecast(latitude, longitude)
      ).rejects.toThrow(
        'Valid location coordinates are required.'
      );

      expect(fetch).not.toHaveBeenCalled();
    }
  );

  it('throws an error when the API returns an unsuccessful response', async () => {
    fetch.mockResolvedValue({
      ok: false,
      json: vi.fn().mockResolvedValue({
        success: false,
        message: 'Forecast service unavailable',
      }),
    });

    await expect(
      fetchAirQualityForecast(12.9716, 77.5946)
    ).rejects.toThrow('Forecast service unavailable');
  });

  it('uses a default error message when the API provides no message', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        success: false,
      }),
    });

    await expect(
      fetchAirQualityForecast(12.9716, 77.5946)
    ).rejects.toThrow('Unable to fetch AQI forecast.');
  });

  it('handles network failures', async () => {
    fetch.mockRejectedValue(
      new Error('Network connection failed')
    );

    await expect(
      fetchAirQualityForecast(12.9716, 77.5946)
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
      fetchAirQualityForecast(12.9716, 77.5946)
    ).rejects.toThrow('Invalid JSON response');
  });
});
