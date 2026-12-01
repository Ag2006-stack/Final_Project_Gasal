export class AiDiscoveryProxy {
  constructor(realService) {
    this.realService = realService;
  }

  async discover(rawPrompt) {
    const cleaned = String(rawPrompt || '').trim();
    if (!cleaned) {
      const err = new Error('Prompt is required.');
      err.status = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
    if (cleaned.length > 300) {
      const err = new Error('Prompt must not exceed 300 characters.');
      err.status = 422;
      err.code = 'PROMPT_TOO_LONG';
      throw err;
    }
    return this.realService.discover(cleaned);
  }
}