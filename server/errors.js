export class AppError extends Error {
  /**
   * @param {string} code machine readable code, e.g. NOT_CONFIGURED
   * @param {string} userMessage Arabic message safe to show in the UI
   * @param {number} status HTTP status to return
   * @param {Record<string, unknown>} [details]
   */
  constructor(code, userMessage, status = 500, details = undefined) {
    super(userMessage);
    this.name = 'AppError';
    this.code = code;
    this.userMessage = userMessage;
    this.status = status;
    this.details = details;
  }
}
