import { onRequestPost } from '../functions/api/application.js';

export function POST(request: Request) {
  return onRequestPost({ request, env: process.env });
}
