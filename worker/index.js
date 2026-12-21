import { handleContactRequest } from './contact-handler.js';
import { sendNorixEmail } from './smtp.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/contact') {
      return handleContactRequest(request, env, sendNorixEmail);
    }
    return env.ASSETS.fetch(request);
  }
};
