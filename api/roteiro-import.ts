import { GoogleGenerativeAI } from '@google/generative-ai';
import { getClientIp, isRateLimited } from './_lib/rateLimit.js';
import { bearerToken, getGoogleKeys, verifyFirebaseIdToken } from './_lib/firebaseAuth.js';
import { decideAiAccess, firestoreRestGetter } from './_lib/aiAccess.js';
import { buildImportPrompt, MAX_IMPORT_CHARS } from './_lib/roteiroImportPrompt.js';

// /api/roteiro-import — organiza o texto de um roteiro (extraído do PDF no navegador) em seções e
// estruturas (item 6.26, Fase 5). Só VIP ou admin: a sessão da área Teste NÃO vale aqui (ela é
// para os casos do OSCE). O cliente valida e o aluno revisa o resultado antes de criar o roteiro.

const PROJECT_ID = 'monitor-virtual-fms';
const FIREBASE_WEB_API_KEY = 'AIzaSyA_1Yjc5ez_9movyA4sGPM8z-9BZ3oeiLU';
const getFirestoreDoc = firestoreRestGetter(PROJECT_ID, FIREBASE_WEB_API_KEY);
const MODEL = 'gemini-3.6-flash';

interface ImportRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body: { text?: unknown; fileName?: unknown };
}

interface ImportResponse {
  status: (code: number) => { json: (body: unknown) => void };
}

export default async function handler(req: ImportRequest, res: ImportResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

  if (isRateLimited(getClientIp(req.headers))) {
    return res.status(429).json({ error: 'Muitas requisições. Aguarde um minuto e tente novamente.' });
  }

  const access = await decideAiAccess(
    { idToken: bearerToken(req.headers.authorization), trialSessionId: null },
    {
      verifyToken: (token) => verifyFirebaseIdToken(token, { projectId: PROJECT_ID, getKeys: getGoogleKeys }),
      getDoc: getFirestoreDoc,
      now: Date.now(),
    }
  ).catch((error: unknown) => {
    console.error('Falha ao verificar acesso à IA:', error);
    return null;
  });
  if (!access) return res.status(503).json({ error: 'Não foi possível verificar seu acesso agora. Tente de novo em instantes.' });
  if (!access.ok) {
    return res.status(access.status).json({ error: 'Importar com IA é exclusivo para usuários VIP.', code: 'ai-access' });
  }

  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : 'roteiro';
  if (!text) return res.status(400).json({ error: 'Nenhum texto para organizar.' });
  if (text.length > MAX_IMPORT_CHARS) return res.status(413).json({ error: 'Texto grande demais. Divida o material em partes.' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'Chave de API não configurada no servidor Vercel.' });

  try {
    const model = new GoogleGenerativeAI(process.env.GEMINI_API_KEY).getGenerativeModel({
      model: MODEL,
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    });
    const result = await model.generateContent(buildImportPrompt(text, fileName));
    return res.status(200).json({ raw: result.response.text(), modelUsed: MODEL });
  } catch (error) {
    console.error('Erro ao organizar roteiro:', error);
    return res.status(502).json({ error: 'A IA não respondeu agora. Tente de novo em instantes.' });
  }
}
