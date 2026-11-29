
import {
  afterEach,
  beforeEach,
  describe,
  it,
  mock,
} from 'node:test';

import assert from 'node:assert/strict';
import request from 'supertest';

const mockGenerateGroqResponse = mock.fn();

const conversations = new Map();

let conversationCounter = 0;

mock.module('../src/services/groqService.js', {
  namedExports: {
    generateGroqResponse: mockGenerateGroqResponse,
  },
});

mock.module('../src/services/conversationService.js', {
  namedExports: {
    getConversation: (conversationId) => {
      if (!conversationId) {
        const id = `test-conversation-${++conversationCounter}`;

        conversations.set(id, []);

        return {
          conversationId: id,
          messages: [],
        };
      }

      const messages = conversations.get(conversationId);

      return messages
        ? { conversationId, messages }
        : null;
    },

    saveMessage: (conversationId, role, content) => {
      const messages = conversations.get(conversationId);

      if (!messages) {
        throw new Error('Conversation not found.');
      }

      messages.push({ role, content });
    },
  },
});

const { default: app } = await import('../src/app.js');

const validEnvironmentalContext = {
  location: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  airQuality: {
    us_aqi: 65,
    european_aqi: 35,
    pm2_5: 18.5,
    pm10: 30,
    carbon_monoxide: 200,
    nitrogen_dioxide: 15,
    sulphur_dioxide: 5,
    ozone: 40,
  },
  weather: {
    temperature_2m: 28,
    relative_humidity_2m: 65,
    apparent_temperature: 30,
    precipitation: 0,
    rain: 0,
    showers: 0,
    weather_code: 1,
    cloud_cover: 20,
    wind_speed_10m: 10,
    wind_gusts_10m: 15,
  },
  readingTime: '2026-11-29T20:00',
};

describe('AI Assistant API', () => {
  beforeEach(() => {
    conversations.clear();

    mockGenerateGroqResponse.mock.resetCalls();

    mockGenerateGroqResponse.mock.mockImplementation(
      async () => 'This is a test AI response.'
    );
  });

  afterEach(() => {
    mockGenerateGroqResponse.mock.resetCalls();
  });

  describe('POST /api/ai/chat', () => {
    it('should return HTTP 200 for a valid chat request', async () => {
      mockGenerateGroqResponse.mock.mockImplementation(
        async () => 'Air quality is generally acceptable.'
      );

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'How is air quality?',
        });

      assert.equal(response.status, 200);
      assert.equal(response.body.success, true);

      assert.equal(
        response.body.reply,
        'Air quality is generally acceptable.'
      );

      assert.ok(response.body.conversationId);
    });

    it('should return HTTP 400 when message is missing', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({});

      assert.equal(response.status, 400);
    });

    it('should return HTTP 400 when message is empty', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: '   ',
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 400 when message is not a string', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 12345,
        });

      assert.equal(response.status, 400);
    });

    it('should reject messages exceeding 4000 characters', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'a'.repeat(4001),
        });

      assert.equal(response.status, 400);
    });

    it('should accept a message containing exactly 4000 characters', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'a'.repeat(4000),
        });

      assert.equal(response.status, 200);
    });

    it('should reject an invalid conversation ID', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          conversationId: 12345,
        });

      assert.equal(response.status, 400);
    });

    it('should reject an empty conversation ID', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          conversationId: '   ',
        });

      assert.equal(response.status, 400);
    });

    it('should return HTTP 404 for an unknown conversation ID', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          conversationId: 'unknown-conversation',
        });

      assert.equal(response.status, 404);
    });

    it('should return HTTP 502 when Groq fails', async () => {
      mockGenerateGroqResponse.mock.mockImplementation(
        async () => {
          throw new Error('Groq API unavailable');
        }
      );

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Explain AQI.',
        });

      assert.equal(response.status, 502);
      assert.equal(response.body.success, false);
    });

    it('should save user and assistant messages after success', async () => {
      mockGenerateGroqResponse.mock.mockImplementation(
        async () => 'Take precautions when pollution is high.'
      );

      const firstResponse = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'How can I protect myself?',
        });

      const conversationId = firstResponse.body.conversationId;
      const messages = conversations.get(conversationId);

      assert.equal(firstResponse.status, 200);
      assert.equal(messages.length, 2);

      assert.equal(messages[0].role, 'user');
      assert.equal(
        messages[0].content,
        'How can I protect myself?'
      );

      assert.equal(messages[1].role, 'assistant');
      assert.equal(
        messages[1].content,
        'Take precautions when pollution is high.'
      );
    });

    it('should not save messages when Groq fails', async () => {
      mockGenerateGroqResponse.mock.mockImplementation(
        async () => {
          throw new Error('Groq unavailable');
        }
      );

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Explain pollution.',
        });

      assert.equal(response.status, 502);

      const conversationId =
        [...conversations.keys()][0];

      assert.equal(
        conversations.get(conversationId).length,
        0
      );
    });
  });

  describe('Environmental context validation', () => {
    it('should accept a request without environmental context', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'What is air pollution?',
        });

      assert.equal(response.status, 200);

      assert.equal(
        mockGenerateGroqResponse.mock.calls[0].arguments[1],
        null
      );
    });

    it('should accept null environmental context', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: null,
        });

      assert.equal(response.status, 200);
    });

    it('should accept valid environmental context', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Explain my local air quality.',
          environmentalContext: validEnvironmentalContext,
        });

      assert.equal(response.status, 200);

      const context =
        mockGenerateGroqResponse.mock.calls[0].arguments[1];

      assert.equal(context.location, 'Bengaluru');
      assert.equal(context.latitude, 12.9716);
      assert.equal(context.longitude, 77.5946);
      assert.equal(context.airQuality.us_aqi, 65);
    });

    it('should reject environmental context when it is an array', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: [],
        });

      assert.equal(response.status, 400);
    });

    it('should reject environmental context when it is a string', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: 'Bengaluru',
        });

      assert.equal(response.status, 400);
    });

    it('should reject a missing location name', async () => {
      const context = {
        ...validEnvironmentalContext,
        location: undefined,
      };

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: context,
        });

      assert.equal(response.status, 400);
    });

    it('should reject a location name exceeding 200 characters', async () => {
      const context = {
        ...validEnvironmentalContext,
        location: 'A'.repeat(201),
      };

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: context,
        });

      assert.equal(response.status, 400);
    });

    it('should accept latitude at the valid boundaries', async () => {
      for (const latitude of [-90, 90]) {
        const response = await request(app)
          .post('/api/ai/chat')
          .send({
            message: 'Hello',
            environmentalContext: {
              ...validEnvironmentalContext,
              latitude,
            },
          });

        assert.equal(response.status, 200);
      }
    });

    it('should reject latitude outside the valid range', async () => {
      for (const latitude of [-91, 91]) {
        const response = await request(app)
          .post('/api/ai/chat')
          .send({
            message: 'Hello',
            environmentalContext: {
              ...validEnvironmentalContext,
              latitude,
            },
          });

        assert.equal(response.status, 400);
      }
    });

    it('should reject non-numeric latitude', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            latitude: '12.97',
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject infinite latitude', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            latitude: null,
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject longitude outside the valid range', async () => {
      for (const longitude of [-181, 181]) {
        const response = await request(app)
          .post('/api/ai/chat')
          .send({
            message: 'Hello',
            environmentalContext: {
              ...validEnvironmentalContext,
              longitude,
            },
          });

        assert.equal(response.status, 400);
      }
    });

    it('should reject non-numeric longitude', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            longitude: '77.59',
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject missing air-quality information', async () => {
      const context = {
        ...validEnvironmentalContext,
        airQuality: undefined,
      };

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: context,
        });

      assert.equal(response.status, 400);
    });

    it('should reject air-quality information when it is an array', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            airQuality: [],
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject non-numeric AQI values', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            airQuality: {
              us_aqi: '65',
            },
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject infinite AQI values', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            airQuality: {
              us_aqi: null,
            },
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject weather information when it is an array', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            weather: [],
          },
        });

      assert.equal(response.status, 400);
    });

    it('should reject non-numeric weather values', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            weather: {
              temperature_2m: '28',
            },
          },
        });

      assert.equal(response.status, 400);
    });

    it('should accept null weather information', async () => {
      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: {
            ...validEnvironmentalContext,
            weather: null,
          },
        });

      assert.equal(response.status, 200);

      const context =
        mockGenerateGroqResponse.mock.calls[0].arguments[1];

      assert.equal(context.weather, null);
    });

    it('should remove unauthorized AQI and weather fields', async () => {
      const context = {
        ...validEnvironmentalContext,

        airQuality: {
          us_aqi: 65,
          unauthorized_field: 'secret',
        },

        weather: {
          temperature_2m: 28,
          unauthorized_field: 'secret',
        },

        extraInformation: 'should not be passed',
      };

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Explain my environment.',
          environmentalContext: context,
        });

      assert.equal(response.status, 200);

      const safeContext =
        mockGenerateGroqResponse.mock.calls[0].arguments[1];

      assert.deepEqual(safeContext.airQuality, {
        us_aqi: 65,
      });

      assert.deepEqual(safeContext.weather, {
        temperature_2m: 28,
      });

      assert.equal(
        Object.hasOwn(safeContext, 'extraInformation'),
        false
      );
    });

    it('should truncate reading timestamp to 100 characters', async () => {
      const context = {
        ...validEnvironmentalContext,
        readingTime: 'A'.repeat(150),
      };

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: context,
        });

      assert.equal(response.status, 200);

      const safeContext =
        mockGenerateGroqResponse.mock.calls[0].arguments[1];

      assert.equal(safeContext.readingTime.length, 100);
    });

    it('should use Unavailable when reading timestamp is not a string', async () => {
      const context = {
        ...validEnvironmentalContext,
        readingTime: 12345,
      };

      const response = await request(app)
        .post('/api/ai/chat')
        .send({
          message: 'Hello',
          environmentalContext: context,
        });

      assert.equal(response.status, 200);

      const safeContext =
        mockGenerateGroqResponse.mock.calls[0].arguments[1];

      assert.equal(safeContext.readingTime, 'Unavailable');
    });
  });
});
