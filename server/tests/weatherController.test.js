
import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';

const mockLocationData = {
  results: [
    {
      name: 'Bengaluru',
      country: 'India',
      admin1: 'Karnataka',
      latitude: 12.9716,
      longitude: 77.5946,
      timezone: 'Asia/Kolkata',
    },
  ],
};

const mockWeatherData = {
  current: {
    temperature_2m: 28,
    relative_humidity_2m: 65,
    apparent_temperature: 30,
    precipitation: 0,
    rain: 0,
    showers: 0,
    weather_code: 1,
    cloud_cover: 20,
    wind_speed_10m: 12,
    wind_gusts_10m: 18,
  },
  current_units: {
    temperature_2m: '°C',
    relative_humidity_2m: '%',
  },
  timezone: 'Asia/Kolkata',
};

const mockWeatherSuccess = () => {
  mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('geocoding-api')) {
      return new Response(
        JSON.stringify(mockLocationData),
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

describe('Weather API', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('GET /api/weather', () => {

    it('should return HTTP 200 for a valid city', async () => {
      mockWeatherSuccess();

      const response = await request(app)
        .get('/api/weather')
        .query({ city: 'Bengaluru' });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
    });

    it('should return the correct city and country', async () => {
      mockWeatherSuccess();

      const response = await request(app)
        .get('/api/weather')
        .query({ city: 'Bengaluru' });

      assert.equal(response.body.data.location.name, 'Bengaluru');
      assert.equal(response.body.data.location.country, 'India');
      assert.equal(response.body.data.location.state, 'Karnataka');
    });

    it('should return current weather data', async () => {
      mockWeatherSuccess();

      const response = await request(app)
        .get('/api/weather')
        .query({ city: 'Bengaluru' });

      assert.equal(
        response.body.data.current.temperature_2m,
        28
      );

      assert.equal(
        response.body.data.current.relative_humidity_2m,
        65
      );
    });

    it('should return HTTP 400 when city is missing', async () => {
      const response = await request(app)
        .get('/api/weather');

      assert.equal(response.status, 400);
      assert.equal(response.body.success, false);
    });

    it('should return HTTP 400 when city is empty', async () => {
      const response = await request(app)
        .get('/api/weather')
        .query({ city: '   ' });

      assert.equal(response.status, 400);
    });

    it('should reject city names longer than 100 characters', async () => {
      const response = await request(app)
        .get('/api/weather')
        .query({ city: 'A'.repeat(101) });

      assert.equal(response.status, 400);
    });

    it('should trim whitespace around the city name', async () => {
      let requestedCity;

      mock.method(globalThis, 'fetch', async (url) => {
        if (url.includes('geocoding-api')) {
          requestedCity = new URL(url).searchParams.get('name');

          return new Response(
            JSON.stringify(mockLocationData),
            { status: 200 }
          );
        }

        return new Response(
          JSON.stringify(mockWeatherData),
          { status: 200 }
        );
      });

      const response = await request(app)
        .get('/api/weather')
        .query({ city: '  Bengaluru  ' });

      assert.equal(response.status, 200);
      assert.equal(requestedCity, 'Bengaluru');
    });

    it('should return HTTP 404 when the city is not found', async () => {
      mock.method(globalThis, 'fetch', async () => {
        return new Response(
          JSON.stringify({ results: [] }),
          { status: 200 }
        );
      });

      const response = await request(app)
        .get('/api/weather')
        .query({ city: 'UnknownCity123' });

      assert.equal(response.status, 404);
      assert.equal(response.body.success, false);

      assert.match(
        response.body.message,
        /No location found/
      );
    });

    it('should return HTTP 502 when the weather service fails', async () => {
      mock.method(globalThis, 'fetch', async (url) => {
        if (url.includes('geocoding-api')) {
          return new Response(
            JSON.stringify(mockLocationData),
            { status: 200 }
          );
        }

        return new Response(
          JSON.stringify({ error: 'Service unavailable' }),
          { status: 503 }
        );
      });

      const response = await request(app)
        .get('/api/weather')
        .query({ city: 'Bengaluru' });

      assert.equal(response.status, 502);
      assert.equal(response.body.success, false);

      assert.equal(
        response.body.message,
        'Unable to retrieve weather information.'
      );
    });
  });
});
