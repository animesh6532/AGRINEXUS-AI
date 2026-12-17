import { sessionToken, clearSession } from './session';
import type {
  AppHealthResponse,
  ModelsHealthResponse,
  CropRecommendationRequest,
  CropRecommendationResponse,
  DiseasePredictResponse,
  FertilizerRecommendRequest,
  FertilizerRecommendResponse,
  FertilizerImageResponse,
  NearbyShopsResponse,
  SoilContextResponse,
  OCRSoilReportResponse,
  SoilVisualScanResponse,
  IrrigationPredictionRequest,
  IrrigationPredictionResponse,
  VisualPestPredictResponse,
  PestRiskRequest,
  PestRiskResponse,
  SoilAnalysisRequest,
  SoilAnalysisResponse,
  YieldPredictionRequest,
  YieldPredictionResponse,
  FramePredictionResponse,
  CurrentWeatherResponse,
  WeatherForecastResponse,
  WeatherInsightsResponse,
  MarketPriceRecord,
  MarketForecastResponse,
  MarketSignalsResponse,
  MarketCommoditiesResponse,
  CropCalendarItem,
  CropCatalogEntry,
  CropCatalogResponse,
  CropScheduleResponse,
  SmartCropRequest,
  SmartCropResponse,
  IrrigationIntelligenceResponse,
  IrrigationLogCreate,
  IrrigationLogResponse,
  WhatIfSimulationRequest,
  WhatIfSimulationResponse,
} from '../types/api';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function request(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (response.status === 401 && init?.headers) {
    const sent = new Headers(init.headers).get('Authorization');
    const current = sessionToken();
    if (current && sent === 'Bearer ' + current) {
      clearSession();
      window.dispatchEvent(new Event('agrinexus:expired'));
    }
  }
  return response;
}

export class ApiClientError extends Error {
  statusCode: number;
  details?: any;

  constructor(message: string, statusCode: number, details?: any) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorDetail = 'An unexpected error occurred during request processing.';
    let detailsObj: any = null;
    try {
      const errData = await response.json();
      if (Array.isArray(errData.details)) {
        detailsObj = errData.details;
        errorDetail = errData.details.map((item: {msg: string}) => item.msg).join(' ');
      } else if (Array.isArray(errData.detail)) {
        detailsObj = errData.detail;
        errorDetail = errData.detail.map((item: {msg: string}) => item.msg).join(' ');
      } else if (errData.detail) {
        errorDetail = typeof errData.detail === 'string' ? errData.detail : JSON.stringify(errData.detail);
        detailsObj = errData.detail;
      } else if (errData.error) {
        errorDetail = errData.error;
      } else if (errData.message) {
        errorDetail = errData.message;
      }
    } catch {
      errorDetail = response.statusText || errorDetail;
    }

    throw new ApiClientError(errorDetail, response.status, detailsObj);
  }

  return response.json() as Promise<T>;
}

function getAuthHeaders(_userId?: string, contentType?: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (contentType) headers['Content-Type'] = contentType;
  const token = sessionToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// Centralized API Service Object
export const api = {
  // ------------------------------------------------------------------
  // Auth Endpoints (/api/v1/auth)
  // ------------------------------------------------------------------
  async recoverAccount(payload: { email: string } | { token: string; password: string }) {
    const endpoint = 'token' in payload ? 'reset-password' : 'forgot-password';
    const res = await request(BASE_URL + '/api/v1/auth/' + endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async getHistory() {
    const res = await request(BASE_URL + '/api/v1/farmer/history', { headers: getAuthHeaders() });
    return handleResponse<{ id: number; title: string; description: string; created_at: string }[]>(res);
  },

  async registerUser(payload: any): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async loginUser(payload: any): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async getCurrentUser(): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/auth/me`, {
      headers: getAuthHeaders(),
    });
    return handleResponse<any>(res);
  },

  // ------------------------------------------------------------------
  // System & Health Endpoints
  // ------------------------------------------------------------------
  async getReadiness() {
    const response = await request(BASE_URL + '/health/ready');
    if (!response.ok && response.status !== 503) throw new Error('Readiness check failed.');
    return response.json() as Promise<{status: string; database: string}>;
  },

  async getAppHealth(): Promise<AppHealthResponse> {
    const res = await request(`${BASE_URL}/health`);
    return handleResponse<AppHealthResponse>(res);
  },

  async getModelsHealth(): Promise<ModelsHealthResponse> {
    const res = await request(`${BASE_URL}/api/v1/models/health`);
    return handleResponse<ModelsHealthResponse>(res);
  },

  // ------------------------------------------------------------------
  // ML Inference Services (/api/v1)
  // ------------------------------------------------------------------
  async predictCrop(payload: CropRecommendationRequest): Promise<CropRecommendationResponse> {
    const res = await request(`${BASE_URL}/api/v1/crop/recommend`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<CropRecommendationResponse>(res);
  },

  async predictCropSmart(payload: SmartCropRequest): Promise<SmartCropResponse> {
    const res = await request(`${BASE_URL}/api/v1/crop/recommend-smart`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<SmartCropResponse>(res);
  },

  async getCropImage(cropId: string, refresh: boolean = false): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/images/crop/${encodeURIComponent(cropId)}?refresh=${refresh}`);
    return handleResponse<any>(res);
  },


  async predictDisease(file: File, includeGradcam: boolean = false): Promise<DiseasePredictResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const url = `${BASE_URL}/api/v1/disease/predict?include_gradcam=${includeGradcam}`;
    const res = await request(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });
    return handleResponse<DiseasePredictResponse>(res);
  },

  async predictFertilizer(payload: FertilizerRecommendRequest): Promise<FertilizerRecommendResponse> {
    const res = await request(`${BASE_URL}/api/v1/fertilizer/recommend`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<FertilizerRecommendResponse>(res);
  },

  async resolveFertilizerImage(fertilizerName: string): Promise<FertilizerImageResponse> {
    const res = await request(`${BASE_URL}/api/v1/fertilizer/resolve-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fertilizer_name: fertilizerName }),
    });
    return handleResponse<FertilizerImageResponse>(res);
  },

  async getSoilContext(latitude: number, longitude: number): Promise<SoilContextResponse> {
    const res = await request(`${BASE_URL}/api/v1/fertilizer/soil-context`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude, longitude }),
    });
    return handleResponse<SoilContextResponse>(res);
  },

  async getSuppliers(latitude: number, longitude: number, radiusKm: number = 5.0, sortBy: string = 'nearest'): Promise<NearbyShopsResponse> {
    const params = new URLSearchParams({
      latitude: latitude.toString(),
      longitude: longitude.toString(),
      radius_km: radiusKm.toString(),
      sort_by: sortBy,
    });
    const res = await request(`${BASE_URL}/api/v1/fertilizer/suppliers?${params.toString()}`);
    return handleResponse<NearbyShopsResponse>(res);
  },

  async findNearbyShops(latitude: number, longitude: number, radiusKm: number = 5.0, sortBy: string = 'nearest'): Promise<NearbyShopsResponse> {
    const res = await request(`${BASE_URL}/api/v1/fertilizer/nearby-shops`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ latitude, longitude, radius_km: radiusKm, sort_by: sortBy }),
    });
    return handleResponse<NearbyShopsResponse>(res);
  },

  async ocrSoilReport(file: File): Promise<OCRSoilReportResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await request(`${BASE_URL}/api/v1/fertilizer/ocr-soil-report`, {
      method: 'POST',
      body: formData,
    });
    return handleResponse<OCRSoilReportResponse>(res);
  },

  async soilVisualScan(file: File): Promise<SoilVisualScanResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await request(`${BASE_URL}/api/v1/fertilizer/soil-visual-scan`, {
      method: 'POST',
      body: formData,
    });
    return handleResponse<SoilVisualScanResponse>(res);
  },


  async predictIrrigation(payload: IrrigationPredictionRequest): Promise<IrrigationPredictionResponse> {
    const res = await request(`${BASE_URL}/api/v1/irrigation/predict`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<IrrigationPredictionResponse>(res);
  },

  async getIrrigationIntelligence(
    fieldId?: number,
    lat?: number,
    lon?: number,
    userId?: string
  ): Promise<IrrigationIntelligenceResponse> {
    const headers = getAuthHeaders(userId);

    const params: string[] = [];
    if (fieldId !== undefined) params.push(`field_id=${fieldId}`);
    if (lat !== undefined) params.push(`lat=${lat}`);
    if (lon !== undefined) params.push(`lon=${lon}`);

    const queryString = params.length > 0 ? `?${params.join('&')}` : '';
    const res = await request(`${BASE_URL}/api/v1/irrigation/intelligence${queryString}`, { headers });
    return handleResponse<IrrigationIntelligenceResponse>(res);
  },

  async logIrrigationEvent(
    payload: IrrigationLogCreate,
    userId?: string
  ): Promise<IrrigationLogResponse> {
    const headers = getAuthHeaders(userId, 'application/json');

    const res = await request(`${BASE_URL}/api/v1/irrigation/log`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return handleResponse<IrrigationLogResponse>(res);
  },

  async getIrrigationLogs(
    fieldId: number,
    userId?: string
  ): Promise<IrrigationLogResponse[]> {
    const headers = getAuthHeaders(userId);

    const res = await request(`${BASE_URL}/api/v1/irrigation/logs?field_id=${fieldId}`, { headers });
    return handleResponse<IrrigationLogResponse[]>(res);
  },

  async simulateWhatIf(
    payload: WhatIfSimulationRequest,
    userId?: string
  ): Promise<WhatIfSimulationResponse> {
    const headers = getAuthHeaders(userId, 'application/json');

    const res = await request(`${BASE_URL}/api/v1/irrigation/simulate`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return handleResponse<WhatIfSimulationResponse>(res);
  },

  async predictPestVisual(file: File): Promise<VisualPestPredictResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await request(`${BASE_URL}/api/v1/pest/predict`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });
    return handleResponse<VisualPestPredictResponse>(res);
  },

  async predictPestRisk(payload: PestRiskRequest): Promise<PestRiskResponse> {
    const res = await request(`${BASE_URL}/api/v1/pest/risk`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<PestRiskResponse>(res);
  },

  async analyzeSoil(payload: SoilAnalysisRequest): Promise<SoilAnalysisResponse> {
    const res = await request(`${BASE_URL}/api/v1/soil/analyze`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<SoilAnalysisResponse>(res);
  },

  async predictYield(payload: YieldPredictionRequest): Promise<YieldPredictionResponse> {
    const res = await request(`${BASE_URL}/api/v1/yield/predict`, {
      method: 'POST',
      headers: getAuthHeaders(undefined, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<YieldPredictionResponse>(res);
  },

  // ------------------------------------------------------------------
  // Live OpenCV Endpoints (/api/v1)
  // ------------------------------------------------------------------
  async processDiseaseLiveFrame(file: Blob, sessionId: string = 'default_session'): Promise<FramePredictionResponse> {
    const formData = new FormData();
    formData.append('file', file, 'frame.jpg');

    const res = await request(`${BASE_URL}/api/v1/disease/live`, {
      method: 'POST',
      headers: { 'x-session-id': sessionId },
      body: formData,
    });
    return handleResponse<FramePredictionResponse>(res);
  },

  async processPestLiveFrame(file: Blob, sessionId: string = 'default_session'): Promise<FramePredictionResponse> {
    const formData = new FormData();
    formData.append('file', file, 'frame.jpg');

    const res = await request(`${BASE_URL}/api/v1/pest/live`, {
      method: 'POST',
      headers: { 'x-session-id': sessionId },
      body: formData,
    });
    return handleResponse<FramePredictionResponse>(res);
  },

  getLiveWebSocketUrl(type: 'disease' | 'pest'): string {
    const target = new URL(BASE_URL || '/', window.location.origin);
    target.protocol = target.protocol === 'https:' ? 'wss:' : 'ws:';
    target.pathname = target.pathname.replace(/\/$/, '') + '/api/v1/ws/' + type + '/live';
    return target.href;
  },

  // ------------------------------------------------------------------
  // Weather Intelligence (/api/weather)
  // ------------------------------------------------------------------
  async getWeatherCurrent(lat: number, lon: number): Promise<CurrentWeatherResponse> {
    const res = await request(`${BASE_URL}/api/weather/current?latitude=${lat}&longitude=${lon}`);
    return handleResponse<CurrentWeatherResponse>(res);
  },

  async getWeatherForecast(lat: number, lon: number, forecastDays: number = 7): Promise<WeatherForecastResponse> {
    const res = await request(`${BASE_URL}/api/weather/forecast?latitude=${lat}&longitude=${lon}&forecast_days=${forecastDays}`);
    return handleResponse<WeatherForecastResponse>(res);
  },

  async getWeatherInsights(lat: number, lon: number): Promise<WeatherInsightsResponse> {
    const res = await request(`${BASE_URL}/api/weather/insights?latitude=${lat}&longitude=${lon}`);
    return handleResponse<WeatherInsightsResponse>(res);
  },

  // ------------------------------------------------------------------
  // Market Intelligence (/api/market)
  // ------------------------------------------------------------------
  async getMarketCommodities(state?: string): Promise<MarketCommoditiesResponse> {
    let url = `${BASE_URL}/api/market/commodities`;
    if (state) url += `?state=${encodeURIComponent(state)}`;
    const res = await request(url);
    return handleResponse<MarketCommoditiesResponse>(res);
  },

  async getMarketCurrent(commodity: string, state?: string): Promise<MarketPriceRecord> {
    let url = `${BASE_URL}/api/market/current?commodity=${encodeURIComponent(commodity)}`;
    if (state) url += `&state=${encodeURIComponent(state)}`;
    const res = await request(url);
    return handleResponse<MarketPriceRecord>(res);
  },

  async getMarketHistory(commodity: string, state?: string): Promise<MarketPriceRecord[]> {
    let url = `${BASE_URL}/api/market/history?commodity=${encodeURIComponent(commodity)}`;
    if (state) url += `&state=${encodeURIComponent(state)}`;
    const res = await request(url);
    return handleResponse<MarketPriceRecord[]>(res);
  },

  async getMarketForecast(
    commodity: string,
    horizon: number = 7,
    model: string = 'ets',
    state?: string,
  ): Promise<MarketForecastResponse> {
    let url = `${BASE_URL}/api/market/forecast?commodity=${encodeURIComponent(commodity)}&horizon=${horizon}&model=${model}`;
    if (state) url += `&state=${encodeURIComponent(state)}`;
    const res = await request(url);
    return handleResponse<MarketForecastResponse>(res);
  },

  async getMarketSignals(commodity: string, state?: string, model: string = 'ets'): Promise<MarketSignalsResponse> {
    let url = `${BASE_URL}/api/market/signals?commodity=${encodeURIComponent(commodity)}`;
    if (state) url += `&state=${encodeURIComponent(state)}`;
    if (model) url += `&model=${encodeURIComponent(model)}`;
    const res = await request(url);
    return handleResponse<MarketSignalsResponse>(res);
  },

  // ------------------------------------------------------------------
  // Crop Calendar (/api/crop-calendar)
  // ------------------------------------------------------------------
  async getCropCalendarCatalogue(): Promise<CropCatalogResponse> {
    const res = await request(`${BASE_URL}/api/crop-calendar`);
    return handleResponse<CropCatalogResponse>(res);
  },

  async getCropSchedule(crop: string, sowingDate: string, season?: string): Promise<CropScheduleResponse> {
    let url = `${BASE_URL}/api/crop-calendar/${encodeURIComponent(crop)}/schedule?sowing_date=${sowingDate}`;
    if (season) url += `&season=${encodeURIComponent(season)}`;
    const res = await request(url);
    return handleResponse<CropScheduleResponse>(res);
  },

  // ------------------------------------------------------------------
  // Farmer Profile & Personalized Farm Command Center (/api/v1/farmer)
  // ------------------------------------------------------------------
  async getFarmerProfile(userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/profile`, {
      headers: getAuthHeaders(userId),
    });
    return handleResponse<any>(res);
  },

  async updateFarmerProfile(payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/profile`, {
      method: 'PUT',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async getFarmerDashboard(
    userId?: string,
    farmId?: number,
    fieldId?: number,
    lat?: number,
    lon?: number,
    displayName?: string
  ): Promise<any> {
    let url = `${BASE_URL}/api/v1/farmer/dashboard`;
    const params: string[] = [];
    if (farmId !== undefined && farmId !== null) {
      params.push(`farm_id=${farmId}`);
    }
    if (fieldId !== undefined && fieldId !== null) {
      params.push(`field_id=${fieldId}`);
    }
    if (lat !== undefined && lon !== undefined) {
      params.push(`lat=${lat}`, `lon=${lon}`);
    }
    if (displayName) {
      params.push(`display_name=${encodeURIComponent(displayName)}`);
    }
    if (params.length > 0) {
      url += `?${params.join('&')}`;
    }

    const res = await request(url, {
      headers: getAuthHeaders(userId),
    });
    return handleResponse<any>(res);
  },


  async createFarm(payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/farms`, {
      method: 'POST',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async updateFarm(farmId: number, payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/farms/${farmId}`, {
      method: 'PUT',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async deleteFarm(farmId: number, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/farms/${farmId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(userId),
    });
    return handleResponse<any>(res);
  },

  async createField(payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/fields`, {
      method: 'POST',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async updateField(fieldId: number, payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/fields/${fieldId}`, {
      method: 'PUT',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async deleteField(fieldId: number, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/fields/${fieldId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(userId),
    });
    return handleResponse<any>(res);
  },

  async createCrop(payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/crops`, {
      method: 'POST',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async updateCrop(cropId: number, payload: any, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/crops/${cropId}`, {
      method: 'PUT',
      headers: getAuthHeaders(userId, 'application/json'),
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async deleteCrop(cropId: number, userId?: string): Promise<any> {
    const res = await request(`${BASE_URL}/api/v1/farmer/crops/${cropId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(userId),
    });
    return handleResponse<any>(res);
  },

  async createObservation(payload: any, userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId, 'application/json');
    const res = await request(`${BASE_URL}/api/v1/farmer/observations`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async completeActionItem(actionId: string, status: string = 'DONE', userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId, 'application/json');
    const res = await request(`${BASE_URL}/api/v1/farmer/actions/${actionId}/complete`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ status }),
    });
    return handleResponse<any>(res);
  },

  async getNotificationPreferences(userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId);
    const res = await request(`${BASE_URL}/api/v1/farmer/notifications/preferences`, { headers });
    return handleResponse<any>(res);
  },

  async updateNotificationPreferences(payload: any, userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId, 'application/json');
    const res = await request(`${BASE_URL}/api/v1/farmer/notifications/preferences`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },


  // ------------------------------------------------------------------
  // Farm AI Copilot / Assistant (/api/v1/assistant)
  // ------------------------------------------------------------------
  async sendCopilotChat(
    payload: {
      message: string;
      conversation_id?: string;
      page_context?: any;
      field_id?: number;
      crop_id?: number;
      latitude?: number;
      longitude?: number;
    },
    userId?: string
  ): Promise<any> {
    const headers = getAuthHeaders(userId, 'application/json');

    const res = await request(`${BASE_URL}/api/v1/assistant/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    return handleResponse<any>(res);
  },

  async streamCopilotChat(
    payload: {
      message: string;
      conversation_id?: string;
      page_context?: any;
      field_id?: number;
      crop_id?: number;
      latitude?: number;
      longitude?: number;
    },
    onEvent: (event: { event: string; data: any }) => void,
    userId?: string,
    signal?: AbortSignal
  ): Promise<void> {
    const headers = getAuthHeaders(userId, 'application/json');

    const res = await request(`${BASE_URL}/api/v1/assistant/chat/stream`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new ApiClientError(errText || 'Failed to connect to assistant stream', res.status);
    }

    if (!res.body) {
      throw new Error('Response body is null');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let currentEvent = 'message_delta';

    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() + '\n' : decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';



      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        if (trimmed.startsWith('event:')) {
          currentEvent = trimmed.slice(6).trim();
        } else if (trimmed.startsWith('data:')) {
          const rawData = trimmed.slice(5).trim();
          let parsedData: any = rawData;
          try {
            parsedData = JSON.parse(rawData);
          } catch {
            // Keep string if not JSON
          }
          onEvent({ event: currentEvent, data: parsedData });
          currentEvent = 'message_delta';
        }
      }
      if (done) break;
    }
  },

  async analyzeCopilotImage(
    file: File,
    taskType: 'disease' | 'pest' = 'disease',
    conversationId?: string,
    userId?: string
  ): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('analysis_type', taskType);
    if (conversationId) formData.append('conversation_id', conversationId);

    const headers = getAuthHeaders(userId);

    const res = await request(`${BASE_URL}/api/v1/assistant/analyze-image`, {
      method: 'POST',
      headers,
      body: formData,
    });
    return handleResponse<any>(res);
  },

  async getCopilotConversations(userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId);
    const res = await request(`${BASE_URL}/api/v1/assistant/conversations`, { headers });
    return handleResponse<any>(res);
  },

  async getCopilotConversation(conversationId: string, userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId);
    const res = await request(`${BASE_URL}/api/v1/assistant/conversations/${conversationId}`, { headers });
    return handleResponse<any>(res);
  },

  async deleteCopilotConversation(conversationId: string, userId?: string): Promise<any> {
    const headers = getAuthHeaders(userId);
    const res = await request(`${BASE_URL}/api/v1/assistant/conversations/${conversationId}`, {
      method: 'DELETE',
      headers,
    });
    return handleResponse<any>(res);
  },

  async updateCopilotConversationTitle(
    conversationId: string,
    title: string,
    userId?: string
  ): Promise<any> {
    const headers = getAuthHeaders(userId, 'application/json');
    const res = await request(`${BASE_URL}/api/v1/assistant/conversations/${conversationId}/title`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title }),
    });
    return handleResponse<any>(res);
  },
};

