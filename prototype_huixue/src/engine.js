/* 回血实验室 · 纯逻辑原型
 * 不调用网络，不依赖第三方库。浏览器和 Node 都可以运行。
 */
(function (root) {
  'use strict';

  const DEMO_HEALTH = {
    source: '演示穿戴数据',
    lastSync: '今天 07:10',
    sleepHours: 5.7,
    baselineSleepHours: 7.2,
    restingHr: 68,
    baselineRestingHr: 64,
    steps7d: 4300,
    baselineSteps: 7600,
    coverage: 0.84,
    missingWindow: '昨天 15:00-18:00'
  };

  const DEFAULT_CHECKIN = {
    feeling: 'tired',
    energy: 2,
    minutes: 10,
    social: 'alone'
  };

  const FEELINGS = [
    { id: 'tired', label: '疲惫', hint: '脑子转得慢' },
    { id: 'tense', label: '紧绷', hint: '停不下来' },
    { id: 'flat', label: '没劲', hint: '做什么都提不起兴趣' },
    { id: 'okay', label: '还不错', hint: '有余力做点别的' }
  ];

  const CORRECTIONS = [
    { id: 'exercise', label: '我刚运动完', detail: '心率高不是紧张' },
    { id: 'caffeine', label: '喝了咖啡或茶', detail: '可能影响了心率' },
    { id: 'excited', label: '我不是累，是兴奋', detail: '以我的感受为准' },
    { id: 'sensor', label: '手表数据不准', detail: '这次只看主观签到' }
  ];

  const ACTIVITIES = [
    {
      id: 'breath',
      name: '窗边慢呼吸',
      category: '安静',
      minutes: 3,
      energy: 1,
      social: 'either',
      place: '室内',
      tone: '让节奏慢下来',
      steps: ['离开当前座位', '看向窗外或远处', '跟着 4 秒吸气、6 秒呼气做 8 轮']
    },
    {
      id: 'window',
      name: '看远处 4 分钟',
      category: '感官',
      minutes: 4,
      energy: 1,
      social: 'either',
      place: '室内或走廊',
      tone: '把注意力从题目上移开',
      steps: ['找一个能看到远处的位置', '把手机放低', '只观察三样移动或发光的东西']
    },
    {
      id: 'music',
      name: '戴耳机听 6 分钟',
      category: '感官',
      minutes: 6,
      energy: 1,
      social: 'solo',
      place: '任何地方',
      tone: '用声音切换注意力',
      steps: ['选一首熟悉的歌或一段环境声', '不边听边刷消息', '结束后记下第一感觉']
    },
    {
      id: 'write',
      name: '写三句话',
      category: '创作',
      minutes: 6,
      energy: 1,
      social: 'solo',
      place: '室内',
      tone: '给脑中的杂音一个出口',
      steps: ['写下现在最占注意力的一件事', '写下身体最明显的一种感觉', '写下接下来十分钟只做什么']
    },
    {
      id: 'tidy',
      name: '整理一小块桌面',
      category: '专注',
      minutes: 5,
      energy: 1,
      social: 'either',
      place: '室内',
      tone: '用可见的小秩序降低负担',
      steps: ['只选一个视野范围', '把物品分成留下和移走两类', '结束后停下来，不再扩大范围']
    },
    {
      id: 'stretch',
      name: '肩颈拉伸 5 分钟',
      category: '身体',
      minutes: 5,
      energy: 2,
      social: 'either',
      place: '室内',
      tone: '松开久坐后的身体',
      steps: ['坐直，肩膀向后绕 6 次', '慢慢左右转头各 5 次', '站起活动脚踝和小腿']
    },
    {
      id: 'nightwalk',
      name: '校内慢走 8 分钟',
      category: '身体',
      minutes: 8,
      energy: 2,
      social: 'either',
      place: '校园',
      tone: '离开原来的空间',
      steps: ['选一条安全、熟悉、不需要赶路的路线', '不给自己设置步数目标', '结束后说出看到的一个具体画面']
    },
    {
      id: 'observe',
      name: '校园观察挑战',
      category: '探索',
      minutes: 8,
      energy: 1,
      social: 'either',
      place: '校园',
      tone: '用好奇心换掉反复想',
      steps: ['找一个安全的位置', '寻找三种不同纹理或颜色', '选一个拍下来，或只用语言记下']
    },
    {
      id: 'call',
      name: '给熟人走一段',
      category: '社交',
      minutes: 10,
      energy: 2,
      social: 'together',
      place: '校园或电话',
      tone: '用低压力交流恢复连接感',
      steps: ['找一个不需要寒暄很久的人', '一起走一段或打一个短电话', '约定这次不讨论成绩和进度']
    },
    {
      id: 'tea',
      name: '认真冲一杯热饮',
      category: '感官',
      minutes: 4,
      energy: 1,
      social: 'solo',
      place: '室内',
      tone: '把注意力放回手边',
      steps: ['暂时不播放视频或消息', '留意水温、气味和杯子的触感', '喝完第一口再决定下一步']
    }
  ];

  const SEED_HISTORY = [
    {
      id: 'seed-1',
      day: '12月9日',
      activityId: 'window',
      activityName: '看远处 4 分钟',
      category: '感官',
      calm: 'better',
      energy: 'same',
      burden: 1,
      repeat: 'yes',
      interest: 'curious',
      note: '眼睛舒服了一点'
    },
    {
      id: 'seed-2',
      day: '12月10日',
      activityId: 'music',
      activityName: '戴耳机听 6 分钟',
      category: '感官',
      calm: 'better',
      energy: 'better',
      burden: 1,
      repeat: 'yes',
      interest: 'invested',
      note: ''
    },
    {
      id: 'seed-3',
      day: '12月11日',
      activityId: 'call',
      activityName: '给熟人走一段',
      category: '社交',
      calm: 'same',
      energy: 'worse',
      burden: 4,
      repeat: 'no',
      interest: 'restore',
      note: '当时不太想说话'
    },
    {
      id: 'seed-4',
      day: '12月12日',
      activityId: 'write',
      activityName: '写三句话',
      category: '创作',
      calm: 'better',
      energy: 'same',
      burden: 2,
      repeat: 'maybe',
      interest: 'curious',
      note: '比想象中容易开始'
    }
  ];

  const CATEGORY_LABELS = {
    安静: '安静恢复',
    感官: '感官切换',
    创作: '动手表达',
    专注: '整理专注',
    身体: '轻量活动',
    探索: '好奇探索',
    社交: '轻社交'
  };

  const CALM_VALUE = { better: 1, same: 0.25, worse: -1 };
  const ENERGY_VALUE = { better: 0.8, same: 0, worse: -0.8 };
  const REPEAT_VALUE = { yes: 1, maybe: 0.35, no: -1 };
  const INTEREST_VALUE = { restore: 0, curious: 0.55, invested: 0.85 };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function round(value, digits) {
    const factor = Math.pow(10, digits || 0);
    return Math.round(value * factor) / factor;
  }

  function mean(values) {
    if (!values.length) return 0;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function durationText(hours) {
    const wholeHours = Math.floor(hours);
    const minutes = Math.round((hours - wholeHours) * 60);
    return wholeHours + ' 小时 ' + minutes + ' 分';
  }

  function evaluateState(checkIn, health, correction) {
    const source = correction === 'sensor'
      ? '仅使用主观签到'
      : '穿戴线索 + 主观签到';

    let title = '现在先回一点血';
    let summary = '你的精力和近几天的节奏都指向同一件事：现在不适合硬撑。';

    if (checkIn.feeling === 'custom' && checkIn.customFeeling) {
      title = '先按你的感受来';
      summary = '你写的是“' + checkIn.customFeeling + '”。这次不把它硬归到某个标签里，先选一个小到可以随时停止的尝试。';
    } else if (checkIn.feeling === 'tense') {
      title = '先把节奏放慢';
      summary = '你报告“紧绷”，今天更适合短、安静、能随时结束的活动。';
    } else if (checkIn.feeling === 'flat') {
      title = '先找一个低门槛的开始';
      summary = '你报告“没劲”，建议不从高强度或长时间活动开始。';
    } else if (checkIn.feeling === 'okay') {
      title = '今天还有一点余力';
      summary = '你状态尚可，可以尝试稍微主动一点的恢复实验。';
    }

    if (correction === 'excited') {
      title = '先按你的感受来';
      summary = '你确认自己不是疲惫，因此系统不会把手表线索解释成疲劳。';
    } else if (correction === 'exercise') {
      summary = '你刚运动完，心率线索可能受运动影响；这次以主观状态为主。';
    } else if (correction === 'caffeine') {
      summary = '咖啡因可能影响心率，系统会降低该证据的权重。';
    } else if (correction === 'sensor') {
      summary = '你选择不采用这次手表数据，接下来只根据你的感受推荐。';
    }

    const sleepGap = round(health.baselineSleepHours - health.sleepHours, 1);
    const hrGap = Math.round(health.restingHr - health.baselineRestingHr);
    const stepRatio = Math.round((health.steps7d / health.baselineSteps) * 100);
    const evidence = correction === 'sensor'
      ? [
          {
            label: '主观状态',
            value:
              checkIn.feeling === 'custom' && checkIn.customFeeling
                ? checkIn.customFeeling
                : FEELINGS.find((item) => item.id === checkIn.feeling)?.label || '已记录'
          },
          { label: '可用时间', value: checkIn.minutes + ' 分钟' },
          { label: '社交意愿', value: checkIn.social === 'alone' ? '想独处' : checkIn.social === 'together' ? '想找人' : '都行' }
        ]
      : [
          { label: '睡眠', value: durationText(health.sleepHours), note: '比近期基线少 ' + sleepGap + ' 小时' },
          { label: '静息心率', value: health.restingHr + ' 次/分', note: '比个人基线高 ' + hrGap + ' 次' },
          { label: '近 7 天日均步数', value: health.steps7d + ' 步', note: '约为平时的 ' + stepRatio + '%' }
        ];

    return {
      title: title,
      summary: summary,
      source: source,
      confidence: health.coverage < 0.9 ? '中等' : '较高',
      coverage: health.coverage,
      evidence: evidence,
      correction: correction || null,
      dataNote: correction === 'sensor'
        ? '未使用穿戴数据'
        : '数据覆盖 ' + Math.round(health.coverage * 100) + '%；' + health.missingWindow + ' 未佩戴。'
    };
  }

  function emptyProfile() {
    return {
      activities: {},
      categories: {},
      total: 0
    };
  }

  function feedbackScore(record) {
    const calm = CALM_VALUE[record.calm] ?? 0;
    const energy = ENERGY_VALUE[record.energy] ?? 0;
    const repeat = REPEAT_VALUE[record.repeat] ?? 0;
    const interest = INTEREST_VALUE[record.interest] ?? 0;
    const burden = clamp(Number(record.burden) || 1, 1, 5);
    return clamp(
      0.45 + calm * 0.18 + energy * 0.1 + repeat * 0.1 + interest * 0.12 - (burden - 1) * 0.05,
      0,
      1
    );
  }

  function rebuildProfile(history) {
    const profile = emptyProfile();
    history.forEach((record) => {
      if (!record.activityId) return;
      const score = feedbackScore(record);
      const activity = profile.activities[record.activityId] || { score: 0, count: 0 };
      activity.score += score;
      activity.count += 1;
      profile.activities[record.activityId] = activity;

      const category = profile.categories[record.category] || { score: 0, count: 0 };
      category.score += score;
      category.count += 1;
      profile.categories[record.category] = category;
      profile.total += 1;
    });
    return profile;
  }

  function activityScore(activity, checkIn, state, profile) {
    const activityHistory = profile.activities[activity.id];
    const categoryHistory = profile.categories[activity.category];
    const personal = activityHistory
      ? activityHistory.score / activityHistory.count
      : categoryHistory
        ? 0.35 + (categoryHistory.score / categoryHistory.count) * 0.25
        : 0.42;

    let fit = personal * 0.5;

    if (checkIn.energy <= 2) {
      fit += activity.energy === 1 ? 0.2 : activity.energy === 2 ? 0.06 : -0.15;
    } else {
      fit += activity.energy === 1 ? 0.08 : 0.12;
    }

    if (checkIn.feeling === 'tense') {
      fit += ['安静', '感官', '专注'].includes(activity.category) ? 0.15 : 0;
    } else if (checkIn.feeling === 'flat') {
      fit += ['创作', '探索', '身体'].includes(activity.category) ? 0.12 : 0;
    } else if (checkIn.feeling === 'okay') {
      fit += ['身体', '探索', '社交'].includes(activity.category) ? 0.1 : 0;
    } else {
      fit += ['安静', '感官'].includes(activity.category) ? 0.12 : 0;
    }

    if (checkIn.minutes <= 5) {
      fit += activity.minutes <= 5 ? 0.12 : -0.1;
    } else if (checkIn.minutes <= 10) {
      fit += activity.minutes <= 10 ? 0.08 : -0.08;
    }

    if (checkIn.social === 'alone') {
      fit += activity.social === 'together' ? -0.4 : 0.08;
    } else if (checkIn.social === 'together') {
      fit += activity.social === 'together' ? 0.15 : activity.social === 'solo' ? -0.08 : 0.04;
    } else {
      fit += 0.03;
    }

    if (!activityHistory && !categoryHistory) fit += 0.1;
    if (activityHistory && activityHistory.score / activityHistory.count < 0.35) fit -= 0.35;
    if (state.correction && state.correction !== 'sensor') fit += 0.02;

    return clamp(fit, 0, 1);
  }

  function eligibleActivities(checkIn) {
    return ACTIVITIES.filter((activity) => {
      if (activity.minutes > checkIn.minutes) return false;
      if (checkIn.social === 'alone' && activity.social === 'together') return false;
      if (checkIn.energy <= 2 && activity.energy > 2) return false;
      return true;
    });
  }

  function buildReason(activity, checkIn, profile, role) {
    const history = profile.activities[activity.id];
    const parts = [];

    if (role === '新尝试') {
      parts.push('你还没试过这一类，但它只需 ' + activity.minutes + ' 分钟，成本很低');
    } else if (history) {
      parts.push('你之前做过 ' + history.count + ' 次，反馈相对稳定');
    } else {
      parts.push('它与你有过正向反馈的' + CATEGORY_LABELS[activity.category] + '相近');
    }

    if (checkIn.energy <= 2) parts.push('现在只需很少体力');
    if (checkIn.feeling === 'tense' && ['安静', '感官', '专注'].includes(activity.category)) {
      parts.push('节奏短，随时可以停');
    }
    if (checkIn.social === 'alone' && activity.social !== 'together') {
      parts.push('不需要约人');
    }
    return parts.join('；') + '。';
  }

  function recommend(checkIn, state, history, excludeIds) {
    const profile = rebuildProfile(history);
    const excluded = new Set(Array.isArray(excludeIds) ? excludeIds : []);
    const latestByActivity = {};
    history.forEach((record) => {
      if (record.activityId) latestByActivity[record.activityId] = record;
    });
    const coolingDown = new Set(
      Object.keys(latestByActivity).filter((activityId) => {
        const latest = latestByActivity[activityId];
        return (
          latest.calm === 'worse' ||
          latest.energy === 'worse' ||
          Number(latest.burden) >= 4 ||
          latest.repeat === 'no'
        );
      })
    );

    const generallyEligible = eligibleActivities(checkIn)
      .filter((activity) => !excluded.has(activity.id));
    const safeEligible = generallyEligible.filter((activity) => !coolingDown.has(activity.id));
    const eligiblePool = safeEligible.length >= 3 ? safeEligible : generallyEligible;
    const eligible = eligiblePool
      .map((activity) => ({
        activity,
        score: activityScore(activity, checkIn, state, profile)
      }))
      .sort((a, b) => b.score - a.score);

    const known = eligible.filter((item) => profile.activities[item.activity.id]);
    const unknown = eligible.filter((item) => !profile.activities[item.activity.id]);
    const picked = [];
    const usedCategories = new Set();

    const take = (item, role) => {
      if (!item || picked.some((p) => p.activity.id === item.activity.id)) return;
      picked.push({
        activity: item.activity,
        role: role,
        score: item.score,
        reason: buildReason(item.activity, checkIn, profile, role)
      });
      usedCategories.add(item.activity.category);
    };

    const firstKnown = known[0];
    take(firstKnown, '熟悉选项');

    const secondKnown = known.find(
      (item) =>
        item.activity.id !== firstKnown?.activity.id &&
        !usedCategories.has(item.activity.category)
    ) || known[1];
    take(secondKnown, '相邻尝试');

    const firstUnknown = unknown.find((item) => !usedCategories.has(item.activity.category)) || unknown[0];
    take(firstUnknown, '新尝试');

    eligible.forEach((item) => {
      if (picked.length < 3) take(item, item.activity.energy === 1 ? '低负担尝试' : '备选实验');
    });

    return picked.slice(0, 3);
  }

  function baselineRecommend(checkIn) {
    const fixedOrder = ['breath', 'window', 'tidy', 'stretch', 'nightwalk'];
    const excluded = new Set();
    return fixedOrder
      .map((id) => ACTIVITIES.find((activity) => activity.id === id))
      .filter(Boolean)
      .filter((activity) => {
        if (excluded.has(activity.id)) return false;
        if (activity.minutes > checkIn.minutes) return false;
        if (checkIn.social === 'alone' && activity.social === 'together') return false;
        if (checkIn.energy <= 2 && activity.energy > 2) return false;
        return true;
      })
      .slice(0, 3)
      .map((activity) => ({
        activity,
        role: '固定推荐',
        score: 0.4,
        reason: '这是固定顺序中的低负担活动，不使用你的个人反馈。'
      }));
  }

  function applyFeedback(history, activityId, feedback) {
    const activity = ACTIVITIES.find((item) => item.id === activityId);
    if (!activity) throw new Error('Unknown activity: ' + activityId);

    const record = {
      id: 'feedback-' + Date.now(),
      day: '今天',
      activityId: activity.id,
      activityName: activity.name,
      category: activity.category,
      calm: feedback.calm,
      energy: feedback.energy,
      burden: Number(feedback.burden),
      repeat: feedback.repeat,
      interest: feedback.interest || 'restore',
      note: feedback.note || ''
    };
    history.push(record);
    return record;
  }

  function summarizeProfile(history) {
    const profile = rebuildProfile(history);
    const rows = Object.keys(profile.activities)
      .map((id) => {
        const activity = ACTIVITIES.find((item) => item.id === id);
        const value = profile.activities[id];
        return {
          id,
          name: activity ? activity.name : id,
          category: activity ? activity.category : '',
          score: value.count ? value.score / value.count : 0,
          count: value.count
        };
      })
      .sort((a, b) => b.score - a.score);

    const categories = Object.keys(profile.categories)
      .map((category) => {
        const value = profile.categories[category];
        return {
          category,
          label: CATEGORY_LABELS[category] || category,
          score: value.count ? value.score / value.count : 0,
          count: value.count
        };
      })
      .sort((a, b) => b.score - a.score);

    return {
      rows,
      categories,
      topCategory: categories[0] || null,
      exploration: explorationFromHistory(history),
      total: profile.total
    };
  }

  function resultMessage(record, history) {
    const after = rebuildProfile(history);
    const activity = after.activities[record.activityId];
    const average = activity && activity.count ? activity.score / activity.count : 0;
    const helps = record.calm === 'better' && Number(record.burden) <= 3;
    const negative =
      record.calm === 'worse' ||
      record.energy === 'worse' ||
      record.burden >= 4 ||
      record.repeat === 'no';

    if (negative) {
      return {
        title: '这次反馈会降低它的优先级',
        body: '下一次在相似状态下，系统会减少推荐“' + record.activityName + '”，并优先尝试负担更低的方式。',
        exploration: null
      };
    }
    if (record.interest && record.interest !== 'restore') {
      const curiousTimes = history.filter(
        (item) =>
          item.activityId === record.activityId &&
          item.calm === 'better' &&
          item.interest &&
          item.interest !== 'restore'
      ).length;
      return {
        title: curiousTimes >= 2 ? '一条续航线索正在形成' : '出现了一点兴趣火花',
        body: '这次不只让你舒服一点，你还表示了继续探索的意愿。下一次不会只重复原任务，而会给出一个相邻的小变化。',
        exploration: {
          title: curiousTimes >= 2 ? '值得继续观察' : '先保留这个好奇',
          body: nextStepFor(record.category),
          activityName: record.activityName,
          count: curiousTimes
        }
      };
    }
    if (helps) {
      return {
        title: average >= 0.65 ? '它正在形成你的舒适选项' : '这次体验已经记下',
        body: '下一次遇到相似状态时，“' + record.activityName + '”会获得更高优先级，但你仍然可以看到其他新尝试。',
        exploration: null
      };
    }
    return {
      title: '系统会继续观察',
      body: '这次没有明显的更放松或更累。下一次会再结合当时的时间和社交意愿判断。',
      exploration: null
    };
  }

  function nextStepFor(category) {
    return {
      安静: '下一次可以保持时长不变，把环境从室内换到窗边或短走廊。',
      感官: '下一次只改变一个变量：把音乐换成环境声，或把远眺换成观察一段自然纹理。',
      创作: '下一次增加一点表达：把三句话扩展成一段 100 字文字，或换成拍照记录。',
      专注: '下一次保留 5 分钟，但自己选择要整理的一小块空间。',
      身体: '下一次保持轻度负荷，只把路线或拉伸部位换一个。',
      探索: '下一次把观察范围从室内扩展到校园，并记录一个新发现。',
      社交: '下一次先约定一个很小的交流目标，例如只聊十分钟。'
    }[category] || '下一次只改变一个条件，看看兴趣来自活动本身还是当前情境。';
  }

  function explorationFromHistory(history) {
    const grouped = new Map();
    history.forEach((record) => {
      if (!record.activityId || record.calm !== 'better') return;
      if (!record.interest || record.interest === 'restore') return;
      if (Number(record.burden) >= 4 || record.repeat === 'no') return;
      const existing = grouped.get(record.activityId) || {
        activityId: record.activityId,
        activityName: record.activityName,
        category: record.category,
        count: 0,
        invested: 0,
        lastInterest: 'curious'
      };
      existing.count += 1;
      if (record.interest === 'invested') existing.invested += 1;
      existing.lastInterest = record.interest;
      grouped.set(record.activityId, existing);
    });
    return Array.from(grouped.values())
      .map((item) => Object.assign({}, item, {
        label: item.count >= 2 ? '值得继续观察' : '保留好奇',
        nextStep: nextStepFor(item.category)
      }))
      .sort((a, b) => b.count - a.count || b.invested - a.invested);
  }

  function exportState(history, settings) {
    return {
      app: '回血实验室原型',
      exportedAt: new Date().toISOString(),
      dataKind: 'local-demo',
      history,
      settings
    };
  }

  const api = {
    DEMO_HEALTH,
    DEFAULT_CHECKIN,
    FEELINGS,
    CORRECTIONS,
    ACTIVITIES,
    SEED_HISTORY,
    CATEGORY_LABELS,
    durationText,
    evaluateState,
    rebuildProfile,
    recommend,
    baselineRecommend,
    applyFeedback,
    summarizeProfile,
    resultMessage,
    explorationFromHistory,
    nextStepFor,
    exportState,
    clamp,
    round
  };

  root.HuixueEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

