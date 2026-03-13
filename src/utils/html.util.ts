// HTML cleaning utilities

/**
 * Removes HTML tags and normalizes whitespace
 * @param text - Raw HTML text
 * @returns Cleaned plain text
 */
export function cleanHtml(text: string): string {
  if (!text) return '';
  
  return text
    .replace(/<[^>]*>/g, '') // Remove HTML tags
    .replace(/\s+/g, ' ')     // Normalize whitespace
    .trim();                   // Remove leading/trailing spaces
}

/**
 * Removes HTML tags but preserves line breaks
 * @param text - Raw HTML text
 * @returns Cleaned text with line breaks
 */
export function cleanHtmlPreserveBreaks(text: string): string {
  if (!text) return '';
  
  return text
    .replace(/<br\s*\/?>/gi, '\n')  // Convert <br> to newlines
    .replace(/<[^>]*>/g, '')         // Remove other HTML tags
    .replace(/[ \t]+/g, ' ')         // Normalize spaces/tabs
    .trim();
}
