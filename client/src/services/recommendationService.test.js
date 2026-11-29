
import { describe, it, expect } from 'vitest';
import { generateRecommendations } from './recommendationService.js';

const profile = {
  activity: 'student',
  commute: 'two-wheeler',
  sensitivity: 'none',
  outdoorTime: '2-4',
};

const weather = {
  precipitation: 0,
  rain: 0,
  showers: 0,
  apparent_temperature: 25,
  wind_speed_10m: 10,
};

const scenarios = [
  {
    name: 'PM2.5 Dominant',
    aqi: 55,
    pollutantAqi: {
      indices: {
        us_aqi_pm2_5: 55,
        us_aqi_pm10: 11,
        us_aqi_ozone: 30,
        us_aqi_nitrogen_dioxide: 4,
        us_aqi_sulphur_dioxide: 5,
        us_aqi_carbon_monoxide: 2,
      },
    },
    expectedPollutant: 'PM2.5',
    expectedTitle: 'Reduce fine-particle exposure',
  },
  {
    name: 'Ozone Dominant',
    aqi: 75,
    pollutantAqi: {
      indices: {
        us_aqi_pm2_5: 20,
        us_aqi_pm10: 15,
        us_aqi_ozone: 75,
        us_aqi_nitrogen_dioxide: 8,
        us_aqi_sulphur_dioxide: 5,
        us_aqi_carbon_monoxide: 2,
      },
    },
    expectedPollutant: 'Ozone',
    expectedTitle: 'Be mindful of ozone exposure',
  },
  {
    name: 'PM10 Dominant',
    aqi: 80,
    pollutantAqi: {
      indices: {
        us_aqi_pm2_5: 20,
        us_aqi_pm10: 80,
        us_aqi_ozone: 25,
        us_aqi_nitrogen_dioxide: 8,
        us_aqi_sulphur_dioxide: 5,
        us_aqi_carbon_monoxide: 2,
      },
    },
    expectedPollutant: 'PM10',
    expectedTitle: 'Take precautions against dust particles',
  },
];

describe('generateRecommendations', () => {
  describe('Pollutant-specific recommendations', () => {
    it.each(scenarios)(
      'identifies the correct dominant pollutant: $name',
      (scenario) => {
        const recommendations = generateRecommendations(
          scenario.aqi,
          profile,
          weather,
          scenario.pollutantAqi
        );

        const pollutantRecommendation = recommendations.find(
          (item) => item.category === 'Pollutant-Specific Advice'
        );

        expect(pollutantRecommendation).toBeDefined();

        expect(pollutantRecommendation.title).toBe(
          scenario.expectedTitle
        );

        expect(pollutantRecommendation.evidence.pollutant).toBe(
          scenario.expectedPollutant
        );

        expect(pollutantRecommendation.evidence.value).toBe(
          scenario.aqi
        );

        expect(pollutantRecommendation.priority).toBe('medium');
      }
    );

    it('does not generate pollutant-specific advice when pollutant data is missing', () => {
      const recommendations = generateRecommendations(
        55,
        profile,
        weather,
        null
      );

      const pollutantRecommendation = recommendations.find(
        (item) => item.category === 'Pollutant-Specific Advice'
      );

      expect(pollutantRecommendation).toBeUndefined();
    });

    it('does not generate pollutant-specific advice when all pollutant readings are below the threshold', () => {
      const pollutantAqi = {
        indices: {
          us_aqi_pm2_5: 30,
          us_aqi_pm10: 20,
          us_aqi_ozone: 40,
        },
      };

      const recommendations = generateRecommendations(
        50,
        profile,
        weather,
        pollutantAqi
      );

      expect(
        recommendations.some(
          (item) => item.category === 'Pollutant-Specific Advice'
        )
      ).toBe(false);
    });
  });

  describe('AQI validation', () => {
    it.each([
      -1,
      501,
      NaN,
      Infinity,
      -Infinity,
    ])('rejects invalid AQI value: %s', (aqi) => {
      expect(() =>
        generateRecommendations(aqi, profile, weather)
      ).toThrow('Valid AQI data is required');
    });

    it('accepts AQI value 0', () => {
      expect(() =>
        generateRecommendations(0, profile, weather)
      ).not.toThrow();
    });

    it('accepts AQI value 500', () => {
      expect(() =>
        generateRecommendations(500, profile, weather)
      ).not.toThrow();
    });
  });

  describe('AQI category recommendations', () => {
    it('recommends outdoor activities for good AQI and pleasant weather', () => {
      const recommendations = generateRecommendations(
        40,
        profile,
        weather
      );

      expect(
        recommendations.some(
          (item) =>
            item.title === 'A good day to enjoy the outdoors'
        )
      ).toBe(true);
    });

    it('recommends mindful outdoor activities for moderate AQI', () => {
      const recommendations = generateRecommendations(
        75,
        profile,
        weather
      );

      expect(
        recommendations.some(
          (item) =>
            item.title === 'Enjoy outdoor activities mindfully'
        )
      ).toBe(true);
    });

    it('recommends indoor activities for unhealthy AQI', () => {
      const recommendations = generateRecommendations(
        160,
        profile,
        weather
      );

      expect(
        recommendations.some(
          (item) =>
            item.title === 'Prefer indoor activities today'
        )
      ).toBe(true);
    });
  });

  describe('Lifestyle-based recommendations', () => {
    it('provides student-specific advice when AQI exceeds 100', () => {
      const recommendations = generateRecommendations(
        120,
        profile,
        weather
      );

      expect(
        recommendations.some(
          (item) =>
            item.title === 'Plan campus activities carefully'
        )
      ).toBe(true);
    });

    it('does not provide student-specific advice when AQI is 100 or lower', () => {
      const recommendations = generateRecommendations(
        100,
        profile,
        weather
      );

      expect(
        recommendations.some(
          (item) =>
            item.category === 'Student Lifestyle'
        )
      ).toBe(false);
    });
  });

  describe('Weather-based recommendations', () => {
    it('provides rain-related advice during rainfall', () => {
      const rainyWeather = {
        ...weather,
        rain: 2,
      };

      const recommendations = generateRecommendations(
        40,
        profile,
        rainyWeather
      );

      expect(
        recommendations.some(
          (item) => item.title === 'Plan around the rain'
        )
      ).toBe(true);
    });

    it('provides weather-unavailable advice when weather is missing', () => {
      const recommendations = generateRecommendations(
        40,
        profile,
        null
      );

      expect(
        recommendations.some(
          (item) =>
            item.title === 'Check weather before outdoor activities'
        )
      ).toBe(true);
    });
  });
});
