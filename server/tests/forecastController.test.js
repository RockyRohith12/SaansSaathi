
import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';

const forecastTimes = Array.from(
  { length: 24 },
  (_, index) => `2026-11-29T${String(12 + index).padStart(2, '0')}:00`
);

const mockForecastData = {
  current: {
    time: '2026-11-29T12:00',
    us_aqi: 45,
  },
  hourly: {
    time: forecastTimes,
    us_aqi: Array(24).fill(45),
    pm2_5: Array(24).fill(12),
    pm10: Array(24).fill(20),
    ozone: Array(24).fill(30),
  },
  hourly_units: {
    us_aqi: 'USAQI',
    pm2_5: 'μg/m³',
    pm10: 'μg/m³',
    ozone: 'μg/m³',
  },
  timezone: 'Asia/Kolkata',
};

const mockForecastSuccess = () => {
  mock.method(globalThis, 'fetch', async () => {
    return new Response(
      JSON.stringify(mockForecastData),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  });
};

describe('Forecast API', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('GET /api/forecast', () => {

    it('should return HTTP 200 for valid coordinates', async () => {
      mockForecastSuccess();

      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
    });

    it('should return the correct location coordinates', async () => {
      mockForecastSuccess();

      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(
        response.body.data.location.latitude,
        12.9716
      );

      assert.equal(
        response.body.data.location.longitude,
        77.5946
      );
    });

    it('should return 24 hours of forecast data', async () => {
      mockForecastSuccess();

      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.body.data.forecastHours, 24);
      assert.equal(response.body.data.forecast.length, 24);
    });

    it('should return AQI and pollutant forecast readings', async () => {
      mockForecastSuccess();

      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      const firstHour = response.body.data.forecast[0];

      assert.equal(firstHour.us_aqi, 45);
      assert.equal(firstHour.pm2_5, 12);
      assert.equal(firstHour.pm10, 20);
      assert.equal(firstHour.ozone, 30);
    });

    it('should return HTTP 400 when latitude is missing', async () => {
      const response = await request(app)
        .get('/api/forecast')
        .query({ longitude: 77.5946 });

      assert.equal(response.status, 400);
      assert.equal(response.body.success, false);
    });

    it('should return HTTP 400 when longitude is missing', async () => {
      const response = await request(app)
        .get('/api/forecast')
        .query({ latitude: 12.9716 });

      assert.equal(response.status, 400);
      assert.equal(response.body.success, false);
    });

    it('should reject non-numeric coordinates', async () => {
      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 'abc',
          longitude: 'xyz',
        });

      assert.equal(response.status, 400);
    });

    it('should reject latitude outside the valid range', async () => {
      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 91,
          longitude: 77.5946,
        });

      assert.equal(response.status, 400);
    });

    it('should reject longitude outside the valid range', async () => {
      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 12.9716,
          longitude: 181,
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 502 when the forecast service fails', async () => {
      mock.method(globalThis, 'fetch', async () => {
        return new Response(
          JSON.stringify({ error: 'Service unavailable' }),
          { status: 503 }
        );
      });

      const response = await request(app)
        .get('/api/forecast')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 502);
      assert.equal(response.body.success, false);

      assert.equal(
        response.body.message,
        'Unable to retrieve AQI forecast data.'
      );
    });
  });
});
