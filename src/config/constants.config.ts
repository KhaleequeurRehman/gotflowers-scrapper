// All application constants in one place
// Following SCREAMING_SNAKE_CASE convention

export const TIMEOUTS = {
  PAGE_LOAD: 30000,
  ELEMENT_VISIBLE: 30000,
  NAVIGATION: 30000,
  API_REQUEST: 20000,
  DEVICE_REGISTRATION: 500,
  LOGIN_VERIFICATION: 2000,
  LOGOUT: 1000,
} as const;

export const RETRY_CONFIG = {
  MAX_ATTEMPTS: 3,
  INITIAL_DELAY_MS: 2000,
  BACKOFF_MULTIPLIER: 2,
} as const;

export const BROWSER_CONFIG = {
  VIEWPORT_WIDTH: 1920,
  VIEWPORT_HEIGHT: 1080,
  USER_AGENT: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  LOCALE: 'en-US',
  TIMEZONE: 'America/New_York',
} as const;

export const API_CONFIG = {
  BASE_URL: 'https://gotadmin.florist/thefiles/ajax/dynamicTables/get_orders.php',
  ORDER_DETAILS_URL: 'https://gotadmin.florist/thefiles/ajax/get_order_details.php',
  INITIAL_LIMIT: 10,
  SORT_FIELD: '25',
  MODE: 'today',
  SHOW_ICONS: '1',
  VERSION: '2',
} as const;

export const SCRAPE_STATUS = {
  SUCCESS: 'success',
  ERROR: 'error',
} as const;

export const ERROR_CODES = {
  AUTH_ERROR: 'AUTH_ERROR',
  API_ERROR: 'API_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  TIMEOUT_ERROR: 'TIMEOUT_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  BROWSER_ERROR: 'BROWSER_ERROR',
  NETWORK_ERROR: 'NETWORK_ERROR',
  NAVIGATION_ERROR: 'NAVIGATION_ERROR',
} as const;

export const ONFLEET_CONFIG = {
  BASE_URL: 'https://onfleet.com/api/v2',
  ENDPOINTS: {
    TASKS: '/tasks',
  },
} as const;

export const HTTP_STATUS = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  TIMEOUT: 408,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export const DEVICE_CONFIG = {
  FRIENDLY_NAME: 'integration_dev',
} as const;
