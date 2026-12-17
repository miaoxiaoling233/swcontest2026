'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

const port = 4189;
const base = 'http://127.0.0.1:' + port;
const child = spawn(process.execPath, ['server.mjs'], {
  cwd: __dirname,
  env: Object.assign({}, process.env, {
    PORT: String(port),
    AI_PROVIDER: 'mock'
  }),
  stdio: ['ignore', 'pipe', 'pipe']
});

let output = '';
child.stdout.on('data', (chunk) => { output += chunk.toString(); });
child.stderr.on('data', (chunk) => { output += chunk.toString(); });

async function waitForServer() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      const response = await fetch(base + '/api/ai/health');
      if (response.ok) return response.json();
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Server did not start:\n' + output);
}

(async () => {
  const health = await waitForServer();
  assert.equal(health.ready, true);
  assert.equal(health.mode, 'mock');

  const candidates = [
    { id: 'breath', name: '窗边慢呼吸', category: '安静', minutes: 3, energy: 1, social: 'either', place: '室内', tone: '慢下来' },
    { id: 'music', name: '戴耳机听 6 分钟', category: '感官', minutes: 6, energy: 1, social: 'solo', place: '任何地方', tone: '切换注意力' },
    { id: 'write', name: '写三句话', category: '创作', minutes: 6, energy: 1, social: 'solo', place: '室内', tone: '整理大脑' }
  ];
  const response = await fetch(base + '/api/ai/coach', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      checkIn: { feeling: 'tired', energy: 2, minutes: 10, social: 'alone' },
      note: '考试周很累，但不想完全停下来。',
      correction: null,
      candidates
    })
  });
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.plan.recommendations.length, 3);
  assert.ok(data.plan.recommendations.every((item) => candidates.some((candidate) => candidate.id === item.activityId)));
  assert.equal(new Set(data.plan.recommendations.map((item) => item.activityId)).size, 3);
  assert.ok(Array.isArray(data.plan.heardSignals) && data.plan.heardSignals.length >= 2);
  assert.ok(Array.isArray(data.plan.uncertainties) && data.plan.uncertainties.length >= 1);

  const invalid = await fetch(base + '/api/ai/coach', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ checkIn: {}, candidates: [] })
  });
  assert.equal(invalid.status, 400);

  const context = {
    checkIn: { feeling: 'tired', energy: 2, minutes: 10, social: 'alone' },
    healthSummary: null,
    recentExperienceSummary: [],
    memory: [{ type: 'prefer-category', value: '感官', text: '安静活动更容易恢复' }],
    candidates
  };
  const firstChat = await fetch(base + '/api/ai/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(Object.assign({}, context, {
      messages: [{ role: 'user', content: '我很累，但还有两章没看完，脑子一直转。' }]
    }))
  });
  assert.equal(firstChat.status, 200);
  const firstData = await firstChat.json();
  assert.equal(firstData.message.shouldRecommend, false);
  assert.equal(firstData.message.recommendations.length, 0);
  assert.ok(firstData.message.followUpQuestion.length > 0);

  const secondChat = await fetch(base + '/api/ai/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(Object.assign({}, context, {
      messages: [
        { role: 'user', content: '我很累，但还有两章没看完，脑子一直转。' },
        { role: 'assistant', content: firstData.message.reply },
        { role: 'user', content: '我不想说话，但也不想完全停下来。' }
      ]
    }))
  });
  assert.equal(secondChat.status, 200);
  const secondData = await secondChat.json();
  assert.equal(secondData.message.shouldRecommend, true);
  assert.equal(secondData.message.recommendations.length, 3);
  assert.equal(
    new Set(secondData.message.recommendations.map((item) => item.activityId)).size,
    3
  );

  console.log('AI server tests passed');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  child.kill();
});

