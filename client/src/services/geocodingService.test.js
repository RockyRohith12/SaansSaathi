
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import { getLocationName } from './geocodingService.js';

describe('getLocationName', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns city, state and country successfully', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
        },
      }),
    });

    const result = await getLocationName(12.9716, 77.5946);

    expect(result).toBe('Bengaluru, Karnataka, India');
  });

  it('uses town when city is unavailable', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          town: 'Anekal',
          state: 'Karnataka',
          country: 'India',
        },
      }),
    });

    const result = await getLocationName(12.7, 77.7);

    expect(result).toBe('Anekal, Karnataka, India');
  });

  it('uses village when city and town are unavailable', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          village: 'Example Village',
          state: 'Karnataka',
          country: 'India',
        },
      }),
    });

    const result = await getLocationName(12.7, 77.7);

    expect(result).toBe('Example Village, Karnataka, India');
  });

  it('uses municipality as a location fallback', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          municipality: 'Example Municipality',
          state: 'Karnataka',
          country: 'India',
        },
      }),
    });

    const result = await getLocationName(12.7, 77.7);

    expect(result).toBe('Example Municipality, Karnataka, India');
  });

  it('uses county when other location fields are unavailable', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          county: 'Example County',
          state: 'Karnataka',
          country: 'India',
        },
      }),
    });

    const result = await getLocationName(12.7, 77.7);

    expect(result).toBe('Example County, Karnataka, India');
  });

  it('handles missing state or country fields', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          city: 'Bengaluru',
        },
      }),
    });

    const result = await getLocationName(12.9716, 77.5946);

    expect(result).toBe('Bengaluru');
  });

  it('throws an error when the API request fails', async () => {
    fetch.mockResolvedValue({
      ok: false,
    });

    await expect(
      getLocationName(12.9716, 77.5946)
    ).rejects.toThrow('Unable to retrieve location name.');
  });

  it('throws an error when address information is missing', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        display_name: 'Some location',
      }),
    });

    await expect(
      getLocationName(12.9716, 77.5946)
    ).rejects.toThrow('Location details were not found.');
  });

  it('sends the correct reverse-geocoding parameters', async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        address: {
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
        },
      }),
    });

    await getLocationName(12.9716, 77.5946);

    const requestedUrl = fetch.mock.calls[0][0];
    const url = new URL(requestedUrl);

    expect(url.origin).toBe(
      'https://nominatim.openstreetmap.org'
    );

    expect(url.pathname).toBe('/reverse');
    expect(url.searchParams.get('format')).toBe('jsonv2');
    expect(url.searchParams.get('lat')).toBe('12.9716');
    expect(url.searchParams.get('lon')).toBe('77.5946');
    expect(url.searchParams.get('zoom')).toBe('10');
    expect(url.searchParams.get('addressdetails')).toBe('1');
  });

  it('handles network failures', async () => {
    fetch.mockRejectedValue(
      new Error('Network connection failed')
    );

    await expect(
      getLocationName(12.9716, 77.5946)
    ).rejects.toThrow('Network connection failed');
  });
});
