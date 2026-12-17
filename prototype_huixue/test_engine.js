'use strict';

const assert = require('node:assert/strict');
const engine = require('./src/engine.js');

const history = engine.SEED_HISTORY.slice();
const state = engine.evaluateState(engine.DEFAULT_CHECKIN, engine.DEMO_HEALTH, null);
const recommendations = engine.recommend(engine.DEFAULT_CHECKIN, state, history);

assert.equal(recommendations.length, 3, '应返回三个选项');
assert.equal(new Set(recommendations.map((item) => item.activity.id)).size, 3, '选项不应重复');
assert.ok(
  recommendations.every((item) => item.activity.minutes <= engine.DEFAULT_CHECKIN.minutes),
  '不应超过用户可用时间'
);
assert.ok(
  recommendations.every((item) => item.activity.social !== 'together'),
  '想独处时不应出现强制社交活动'
);
assert.ok(
  recommendations.some((item) => item.role === '新尝试'),
  '应包含一次新尝试'
);

const tenseState = engine.evaluateState(
  { feeling: 'tense', energy: 2, minutes: 5, social: 'alone' },
  engine.DEMO_HEALTH,
  null
);
const tenseRecommendations = engine.recommend(
  { feeling: 'tense', energy: 2, minutes: 5, social: 'alone' },
  tenseState,
  history
);
assert.ok(tenseRecommendations.every((item) => item.activity.minutes <= 5));
assert.ok(tenseRecommendations.every((item) => item.activity.energy === 1));

const correctedState = engine.evaluateState(
  engine.DEFAULT_CHECKIN,
  engine.DEMO_HEALTH,
  'sensor'
);
assert.equal(correctedState.source, '仅使用主观签到');
assert.equal(correctedState.dataNote, '未使用穿戴数据');

const nextHistory = history.slice();
const feedback = engine.applyFeedback(nextHistory, 'write', {
  calm: 'worse',
  energy: 'worse',
  burden: 5,
  repeat: 'no',
  note: '写不出来，反而更烦'
});
assert.equal(feedback.activityName, '写三句话');
assert.equal(nextHistory.length, history.length + 1);

const nextRecommendations = engine.recommend(engine.DEFAULT_CHECKIN, state, nextHistory);
assert.ok(
  !nextRecommendations.some((item) => item.activity.id === 'write'),
  '明确负反馈后，不应立即再次推荐同一活动'
);

const profile = engine.summarizeProfile(nextHistory);
assert.ok(profile.total >= 5);
assert.ok(profile.categories.length >= 3);

const exported = engine.exportState(nextHistory, { suggestions: true });
assert.equal(exported.dataKind, 'local-demo');
assert.equal(exported.history.length, nextHistory.length);

const curiousHistory = history.slice();
const curiousRecord = engine.applyFeedback(curiousHistory, 'write', {
  calm: 'better',
  energy: 'same',
  burden: 2,
  repeat: 'yes',
  interest: 'curious',
  note: '还想继续写'
});
const curiousResult = engine.resultMessage(curiousRecord, curiousHistory);
assert.ok(curiousResult.exploration, '出现好奇反馈后应生成续航探索线索');
assert.ok(engine.summarizeProfile(curiousHistory).exploration.length >= 1);

console.log('Engine tests passed');
recommendations.forEach((item) => {
  console.log(item.role + ': ' + item.activity.name + ' — ' + item.reason);
});

