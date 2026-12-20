import { GeoLocation } from '../engine/types';

export const CURATED_CITIES: readonly GeoLocation[] = [
  // China Major Cities
  { name: '北京', nameEn: 'Beijing', country: 'CN', latitude: 39.9042, longitude: 116.4074, elevation: 43, timezone: 'Asia/Shanghai' },
  { name: '上海', nameEn: 'Shanghai', country: 'CN', latitude: 31.2304, longitude: 121.4737, elevation: 4, timezone: 'Asia/Shanghai' },
  { name: '广州', nameEn: 'Guangzhou', country: 'CN', latitude: 23.1291, longitude: 113.2644, elevation: 21, timezone: 'Asia/Shanghai' },
  { name: '深圳', nameEn: 'Shenzhen', country: 'CN', latitude: 22.5431, longitude: 114.0579, elevation: 18, timezone: 'Asia/Shanghai' },
  { name: '香港', nameEn: 'Hong Kong', country: 'HK', latitude: 22.3193, longitude: 114.1694, elevation: 32, timezone: 'Asia/Hong_Kong' },
  { name: '台北', nameEn: 'Taipei', country: 'TW', latitude: 25.033, longitude: 121.5654, elevation: 10, timezone: 'Asia/Taipei' },
  { name: '杭州', nameEn: 'Hangzhou', country: 'CN', latitude: 30.2741, longitude: 120.1551, elevation: 19, timezone: 'Asia/Shanghai' },
  { name: '南京', nameEn: 'Nanjing', country: 'CN', latitude: 32.0603, longitude: 118.7969, elevation: 20, timezone: 'Asia/Shanghai' },
  { name: '成都', nameEn: 'Chengdu', country: 'CN', latitude: 30.5728, longitude: 104.0668, elevation: 500, timezone: 'Asia/Shanghai' },
  { name: '重庆', nameEn: 'Chongqing', country: 'CN', latitude: 29.563, longitude: 106.5516, elevation: 244, timezone: 'Asia/Shanghai' },
  { name: '西安', nameEn: 'Xian', country: 'CN', latitude: 34.3416, longitude: 108.9398, elevation: 405, timezone: 'Asia/Shanghai' },
  { name: '武汉', nameEn: 'Wuhan', country: 'CN', latitude: 30.5928, longitude: 114.3055, elevation: 23, timezone: 'Asia/Shanghai' },
  { name: '天津', nameEn: 'Tianjin', country: 'CN', latitude: 39.0842, longitude: 117.2009, elevation: 5, timezone: 'Asia/Shanghai' },
  { name: '苏州', nameEn: 'Suzhou', country: 'CN', latitude: 31.2989, longitude: 120.5853, elevation: 4, timezone: 'Asia/Shanghai' },
  { name: '长沙', nameEn: 'Changsha', country: 'CN', latitude: 28.2282, longitude: 112.9388, elevation: 63, timezone: 'Asia/Shanghai' },
  { name: '郑州', nameEn: 'Zhengzhou', country: 'CN', latitude: 34.7466, longitude: 113.6254, elevation: 110, timezone: 'Asia/Shanghai' },
  { name: '济南', nameEn: 'Jinan', country: 'CN', latitude: 36.6512, longitude: 117.1201, elevation: 57, timezone: 'Asia/Shanghai' },
  { name: '青岛', nameEn: 'Qingdao', country: 'CN', latitude: 36.0671, longitude: 120.3826, elevation: 20, timezone: 'Asia/Shanghai' },
  { name: '厦门', nameEn: 'Xiamen', country: 'CN', latitude: 24.4798, longitude: 118.0894, elevation: 15, timezone: 'Asia/Shanghai' },
  { name: '福州', nameEn: 'Fuzhou', country: 'CN', latitude: 26.0745, longitude: 119.2965, elevation: 14, timezone: 'Asia/Shanghai' },
  { name: '昆明', nameEn: 'Kunming', country: 'CN', latitude: 25.0389, longitude: 102.7183, elevation: 1892, timezone: 'Asia/Shanghai' },
  { name: '贵阳', nameEn: 'Guiyang', country: 'CN', latitude: 26.647, longitude: 106.6302, elevation: 1071, timezone: 'Asia/Shanghai' },
  { name: '南宁', nameEn: 'Nanning', country: 'CN', latitude: 22.817, longitude: 108.3665, elevation: 77, timezone: 'Asia/Shanghai' },
  { name: '海口', nameEn: 'Haikou', country: 'CN', latitude: 20.044, longitude: 110.1999, elevation: 14, timezone: 'Asia/Shanghai' },
  { name: '合肥', nameEn: 'Hefei', country: 'CN', latitude: 31.8206, longitude: 117.2272, elevation: 37, timezone: 'Asia/Shanghai' },
  { name: '南昌', nameEn: 'Nanchang', country: 'CN', latitude: 28.682, longitude: 115.8579, elevation: 27, timezone: 'Asia/Shanghai' },
  { name: '太原', nameEn: 'Taiyuan', country: 'CN', latitude: 37.8706, longitude: 112.5489, elevation: 780, timezone: 'Asia/Shanghai' },
  { name: '石家庄', nameEn: 'Shijiazhuang', country: 'CN', latitude: 38.0428, longitude: 114.5149, elevation: 80, timezone: 'Asia/Shanghai' },
  { name: '沈阳', nameEn: 'Shenyang', country: 'CN', latitude: 41.8057, longitude: 123.4315, elevation: 55, timezone: 'Asia/Shanghai' },
  { name: '大连', nameEn: 'Dalian', country: 'CN', latitude: 38.914, longitude: 121.6147, elevation: 30, timezone: 'Asia/Shanghai' },
  { name: '长春', nameEn: 'Changchun', country: 'CN', latitude: 43.8171, longitude: 125.3235, elevation: 237, timezone: 'Asia/Shanghai' },
  { name: '哈尔滨', nameEn: 'Harbin', country: 'CN', latitude: 45.8038, longitude: 126.535, elevation: 142, timezone: 'Asia/Shanghai' },
  { name: '呼和浩特', nameEn: 'Hohhot', country: 'CN', latitude: 40.8426, longitude: 111.7492, elevation: 1063, timezone: 'Asia/Shanghai' },
  { name: '兰州', nameEn: 'Lanzhou', country: 'CN', latitude: 36.0611, longitude: 103.8343, elevation: 1517, timezone: 'Asia/Shanghai' },
  { name: '西宁', nameEn: 'Xining', country: 'CN', latitude: 36.6171, longitude: 101.7782, elevation: 2275, timezone: 'Asia/Shanghai' },
  { name: '银川', nameEn: 'Yinchuan', country: 'CN', latitude: 38.4872, longitude: 106.2309, elevation: 1111, timezone: 'Asia/Shanghai' },
  { name: '乌鲁木齐', nameEn: 'Urumqi', country: 'CN', latitude: 43.8256, longitude: 87.6168, elevation: 800, timezone: 'Asia/Urumqi' },
  { name: '拉萨', nameEn: 'Lhasa', country: 'CN', latitude: 29.65, longitude: 91.1, elevation: 3650, timezone: 'Asia/Shanghai' },
  { name: '澳门', nameEn: 'Macau', country: 'MO', latitude: 22.1987, longitude: 113.5439, elevation: 15, timezone: 'Asia/Macau' },

  // Asia & Middle East
  { name: '东京', nameEn: 'Tokyo', country: 'JP', latitude: 35.6762, longitude: 139.6503, elevation: 40, timezone: 'Asia/Tokyo' },
  { name: '京都', nameEn: 'Kyoto', country: 'JP', latitude: 35.0116, longitude: 135.7681, elevation: 50, timezone: 'Asia/Tokyo' },
  { name: '首尔', nameEn: 'Seoul', country: 'KR', latitude: 37.5665, longitude: 126.978, elevation: 38, timezone: 'Asia/Seoul' },
  { name: '新加坡', nameEn: 'Singapore', country: 'SG', latitude: 1.3521, longitude: 103.8198, elevation: 15, timezone: 'Asia/Singapore' },
  { name: '曼谷', nameEn: 'Bangkok', country: 'TH', latitude: 13.7563, longitude: 100.5018, elevation: 2, timezone: 'Asia/Bangkok' },
  { name: '新德里', nameEn: 'New Delhi', country: 'IN', latitude: 28.6139, longitude: 77.209, elevation: 216, timezone: 'Asia/Kolkata' },
  { name: '迪拜', nameEn: 'Dubai', country: 'AE', latitude: 25.2048, longitude: 55.2708, elevation: 5, timezone: 'Asia/Dubai' },
  { name: '麦加', nameEn: 'Mecca', country: 'SA', latitude: 21.4225, longitude: 39.8262, elevation: 277, timezone: 'Asia/Riyadh' },
  { name: '巴格达', nameEn: 'Baghdad', country: 'IQ', latitude: 33.3152, longitude: 44.3661, elevation: 34, timezone: 'Asia/Baghdad' },
  { name: '伊斯坦布尔', nameEn: 'Istanbul', country: 'TR', latitude: 41.0082, longitude: 28.9784, elevation: 40, timezone: 'Europe/Istanbul' },
  { name: '开罗', nameEn: 'Cairo', country: 'EG', latitude: 30.0444, longitude: 31.2357, elevation: 23, timezone: 'Africa/Cairo' },
  { name: '亚历山大港', nameEn: 'Alexandria', country: 'EG', latitude: 31.2001, longitude: 29.9187, elevation: 5, timezone: 'Africa/Cairo' },

  // Europe
  { name: '格林尼治', nameEn: 'Greenwich', country: 'GB', latitude: 51.4769, longitude: 0.0, elevation: 46, timezone: 'Europe/London' },
  { name: '伦敦', nameEn: 'London', country: 'GB', latitude: 51.5074, longitude: -0.1278, elevation: 11, timezone: 'Europe/London' },
  { name: '巴黎', nameEn: 'Paris', country: 'FR', latitude: 48.8566, longitude: 2.3522, elevation: 35, timezone: 'Europe/Paris' },
  { name: '苏黎世', nameEn: 'Zurich', country: 'CH', latitude: 47.3769, longitude: 8.5417, elevation: 408, timezone: 'Europe/Zurich' },
  { name: '柏林', nameEn: 'Berlin', country: 'DE', latitude: 52.52, longitude: 13.405, elevation: 34, timezone: 'Europe/Berlin' },
  { name: '罗马', nameEn: 'Rome', country: 'IT', latitude: 41.9028, longitude: 12.4964, elevation: 21, timezone: 'Europe/Rome' },
  { name: '雅典', nameEn: 'Athens', country: 'GR', latitude: 37.9838, longitude: 23.7275, elevation: 70, timezone: 'Europe/Athens' },
  { name: '马德里', nameEn: 'Madrid', country: 'ES', latitude: 40.4168, longitude: -3.7038, elevation: 667, timezone: 'Europe/Madrid' },
  { name: '莫斯科', nameEn: 'Moscow', country: 'RU', latitude: 55.7558, longitude: 37.6173, elevation: 156, timezone: 'Europe/Moscow' },
  { name: '雷克雅未克', nameEn: 'Reykjavik', country: 'IS', latitude: 64.1466, longitude: -21.9426, elevation: 14, timezone: 'Atlantic/Reykjavik' },

  // Americas & Oceania
  { name: '纽约', nameEn: 'New York', country: 'US', latitude: 40.7128, longitude: -74.006, elevation: 10, timezone: 'America/New_York' },
  { name: '洛杉矶', nameEn: 'Los Angeles', country: 'US', latitude: 34.0522, longitude: -118.2437, elevation: 89, timezone: 'America/Los_Angeles' },
  { name: '旧金山', nameEn: 'San Francisco', country: 'US', latitude: 37.7749, longitude: -122.4194, elevation: 16, timezone: 'America/Los_Angeles' },
  { name: '芝加哥', nameEn: 'Chicago', country: 'US', latitude: 41.8781, longitude: -87.6298, elevation: 181, timezone: 'America/Chicago' },
  { name: '华盛顿', nameEn: 'Washington D.C.', country: 'US', latitude: 38.9072, longitude: -77.0369, elevation: 12, timezone: 'America/New_York' },
  { name: '多伦多', nameEn: 'Toronto', country: 'CA', latitude: 43.6532, longitude: -79.3832, elevation: 76, timezone: 'America/Toronto' },
  { name: '温哥华', nameEn: 'Vancouver', country: 'CA', latitude: 49.2827, longitude: -123.1207, elevation: 2, timezone: 'America/Vancouver' },
  { name: '墨西哥城', nameEn: 'Mexico City', country: 'MX', latitude: 19.4326, longitude: -99.1332, elevation: 2240, timezone: 'America/Mexico_City' },
  { name: '圣保罗', nameEn: 'Sao Paulo', country: 'BR', latitude: -23.5505, longitude: -46.6333, elevation: 760, timezone: 'America/Sao_Paulo' },
  { name: '布宜诺斯艾利斯', nameEn: 'Buenos Aires', country: 'AR', latitude: -34.6037, longitude: -58.3816, elevation: 25, timezone: 'America/Argentina/Buenos_Aires' },
  { name: '悉尼', nameEn: 'Sydney', country: 'AU', latitude: -33.8688, longitude: 151.2093, elevation: 19, timezone: 'Australia/Sydney' },
  { name: '墨尔本', nameEn: 'Melbourne', country: 'AU', latitude: -37.8136, longitude: 144.9631, elevation: 31, timezone: 'Australia/Melbourne' },
  { name: '奥克兰', nameEn: 'Auckland', country: 'NZ', latitude: -36.8509, longitude: 174.7645, elevation: 26, timezone: 'Pacific/Auckland' },
  { name: '开普敦', nameEn: 'Cape Town', country: 'ZA', latitude: -33.9249, longitude: 18.4241, elevation: 25, timezone: 'Africa/Johannesburg' },
  { name: '莫纳克亚天文台', nameEn: 'Mauna Kea Observatory', country: 'US', latitude: 19.8207, longitude: -155.4681, elevation: 4207, timezone: 'Pacific/Honolulu' },
  { name: '帕拉纳尔天文台', nameEn: 'Paranal Observatory', country: 'CL', latitude: -24.6275, longitude: -70.4044, elevation: 2635, timezone: 'America/Santiago' },
];

export function searchCities(query: string): GeoLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...CURATED_CITIES];
  return CURATED_CITIES.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.nameEn && c.nameEn.toLowerCase().includes(q)) ||
      (c.country && c.country.toLowerCase().includes(q)) ||
      c.timezone.toLowerCase().includes(q)
  );
}
