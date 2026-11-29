
import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';

const mockAirQualityData = {
  current: {
    time: '2026-11-29T12:00',
    us_aqi: 45,
  },
  hourly: {
    time: ['2026-11-29T12:00'],
    us_aqi: [45],
    us_aqi_pm2_5: [20],
    us_aqi_pm10: [15],
    us_aqi_ozone: [10],
    us_aqi_nitrogen_dioxide: [5],
    us_aqi_sulphur_dioxide: [3],
    us_aqi_carbon_monoxide: [2],
  },
  timezone: 'Asia/Kolkata',
};

const mockWeatherData = {
  current: {
    temperature_2m: 28,
    relative_humidity_2m: 65,
  },
  current_units: {
    temperature_2m: '°C',
  },
  timezone: 'Asia/Kolkata',
};

const mockFetchSuccess = () => {
  mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('air-quality-api')) {
      return new Response(
        JSON.stringify(mockAirQualityData),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify(mockWeatherData),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  });
};

describe('Air Quality API', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('GET /api/air-quality', () => {

    it('should return HTTP 200 for valid coordinates', async () => {
      mockFetchSuccess();

      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
    });

    it('should return the requested coordinates', async () => {
      mockFetchSuccess();

      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.body.location.latitude, 12.9716);
      assert.equal(response.body.location.longitude, 77.5946);
    });

    it('should return air quality and weather data', async () => {
      mockFetchSuccess();

      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.body.data.current.us_aqi, 45);

      assert.equal(
        response.body.data.weather.current.temperature_2m,
        28
      );

      assert.ok(response.body.data.pollutantAqi);
    });

    it('should return HTTP 400 when latitude is missing', async () => {
      const response = await request(app)
        .get('/api/air-quality')
        .query({ longitude: 77.5946 });

      assert.equal(response.status, 400);
      assert.equal(response.body.success, false);
    });

    it('should return HTTP 400 when longitude is missing', async () => {
      const response = await request(app)
        .get('/api/air-quality')
        .query({ latitude: 12.9716 });

      assert.equal(response.status, 400);
      assert.equal(response.body.success, false);
    });

    it('should reject non-numeric coordinates', async () => {
      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 'abc',
          longitude: 'xyz',
        });

      assert.equal(response.status, 400);
    });

    it('should reject latitude outside the valid range', async () => {
      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 91,
          longitude: 77.5946,
        });

      assert.equal(response.status, 400);
    });

    it('should reject longitude outside the valid range', async () => {
      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 12.9716,
          longitude: 181,
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 502 when the air quality service fails', async () => {
      mock.method(globalThis, 'fetch', async (url) => {
        if (url.includes('air-quality-api')) {
          return new Response(
            JSON.stringify({ error: 'Service unavailable' }),
            { status: 503 }
          );
        }

        return new Response(
          JSON.stringify(mockWeatherData),
          { status: 200 }
        );
      });

      const response = await request(app)
        .get('/api/air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 502);
      assert.equal(response.body.success, false);

      assert.equal(
        response.body.message,
        'Unable to retrieve air quality data'
      );
    });
  });
});
