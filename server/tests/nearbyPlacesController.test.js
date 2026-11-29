
import { describe, it, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import app from '../src/app.js';

const mockPlacesData = {
  elements: [
    {
      type: 'node',
      id: 12345,
      lat: 12.9718,
      lon: 77.5948,
      tags: {
        name: 'City General Hospital',
        amenity: 'hospital',
        'addr:street': 'MG Road',
        'addr:suburb': 'Central Bengaluru',
        'addr:city': 'Bengaluru',
        phone: '9876543210',
        website: 'https://example.com',
      },
    },
    {
      type: 'way',
      id: 67890,
      center: {
        lat: 12.9720,
        lon: 77.5950,
      },
      tags: {
        name: 'Community Clinic',
        healthcare: 'clinic',
      },
    },
  ],
};

const mockPlacesSuccess = () => {
  mock.method(globalThis, 'fetch', async () => {
    return new Response(
      JSON.stringify(mockPlacesData),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  });
};

describe('Nearby Places API', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe('GET /api/nearby-places', () => {

    it('should return HTTP 200 for valid coordinates', async () => {
      mockPlacesSuccess();

      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);
    });

    it('should return the correct number of healthcare facilities', async () => {
      mockPlacesSuccess();

      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.body.count, 2);
      assert.equal(response.body.data.length, 2);
    });

    it('should return hospital information correctly', async () => {
      mockPlacesSuccess();

      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      const hospital = response.body.data[0];

      assert.equal(hospital.name, 'City General Hospital');
      assert.equal(hospital.type, 'hospital');
      assert.equal(hospital.latitude, 12.9718);
      assert.equal(hospital.longitude, 77.5948);
      assert.equal(hospital.phone, '9876543210');
      assert.equal(hospital.website, 'https://example.com');
    });

    it('should correctly extract coordinates from way elements', async () => {
      mockPlacesSuccess();

      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      const clinic = response.body.data[1];

      assert.equal(clinic.name, 'Community Clinic');
      assert.equal(clinic.latitude, 12.9720);
      assert.equal(clinic.longitude, 77.5950);
    });

    it('should use the default search radius of 5000 metres', async () => {
      mockPlacesSuccess();

      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.body.radius, 5000);
    });

    it('should return HTTP 400 when latitude is missing', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({ longitude: 77.5946 });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 400 when longitude is missing', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({ latitude: 12.9716 });

      assert.equal(response.status, 400);
    });

    it('should reject non-numeric coordinates', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 'abc',
          longitude: 'xyz',
        });

      assert.equal(response.status, 400);
    });

    it('should reject latitude outside the valid range', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 91,
          longitude: 77.5946,
        });

      assert.equal(response.status, 400);
    });

    it('should reject longitude outside the valid range', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 181,
        });

      assert.equal(response.status, 400);
    });

    it('should reject search radius below 1000 metres', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          radius: 500,
        });

      assert.equal(response.status, 400);
    });

    it('should reject search radius above 10000 metres', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          radius: 15000,
        });

      assert.equal(response.status, 400);
    });

    it('should reject non-integer search radius', async () => {
      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
          radius: 2500.5,
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 502 when OpenStreetMap service fails', async () => {
      mock.method(globalThis, 'fetch', async () => {
        return new Response(
          JSON.stringify({ error: 'Service unavailable' }),
          { status: 503 }
        );
      });

      const response = await request(app)
        .get('/api/nearby-places')
        .query({
          latitude: 12.9716,
          longitude: 77.5946,
        });

      assert.equal(response.status, 502);
      assert.equal(response.body.success, false);

      assert.equal(
        response.body.message,
        'Unable to retrieve nearby healthcare facilities.'
      );
    });
  });
});
