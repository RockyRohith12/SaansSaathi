
import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';

const mockHistoricalData = {
  latitude: 12.9716,
  longitude: 77.5946,
  timezone: 'Asia/Kolkata',

  hourly_units: {
    us_aqi: 'USAQI',
    european_aqi: 'EAQI',
    pm2_5: 'μg/m³',
    pm10: 'μg/m³',
    ozone: 'μg/m³',
  },

  hourly: {
    time: [
      '2026-11-28T00:00',
      '2026-11-28T01:00',
      '2026-11-28T02:00',
    ],
    us_aqi: [45, 50, 55],
    european_aqi: [30, 35, 40],
    pm2_5: [12, 15, 18],
    pm10: [20, 22, 25],
    ozone: [30, 32, 35],
  },
};

const mockHistoricalSuccess = () => {
  mock.method(globalThis, 'fetch', async () => {
    return new Response(
      JSON.stringify(mockHistoricalData),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  });
};

describe('Historical Air Quality API', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('GET /api/historical-air-quality', () => {

    it('should return HTTP 200 for valid inputs', async () => {
      mockHistoricalSuccess();

      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
    });

    it('should return the requested date', async () => {
      mockHistoricalSuccess();

      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(
        response.body.data.requestedDate,
        '2026-11-28'
      );
    });

    it('should return the correct location coordinates', async () => {
      mockHistoricalSuccess();

      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.body.data.location.latitude, 12.9716);
      assert.equal(response.body.data.location.longitude, 77.5946);
    });

    it('should return hourly pollutant readings', async () => {
      mockHistoricalSuccess();

      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.body.data.totalReadings, 3);
      assert.equal(response.body.data.readings.length, 3);

      const firstReading = response.body.data.readings[0];

      assert.equal(firstReading.us_aqi, 45);
      assert.equal(firstReading.european_aqi, 30);
      assert.equal(firstReading.pm2_5, 12);
      assert.equal(firstReading.pm10, 20);
      assert.equal(firstReading.ozone, 30);
    });

    it('should return HTTP 400 when latitude is missing', async () => {
      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 400 when longitude is missing', async () => {
      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          date: '2026-11-28',
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 400 when date is missing', async () => {
      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 400);
    });

    it('should reject invalid coordinates', async () => {
      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 91,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.status, 400);
    });

    it('should reject invalid date formats', async () => {
      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '28-11-2026',
        });

      assert.equal(response.status, 502);
      assert.match(response.body.message, /YYYY-MM-DD/);
    });

    it('should reject invalid calendar dates', async () => {
      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-02-30',
        });

      assert.equal(response.status, 502);
      assert.match(response.body.message, /Invalid calendar date/);
    });

    it('should handle unavailable historical data', async () => {
      mock.method(globalThis, 'fetch', async () => {
        return new Response(
          JSON.stringify({
            hourly: {
              time: [],
            },
          }),
          { status: 200 }
        );
      });

      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.status, 502);
      assert.match(response.body.message, /No hourly air-quality data/);
    });

    it('should return HTTP 502 when the external API fails', async () => {
      mock.method(globalThis, 'fetch', async () => {
        return new Response(
          JSON.stringify({ error: 'Service unavailable' }),
          { status: 503 }
        );
      });

      const response = await request(app)
        .get('/api/historical-air-quality')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          date: '2026-11-28',
        });

      assert.equal(response.status, 502);
      assert.equal(response.body.success, false);
    });
  });
});
