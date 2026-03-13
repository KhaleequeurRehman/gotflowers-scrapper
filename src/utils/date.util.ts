// Date formatting utilities using date-fns

import { format, parseISO, isValid } from 'date-fns';

/**
 * Converts epoch timestamp (seconds) to formatted date string
 * @param epochSeconds - Unix timestamp in seconds
 * @param formatStr - Date format string (default: MM/dd/yyyy)
 * @returns Formatted date string
 */
export function formatEpochToDate(
  epochSeconds: number,
  formatStr: string = 'MM/dd/yyyy'
): string {
  try {
    const date = new Date(epochSeconds * 1000); // Convert seconds to milliseconds
    
    if (!isValid(date)) {
      return '';
    }
    
    return format(date, formatStr);
  } catch (error) {
    return '';
  }
}

/**
 * Formats ISO date string to custom format
 * @param isoString - ISO 8601 date string
 * @param formatStr - Date format string (default: MM/dd/yyyy)
 * @returns Formatted date string
 */
export function formatISODate(
  isoString: string,
  formatStr: string = 'MM/dd/yyyy'
): string {
  try {
    const date = parseISO(isoString);
    
    if (!isValid(date)) {
      return '';
    }
    
    return format(date, formatStr);
  } catch (error) {
    return '';
  }
}

/**
 * Gets current timestamp in ISO format
 * @returns ISO 8601 timestamp string
 */
export function getCurrentTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Formats date for filename (safe for filesystems)
 * @param date - Date object (default: current date)
 * @returns Filename-safe date string (YYYY-MM-DD_HH-mm-ss)
 */
export function formatDateForFilename(date: Date = new Date()): string {
  return format(date, 'yyyy-MM-dd_HH-mm-ss');
}

/**
 * Gets current date in MM-DD-YYYY format (for API filters)
 * @returns Date string in MM-DD-YYYY format
 */
export function getCurrentDateForApi(): string {
  return format(new Date(), 'MM-dd-yyyy');
}
