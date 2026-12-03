import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TELEGRAM_SUPERGROUP_CHAT_ID = '-1003256407861';

interface TelegramDestination {
  label: string;
  chatId: string;
  threadId?: number;
}

const ALLOWED_DESTINATIONS: Record<string, TelegramDestination> = {
  schedule: {
    label: 'General 예배일정 방',
    chatId: TELEGRAM_SUPERGROUP_CHAT_ID,
    // In Telegram forum supergroups, General topic (#1) receives messages when message_thread_id is omitted.
  },
  committee: {
    label: '예배위원 소주제방 (#72)',
    chatId: TELEGRAM_SUPERGROUP_CHAT_ID,
    threadId: 72,
  },
  serviceInfo: {
    label: '예배정보 소주제방 (#4)',
    chatId: '-1004334642033',
    threadId: 4,
  },
};

const MAX_TELEGRAM_MESSAGE_LENGTH = 4096;

interface TelegramSendPayload {
  chat_id: string;
  text: string;
  message_thread_id?: number;
}

interface TelegramApiResponse {
  ok: boolean;
  description?: string;
  error_code?: number;
  result?: {
    message_id?: number;
  };
}

async function postToTelegram(
  token: string,
  payload: TelegramSendPayload
): Promise<{ status: number; data: TelegramApiResponse }> {
  const endpoint = `https://api.telegram.org/bot${token}/sendMessage`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  let data: TelegramApiResponse;
  try {
    data = (await response.json()) as TelegramApiResponse;
  } catch {
    data = { ok: false, description: '텔레그램 서버 응답을 해석할 수 없습니다.' };
  }

  return { status: response.status, data };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Secure server-side proxy for sending Telegram messages via Esdras Bot
  app.post('/api/telegram/send', async (req: Request, res: Response) => {
    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!token) {
      res.status(503).json({
        ok: false,
        error:
          '서버 환경변수 TELEGRAM_BOT_TOKEN이 설정되지 않았습니다. Secrets에 봇 토큰을 등록한 뒤 다시 시도해 주세요.',
      });
      return;
    }

    if (!/^\d+:[A-Za-z0-9_-]+$/.test(token)) {
      res.status(503).json({
        ok: false,
        error:
          'TELEGRAM_BOT_TOKEN 형식이 올바르지 않습니다. BotFather에서 발급받은 토큰을 다시 확인해 주세요.',
      });
      return;
    }

    const body = req.body as { target?: unknown; text?: unknown } | undefined;
    const targetKey = typeof body?.target === 'string' ? body.target : '';
    const destination = Object.hasOwn(ALLOWED_DESTINATIONS, targetKey)
      ? ALLOWED_DESTINATIONS[targetKey]
      : undefined;

    if (!destination) {
      res.status(400).json({
        ok: false,
        error: '허용되지 않은 전송 대상입니다.',
      });
      return;
    }

    if (typeof body?.text !== 'string') {
      res.status(400).json({
        ok: false,
        error: '전송할 메시지 내용이 올바르지 않습니다.',
      });
      return;
    }

    const trimmedText = body.text.trim();
    if (trimmedText.length === 0) {
      res.status(400).json({
        ok: false,
        error: '전송할 내용이 비어 있습니다.',
      });
      return;
    }

    if (trimmedText.length > MAX_TELEGRAM_MESSAGE_LENGTH) {
      res.status(400).json({
        ok: false,
        error: `텔레그램 메시지는 최대 ${MAX_TELEGRAM_MESSAGE_LENGTH}자까지 전송할 수 있습니다.`,
      });
      return;
    }

    const payload: TelegramSendPayload = {
      chat_id: destination.chatId,
      text: trimmedText,
    };

    if (typeof destination.threadId === 'number') {
      payload.message_thread_id = destination.threadId;
    }

    try {
      let result = await postToTelegram(token, payload);

      // Fallback: if General topic requires explicit thread_id=1 in a specific group setup, retry once
      if (
        !result.data.ok &&
        targetKey === 'schedule' &&
        typeof result.data.description === 'string' &&
        /thread|topic/i.test(result.data.description)
      ) {
        result = await postToTelegram(token, {
          ...payload,
          message_thread_id: 1,
        });
      }

      if (!result.data.ok) {
        const rawDesc = result.data.description || '';
        let friendlyError = '텔레그램 전송에 실패했습니다.';

        if (/unauthorized/i.test(rawDesc) || result.status === 401) {
          friendlyError =
            '봇 토큰 인증에 실패했습니다. TELEGRAM_BOT_TOKEN 값을 확인해 주세요.';
        } else if (/chat not found|bot was kicked|forbidden/i.test(rawDesc)) {
          friendlyError =
            'Esdras 봇이 해당 텔레그램 방에 초대되어 있지 않거나 메시지 전송 권한이 없습니다.';
        } else if (/message thread not found/i.test(rawDesc)) {
          friendlyError =
            '지정된 텔레그램 소주제방(토픽)을 찾을 수 없습니다. 방 권한과 토픽 상태를 확인해 주세요.';
        } else if (rawDesc) {
          friendlyError = `텔레그램 응답 오류: ${rawDesc.replace(token, '[REDACTED]')}`;
        }

        res.status(502).json({
          ok: false,
          error: friendlyError,
        });
        return;
      }

      res.json({
        ok: true,
        destination: destination.label,
        messageId: result.data.result?.message_id ?? null,
      });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'TimeoutError';
      res.status(504).json({
        ok: false,
        error: isTimeout
          ? '텔레그램 서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
          : '텔레그램 서버에 연결하지 못했습니다. 네트워크 상태를 확인해 주세요.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
