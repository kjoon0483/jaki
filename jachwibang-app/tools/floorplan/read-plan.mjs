// 도면 사진 → 방 치수 읽기 시험 (프로토타입, Gemini API).
//   npm run floorplan:test                       samples/ 의 그림 전부 + 정답(expected.json)과 비교
//   npm run floorplan:test -- 내도면.jpg ...      아무 도면 사진
// 필요: GEMINI_API_KEY 환경변수 (앱 코드에는 절대 넣지 말 것. 나중에 서버 함수에서만 사용)
// 모델 바꾸기: GEMINI_MODEL 환경변수 (기본 gemini-3.5-flash. 쓸 수 있는 모델은 키마다 다름)
// 생각 정도: GEMINI_THINKING 환경변수 (기본 low = 빠름. 정확도가 떨어지면 medium / high)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ApiError, GoogleGenAI } from '@google/genai';

const here = path.dirname(fileURLToPath(import.meta.url));
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const THINKING = process.env.GEMINI_THINKING || 'low';

const WALL = { type: 'string', enum: ['top', 'bottom', 'left', 'right', 'unknown'] };
const CM = { anyOf: [{ type: 'integer' }, { type: 'null' }] };
const SCHEMA = {
  type: 'object',
  properties: {
    has_dimensions: { type: 'boolean', description: '도면에 치수 숫자가 적혀 있는지' },
    width_cm: { ...CM, description: '방 전체 가로(왼쪽 벽~오른쪽 벽) cm. 욕실 포함 바깥 치수. 알 수 없으면 null' },
    depth_cm: { ...CM, description: '방 전체 세로(위쪽 벽~아래쪽 벽) cm. 알 수 없으면 null' },
    ratio_w_over_d: { type: 'number', description: '그림에서 보이는 가로÷세로 비율 (치수가 없을 때 쓰려고)' },
    cut: {
      type: 'object',
      description: '직사각형에서 모서리 하나가 빠진 ㄱ자 방이면 빠진 부분. 직사각형이면 corner=none',
      properties: { corner: { type: 'string', enum: ['none', 'nw', 'ne', 'sw', 'se'] }, width_cm: CM, depth_cm: CM },
      required: ['corner', 'width_cm', 'depth_cm'],
      additionalProperties: false,
    },
    door_wall: { ...WALL, description: '현관문이 있는 벽 (그림 기준 위/아래/왼쪽/오른쪽)' },
    windows: {
      type: 'array',
      items: { type: 'object', properties: { wall: WALL, width_cm: CM }, required: ['wall', 'width_cm'], additionalProperties: false },
    },
    confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
    notes: { type: 'string', description: '사용자에게 보여줄 짧은 한국어 메모 (확실하지 않은 부분 등)' },
  },
  required: ['has_dimensions', 'width_cm', 'depth_cm', 'ratio_w_over_d', 'cut', 'door_wall', 'windows', 'confidence', 'notes'],
  additionalProperties: false,
};

const PROMPT = `원룸 도면 그림입니다. 3D 방 시뮬레이터에 넣을 치수를 읽어 주세요.
- 그림의 위쪽을 top, 아래쪽을 bottom으로 봅니다. 가로=왼쪽~오른쪽, 세로=위~아래.
- 모서리 이름: nw=왼쪽 위, ne=오른쪽 위, sw=왼쪽 아래, se=오른쪽 아래.
- 한국 도면 치수는 보통 mm입니다 (3,600 = 360cm). 단위를 cm로 바꿔 주세요.
- 방 전체(욕실·주방 포함)의 바깥 치수를 주세요. 안쪽 칸막이는 무시합니다.
- 숫자가 안 보이면 추측하지 말고 width_cm/depth_cm를 null로, 비율만 채워 주세요.
- 읽은 숫자가 서로 안 맞거나 흐리면 confidence를 낮추고 notes에 적어 주세요.`;

let ai;
async function readPlan(file) {
  ai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const ext = path.extname(file).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  const data = fs.readFileSync(file).toString('base64');
  const res = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: 'user', parts: [{ inlineData: { mimeType, data } }, { text: PROMPT }] }],
    config: { responseMimeType: 'application/json', responseJsonSchema: SCHEMA, thinkingConfig: { thinkingLevel: THINKING } },
  });
  const text = res.text;
  if (!text) throw new Error(`빈 답 (finishReason: ${res.candidates?.[0]?.finishReason ?? '?'})`);
  const u = res.usageMetadata ?? {};
  return {
    plan: JSON.parse(text),
    usage: { input: u.promptTokenCount ?? 0, output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) },
  };
}

/** AI 결과 → 시뮬레이터 입력값. 시뮬레이터 범위(가로 200~900, 세로 250~1200cm)로 자르고, 빠진 모서리는 m 단위. */
export function toSimRoom(plan) {
  if (plan.width_cm == null || plan.depth_cm == null) return null;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v / 5) * 5));
  const cuts = { nw: [0, 0], ne: [0, 0], sw: [0, 0], se: [0, 0] };
  if (plan.cut.corner !== 'none' && plan.cut.width_cm && plan.cut.depth_cm) cuts[plan.cut.corner] = [plan.cut.width_cm / 100, plan.cut.depth_cm / 100];
  return { roomW: clamp(plan.width_cm, 200, 900), roomD: clamp(plan.depth_cm, 250, 1200), cuts };
}

function grade(plan, want) {
  if (!want) return '';
  const ok = (a, b) => (b == null ? a == null : a != null && Math.abs(a - b) <= 5);
  const cutOk = want.cut
    ? plan.cut.corner === want.cut.corner && ok(plan.cut.width_cm, want.cut.width_cm) && ok(plan.cut.depth_cm, want.cut.depth_cm)
    : plan.cut.corner === 'none';
  const checks = { 가로: ok(plan.width_cm, want.width_cm), 세로: ok(plan.depth_cm, want.depth_cm), 모서리: cutOk, 현관: plan.door_wall === want.door_wall };
  return Object.entries(checks).map(([k, v]) => `${k} ${v ? 'O' : 'X'}`).join(' · ');
}

async function main() {
  if (!process.env.GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY가 없어요. 예) PowerShell: $env:GEMINI_API_KEY="..."; npm run floorplan:test');
    process.exit(1);
  }
  const sampleDir = path.join(here, 'samples');
  const files = process.argv.slice(2).length
    ? process.argv.slice(2)
    : fs.readdirSync(sampleDir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).map((f) => path.join(sampleDir, f));
  const expectedFile = path.join(sampleDir, 'expected.json');
  const expected = fs.existsSync(expectedFile) ? JSON.parse(fs.readFileSync(expectedFile, 'utf8')) : {};

  let inTok = 0, outTok = 0;
  for (const file of files) {
    const name = path.basename(file, path.extname(file));
    try {
      const t0 = Date.now();
      const { plan, usage } = await readPlan(file);
      inTok += usage.input; outTok += usage.output;
      const cut = plan.cut.corner !== 'none' ? ` ${plan.cut.width_cm}×${plan.cut.depth_cm}` : '';
      console.log(`\n■ ${name}  (${((Date.now() - t0) / 1000).toFixed(1)}초)`);
      console.log(`  가로 ${plan.width_cm ?? '?'}cm × 세로 ${plan.depth_cm ?? '?'}cm · 모서리 ${plan.cut.corner}${cut} · 현관 ${plan.door_wall} · 창문 ${plan.windows.map((w) => w.wall).join(',') || '-'} · 확신 ${plan.confidence}`);
      console.log(`  메모: ${plan.notes}`);
      console.log(`  시뮬레이터 입력: ${JSON.stringify(toSimRoom(plan))}`);
      const g = grade(plan, expected[name]);
      if (g) console.log(`  채점: ${g}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) console.log(`\n■ ${name}  무료 한도 초과(429). 잠시 후 다시 하거나 GEMINI_MODEL을 바꿔 보세요.`);
      else if (e instanceof ApiError && e.status === 404) console.log(`\n■ ${name}  모델(${MODEL})을 못 찾음. GEMINI_MODEL로 다른 모델을 지정해 보세요.`);
      else if (e instanceof ApiError && (e.status === 400 || e.status === 401 || e.status === 403) && /api key/i.test(e.message)) {
        console.error('API 키가 틀렸어요. GEMINI_API_KEY를 확인해 주세요.');
        process.exitCode = 1;
        return;
      } else console.log(`\n■ ${name}  실패: ${e instanceof ApiError ? `${e.status} ${e.message}` : e.message}`);
    }
  }
  console.log(`\n모델 ${MODEL} · 토큰: 입력 ${inTok}, 출력 ${outTok} (무료 등급이면 비용 없음, 횟수 제한만 있음)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
