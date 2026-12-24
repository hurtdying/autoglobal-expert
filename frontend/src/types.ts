export interface User {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: 'user' | 'admin' | string;
  created_at: string;
}

export interface CarPhoto {
  url: string;
  label: string;
  angle: string;
}

export interface PriceBreakdown {
  car_price_rub: number;
  customs_duty_rub: number;
  util_fee_rub: number;
  logistics_rub: number;
  docs_and_commission_rub: number;
  repair_estimate_rub: number;
  total_price_rub: number;
  currency_rate_used: number;
  util_note: string;
}

export interface Car {
  id: number;
  slug: string;
  brand: string;
  model: string;
  generation: string;
  year: number;
  country: string;
  source_platform: string;
  price_original: number;
  currency: string;
  mileage_km: number;
  engine_type: string;
  engine_volume_cc: number;
  power_hp: number;
  transmission: string;
  drive_type: string;
  body_type: string;
  steering_wheel: string;
  color: string;
  condition_note: string;
  auction_grade: string;
  estimated_repair_rub: number;
  delivery_days: number;
  image_url: string;
  gallery: CarPhoto[];
  description: string;
  is_available: boolean;
  turnkey_price_rub: number;
  price_breakdown: PriceBreakdown;
  created_at: string;
}

export interface MatchedCar {
  car: Car;
  match_percent: number;
  reasons: string[];
}

export interface SavedCalculation {
  id: number;
  title: string;
  country: string;
  currency: string;
  price_original: number;
  year: number;
  engine_type: string;
  engine_volume_cc: number;
  power_hp: number;
  repair_estimate_rub: number;
  car_price_rub: number;
  customs_duty_rub: number;
  util_fee_rub: number;
  logistics_rub: number;
  docs_and_commission_rub: number;
  total_price_rub: number;
  created_at: string;
}

export interface SelectionRequestItem {
  id: number;
  user_id: number | null;
  car_id: number | null;
  request_type: string;
  contact_name: string;
  contact_phone: string;
  city_rf: string;
  target_car_text: string;
  budget_rub: number;
  requirements_summary: string;
  status: string;
  manager_comment: string;
  created_at: string;
}

export interface TariffSetting {
  id: number;
  key: string;
  name: string;
  value: number;
  unit: string;
  updated_at: string;
}

export const COUNTRY_LABELS: Record<string, string> = {
  Japan: 'Япония',
  Korea: 'Южная Корея',
  China: 'Китай',
  USA: 'США',
  Russia: 'Рынок РФ',
};

export const COUNTRY_BADGE_CLASS: Record<string, string> = {
  Japan: 'bg-dark bg-opacity-75 text-white',
  Korea: 'bg-dark bg-opacity-75 text-white',
  China: 'bg-dark bg-opacity-75 text-white',
  USA: 'bg-dark bg-opacity-75 text-white',
  Russia: 'bg-dark bg-opacity-75 text-white',
};

export const STATUS_LABELS: Record<string, { text: string; badge: string }> = {
  new: { text: 'Новая заявка', badge: 'bg-primary' },
  in_progress: { text: 'В работе у менеджера', badge: 'bg-warning text-dark' },
  completed: { text: 'Подбор завершён', badge: 'bg-success' },
  rejected: { text: 'Отклонена', badge: 'bg-secondary' },
};

export function formatRub(val: number): string {
  return new Intl.NumberFormat('ru-RU').format(Math.round(val)) + '\u00A0₽';
}

export function formatNumber(val: number): string {
  return new Intl.NumberFormat('ru-RU').format(Math.round(val));
}

export function formatOriginalPrice(amount: number, currency: string): string {
  const formatted = formatNumber(amount);
  if (currency === 'USD') return `$${formatted}`;
  if (currency === 'JPY') return `${formatted} ¥`;
  if (currency === 'KRW') return `${formatted} ₩`;
  if (currency === 'CNY') return `${formatted} CNY`;
  if (currency === 'RUB') return `${formatted}\u00A0₽`;
  return `${formatted} ${currency}`;
}

export const MAX_PRICE_BY_CURRENCY: Record<string, number> = {
  USD: 2_000_000,
  CNY: 15_000_000,
  RUB: 200_000_000,
  JPY: 200_000_000,
  KRW: 1_000_000_000,
};

export const MAX_BUDGET_RUB = 500_000_000;
export const MAX_REPAIR_RUB = 50_000_000;
export const MAX_MILEAGE_KM = 2_000_000;

export const PHONE_PATTERN = '^\\+?[\\d\\s\\-()]{10,20}$';
export const PHONE_TITLE =
  'Введите номер телефона (10–15 цифр, например +7 (900) 000-00-00)';
export const EMAIL_PATTERN = '^[^\\s@]+@[^\\s@]+\\.[A-Za-z]{2,}$';
export const PASSWORD_PATTERN = '^(?=.*[A-Za-zА-Яа-яЁё])(?=.*\\d)\\S{6,64}$';

export function sanitizePhoneInput(raw: string): string {
  let out = '';
  let digits = 0;
  for (let i = 0; i < raw.length && out.length < 20; i++) {
    const ch = raw[i];
    if (ch >= '0' && ch <= '9') {
      if (digits >= 15) continue;
      digits++;
      out += ch;
    } else if (ch === '+' && out.length === 0) {
      out += ch;
    } else if (ch === ' ' || ch === '-' || ch === '(' || ch === ')') {
      out += ch;
    }
  }
  return out;
}

export function clampNumber(raw: string, max: number, min = 0): number {
  if (raw === '') return 0;
  const num = Number(raw);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}
