
import API_BASE_URL from './apiConfig.js';

export const fetchAirQuality = async (latitude, longitude) => {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
  });

  const response = await fetch(
    `${API_BASE_URL}/api/air-quality?${params}`
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.message || 'Unable to fetch air quality data'
    );
  }

  return result;
};
