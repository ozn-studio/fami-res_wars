/**
 * ファミレスウォーズ - コアシミュレーション & ローグライク強化エンジン
 */
(function (global) {
  const CANVAS_W = 1200;
  const CANVAS_H = 700;
  const CUSTOMER_SPAWN_RATE = 0.64; // 来客ペース倍率（0.8 × 0.8 = 0.64倍）
  const ENDLESS_DAY_SECONDS = 180; // エンドレスモード：24時間 = 実時間3分
  const MAX_TOTAL_PLATES = 50; // 皿の最大所持枚数（50枚まで追加可能）

  function getPartTimerSlackCooldown(lv) {
    if (lv >= 4) return Infinity; // Lv.4（最大）は絶対にサボらない！
    if (lv === 1) return 15 + Math.random() * 10; // Lv.1：最初と同じサボり頻度
    if (lv === 2) return (16 + Math.random() * 10) / 0.3; // Lv.2：30%頻度（今の確率）
    return (26 + Math.random() * 12) / 0.3; // Lv.3：さらに低確率
  }

  function getXpToNext(rank) {
    if (rank <= 1) return 26;
    if (rank === 2) return 40;
    if (rank === 3) return 58;
    if (rank === 4) return 80;
    return Math.round(80 + (rank - 4) * 24);
  }

  // 最大12テーブル配置（4列 × 3行：初期8卓＋拡張4卓）
  const TABLE_POSITIONS = [
    { x: 135, y: 258 },
    { x: 345, y: 258 },
    { x: 555, y: 258 },
    { x: 765, y: 258 },
    { x: 135, y: 404 },
    { x: 345, y: 404 },
    { x: 555, y: 404 },
    { x: 765, y: 404 },
    { x: 135, y: 550 },
    { x: 345, y: 550 },
    { x: 555, y: 550 },
    { x: 765, y: 550 },
  ];

  function getDailyQuota(day) {
    if (day <= 1) return 16000;
    if (day === 2) return 34000;
    if (day === 3) return 58000;
    return 58000 + (day - 3) * 28000;
  }

  const POINTS = {
    entrance: { x: 1088, y: 658 },
    exit: { x: 1120, y: 695 },
    passCounter: { x: 350, y: 186 },
    sinkDrop: { x: 645, y: 184 },
    sinkWash: { x: 640, y: 112 },
    registerStaff: { x: 924, y: 122 },
    registerHead: { x: 995, y: 248 },
    pcDesk: { x: 1110, y: 162 },
    teaPost: { x: 905, y: 215 },
    guardPost: { x: 1065, y: 486 },
  };

  const SHIRT_COLORS = ["#4ea8de", "#52b788", "#f4a261", "#9b5de5", "#e76f51", "#48bfe3", "#f77f00", "#72efdd"];
  const HAIR_COLORS = ["#2b1d17", "#4a2c20", "#1f1f24", "#6b3e26", "#3a251d", "#8d5524"];
  const GUARD_SHOUTS_ULT = ["オラァッ!!", "退店だ!!", "出禁!!", "ぶっ飛べ!!"];
  const GUARD_SHOUTS_STD = ["お客様、困ります!", "ご遠慮ください!", "退店願います!"];

  // ===== アップグレード定義 =====
  const UPGRADE_POOL = [
    // キッチン系統 Lv.1 → Lv.4
    {
      id: "kitchen_lv",
      role: "kitchen",
      kind: "tier",
      icon: "🍳",
      category: "キッチン系統",
      bottleneckKey: "kitchen",
      canOffer: (s) => s.upgrades.kitchenLv < 4,
      getDisplay: (s) => {
        const next = s.upgrades.kitchenLv + 1;
        if (next === 2) {
          return {
            title: "調理スピード強化",
            lvText: "キッチン Lv.1 → Lv.2",
            desc: "包丁さばきと火加減が向上！調理時間を約30%短縮します。",
            ultimate: false,
          };
        }
        if (next === 3) {
          return {
            title: "熟練シェフの早業",
            lvText: "キッチン Lv.2 → Lv.3",
            desc: "注文のさばきが劇的に高速化！ランチ・ディナーラッシュに対応。",
            ultimate: false,
          };
        }
        return {
          title: "炎のコンボ調理【最終形態】",
          lvText: "キッチン Lv.3 → Lv.4 MAX!",
          desc: "黄金コック帽＆炎オーラ覚醒！超高速調理＋同時に2皿まとめて調理可能に！",
          ultimate: true,
        };
      },
      apply: (s) => {
        s.upgrades.kitchenLv += 1;
        return s.upgrades.kitchenLv >= 4;
      },
    },
    {
      id: "kitchen_hire",
      role: "kitchen",
      kind: "hire",
      icon: "👨‍🍳",
      category: "人員増員",
      bottleneckKey: "kitchen",
      canOffer: (s) => s.staff.kitchen.length < 4,
      getDisplay: (s) => ({
        title: "キッチンスタッフ増員 (+1名)",
        lvText: `現在 ${s.staff.kitchen.length}名 → ${s.staff.kitchen.length + 1}名`,
        desc: "厨房のコンロ担当を1名追加！同時に調理できる料理数が増えます。",
        ultimate: false,
      }),
      apply: (s) => {
        spawnKitchenStaff(s);
        return false;
      },
    },

    // ウェイトレス系統 Lv.1 → Lv.4
    {
      id: "waitress_lv",
      role: "waitress",
      kind: "tier",
      icon: "🍽️",
      category: "ウェイトレス系統",
      bottleneckKey: "waitress",
      canOffer: (s) => s.upgrades.waitressLv < 4,
      getDisplay: (s) => {
        const next = s.upgrades.waitressLv + 1;
        if (next === 2) {
          return {
            title: "配膳＆フットワーク強化",
            lvText: "ウェイトレス Lv.1 → Lv.2",
            desc: "移動速度と料理提供・テーブル会計スピードが大幅UP！",
            ultimate: false,
          };
        }
        if (next === 3) {
          return {
            title: "高速レジ打ち＆2皿運び",
            lvText: "ウェイトレス Lv.2 → Lv.3",
            desc: "料理を2皿同時に運べるようになり、レジ打ち速度も超加速！",
            ultimate: false,
          };
        }
        return {
          title: "分身ダッシュ＆一括会計【最終形態】",
          lvText: "ウェイトレス Lv.3 → Lv.4 MAX!",
          desc: "残像を纏う超高速移動！3皿同時配膳＋周囲テーブルの一括会計＋爆速レジ処理！",
          ultimate: true,
        };
      },
      apply: (s) => {
        s.upgrades.waitressLv += 1;
        return s.upgrades.waitressLv >= 4;
      },
    },
    {
      id: "waitress_hire",
      role: "waitress",
      kind: "hire",
      icon: "💁‍♀️",
      category: "人員増員",
      bottleneckKey: "waitress",
      canOffer: (s) => s.staff.waitress.filter((w) => !w.isCashier).length < 4,
      getDisplay: (s) => {
        const hallCnt = s.staff.waitress.filter((w) => !w.isCashier).length;
        return {
          title: "ウェイトレス増員 (+1名)",
          lvText: `ホール担当 ${hallCnt}名 → ${hallCnt + 1}名`,
          desc: "ホール担当を1名追加！配膳・テーブル会計・レジ待ちの詰まりを一気に解消。",
          ultimate: false,
        };
      },
      apply: (s) => {
        spawnWaitress(s);
        return false;
      },
    },
    {
      id: "cashier_hire",
      role: "waitress",
      kind: "hire",
      icon: "🧾",
      category: "レジ専任スタッフ",
      bottleneckKey: "waitress",
      canOffer: (s) => !s.upgrades.hasCashier,
      getDisplay: () => ({
        title: "レジ打ち専用スタッフ導入",
        lvText: "レジ専任 +1名（常駐・超高速会計）",
        desc: "レジに常駐する専任ウェイトレスを配備！レジ打ち速度が大幅UPし、他のウェイトレスは配膳とテーブル会計に専念できます。",
        ultimate: false,
      }),
      apply: (s) => {
        s.upgrades.hasCashier = true;
        spawnCashier(s);
        addPopup(s, POINTS.registerStaff.x, POINTS.registerStaff.y + 40, "🧾 レジ専任配属!", "#4cd97b", 16);
        return false;
      },
    },

    // アルバイト系統 Lv.1 → Lv.4
    {
      id: "parttimer_lv",
      role: "partTimer",
      kind: "tier",
      icon: "🫧",
      category: "アルバイト系統",
      bottleneckKey: "bussing",
      canOffer: (s) => s.upgrades.partTimerLv < 4,
      getDisplay: (s) => {
        const next = s.upgrades.partTimerLv + 1;
        if (next === 2) {
          return {
            title: "回収テンポUP＆サボり軽減",
            lvText: "バイト Lv.1 → Lv.2",
            desc: "片付け・皿洗い速度がUPし、スマホでサボる確率が大幅に減少（30%化）します！",
            ultimate: false,
          };
        }
        if (next === 3) {
          return {
            title: "高圧ウォッシュ熟練",
            lvText: "バイト Lv.2 → Lv.3",
            desc: "一度に2皿まとめて洗浄！さらに真面目になり、ほとんどサボらなくなります。",
            ultimate: false,
          };
        }
        return {
          title: "伝説のスーパーバイト【最終形態】",
          lvText: "バイト Lv.3 → Lv.4 MAX!",
          desc: "スマホ完全封印で絶対にサボらない！超高速回収＋同時3皿手洗いで爆速回転！（食洗機はショップで導入可能）",
          ultimate: true,
        };
      },
      apply: (s) => {
        s.upgrades.partTimerLv += 1;
        const lv = s.upgrades.partTimerLv;
        s.staff.partTimer.forEach((p) => {
          if (lv >= 4) {
            if (p.state === "slacking") {
              p.state = p.resumeState || "idle";
              p.shoutText = "スマホ封印!!";
              p.shoutTimer = 1.2;
            }
            p.slackCooldown = Infinity;
          } else {
            // レベル上昇時に新しいサボり間隔へ引き上げ
            p.slackCooldown = Math.max(p.slackCooldown, getPartTimerSlackCooldown(lv));
          }
        });
        return lv >= 4;
      },
    },
    {
      id: "parttimer_hire",
      role: "partTimer",
      kind: "hire",
      icon: "🧽",
      category: "人員増員",
      bottleneckKey: "bussing",
      canOffer: (s) => s.staff.partTimer.length < 3,
      getDisplay: (s) => ({
        title: "アルバイト増員 (+1名)",
        lvText: `現在 ${s.staff.partTimer.length}名 → ${s.staff.partTimer.length + 1}名`,
        desc: "皿回収と皿洗いを分担！満席待ちや皿不足を強力に防ぎます。",
        ultimate: false,
      }),
      apply: (s) => {
        spawnPartTimer(s);
        return false;
      },
    },

    // 警備兵系統 Lv.0(解放) → Lv.1 → Lv.2 → Lv.3 → Lv.4(最終形態)
    {
      id: "guard_lv",
      role: "guard",
      kind: "tier",
      icon: "🕶️",
      category: "警備兵系統",
      bottleneckKey: "nampa",
      canOffer: (s) => s.upgrades.guardLv < 4,
      getDisplay: (s) => {
        const cur = s.upgrades.guardLv;
        if (cur === 0) {
          return {
            title: "警備兵を配備【解放】",
            lvText: "未解放 → Lv.1 新人ガードマン",
            desc: "警棒を持った新人ガードマンを雇用！ナンパ客を自動察知して追い払います。",
            ultimate: false,
          };
        }
        if (cur === 1) {
          return {
            title: "ベテラン警備へ昇格",
            lvText: "警備兵 Lv.1 → Lv.2（無線機装備）",
            desc: "ガッチリ体格＆無線機で出待ちブロック！入口付近で早期察知＆対処速度UP。",
            ultimate: false,
          };
        }
        if (cur === 2) {
          return {
            title: "タクティカルSPへ昇格",
            lvText: "警備兵 Lv.2 → Lv.3（防弾ベスト）",
            desc: "素早いタックル制圧＆VIPガード！ロックオン同時に対象テーブルの怒り上昇を停止！",
            ultimate: false,
          };
        }
        return {
          title: "ムキムキ刺青サングラス【最終形態】",
          lvText: "警備兵 Lv.3 → Lv.4 MAX!",
          desc: "極太マッスル＆刺青＆オーラ覚醒！超高速ダッシュでナンパ客を店外へ吹っ飛ばし、周囲の怒り軽減＋ボーナス獲得！",
          ultimate: true,
        };
      },
      apply: (s) => {
        s.upgrades.guardLv += 1;
        if (s.staff.guard.length === 0) {
          spawnGuard(s);
        } else {
          s.staff.guard.forEach((g) => {
            g.level = s.upgrades.guardLv;
          });
        }
        return s.upgrades.guardLv >= 4;
      },
    },
    {
      id: "guard_hire",
      role: "guard",
      kind: "hire",
      icon: "💪",
      category: "人員増員",
      bottleneckKey: "nampa",
      canOffer: (s) => s.upgrades.guardLv >= 2 && s.staff.guard.length < 3,
      getDisplay: (s) => ({
        title: "警備兵をもう1名配備 (+1名)",
        lvText: `現在 ${s.staff.guard.length}名 → ${s.staff.guard.length + 1}名 (Lv.${s.upgrades.guardLv})`,
        desc: "複数人体制の鉄壁ガード！同時に侵入するナンパ＆ヤンキーを分担して即座に抑え込みます。",
        ultimate: false,
      }),
      apply: (s) => {
        spawnGuard(s);
        return false;
      },
    },

    {
      id: "tea_server_hire",
      role: "support",
      kind: "hire",
      icon: "🍵",
      category: "サービス解放",
      bottleneckKey: "anger",
      canOffer: (s) => s.gameMode === "endless" && getClockInfo(s).day >= 2 && s.staff.teaServer.length < 2,
      getDisplay: (s) => ({
        title: s.staff.teaServer.length === 0 ? "サービスお茶係を配備【解放】" : "サービスお茶係を増員 (+1名)",
        lvText: s.staff.teaServer.length === 0 ? "未配備 → 1名配属" : `現在 ${s.staff.teaServer.length}名 → ${s.staff.teaServer.length + 1}名`,
        desc: "イライラMAXになったお客さんへ熱いお茶を届け、イライラゲージを即座に半減させます！",
        ultimate: false,
      }),
      apply: (s) => {
        spawnTeaServer(s);
        addPopup(s, POINTS.teaPost.x - 40, POINTS.teaPost.y + 34, "🍵 サービスお茶係が配属!", "#4cd97b", 16);
        return false;
      },
    },

    // 主人公（店長）系統 Lv.1 → Lv.4（インテリ系で強化・最終形態で強烈な蹴り！）
    {
      id: "manager_lv",
      role: "manager",
      kind: "tier",
      icon: "👓",
      category: "店長スキル",
      bottleneckKey: "manager",
      canOffer: (s) => s.upgrades.managerLv < 4,
      getDisplay: (s) => {
        const next = s.upgrades.managerLv + 1;
        if (next === 2) {
          return {
            title: "インテリ店長の高速集計",
            lvText: "店長 Lv.1 → Lv.2（銀縁眼鏡）",
            desc: "知性UP！移動速度・行動範囲が広がり、PC集計と本部役員応対のスピードが大幅アップ！",
            ultimate: false,
          };
        }
        if (next === 3) {
          return {
            title: "敏腕エリート経営術",
            lvText: "店長 Lv.2 → Lv.3（光る眼鏡）",
            desc: "PC作業・本部役員応対・修理・クレーム対処が超高速化！圧倒的マネジメント力。",
            ultimate: false,
          };
        }
        return {
          title: "究極インテリ店長・理詰めの蹴り【最終形態】",
          lvText: "店長 Lv.3 → Lv.4 MAX!",
          desc: "キラーンと光る眼鏡＆知性オーラ覚醒！PC集計・役員応対が爆速化し、ナンパ・ヤンキー・バイクも華麗な蹴りで店外へ吹っ飛ばす！",
          ultimate: true,
        };
      },
      apply: (s) => {
        s.upgrades.managerLv += 1;
        s.manager.level = s.upgrades.managerLv;
        s.manager.speed = 315 + (s.upgrades.managerLv - 1) * 45;
        s.manager.auraRadius = 86 + (s.upgrades.managerLv - 1) * 14;
        return s.upgrades.managerLv >= 4;
      },
    },

    // 呪い付きハイリスク契約
    {
      id: "cursed_rush_contract",
      role: "support",
      kind: "bonus",
      icon: "🔥",
      category: "ハイリスク契約",
      bottleneckKey: "none",
      canOffer: (s) => s.rank >= 4 && s.cursedContracts < 3,
      getDisplay: (s) => ({
        title: "激務チャレンジ契約",
        lvText: `売上+35% / XP+25%（代償：客が+18%せっかちに）`,
        desc: "【ハイリスク】日次ノルマ達成に強力な売上ブースト！その代わり客の待ち耐性が厳しくなります。",
        ultimate: false,
        cursed: true,
      }),
      apply: (s) => {
        s.cursedContracts += 1;
        s.salesMultiplier += 0.35;
        s.xpMultiplier += 0.25;
        s.impatienceMultiplier += 0.18;
        addPopup(s, CANVAS_W / 2, 320, "🔥 激務契約締結！売上大幅UP＆客せっかち化!", "#c084fc", 18);
        return false;
      },
    },

    // 汎用・立て直し用カード
    {
      id: "smile_service",
      role: "support",
      kind: "bonus",
      icon: "☕",
      category: "サービス施策",
      bottleneckKey: "anger",
      canOffer: (s) => s.anger >= 18,
      getDisplay: () => ({
        title: "ドリンクバー無料サービス",
        lvText: "即効リカバリー",
        desc: "怒り・クレームゲージを即座に22%軽減し、全客のイライラをリセット！",
        ultimate: false,
      }),
      apply: (s) => {
        s.anger = Math.max(0, s.anger - 22);
        s.customers.forEach((c) => {
          c.impatience = Math.max(0, c.impatience - 0.5);
        });
        addPopup(s, CANVAS_W / 2, 340, "☕ クレーム -22%！", "#4cd97b", 22);
        return false;
      },
    },
    {
      id: "premium_menu",
      role: "support",
      kind: "bonus",
      icon: "🥩",
      category: "売上強化",
      bottleneckKey: "none",
      canOffer: () => true,
      getDisplay: (s) => ({
        title: "特製フェアメニュー導入",
        lvText: `客単価 +20%（現在 +${Math.round((s.salesMultiplier - 1) * 100)}%）`,
        desc: "すべての会計売上と評判チップ獲得量が永続的に20%アップ！",
        ultimate: false,
      }),
      apply: (s) => {
        s.salesMultiplier += 0.2;
        addPopup(s, CANVAS_W / 2, 340, "🥩 客単価UP!", "#ffd166", 20);
        return false;
      },
    },
  ];

  // ===== お金ショップ商品定義（新価格・テーブル増設・お掃除ロボ・1卓ごとタブレット・人数分デザート） =====
  function countActiveGuests(state) {
    return state.customers
      .filter((c) => c.state !== "leaving")
      .reduce((sum, c) => sum + (c.partySize || 1), 0);
  }

  const SHOP_ITEMS = [
    {
      id: "shop_plates",
      icon: "🍽️",
      name: "お皿ストック (+10枚)",
      getPrice: (s) => (8000 + Math.floor((s.totalPlates - (s.gameMode === "endless" ? 30 : 20)) / 10) * 2500) * 5,
      isMaxed: (s) => s.totalPlates >= MAX_TOTAL_PLATES,
      getLvText: (s) => `現在 ${s.totalPlates}枚 / 上限 ${MAX_TOTAL_PLATES}枚`,
      desc: "ショップ限定！清潔な皿を即座に10枚追加。家族連れやフードファイター対策に必須。",
      buy: (s) => {
        const added = Math.min(10, MAX_TOTAL_PLATES - s.totalPlates);
        s.totalPlates += added;
        s.cleanPlates += added;
        addPopup(s, 300, 145, `🍽️ 皿 +${added}枚! (計${s.totalPlates}枚)`, "#48cae4", 18);
      },
    },
    {
      id: "shop_dishwasher",
      icon: "🫧",
      name: "業務用食洗機",
      getPrice: (s) => [50000, 90000, 140000][s.shop.dishwasherLv] || 999999,
      isMaxed: (s) => s.shop.dishwasherLv >= 3,
      getLvText: (s) => (s.shop.dishwasherLv === 0 ? "未導入 → Lv.1" : s.shop.dishwasherLv >= 3 ? "Lv.3 MAX!" : `Lv.${s.shop.dishwasherLv} → Lv.${s.shop.dishwasherLv + 1}`),
      desc: "洗い場に食洗機を設置＆強化！未洗浄の皿を自動洗浄（Lv1:0.65 / Lv2:1.35 / Lv3:2.4皿/秒）。",
      buy: (s) => {
        s.shop.dishwasherLv += 1;
        addPopup(s, 740, 115, `🫧 食洗機 Lv.${s.shop.dishwasherLv} 導入!!`, "#38bdf8", 18);
      },
    },
    {
      id: "shop_tables",
      icon: "🏗️",
      name: "客席テーブル増設 (+2卓)",
      getPrice: (s) => (s.activeTableCount <= 8 ? 60000 : 120000),
      isMaxed: (s) => s.activeTableCount >= 12,
      getLvText: (s) => `現在 ${s.activeTableCount}卓 / 最大 12卓`,
      desc: "ショップ限定！客席を2卓増設して満席あふれを防止＆回転売上アップ！",
      buy: (s) => {
        expandTables(s, 2);
      },
    },
    {
      id: "shop_tablet",
      icon: "📱",
      name: "卓上タブレット (1卓分)",
      getPrice: () => 50000,
      isMaxed: (s) => s.tables.filter((t) => t.unlocked && !t.hasTablet).length === 0,
      getLvText: (s) => {
        const installed = s.tables.filter((t) => t.unlocked && t.hasTablet).length;
        return `設置 ${installed} / ${s.activeTableCount}卓`;
      },
      desc: "1台につき1テーブル分！導入テーブルは食後のテーブル会計をスキップして客がすぐレジへ！",
      buy: (s) => {
        const target = s.tables.find((t) => t.unlocked && !t.hasTablet);
        if (target) {
          target.hasTablet = true;
          addBurst(s, target.x, target.y, "#38bdf8", 10, 90);
          addPopup(s, target.x, target.y - 24, `📱 T${target.id + 1} タブレット導入!`, "#38bdf8", 15);
        }
      },
    },
    {
      id: "shop_drinkbar",
      icon: "☕",
      name: "セルフドリンクバー",
      getPrice: () => 150000,
      isMaxed: (s) => s.shop.drinkBar,
      getLvText: (s) => (s.shop.drinkBar ? "導入済 MAX!" : "未導入"),
      desc: "フロアにドリンクバーを設置！全お客さんのイライラ上昇スピードを永続で22%軽減。",
      buy: (s) => {
        s.shop.drinkBar = true;
        addPopup(s, 140, 620, "☕ ドリンクバー設置完了!", "#4cd97b", 17);
      },
    },
    {
      id: "shop_tough",
      icon: "🔧",
      name: "業務用タフ設備キット",
      getPrice: () => 180000,
      isMaxed: (s) => s.shop.toughEquip,
      getLvText: (s) => (s.shop.toughEquip ? "導入済 MAX!" : "未導入"),
      desc: "コンロ・洗い場・レジの故障頻度を半減し、店長の修理スピードを2倍にします！",
      buy: (s) => {
        s.shop.toughEquip = true;
        addPopup(s, CANVAS_W / 2, 160, "🔧 タフ設備強化完了!", "#ffd166", 18);
      },
    },
    {
      id: "shop_robot",
      icon: "🤖",
      name: "配膳ネコ型ロボット",
      getPrice: (s) => (s.staff.robots.length === 0 ? 190000 : 290000),
      isMaxed: (s) => s.staff.robots.length >= 2,
      getLvText: (s) => `配備 ${s.staff.robots.length} / 2台`,
      desc: "厨房から料理を最大2皿ずつ自動配膳！ウェイトレスの負担を劇的に軽減します。",
      buy: (s) => {
        spawnServeRobot(s);
        addPopup(s, POINTS.passCounter.x, POINTS.passCounter.y + 30, "🤖 配膳ロボ稼働開始！", "#38bdf8", 17);
      },
    },
    {
      id: "shop_clean_robot",
      icon: "🧹",
      name: "お掃除ロボット",
      getPrice: () => 300000,
      isMaxed: (s) => s.staff.cleanRobots.length >= 2,
      getLvText: (s) => `配備 ${s.staff.cleanRobots.length} / 2台`,
      desc: "フロアのこぼれたドリンクを自動で駆けつけて高速吸引！店長の掃除負担を丸ごと肩代わり。",
      buy: (s) => {
        spawnCleanRobot(s);
        addPopup(s, 460, 340, "🧹 お掃除ロボ稼働開始!!", "#38bdf8", 18);
      },
    },
    {
      id: "shop_dessert",
      icon: "🍰",
      name: "お詫びデザート配付",
      getPrice: (s) => Math.max(1500, countActiveGuests(s) * 1500),
      isMaxed: (s) => countActiveGuests(s) === 0,
      getLvText: (s) => `店内 ${countActiveGuests(s)}名 × ¥1,500`,
      desc: "現在店内にいるお客さん全員に1人1,500円でスイーツ提供！クレーム-15%＆イライラ軽減。",
      buy: (s) => {
        s.anger = Math.max(0, s.anger - 15);
        s.customers.forEach((c) => (c.impatience = Math.max(0, c.impatience - 0.55)));
        addPopup(s, CANVAS_W / 2, 320, "🍰 お詫びデザート配付！クレーム-15%", "#4cd97b", 19);
      },
    },
    {
      id: "shop_repair",
      icon: "🛠️",
      name: "緊急メンテナンス業者",
      getPrice: () => 5000,
      isMaxed: (s) => s.breakdowns.kitchen <= 0 && s.breakdowns.sink <= 0 && s.breakdowns.register <= 0,
      getLvText: (s) =>
        s.breakdowns.kitchen > 0 || s.breakdowns.sink > 0 || s.breakdowns.register > 0 ? "故障あり・即修理可!" : "現在故障なし",
      desc: "故障中のコンロ・洗い場・レジをすべて即座に全回復します。",
      buy: (s) => {
        s.breakdowns.kitchen = 0;
        s.breakdowns.sink = 0;
        s.breakdowns.register = 0;
        global.FamiAudio.playRepair();
        addPopup(s, CANVAS_W / 2, 150, "🛠️ 緊急業者が全設備を即修理!!", "#4cd97b", 18);
      },
    },
  ];

  // ===== 3日目以降の日替わり入れ替えイベント =====
  const DAILY_EVENTS = [
    {
      id: "tour_bus",
      badge: "🚌 観光バス襲来デー",
      announce: "🚌 本日のイベント：観光バス襲来デー！(団体客が一気に来店)",
    },
    {
      id: "tv_crew",
      badge: "📺 テレビ取材デー (売上1.6倍/炎上1.35倍)",
      announce: "📺 本日のイベント：テレビ取材デー！(売上＆XP1.6倍 / クレーム1.35倍)",
    },
    {
      id: "storm",
      badge: "⛈️ ゲリラ豪雨・停電デー (故障増)",
      announce: "⛈️ 本日のイベント：ゲリラ豪雨＆停電！(設備故障ペースUP)",
    },
    {
      id: "heatwave",
      badge: "☀️ 猛暑日デー (全員せっかち1.35倍)",
      announce: "☀️ 本日のイベント：猛暑日！(客がせっかち・お茶係＆ドリンクバーが鍵)",
    },
    {
      id: "eating_contest",
      badge: "🏆 大食い選手権デー (大食い王連発!)",
      announce: "🏆 本日のイベント：大食い選手権！(フードファイター＆大食い客が殺到)",
    },
    {
      id: "biker_rally",
      badge: "🏍️ 暴走族集会デー (総長襲来!!)",
      announce: "🏍️ 本日のイベント：暴走族集会！(バイク増量＆総長が夜に降臨!!)",
    },
  ];

  // ===== 状態初期化 =====
  let nextEntityId = 1;
  function genId() {
    return nextEntityId++;
  }

  function createInitialState(shiftDuration = 210, gameMode = "normal") {
    nextEntityId = 1;
    const state = {
      width: CANVAS_W,
      height: CANVAS_H,
      mode: "title", // title | playing | upgrade | paused | clear | gameover
      gameMode, // normal | fast | endless
      time: 0,
      elapsed: 0,
      shiftDuration,
      speedMultiplier: 1,
      isNightTime: false,
      lastCompletedDays: 0,

      sales: 0,
      wallet: 0, // ショップで使える所持金
      dailySales: 0,
      dailyQuota: getDailyQuota(1),
      salesMultiplier: 1,
      xpMultiplier: 1,
      impatienceMultiplier: 1,
      cursedContracts: 0,
      activeTableCount: 8,
      anger: 0, // 0..100
      rank: 1,
      xp: 0,
      xpToNext: getXpToNext(1),
      upgradesPicked: 0,
      upgradeLockUntil: 0,
      dailyEvent: null,
      lastEventId: null,
      busEventTimer: 45,
      bossSpawnedToday: false,
      dayRatio: 0,
      pcTaskProgress: 0, // 0..1（終わらないとゲームオーバー！）
      pcTaskCompletedNotified: false,
      executiveVisitedToday: false,

      stats: {
        totalArrived: 0,
        totalServed: 0,
        nampaRepelled: 0,
        yankeeRepelled: 0,
        overflowLeft: 0,
        complainersCalmed: 0,
      },

      upgrades: {
        managerLv: 1,
        kitchenLv: 1,
        waitressLv: 1,
        partTimerLv: 1,
        guardLv: 0,
        hasCashier: false,
      },
      shop: {
        dishwasherLv: 0, // 0..3（食洗機グレードアップ）
        drinkBar: false,
        toughEquip: false,
      },
      pendingOpeningStart: false,
      announcedPairWave: false,
      announcedFamilyWave: false,
      announcedFamily4Wave: false,
      announcedNampaRush: false,
      announcedYankeeWave: false,
      announcedBigEater: false,
      announcedClubGroup: false,
      announcedBikerYankee: false,
      announcedFoodFighter: false,

      tables: TABLE_POSITIONS.map((pos, id) => ({
        id,
        x: pos.x,
        y: pos.y,
        unlocked: id < 8, // 初期8卓（ショップ購入で最大12卓）
        hasTablet: false, // 1卓ごとにショップで購入
        state: "clean", // clean | occupied | dirty
        customerId: null,
        nampaId: null,
        dirtyPlates: 0,
        claimedByPartTimer: null,
      })),

      customers: [],
      nampas: [],
      complainers: [],
      executives: [], // 2日目〜10時に来訪する本部役員
      spills: [], // こぼれたドリンク（店長・お掃除ロボ掃除対象）
      waitingQueue: [], // customerIds
      kitchenQueue: [], // { id, tableId, customerId, dishType }
      readyDishes: [], // { id, tableId, customerId, dishType, claimedByWaitress }
      registerQueue: [], // customerIds
      totalPlates: gameMode === "endless" ? 30 : 20, // エンドレスは+10枚（30枚スタート）
      cleanPlates: gameMode === "endless" ? 30 : 20,
      sinkDirtyDishes: 0,
      breakdowns: { kitchen: 0, sink: 0, register: 0 }, // 0..1 連続修理ゲージ

      manager: {
        x: POINTS.pcDesk.x,
        y: POINTS.pcDesk.y,
        targetX: POINTS.pcDesk.x,
        targetY: POINTS.pcDesk.y,
        hasMoveTarget: false,
        level: 1,
        speed: 315,
        auraRadius: 86,
        isMoving: false,
        activeAction: null,
        activeActionIcon: "",
        kickTimer: 0,
        shoutText: "",
        shoutTimer: 0,
      },

      staff: {
        kitchen: [],
        waitress: [],
        partTimer: [],
        teaServer: [],
        robots: [],
        cleanRobots: [],
        guard: [],
      },

      // タイマー類
      customerSpawnTimer: 1.0 / CUSTOMER_SPAWN_RATE,
      nampaSpawnTimer: 14.0,
      complainerSpawnTimer: gameMode === "endless" ? 85.0 : 95.0,
      breakdownTimer: gameMode === "endless" ? 95.0 : 120.0,
      spillTimer: 26.0,
      autoWashAccum: 0,

      // エフェクト
      particles: [],
      popups: [],
      shockwaves: [],
      shakeTime: 0,
      shakeMagnitude: 0,

      currentChoices: [],
    };

    spawnKitchenStaff(state);
    spawnWaitress(state);
    spawnPartTimer(state);
    return state;
  }

  function spawnKitchenStaff(state) {
    const idx = state.staff.kitchen.length;
    const bx = 148 + idx * 82;
    state.staff.kitchen.push({
      id: genId(),
      x: bx,
      y: 112,
      homeX: bx,
      homeY: 112,
      state: "idle", // idle | cooking
      progress: 0,
      currentTickets: [],
    });
  }

  function spawnWaitress(state) {
    const idx = state.staff.waitress.filter((w) => !w.isCashier).length;
    const hx = 430 + idx * 55;
    const hy = 205;
    state.staff.waitress.push({
      id: genId(),
      x: hx,
      y: hy,
      homeX: hx,
      homeY: hy,
      isCashier: false,
      state: "idle", // idle | to_pass | delivering | to_check | checking | to_register | registering
      targetX: hx,
      targetY: hy,
      isMoving: false,
      carryingDishes: [],
      targetTableId: null,
      workProgress: 0,
      trail: [],
      trailTimer: 0,
    });
  }

  function spawnCashier(state) {
    state.staff.waitress.push({
      id: genId(),
      x: POINTS.registerStaff.x,
      y: POINTS.registerStaff.y,
      homeX: POINTS.registerStaff.x,
      homeY: POINTS.registerStaff.y,
      isCashier: true,
      state: "idle",
      targetX: POINTS.registerStaff.x,
      targetY: POINTS.registerStaff.y,
      isMoving: false,
      carryingDishes: [],
      targetTableId: null,
      workProgress: 0,
      trail: [],
      trailTimer: 0,
    });
  }

  function spawnPartTimer(state) {
    const idx = state.staff.partTimer.length;
    const hx = 612 + idx * 42;
    const hy = 114;
    state.staff.partTimer.push({
      id: genId(),
      x: hx,
      y: hy,
      homeX: hx,
      homeY: hy,
      state: "idle", // idle | to_table | bussing | to_sink | to_wash | washing | slacking
      resumeState: "idle",
      targetTableId: null,
      carryingDirty: 0,
      isMoving: false,
      workProgress: 0,
      slackCooldown: getPartTimerSlackCooldown(state.upgrades.partTimerLv),
      hustleTimer: 0,
      shoutText: "",
      shoutTimer: 0,
    });
  }

  function spawnCleanRobot(state) {
    const idx = state.staff.cleanRobots.length;
    state.staff.cleanRobots.push({
      id: genId(),
      x: 440 + idx * 80,
      y: 340,
      targetX: 440 + idx * 80,
      targetY: 340,
      patrolTimer: 0,
    });
  }

  function spawnExecutive(state) {
    if (state.executives.some((e) => e.state !== "leaving")) return;
    state.executives.push({
      id: genId(),
      x: POINTS.entrance.x,
      y: POINTS.entrance.y,
      targetX: 895,
      targetY: 545,
      state: "entering", // entering | waiting | leaving
      greetProgress: 0,
      waitTimer: 0,
      angryLeft: false,
    });
    global.FamiAudio.playOrderBell();
    addPopup(state, CANVAS_W / 2, 215, "🎩 本部役員が視察・挨拶に来店！店長はすぐ応対を!!", "#ffd166", 19);
  }

  function spawnServeRobot(state) {
    const idx = state.staff.robots.length;
    state.staff.robots.push({
      id: genId(),
      x: POINTS.passCounter.x - 40 + idx * 70,
      y: POINTS.passCounter.y + 16,
      homeX: POINTS.passCounter.x - 40 + idx * 70,
      homeY: POINTS.passCounter.y + 16,
      state: "idle", // idle | to_pass | delivering
      carryingDishes: [],
      pendingDishes: [],
      isMoving: false,
    });
  }

  function spawnTeaServer(state) {
    const idx = state.staff.teaServer.length;
    const hx = POINTS.teaPost.x - idx * 36;
    const hy = POINTS.teaPost.y;
    state.staff.teaServer.push({
      id: genId(),
      x: hx,
      y: hy,
      homeX: hx,
      homeY: hy,
      state: "idle", // idle | serving | cooldown
      targetCustomerId: null,
      cooldown: 0,
      isMoving: false,
      shoutText: "",
      shoutTimer: 0,
    });
  }

  function expandTables(state, count = 2) {
    let unlockedNow = 0;
    for (const t of state.tables) {
      if (!t.unlocked && unlockedNow < count) {
        t.unlocked = true;
        t.state = "clean";
        unlockedNow += 1;
        addBurst(state, t.x, t.y, "#ffd166", 12, 110);
      }
    }
    state.activeTableCount = state.tables.filter((t) => t.unlocked).length;
    if (unlockedNow > 0) {
      global.FamiAudio.playLevelUp();
      addPopup(state, CANVAS_W / 2 - 100, 520, `🏗️ フロア拡張！客席が ${state.activeTableCount}卓 になりました!`, "#ffd166", 19);
    }
  }

  function spawnGuard(state) {
    const idx = state.staff.guard.length;
    const offsets = [-46, 0, 46];
    const hx = POINTS.guardPost.x + (offsets[idx] || 0);
    const hy = POINTS.guardPost.y - 4;
    state.staff.guard.push({
      id: genId(),
      x: hx,
      y: hy,
      homeX: hx,
      homeY: hy,
      level: state.upgrades.guardLv,
      state: "patrol", // patrol | chasing | handling
      targetNampaId: null,
      isMoving: false,
      workProgress: 0,
      shoutText: "",
      shoutTimer: 0,
      animTime: state.time,
    });
  }

  // ===== ユーティリティ =====
  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function moveToward(entity, tx, ty, speed, dt) {
    const dx = tx - entity.x;
    const dy = ty - entity.y;
    const d = Math.hypot(dx, dy);
    if (d <= speed * dt || d < 2) {
      entity.x = tx;
      entity.y = ty;
      entity.isMoving = false;
      return true;
    }
    entity.x += (dx / d) * speed * dt;
    entity.y += (dy / d) * speed * dt;
    entity.isMoving = true;
    return false;
  }

  function addPopup(state, x, y, text, color = "#ffd166", size = 15) {
    state.popups.push({ x, y, vy: -34, text, color, size, life: 1.15, maxLife: 1.15 });
  }

  function addBurst(state, x, y, color, count = 10, speed = 130) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const sp = speed * (0.45 + Math.random() * 0.75);
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        size: 2.5 + Math.random() * 3.2,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
      });
    }
  }

  function addShockwave(state, x, y, color = "#ffd166", endR = 95, lineWidth = 6) {
    state.shockwaves.push({ x, y, startR: 12, endR, color, lineWidth, life: 0.38, maxLife: 0.38 });
  }

  function triggerShake() {
    // 画面揺れ演出なし
  }

  function getClockInfo(state) {
    // ===== エンドレスモード（24時間営業） =====
    if (state.gameMode === "endless") {
      const startHour = 8; // 1日目 08:00 スタート
      const elapsedHours = (state.elapsed / ENDLESS_DAY_SECONDS) * 24;
      const completedDays = Math.floor(elapsedHours / 24);
      const day = completedDays + 1;
      const hoursInShift = Math.floor(elapsedHours % 24);
      const totalMins = Math.floor((startHour * 60 + elapsedHours * 60) % (24 * 60));
      const hour = Math.floor(totalMins / 60);
      const min = totalMins % 60;
      const ratio = (elapsedHours % 24) / 24;
      const text = `Day${day} ${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;

      // 2日目から客出現率 1.5倍、3日目は 3.0倍（4日目以降はさらに緩やかに上昇）
      const customerDayRate = day === 1 ? 1.0 : day === 2 ? 1.5 : day === 3 ? 3.0 : 3.0 + (day - 3) * 0.5;
      const nampaDayScale = day === 1 ? 1.0 : day === 2 ? 1.18 : 1.4;

      let phase = "朝営業";
      let isRush = false;
      let spawnInterval = 3.8;
      let nampaInterval = 20.0;
      let yankeeChance = 0;
      let maxActiveNampas = 3;
      let familyTime = false;

      if (hour >= 5 && hour < 11) {
        phase = "🌅 朝営業";
        spawnInterval = 4.0;
        nampaInterval = 24.0;
        yankeeChance = day >= 3 ? 0.25 : 0; // 3日目以降は昼間もたまにバイクヤンキー
      } else if (hour >= 11 && hour < 14) {
        phase = "☀️ 昼ランチ（家族＆ナンパ）";
        isRush = true;
        spawnInterval = 2.35;
        nampaInterval = 10.5; // 昼はナンパ発生しやすい
        yankeeChance = day >= 3 ? 0.2 : 0;
        maxActiveNampas = 4;
        familyTime = true; // 昼は家族連れ多め
      } else if (hour >= 14 && hour < 18) {
        phase = day >= 2 ? "⚾ 午後（部活帰りタイム）" : "☕ 午後カフェ";
        spawnInterval = 3.3;
        nampaInterval = 14.0;
        yankeeChance = day >= 3 ? 0.25 : 0;
      } else if (hour >= 18 && hour < 20) {
        phase = "🌆 ディナー（家族連れ多め）";
        isRush = true;
        spawnInterval = 2.05;
        nampaInterval = 12.0;
        yankeeChance = day >= 3 ? 0.35 : 0;
        familyTime = true; // 夜は家族連れ多め
      } else if (hour >= 20 && hour < 22) {
        phase = day >= 3 ? "🏍️ 夜ラッシュ（暴走族出現!!）" : "🔥 夜ラッシュ（家族＋ヤンキー）";
        isRush = true;
        spawnInterval = 2.05;
        nampaInterval = 8.2;
        yankeeChance = day >= 3 ? 0.58 : 0.48; // 20時〜ヤンキー／3日目〜バイクヤンキー
        maxActiveNampas = 5;
        familyTime = true;
      } else {
        // 22:00〜05:00 深夜帯：ナンパ＆ヤンキー多発！
        phase = day >= 3 ? "🏍️ 深夜（暴走族＆大食い多発）" : "🌙 深夜（ナンパ＆ヤンキー多発）";
        isRush = true;
        spawnInterval = 2.8;
        nampaInterval = 6.8;
        yankeeChance = day >= 3 ? 0.65 : 0.56;
        maxActiveNampas = 6;
      }

      spawnInterval = spawnInterval / (CUSTOMER_SPAWN_RATE * customerDayRate);
      nampaInterval = Math.max(3.6, nampaInterval / nampaDayScale);
      const isNight = hour >= 20 || hour < 5;

      return {
        ratio,
        hour,
        min,
        day,
        completedDays,
        hoursInShift,
        text,
        phase,
        isRush,
        spawnInterval,
        nampaInterval,
        yankeeChance,
        maxActiveNampas,
        familyTime,
        isNight,
      };
    }

    // ===== 通常 / ショートモード（11:00→22:00） =====
    const ratio = Math.min(1, state.elapsed / state.shiftDuration);
    const totalMinutes = Math.floor(11 * 60 + ratio * (11 * 60)); // 11:00 -> 22:00
    const hour = Math.floor(totalMinutes / 60);
    const min = totalMinutes % 60;
    const text = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`;

    let phase = "通常営業";
    let isRush = false;
    let spawnInterval = 3.8;
    let nampaInterval = 18.0;
    let yankeeChance = 0;

    if (hour < 12) {
      phase = "開店タイム";
      spawnInterval = 4.2;
      nampaInterval = 22.0;
    } else if (hour < 14) {
      phase = "🔥 ランチラッシュ";
      isRush = true;
      spawnInterval = 2.45;
      nampaInterval = 13.5;
    } else if (hour < 16.5) {
      phase = "☕ カフェタイム";
      spawnInterval = 3.4;
      nampaInterval = 15.0;
    } else if (hour < 18) {
      phase = "夕方ピーク";
      spawnInterval = 2.7;
      nampaInterval = 13.0;
    } else if (hour < 20) {
      phase = "🔥🔥 ディナーラッシュ";
      isRush = true;
      spawnInterval = 1.95;
      nampaInterval = 10.5;
    } else if (hour < 21) {
      phase = "💢 夜ラッシュ（ヤンキー出現）";
      isRush = true;
      spawnInterval = 1.95;
      nampaInterval = 9.5;
      yankeeChance = 0.45; // 20時〜ヤンキー登場
    } else {
      phase = "⚡ 閉店前ナンパ＆ヤンキーラッシュ";
      isRush = true;
      spawnInterval = 2.3;
      nampaInterval = 5.75; // 21:00〜22:00は出現数2倍
      yankeeChance = 0.45;
    }

    // 来客ペース倍率を適用（現在0.64倍）
    spawnInterval = spawnInterval / CUSTOMER_SPAWN_RATE;

    const maxActiveNampas = hour >= 21 ? 6 : 3; // 21:00〜22:00は同時出現上限も2倍
    const familyTime = hour >= 18;
    const isNight = hour >= 20;
    return {
      ratio,
      hour,
      min,
      day: 1,
      completedDays: 0,
      hoursInShift: 0,
      text,
      phase,
      isRush,
      spawnInterval,
      nampaInterval,
      yankeeChance,
      maxActiveNampas,
      familyTime,
      isNight,
    };
  }

  function addAnger(state, amount) {
    if (amount <= 0) {
      state.anger = Math.max(0, state.anger + amount);
      return;
    }
    const tvMult = state.dailyEvent && state.dailyEvent.id === "tv_crew" ? 1.35 : 1.0;
    state.anger += amount * tvMult;
  }

  function rollDailyEvent(state) {
    const pool = DAILY_EVENTS.filter((e) => e.id !== state.lastEventId);
    const ev = pool[Math.floor(Math.random() * pool.length)];
    state.dailyEvent = ev;
    state.lastEventId = ev.id;
    state.busEventTimer = ev.id === "tour_bus" ? 28 : 999;
    state.bossSpawnedToday = false;
    addPopup(state, CANVAS_W / 2, 165, ev.announce, "#f472b6", 18);
  }

  function spawnSpill(state) {
    if (state.spills.length >= 3) return;
    const unlocked = state.tables.filter((t) => t.unlocked);
    const ref = unlocked[Math.floor(Math.random() * unlocked.length)];
    const sx = Math.max(70, Math.min(860, ref.x + (Math.random() < 0.5 ? -72 : 72)));
    const sy = Math.max(210, Math.min(590, ref.y + (Math.random() - 0.5) * 44));
    const colors = ["rgba(245, 158, 11, 0.6)", "rgba(236, 72, 153, 0.55)", "rgba(56, 189, 248, 0.55)"];
    state.spills.push({
      id: genId(),
      x: sx,
      y: sy,
      color: colors[Math.floor(Math.random() * colors.length)],
      cleanProgress: 0,
    });
    addPopup(state, sx, sy - 20, "🥤 ドリンクこぼれ! 店長掃除!", "#fbbf24", 13);
  }

  function addXp(state, amount) {
    // 序盤（Lv.1〜3）は経験値を溜まりやすく補正
    const earlyBoost = state.rank <= 2 ? 1.3 : state.rank === 3 ? 1.15 : 1.0;
    const tvBoost = state.dailyEvent && state.dailyEvent.id === "tv_crew" ? 1.6 : 1.0;
    state.xp += amount * earlyBoost * (state.xpMultiplier || 1) * tvBoost;
    if (state.xp >= state.xpToNext && state.mode === "playing") {
      state.xp -= state.xpToNext;
      state.rank += 1;
      state.xpToNext = getXpToNext(state.rank);
      openUpgradeModal(state);
    }
  }

  // ===== ボトルネック検知 =====
  function detectBottleneck(state) {
    const dirtyTables = state.tables.filter((t) => t.unlocked && t.state === "dirty").length;
    const activeNampas = state.nampas.filter((n) => n.state !== "flying" && n.state !== "leaving").length;
    const activeComplainers = (state.complainers || []).filter((c) => c.state !== "leaving").length;
    const slackingInHall = state.staff.partTimer.filter((p) => p.state === "slacking" && p.y > 174).length;
    const slackingCount = state.staff.partTimer.filter((p) => p.state === "slacking").length;

    const activeExecutives = (state.executives || []).filter((e) => e.state !== "leaving").length;
    if (activeExecutives > 0) {
      return { key: "manager", level: "crit", text: "🎩 本部役員が挨拶待ち中！店長を近づけて応対しよう！" };
    }
    if (state.breakdowns.kitchen > 0 || state.breakdowns.sink > 0 || state.breakdowns.register > 0) {
      return { key: "none", level: "crit", text: "🔧 設備故障中！店長を近づけて修理しよう！" };
    }
    if (activeComplainers > 0) {
      return { key: "none", level: "crit", text: "🤬 ガチクレーマーが店長を呼び出し中！近づいて謝罪しよう！" };
    }
    if (slackingInHall > 0) {
      return { key: "bussing", level: "crit", text: `💢 バイトがホールでスマホサボり中 (${slackingInHall}名)！店長を近づけて一喝！` };
    }
    if (slackingCount > 0) {
      return { key: "bussing", level: "crit", text: `📱 バイトが洗い場でサボり中 (${slackingCount}名)！店長を近づけて一喝！` };
    }
    if (state.spills.length > 0) {
      return { key: "none", level: "warn", text: `🧹 ホールにドリンクこぼれ (${state.spills.length}ヶ所)！店長でモップ掃除！` };
    }
    if (state.cleanPlates <= 0 && state.kitchenQueue.length > 0) {
      return { key: "bussing", level: "crit", text: "🍽️ 皿が0枚で調理停止中！バイトの皿洗いを強化しよう！" };
    }
    if (activeNampas >= 2 || (activeNampas >= 1 && state.upgrades.guardLv === 0)) {
      return { key: "nampa", level: "crit", text: `⚠️ 迷惑客が${activeNampas}人暴走中！警備兵の解放・増員がおすすめ` };
    }
    if (state.registerQueue.length >= 3) {
      return { key: "waitress", level: "crit", text: `💸 レジ待ち行列 (${state.registerQueue.length}人)！ウェイトレス強化/レジ専任` };
    }
    if (state.cleanPlates <= 2 || state.sinkDirtyDishes >= 6 || dirtyTables >= 3) {
      return { key: "bussing", level: "crit", text: `🫧 皿不足(残${state.cleanPlates}枚)＆片付け待ち！アルバイト強化/増員` };
    }
    if (state.kitchenQueue.length >= 4) {
      return { key: "kitchen", level: "warn", text: `🍳 厨房の注文が渋滞中 (${state.kitchenQueue.length}件)！キッチン強化` };
    }
    if (state.readyDishes.length >= 4) {
      return { key: "waitress", level: "warn", text: `🍽️ 完成皿の配膳待ち (${state.readyDishes.length}皿)！ウェイトレス強化` };
    }
    if (state.waitingQueue.length >= 4) {
      return { key: "bussing", level: "warn", text: `🪑 満席あふれ危険！客席拡張や皿洗い強化で回転を上げよう` };
    }
    return { key: "none", level: "ok", text: "✨ 営業順調！さらなる回転率アップを狙おう" };
  }

  // ===== 客・ナンパ客・特殊客スポーン =====
  function spawnCustomer(state, forcedPartySize = null, forcedBigEater = false, forcedClubGroup = false, forcedSpecial = null) {
    const clock = getClockInfo(state);
    // あふれ客ペナルティ：ベンチが満杯(8組)で入れなかった客が怒って帰る！
    if (state.waitingQueue.length >= 8) {
      const penalty = clock.day >= 3 ? 5 : 4;
      state.anger += penalty;
      state.stats.overflowLeft += 1;
      global.FamiAudio.playDangerBuzz();
      addPopup(state, POINTS.entrance.x - 65, POINTS.entrance.y - 36, `😠 満席で帰宅! クレーム+${penalty}%`, "#ff4757", 15);
      return;
    }

    const isLateNight = clock.hour >= 22 || clock.hour < 5;
    let isBigEater = forcedBigEater;
    let isClubGroup = forcedClubGroup;
    let isSalaryman = forcedSpecial === "salaryman";
    let isStreamer = forcedSpecial === "streamer";
    let isCritic = forcedSpecial === "critic";
    let isFoodFighter = forcedSpecial === "food_fighter";
    let partySize = forcedPartySize;

    if (!partySize) {
      if (isClubGroup) {
        partySize = 6;
      } else if (isBigEater || isSalaryman || isStreamer || isCritic || isFoodFighter) {
        partySize = 1;
      } else if (state.gameMode === "endless") {
        // 3日目〜：フードファイター（10皿食べる！）が登場！（大食い選手権デーは激増！）
        const isEatingEvent = state.dailyEvent && state.dailyEvent.id === "eating_contest";
        const hasFoodFighter = state.customers.some((c) => c.isFoodFighter && c.state !== "leaving");
        const clubChance = clock.day >= 2 ? (clock.hour >= 14 && clock.hour < 22 ? 0.25 : 0.1) : 0;
        if (clock.day >= 3 && !hasFoodFighter && Math.random() < (isEatingEvent ? 0.34 : 0.16)) {
          partySize = 1;
          isFoodFighter = true;
        } else if (isEatingEvent && Math.random() < 0.32) {
          partySize = 1;
          isBigEater = true;
        } else if (clubChance > 0 && Math.random() < clubChance) {
          partySize = 6;
          isClubGroup = true;
        } else if (isLateNight && Math.random() < 0.24) {
          // 深夜（22:00〜05:00）はたまに1人の大食い客（3皿食べる）が来店
          partySize = 1;
          isBigEater = true;
        } else {
          // エンドレス：昼(11-14)と夜(18-22)に家族連れが多くなる
          const r = Math.random();
          if (clock.familyTime) {
            if (state.elapsed < 35) {
              partySize = r < 0.45 ? 2 : 1; // 開店直後だけ緩やか
            } else {
              partySize = r < 0.28 ? 4 : r < 0.62 ? 3 : r < 0.85 ? 2 : 1;
            }
          } else if (state.elapsed >= 45) {
            partySize = r < 0.12 ? 3 : r < 0.52 ? 2 : 1;
          } else {
            partySize = 1;
          }
        }
      } else if (clock.hour >= 18) {
        // 通常・ショートモード：ディナータイム（18:00〜）は4人家族＋3人家族＋2人組＋1人
        const r = Math.random();
        partySize = r < 0.26 ? 4 : r < 0.56 ? 3 : r < 0.82 ? 2 : 1;
      } else if (state.elapsed >= 60) {
        // 開始1分経過後：2人組が登場
        partySize = Math.random() < 0.52 ? 2 : 1;
      } else {
        partySize = 1;
      }
    }

    // 1人客（通常枠）から特殊客を抽選：イライラサラリーマン(2日目〜)／迷惑系配信者／グルメ評論家
    if (partySize === 1 && !isBigEater && !isFoodFighter && !isSalaryman && !isStreamer && !isCritic && state.elapsed >= 22) {
      const hasActiveCritic = state.customers.some((c) => c.isCritic && c.state !== "leaving");
      const isBusinessRush = (clock.hour >= 11 && clock.hour < 14) || (clock.hour >= 18 && clock.hour < 22);
      const canSpawnSalaryman = state.gameMode === "endless" && clock.day >= 2; // イライラサラリーマンは2日目から！
      const roll = Math.random();
      if (!hasActiveCritic && state.elapsed >= 55 && roll < (clock.day >= 2 ? 0.12 : 0.08)) {
        isCritic = true;
      } else if (state.elapsed >= 45 && roll < (clock.day >= 2 ? 0.24 : 0.16)) {
        isStreamer = true;
      } else if (canSpawnSalaryman && roll < (isBusinessRush ? 0.54 : 0.36)) {
        isSalaryman = true;
      }
    }

    const childShirtColors = ["#ffd166", "#72efdd", "#ff8fab", "#9bf6ff"];
    const childCaps = [
      { capColor: "#ffd166", visorColor: "#ff6b35" },
      { capColor: "#72efdd", visorColor: "#0096c7" },
    ];
    const clubJerseyColor = Math.random() < 0.5 ? "#1d4ed8" : "#be123c";
    const members = [];
    for (let i = 0; i < partySize; i++) {
      const isChild = !isClubGroup && ((partySize === 3 && i === 2) || (partySize === 4 && i >= 2));
      const capStyle = childCaps[(i - 2 + 2) % childCaps.length];
      members.push({
        isChild,
        isClubMember: isClubGroup,
        isBigEater: isBigEater && i === 0,
        isFoodFighter: isFoodFighter && i === 0,
        isSalaryman: isSalaryman && i === 0,
        isStreamer: isStreamer && i === 0,
        isCritic: isCritic && i === 0,
        capColor: isChild ? capStyle.capColor : null,
        visorColor: isChild ? capStyle.visorColor : null,
        shirtColor: isClubGroup
          ? clubJerseyColor
          : isBigEater
          ? "#e76f51"
          : isStreamer
          ? "#ec4899"
          : isChild
          ? childShirtColors[Math.floor(Math.random() * childShirtColors.length)]
          : SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
        hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
        dishType: isChild ? 3 : Math.floor(Math.random() * 3), // 3 = お子様ランチ
      });
    }

    // 注文皿リスト（大食い客＝3皿、フードファイター＝10皿、部活6人組＝6皿！）
    const orderDishes = isFoodFighter
      ? [0, 1, 2, 0, 1, 2, 0, 1, 2, 0]
      : isBigEater
      ? [0, 1, 2]
      : members.map((m) => m.dishType);

    const cust = {
      id: genId(),
      x: POINTS.entrance.x + (Math.random() - 0.5) * 24,
      y: POINTS.entrance.y,
      state: "waiting_seat", // waiting_seat | to_table | waiting_food | eating | waiting_check | checking | to_register | waiting_register | leaving
      tableId: null,
      partySize,
      isBigEater,
      isFoodFighter,
      isClubGroup,
      isSalaryman,
      isStreamer,
      isCritic,
      criticPenalized: false,
      orderDishes,
      orderCount: orderDishes.length,
      hasChild: !isClubGroup && partySize >= 3,
      members,
      dishType: members[0].dishType,
      dishesServed: 0,
      servedDishTypes: [],
      eatProgress: 0,
      checkProgress: 0,
      impatience: isSalaryman ? 0.36 : 0, // イライラサラリーマンは最初からイライラ気味！
      harassed: false,
      isMoving: false,
      shirtColor: members[0].shirtColor,
      hairColor: members[0].hairColor,
    };

    state.customers.push(cust);
    state.stats.totalArrived += partySize;

    if (isFoodFighter) {
      if (!state.announcedFoodFighter) {
        state.announcedFoodFighter = true;
        addPopup(state, CANVAS_W / 2, 215, "🏆 フードファイター降臨！「僕を満足させられるかな？」(10皿!!)", "#ffd166", 19);
      } else {
        addPopup(state, POINTS.entrance.x - 95, POINTS.entrance.y - 44, "🏆 僕を満足させられるかな？(10皿!)", "#ffd166", 16);
      }
    } else if (isCritic) {
      addPopup(state, POINTS.entrance.x - 60, POINTS.entrance.y - 42, "👔 グルメ評論家来店！(好評価で回復/酷評で+15%)", "#c084fc", 15);
    } else if (isStreamer) {
      addPopup(state, POINTS.entrance.x - 55, POINTS.entrance.y - 42, "📱 迷惑系配信者来店！(待たせると炎上3倍)", "#ec4899", 15);
    } else if (isSalaryman) {
      addPopup(state, POINTS.entrance.x - 45, POINTS.entrance.y - 42, "💼 イライラサラリーマン来店！(超せっかち)", "#f87171", 14);
    } else if (isClubGroup) {
      if (!state.announcedClubGroup) {
        state.announcedClubGroup = true;
        addPopup(state, POINTS.entrance.x - 95, POINTS.entrance.y - 44, "⚾ 2日目〜部活帰りの6人組が来店!!", "#60a5fa", 18);
      } else {
        addPopup(state, POINTS.entrance.x - 55, POINTS.entrance.y - 42, "⚾ 部活6人組来店!", "#60a5fa", 15);
      }
    } else if (isBigEater) {
      if (!state.announcedBigEater) {
        state.announcedBigEater = true;
        addPopup(state, POINTS.entrance.x - 85, POINTS.entrance.y - 44, "🍔 深夜の大食い客来店！(1人で3皿注文!)", "#fb923c", 17);
      } else {
        addPopup(state, POINTS.entrance.x - 50, POINTS.entrance.y - 42, "🍔 大食い客(3皿)来店!", "#fb923c", 15);
      }
    } else if (partySize === 2 && !state.announcedPairWave) {
      state.announcedPairWave = true;
      addPopup(state, POINTS.entrance.x - 50, POINTS.entrance.y - 44, "👥 2人組のお客さん登場!", "#4ecdc4", 16);
    } else if (partySize === 3 && !state.announcedFamilyWave) {
      state.announcedFamilyWave = true;
      addPopup(state, POINTS.entrance.x - 75, POINTS.entrance.y - 44, "👨‍👩‍👧 ディナーファミリー(3人組)来店!", "#ffd166", 17);
    } else if (partySize === 4 && !state.announcedFamily4Wave) {
      state.announcedFamily4Wave = true;
      addPopup(state, POINTS.entrance.x - 80, POINTS.entrance.y - 44, "👨‍👩‍👧‍👦 4人家族がご来店!!", "#ff9f43", 18);
    }

    const freeTable = state.tables.find((t) => t.unlocked && t.state === "clean");
    if (freeTable) {
      assignCustomerToTable(state, cust, freeTable);
    } else {
      state.waitingQueue.push(cust.id);
    }
  }

  function spawnComplainer(state) {
    const active = state.complainers.filter((c) => c.state !== "leaving").length;
    if (active >= 2) return;
    const comp = {
      id: genId(),
      x: POINTS.entrance.x,
      y: POINTS.entrance.y,
      targetX: 280 + Math.random() * 440,
      targetY: 310 + Math.random() * 190,
      state: "entering", // entering | raging | leaving
      hp: 5,
      maxHp: 5,
    };
    state.complainers.push(comp);
    global.FamiAudio.playDangerBuzz();
    addPopup(state, POINTS.entrance.x - 70, POINTS.entrance.y - 40, "🤬 ガチクレーマー来店！店長タップ謝罪が必要!!", "#ef4444", 17);
  }

  function triggerBreakdown(state, forcedType = null) {
    const candidates = ["kitchen", "sink", "register"].filter((k) => state.breakdowns[k] <= 0);
    if (candidates.length === 0) return;
    const kind = forcedType && state.breakdowns[forcedType] <= 0 ? forcedType : candidates[Math.floor(Math.random() * candidates.length)];
    state.breakdowns[kind] = 1.0; // 1.0 → 0.0 で修理完了（店長が近づくと自動修理）
    global.FamiAudio.playBreakdown();
    const labelMap = {
      kitchen: "🔧 コンロ故障発生！店長が近づいて修理!!",
      sink: "🔧 洗い場が故障！店長が近づいて修理!!",
      register: "🔧 レジがフリーズ！店長が近づいて修理!!",
    };
    const posMap = { kitchen: 280, sink: 735, register: 1055 };
    addPopup(state, posMap[kind], 125, labelMap[kind], "#ff4757", 17);
    triggerShake(state, 8, 0.2);
  }

  function assignCustomerToTable(state, cust, table) {
    table.state = "occupied";
    table.customerId = cust.id;
    cust.tableId = table.id;
    cust.state = "to_table";
  }

  function spawnNampa(state, forcedKind = null) {
    // 食事中または料理待ちの客がいるテーブルをターゲットに選ぶ
    const targets = state.tables.filter((t) => {
      if (t.state !== "occupied" || t.nampaId) return false;
      const c = state.customers.find((x) => x.id === t.customerId);
      return c && (c.state === "eating" || c.state === "waiting_food");
    });
    if (targets.length === 0) return;

    const clock = getClockInfo(state);
    let kind = forcedKind;
    if (!kind) {
      if (Math.random() < clock.yankeeChance) {
        // 4日目以降の夜 or 暴走族集会デーは「総長(ボス)」が乱入！
        const isRally = state.dailyEvent && state.dailyEvent.id === "biker_rally";
        const hasBoss = state.nampas.some((n) => n.kind === "boss_yankee" && n.state !== "flying" && n.state !== "leaving");
        if (
          state.gameMode === "endless" &&
          !hasBoss &&
          !state.bossSpawnedToday &&
          ((clock.day >= 4 && clock.isNight) || (isRally && clock.hour >= 18)) &&
          Math.random() < 0.32
        ) {
          kind = "boss_yankee";
          state.bossSpawnedToday = true;
        } else {
          // 3日目（Day 3）以降はヤンキーがバイクで乗り込んでくる！
          kind = state.gameMode === "endless" && clock.day >= 3 ? "biker_yankee" : "yankee";
        }
      } else {
        kind = "nampa";
      }
    }
    const isBoss = kind === "boss_yankee";
    const isBiker = kind === "biker_yankee" || isBoss;
    const isYankee = kind === "yankee" || isBiker;
    const maxHp = isBoss ? 30 : isBiker ? 18 : isYankee ? 6 : 3; // 総長は10倍(30)、バイクは6倍(18)、通常ヤンキーは2倍(6)

    const targetTable = targets[Math.floor(Math.random() * targets.length)];
    const nampa = {
      id: genId(),
      kind, // "nampa" | "yankee" | "biker_yankee" | "boss_yankee"
      x: POINTS.entrance.x,
      y: POINTS.entrance.y + 8,
      state: "approaching", // approaching | harassing | subdued | flying | leaving
      targetTableId: targetTable.id,
      hp: maxHp,
      maxHp,
      shieldedByGuard: false,
      managerAssisting: false,
      claimedByGuard: null,
      vx: 0,
      vy: 0,
      spin: 0,
      isMoving: true,
    };

    state.nampas.push(nampa);
    if (isBoss) {
      global.FamiAudio.playBikeRev();
      triggerShake(state, 12, 0.3);
      addPopup(state, CANVAS_W / 2, 210, "👑 暴走族「総長」襲来!!(耐久10倍・総力戦!!)", "#ffd166", 22);
    } else if (isBiker) {
      global.FamiAudio.playBikeRev();
      if (!state.announcedBikerYankee) {
        state.announcedBikerYankee = true;
        addPopup(state, CANVAS_W / 2, 220, "🏍️ 3日目〜バイクヤンキー襲来!!(撃退まで6倍)", "#ef4444", 21);
      } else {
        addPopup(state, POINTS.entrance.x - 50, POINTS.entrance.y - 36, "🏍️ バイクヤンキー乱入！(耐久6倍)", "#ef4444", 16);
      }
    } else if (isYankee) {
      global.FamiAudio.playNampaAlert();
      addPopup(state, POINTS.entrance.x - 36, POINTS.entrance.y - 36, "💢 ヤンキー来店！(耐久2倍)", "#ef4444", 16);
    } else {
      global.FamiAudio.playNampaAlert();
      addPopup(state, POINTS.entrance.x - 20, POINTS.entrance.y - 36, "⚠️ ナンパ客来店!", "#ff2e93", 14);
    }
  }

  // ===== メインシミュレーション更新 =====
  function updateSimulation(state, dt) {
    state.time += dt;
    state.elapsed += dt;

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    // 閉店判定（通常/ショートモード：22:00到達時にPC作業が完了していないとゲームオーバー！）
    if (state.gameMode !== "endless" && state.elapsed >= state.shiftDuration) {
      if (state.pcTaskProgress < 1) {
        finishGame(state, false, "pc_incomplete");
      } else {
        finishGame(state, true);
      }
      return;
    }

    // 時間経過でも少しずつ経験値が入る（序盤はよりテンポよく上昇）
    const passiveXpRate = state.rank <= 3 ? 2.8 : 2.1;
    addXp(state, dt * passiveXpRate);
    if (state.mode !== "playing") return;

    const clock = getClockInfo(state);
    state.isNightTime = clock.isNight;
    state.dayRatio = clock.ratio;

    // 2日目〜午前10時あたりに本部役員が挨拶に来る！
    if (state.gameMode === "endless" && clock.day >= 2 && clock.hour === 10 && !state.executiveVisitedToday) {
      state.executiveVisitedToday = true;
      spawnExecutive(state);
    }

    // エンドレスモード：24時間経過ごとにPC事務完了チェック＋日次ノルマ判定＋日替わりイベント！
    if (state.gameMode === "endless" && clock.completedDays > state.lastCompletedDays) {
      if (state.pcTaskProgress < 1) {
        finishGame(state, false, "pc_incomplete");
        return;
      }

      state.lastCompletedDays = clock.completedDays;
      state.pcTaskProgress = 0;
      state.pcTaskCompletedNotified = false;
      state.executiveVisitedToday = false;

      // 日次売上ノルマ判定（家賃・人件費）
      if (state.dailySales >= state.dailyQuota) {
        state.anger = Math.max(0, state.anger - 12);
        global.FamiAudio.playLevelUp();
        addPopup(state, CANVAS_W / 2, 195, `💰 日次ノルマ達成！(¥${state.dailySales.toLocaleString()}) クレーム-12%`, "#4cd97b", 19);
        addXp(state, 38);
      } else {
        state.anger += 18;
        global.FamiAudio.playDangerBuzz();
        addPopup(
          state,
          CANVAS_W / 2,
          195,
          `💸 ノルマ未達(家賃赤字)！¥${state.dailySales.toLocaleString()}/¥${state.dailyQuota.toLocaleString()} クレーム+18%!`,
          "#ff4757",
          18
        );
      }
      state.dailySales = 0;
      state.dailyQuota = getDailyQuota(clock.day);

      // 3日目以降：毎日入れ替え日替わりイベントを発動！
      if (clock.day >= 3) {
        rollDailyEvent(state);
      }

      const dayNote =
        clock.day === 2
          ? "2日目突入！来客1.5倍・10時に本部役員来訪・お茶係＆部活6人組解禁!"
          : clock.day === 3
          ? "3日目突入！来客3倍・日替わりイベント・大食い王(10皿)＆バイク解禁!!"
          : `${clock.day}日目突入！新たなPC集計＆イベント発動!!`;
      addPopup(state, CANVAS_W / 2, 232, `🎉 ${clock.completedDays}日連続勤務達成!!`, "#ffd166", 23);
      addPopup(state, CANVAS_W / 2, 262, dayNote, "#ff9f43", 16);
      addShockwave(state, CANVAS_W / 2, 320, "#ffd166", 240, 6);
    }

    // 観光バスイベント処理（団体客3組が一気に来店！）
    if (state.dailyEvent && state.dailyEvent.id === "tour_bus") {
      state.busEventTimer -= dt;
      if (state.busEventTimer <= 0) {
        state.busEventTimer = 68;
        global.FamiAudio.playBusHorn();
        addPopup(state, CANVAS_W / 2, 220, "🚌 観光バス到着!! 団体客が一気に来店!!", "#60a5fa", 20);
        spawnCustomer(state, 4, false, false);
        spawnCustomer(state, 6, false, true);
        spawnCustomer(state, 3, false, false);
      }
    }

    // ドリンクこぼれ発生（店長のモップ掃除タスク！）
    state.spillTimer -= dt;
    if (state.spillTimer <= 0) {
      if (state.customers.length >= 2) {
        spawnSpill(state);
      }
      state.spillTimer = (clock.day >= 3 ? 20 : 28) + Math.random() * 14;
    }

    // 客スポーン
    state.customerSpawnTimer -= dt;
    if (state.customerSpawnTimer <= 0) {
      spawnCustomer(state);
      const stormMult = state.dailyEvent && state.dailyEvent.id === "storm" ? 0.85 : 1.0;
      state.customerSpawnTimer = clock.spawnInterval * stormMult * (0.8 + Math.random() * 0.4);
    }

    // ガチクレーマースポーン（警備兵無効・店長近づいて謝罪専用）
    state.complainerSpawnTimer -= dt;
    if (state.complainerSpawnTimer <= 0) {
      spawnComplainer(state);
      const nextComp = state.gameMode === "endless" ? (clock.day >= 3 ? 28 : clock.day >= 2 ? 40 : 58) : 55;
      state.complainerSpawnTimer = nextComp + Math.random() * 18;
    }

    // 設備トラブル発生（タフ設備で頻度半減、ゲリラ豪雨イベントで1.6倍発生！）
    state.breakdownTimer -= dt;
    if (state.breakdownTimer <= 0) {
      triggerBreakdown(state);
      const toughMult = state.shop.toughEquip ? 1.9 : 1.0;
      const stormDiv = state.dailyEvent && state.dailyEvent.id === "storm" ? 1.65 : 1.0;
      const baseBreak = state.gameMode === "endless" ? (clock.day >= 3 ? 28 : clock.day >= 2 ? 38 : 65) : 60;
      state.breakdownTimer = ((baseBreak + Math.random() * 16) * toughMult) / stormDiv;
    }

    // 20:00 ヤンキー登場告知
    if (clock.yankeeChance > 0 && !state.announcedYankeeWave) {
      state.announcedYankeeWave = true;
      addPopup(state, CANVAS_W / 2, 200, "💢 20:00〜 ヤンキー出現開始！(耐久＆撃退時間2倍)", "#ef4444", 19);
    }

    // 通常/ショートモード：21:00〜22:00 ナンパ2倍タイム突入時の告知＆タイマー即短縮
    if (state.gameMode !== "endless" && clock.hour >= 21 && !state.announcedNampaRush) {
      state.announcedNampaRush = true;
      state.nampaSpawnTimer = Math.min(state.nampaSpawnTimer, 1.5);
      addPopup(state, CANVAS_W / 2, 230, "⚠️ 21:00 ナンパ＆ヤンキー大発生！(出現数2倍)", "#ff2e93", 20);
    }

    // ナンパ客スポーン（暴走族集会デーは間隔短縮！）
    state.nampaSpawnTimer -= dt;
    if (state.nampaSpawnTimer <= 0) {
      const activeNampas = state.nampas.filter((n) => n.state === "approaching" || n.state === "harassing").length;
      if (activeNampas < clock.maxActiveNampas) {
        spawnNampa(state);
      }
      const rallyMult = state.dailyEvent && state.dailyEvent.id === "biker_rally" ? 0.68 : 1.0;
      state.nampaSpawnTimer = clock.nampaInterval * rallyMult * (0.82 + Math.random() * 0.36);
    }

    // ショップ設備：業務用食洗機（Lv.1〜Lv.3）の自動洗浄（洗い場故障中は停止）
    const dwLv = state.shop.dishwasherLv;
    if (dwLv > 0 && state.sinkDirtyDishes > 0 && state.breakdowns.sink <= 0) {
      const dwRate = dwLv === 1 ? 0.65 : dwLv === 2 ? 1.35 : 2.4;
      state.autoWashAccum += dt * dwRate;
      if (state.autoWashAccum >= 1) {
        const washed = Math.min(state.sinkDirtyDishes, Math.floor(state.autoWashAccum));
        state.autoWashAccum -= washed;
        state.sinkDirtyDishes -= washed;
        state.cleanPlates = Math.min(state.totalPlates, state.cleanPlates + washed);
        addBurst(state, 795, 42, "#48cae4", 5, 65);
      }
    }

    // こぼれたドリンク放置による微クレーム
    if (state.spills.length > 0 && state.customers.length > 0) {
      addAnger(state, dt * 0.32 * state.spills.length);
    }

    updateManager(state, dt);
    updateCustomers(state, dt);
    updateKitchen(state, dt);
    updateWaitresses(state, dt);
    updateServeRobots(state, dt);
    updateCleanRobots(state, dt);
    updatePartTimers(state, dt);
    updateTeaServers(state, dt);
    updateNampas(state, dt);
    updateComplainers(state, dt);
    updateExecutives(state, dt);
    updateGuards(state, dt);
    updateEffects(state, dt);

    // 怒りゲージ上限チェック
    if (state.anger >= 100) {
      state.anger = 100;
      finishGame(state, false);
    }
  }

  // ----- 🧑‍💼 主人公（店長）の移動＆周囲自動アクション -----
  const keysDown = new Set();

  function updateManager(state, dt) {
    const m = state.manager;
    if (!m) return;
    const lv = state.upgrades.managerLv || 1;
    m.level = lv;
    if (m.shoutTimer > 0) m.shoutTimer = Math.max(0, m.shoutTimer - dt);
    if (m.kickTimer > 0) m.kickTimer = Math.max(0, m.kickTimer - dt);

    // 1. キーボード（WASD / 矢印）移動 または タップ先への自動移動
    let kx = 0, ky = 0;
    if (keysDown.has("w") || keysDown.has("arrowup")) ky -= 1;
    if (keysDown.has("s") || keysDown.has("arrowdown")) ky += 1;
    if (keysDown.has("a") || keysDown.has("arrowleft")) kx -= 1;
    if (keysDown.has("d") || keysDown.has("arrowright")) kx += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      m.x = Math.max(34, Math.min(CANVAS_W - 34, m.x + (kx / len) * m.speed * dt));
      m.y = Math.max(85, Math.min(CANVAS_H - 34, m.y + (ky / len) * m.speed * dt));
      m.isMoving = true;
      m.hasMoveTarget = false;
    } else if (m.hasMoveTarget) {
      const arrived = moveToward(m, m.targetX, m.targetY, m.speed, dt);
      if (arrived) {
        m.hasMoveTarget = false;
      }
    } else {
      m.isMoving = false;
    }

    const r = m.auraRadius;
    m.activeAction = null;
    m.activeActionIcon = "";

    // 2. 周囲のスタッフに「店長激励バフ（作業速度+40%）」を付与！
    const boostR = r + 26;
    state.staff.kitchen.forEach((s) => (s.motivated = dist(m.x, m.y, s.x, s.y) <= boostR));
    state.staff.waitress.forEach((s) => (s.motivated = dist(m.x, m.y, s.x, s.y) <= boostR));
    state.staff.partTimer.forEach((s) => (s.motivated = dist(m.x, m.y, s.x, s.y) <= boostR));
    state.staff.guard.forEach((s) => (s.motivated = dist(m.x, m.y, s.x, s.y) <= boostR));
    state.nampas.forEach((n) => (n.managerAssisting = false));

    // 2.5. 💻 レジ横のPCで事務集計タスクを進める（エンドレス以外：3倍速、エンドレス：1.2倍速！）
    const basePcDuration = lv === 1 ? 126 : lv === 2 ? 90 : lv === 3 ? 63 : 42;
    const pcSpeedMult = state.gameMode === "endless" ? 1.2 : 3.0;
    const rawPcDuration = state.gameMode === "fast" ? basePcDuration * (120 / 180) : basePcDuration;
    const pcDuration = rawPcDuration / pcSpeedMult;
    if (state.pcTaskProgress < 1 && dist(m.x, m.y, POINTS.pcDesk.x, POINTS.pcDesk.y) <= 86) {
      state.pcTaskProgress = Math.min(1, state.pcTaskProgress + dt / pcDuration);
      m.activeAction = "pc";
      m.activeActionIcon = "💻";
      if (state.pcTaskProgress >= 1 && !state.pcTaskCompletedNotified) {
        state.pcTaskCompletedNotified = true;
        global.FamiAudio.playOrderBell();
        m.shoutText = "計算完了…完璧だ。";
        m.shoutTimer = 1.2;
        addBurst(state, POINTS.pcDesk.x, POINTS.pcDesk.y - 30, "#4cd97b", 12, 100);
        addPopup(state, POINTS.pcDesk.x - 30, POINTS.pcDesk.y - 44, "💻 本日のPC業務完了!! +30XP", "#4cd97b", 17);
        addXp(state, 30);
      }
    }

    // 2.8. 🎩 本部役員への挨拶応対（今の3倍の時間！会話セリフ付き・アップグレードで短縮！）
    const greetDuration = lv === 1 ? 23.4 : lv === 2 ? 16.8 : lv === 3 ? 11.4 : 7.2;
    const managerGreetLines = [
      "いつもお世話に…！",
      "えぇ、おかげさまで！",
      "はい、仰る通りで！",
      "えぇ、徹底しております！",
      "大変恐縮でございます！",
      "今後の経営に活かします！",
    ];
    const execGreetLines = [
      "うむ、活気があるな",
      "回転率はどうかね？",
      "ほう、なかなかやるな",
      "本部も期待しておるぞ",
      "良い店舗運営だ",
    ];
    for (const exec of state.executives) {
      if (exec.state !== "waiting") continue;
      if (dist(m.x, m.y, exec.x, exec.y) <= r) {
        exec.beingGreeted = true;
        exec.greetProgress += dt / greetDuration;
        exec.talkTimer = (exec.talkTimer || 0) - dt;
        if (exec.talkTimer <= 0) {
          exec.talkTimer = 2.3;
          exec.talkStep = (exec.talkStep || 0) + 1;
          m.shoutText = managerGreetLines[exec.talkStep % managerGreetLines.length];
          m.shoutTimer = 1.9;
          exec.talkLine = execGreetLines[exec.talkStep % execGreetLines.length];
        }
        m.activeAction = "greet";
        m.activeActionIcon = "🤝";
        if (exec.greetProgress >= 1) {
          exec.state = "leaving";
          const bonus = 15000;
          state.sales += bonus;
          state.wallet += bonus;
          state.dailySales += bonus;
          state.anger = Math.max(0, state.anger - 8);
          addXp(state, 45);
          global.FamiAudio.playLevelUp();
          m.shoutText = "またお越しください!!";
          m.shoutTimer = 1.2;
          addBurst(state, exec.x, exec.y - 10, "#ffd166", 14, 120);
          addPopup(state, exec.x - 30, exec.y - 36, "🎩 役員大満足！奨励金+¥15,000 & クレーム-8%!", "#ffd166", 17);
        }
      } else {
        exec.beingGreeted = false;
      }
    }

    // 3. 故障中の設備が近くにあれば自動修理！
    const lvSpeed = lv === 1 ? 1.0 : lv === 2 ? 1.25 : lv === 3 ? 1.6 : 2.1;
    const repairRate = (state.shop.toughEquip ? 1 / 0.72 : 1 / 1.45) * lvSpeed;
    const repairZones = [
      { key: "kitchen", minX: 10, maxX: 550, maxY: 235, label: "コンロ" },
      { key: "sink", minX: 545, maxX: 930, maxY: 235, label: "洗い場" },
      { key: "register", minX: 925, maxX: 1190, maxY: 245, label: "レジ" },
    ];
    for (const z of repairZones) {
      if (state.breakdowns[z.key] > 0 && m.x >= z.minX && m.x <= z.maxX && m.y <= z.maxY) {
        state.breakdowns[z.key] -= dt * repairRate;
        m.activeAction = "repair";
        m.activeActionIcon = "🔧";
        if (Math.random() < 0.25) addBurst(state, m.x, m.y - 16, "#ffd166", 2, 65);
        if (state.breakdowns[z.key] <= 0) {
          state.breakdowns[z.key] = 0;
          global.FamiAudio.playRepair();
          m.shoutText = `${z.label}修理完了!!`;
          m.shoutTimer = 1.0;
          addPopup(state, m.x, m.y - 34, `✨ ${z.label}修理完了!`, "#4cd97b", 17);
          addXp(state, 15);
        }
      }
    }

    // 4. サボっているアルバイトが範囲内にいれば即座に一喝復帰！
    for (const p of state.staff.partTimer) {
      if (p.state === "slacking" && dist(m.x, m.y, p.x, p.y) <= r) {
        const pLv = state.upgrades.partTimerLv;
        p.state = p.resumeState || "idle";
        p.slackCooldown = getPartTimerSlackCooldown(pLv);
        p.hustleTimer = 5.5;
        p.shoutText = Math.random() < 0.5 ? "すみませんっ!!" : "すぐ洗います!!";
        p.shoutTimer = 1.1;
        m.shoutText = "コラッ！仕事だ!!";
        m.shoutTimer = 0.9;
        m.activeAction = "scold";
        m.activeActionIcon = "📣";
        global.FamiAudio.playWakeUp();
        addBurst(state, p.x, p.y - 8, "#48cae4", 10, 125);
        addPopup(state, p.x, p.y - 28, "⚡ 店長一喝！スピードUP!", "#4cd97b", 15);
      }
    }

    // 5. ガチクレーマーが範囲内にいればインテリ店長が論破→強烈な蹴りで撃退!!
    for (const comp of state.complainers) {
      if (comp.state === "leaving" || comp.state === "flying") continue;
      if (dist(m.x, m.y, comp.x, comp.y) <= r) {
        comp.hp -= dt * 2.4 * lvSpeed;
        m.activeAction = "kick_complainer";
        m.activeActionIcon = "🥋";
        if (Math.random() < 0.2) addBurst(state, comp.x, comp.y - 8, "#38bdf8", 2, 65);
        if (comp.hp <= 0) {
          comp.state = "flying";
          const ang = Math.atan2(POINTS.exit.y - comp.y, POINTS.exit.x - comp.x);
          comp.vx = Math.cos(ang) * 900;
          comp.vy = Math.sin(ang) * 900;
          comp.spin = 0;
          m.kickTimer = 0.36;
          state.stats.complainersCalmed += 1;
          state.anger = Math.max(0, state.anger - 2.5);
          addXp(state, 28);
          global.FamiAudio.playSmash();
          addShockwave(state, comp.x, comp.y, "#38bdf8", 130, 6);
          addBurst(state, comp.x, comp.y, "#ffd166", 16, 210);
          m.shoutText = "論理的に退店願います!! 🥋";
          m.shoutTimer = 1.1;
          addPopup(state, comp.x, comp.y - 26, "🥋 店長がクレーマーを蹴り飛ばした!!", "#38bdf8", 17);
        }
      }
    }

    // 6. こぼれたドリンクが範囲内にあればモップで自動掃除！
    for (let i = state.spills.length - 1; i >= 0; i--) {
      const sp = state.spills[i];
      if (dist(m.x, m.y, sp.x, sp.y) <= r) {
        sp.cleanProgress += (dt / 1.0) * lvSpeed;
        m.activeAction = "mop";
        m.activeActionIcon = "🧹";
        if (sp.cleanProgress >= 1) {
          state.spills.splice(i, 1);
          state.anger = Math.max(0, state.anger - 1.2);
          addXp(state, 12);
          global.FamiAudio.playDishClean();
          addBurst(state, sp.x, sp.y, "#38bdf8", 9, 95);
          addPopup(state, sp.x, sp.y - 20, "🧹 ピカピカ! +12XP", "#38bdf8", 14);
        }
      }
    }

    // 7. ナンパ・ヤンキー・バイク・総長が範囲内にいれば共有HPゲージを減らす（Lv.4時は長めに粘り強く戦い、最後は蹴って吹っ飛ばす!!）
    const managerDps = lv === 1 ? 1.8 : lv === 2 ? 2.6 : lv === 3 ? 3.8 : 5.4;
    for (const n of state.nampas) {
      if (n.state !== "approaching" && n.state !== "harassing" && n.state !== "subdued") continue;
      if (dist(m.x, m.y, n.x, n.y) <= r + 10) {
        n.managerAssisting = true;
        n.hp -= dt * managerDps;
        m.activeAction = "repel";
        m.activeActionIcon = lv >= 4 ? "🥋" : "👓";
        if (Math.random() < 0.18) addBurst(state, n.x, n.y, lv >= 4 ? "#38bdf8" : "#ff8fab", 2, 75);
        if (n.hp <= 0) {
          if (lv >= 4) {
            m.kickTimer = 0.36;
            m.shoutText = "計算通りだ…お引き取りを!! 🥋";
            m.shoutTimer = 1.1;
            repelNampa(state, n, null, true); // 店長Lv.4蹴り飛ばし！
          } else {
            m.shoutText = "お引き取り願います!!";
            m.shoutTimer = 0.9;
            repelNampa(state, n, null, false);
          }
        }
      }
    }

    // 8. 周囲のイライラ客へスマイル声掛け（イライラをじわじわ鎮静！）
    state.customers.forEach((c) => {
      if (c.state === "leaving" || c.impatience <= 0.15) return;
      const cx = c.tableId !== null && state.tables[c.tableId] ? state.tables[c.tableId].x : c.x;
      const cy = c.tableId !== null && state.tables[c.tableId] ? state.tables[c.tableId].y : c.y;
      if (dist(m.x, m.y, cx, cy) <= r) {
        c.impatience = Math.max(0, c.impatience - dt * 0.16);
        if (!m.activeAction) {
          m.activeAction = "smile";
          m.activeActionIcon = "😊";
        }
      }
    });
  }

  // ----- 🧹 お掃除ロボット更新（ショップ30万円） -----
  function updateCleanRobots(state, dt) {
    const moveSpeed = 230;
    state.staff.cleanRobots.forEach((bot) => {
      if (state.spills.length > 0) {
        // 一番近いこぼれに向かって高速吸引！
        let nearest = state.spills[0];
        let bestD = dist(bot.x, bot.y, nearest.x, nearest.y);
        for (const sp of state.spills) {
          const d = dist(bot.x, bot.y, sp.x, sp.y);
          if (d < bestD) {
            bestD = d;
            nearest = sp;
          }
        }
        const arrived = bestD <= 20 || moveToward(bot, nearest.x, nearest.y, moveSpeed, dt);
        if (arrived) {
          nearest.cleanProgress += dt / 0.65;
          if (nearest.cleanProgress >= 1) {
            const idx = state.spills.indexOf(nearest);
            if (idx !== -1) state.spills.splice(idx, 1);
            state.anger = Math.max(0, state.anger - 1.0);
            addXp(state, 8);
            global.FamiAudio.playDishClean();
            addBurst(state, nearest.x, nearest.y, "#38bdf8", 8, 85);
          }
        }
      } else {
        // こぼれが無い時はフロアをゆったりパトロール
        bot.patrolTimer -= dt;
        if (bot.patrolTimer <= 0 || dist(bot.x, bot.y, bot.targetX, bot.targetY) < 12) {
          bot.targetX = 120 + Math.random() * 720;
          bot.targetY = 230 + Math.random() * 340;
          bot.patrolTimer = 4 + Math.random() * 3;
        }
        moveToward(bot, bot.targetX, bot.targetY, moveSpeed * 0.4, dt);
      }
    });
  }

  // ----- 🎩 本部役員更新（2日目〜10時来訪） -----
  function updateExecutives(state, dt) {
    for (let i = state.executives.length - 1; i >= 0; i--) {
      const exec = state.executives[i];
      if (exec.state === "entering") {
        const arrived = moveToward(exec, exec.targetX, exec.targetY, 130, dt);
        if (arrived) exec.state = "waiting";
      } else if (exec.state === "waiting") {
        // 店長が応対している間は怒りタイムアウトを停止！
        if (!exec.beingGreeted) {
          exec.waitTimer += dt;
          if (exec.waitTimer > 16) {
            addAnger(state, dt * 1.8);
          }
          if (exec.waitTimer >= 52) {
            exec.state = "leaving";
            exec.angryLeft = true;
            state.anger += 25;
            global.FamiAudio.playDangerBuzz();
            addPopup(state, exec.x - 40, exec.y - 34, "💥 本部役員が激怒退店！クレーム+25%!", "#ef4444", 19);
          }
        }
      } else if (exec.state === "leaving") {
        const arrived = moveToward(exec, POINTS.exit.x, POINTS.exit.y, 175, dt);
        if (arrived) state.executives.splice(i, 1);
      }
    }
  }

  // ----- 🤖 配膳ネコ型ロボット更新（ショップ設備） -----
  function updateServeRobots(state, dt) {
    const moveSpeed = 240;
    state.staff.robots.forEach((bot) => {
      if (bot.state === "idle") {
        const unclaimed = state.readyDishes.filter((d) => !d.claimedByWaitress);
        if (unclaimed.length > 0) {
          const take = unclaimed.slice(0, 2);
          take.forEach((d) => (d.claimedByWaitress = bot.id));
          bot.pendingDishes = take;
          bot.state = "to_pass";
        } else {
          moveToward(bot, bot.homeX, bot.homeY, moveSpeed * 0.7, dt);
        }
      } else if (bot.state === "to_pass") {
        const arrived = moveToward(bot, POINTS.passCounter.x, POINTS.passCounter.y, moveSpeed, dt);
        if (arrived) {
          const ids = new Set((bot.pendingDishes || []).map((d) => d.id));
          bot.carryingDishes = [];
          for (let i = state.readyDishes.length - 1; i >= 0; i--) {
            if (ids.has(state.readyDishes[i].id)) {
              bot.carryingDishes.push(state.readyDishes[i]);
              state.readyDishes.splice(i, 1);
            }
          }
          bot.pendingDishes = [];
          bot.state = bot.carryingDishes.length > 0 ? "delivering" : "idle";
        }
      } else if (bot.state === "delivering") {
        if (bot.carryingDishes.length === 0) {
          bot.state = "idle";
          return;
        }
        const dish = bot.carryingDishes[0];
        const table = state.tables[dish.tableId];
        const d = dist(bot.x, bot.y, table.x, table.y + 52);
        const arrived = d <= 18 || moveToward(bot, table.x, table.y + 52, moveSpeed, dt);
        if (arrived) {
          bot.carryingDishes.shift();
          const cust = state.customers.find((c) => c.id === dish.customerId);
          if (cust && cust.state === "waiting_food") {
            cust.dishesServed = (cust.dishesServed || 0) + 1;
            if (!cust.servedDishTypes) cust.servedDishTypes = [];
            cust.servedDishTypes.push(dish.dishType);
            global.FamiAudio.playOrderBell();
            addBurst(state, table.x, table.y, "#38bdf8", 5, 65);
            if (cust.dishesServed >= (cust.orderCount || cust.partySize || 1)) {
              cust.state = "eating";
              cust.eatProgress = 0;
            }
          }
          if (bot.carryingDishes.length === 0) bot.state = "idle";
        }
      }
    });
  }

  // ----- 客の更新 -----
  function updateCustomers(state, dt) {
    const clock = getClockInfo(state);
    // 日数経過＋ハイリスク契約＋ドリンクバー軽減＋猛暑日イベントによる「客のせっかち度」倍率
    const drinkBarMult = state.shop.drinkBar ? 0.78 : 1.0;
    const heatMult = state.dailyEvent && state.dailyEvent.id === "heatwave" ? 1.35 : 1.0;
    const dayImpMult = (1 + (clock.day - 1) * 0.12) * (state.impatienceMultiplier || 1) * drinkBarMult * heatMult;

    // 空きテーブルがあればベンチ待ちの先頭を案内
    while (state.waitingQueue.length > 0) {
      const freeTable = state.tables.find((t) => t.unlocked && t.state === "clean");
      if (!freeTable) break;
      const cid = state.waitingQueue.shift();
      const cust = state.customers.find((c) => c.id === cid);
      if (cust && cust.state === "waiting_seat") {
        assignCustomerToTable(state, cust, freeTable);
      }
    }

    for (let i = state.customers.length - 1; i >= 0; i--) {
      const c = state.customers[i];
      c.harassed = false;
      const personalImpMult = dayImpMult * (c.isSalaryman ? 2.1 : c.isStreamer ? 1.35 : 1.0);
      const isEnjo = c.isStreamer && c.impatience > 0.45 && c.state !== "leaving" && c.state !== "eating";

      if (isEnjo) {
        // 迷惑系配信者が炎上配信中！（通常の約3倍速でクレーム急上昇）
        state.anger += dt * 3.3;
      }

      // グルメ評論家がブチギレた瞬間の酷評ペナルティ（1人につき1回）
      if (c.isCritic && !c.criticPenalized && c.impatience >= 0.88 && c.state !== "leaving") {
        c.criticPenalized = true;
        state.anger += 15;
        global.FamiAudio.playDangerBuzz();
        addPopup(state, c.x, c.y - 34, "💥 評論家が酷評記事!! クレーム+15%!", "#ef4444", 18);
      }

      if (c.state === "waiting_seat") {
        const qIdx = state.waitingQueue.indexOf(c.id);
        const bx = 592 + Math.min(qIdx, 7) * 44;
        const by = 656;
        moveToward(c, bx, by, 130, dt);
        c.impatience = Math.min(1, c.impatience + dt * 0.045 * personalImpMult);
        if (c.impatience > 0.65 && !isEnjo) {
          state.anger += dt * (c.isSalaryman ? 1.35 : 0.9);
        }
      } else if (c.state === "to_table") {
        const table = state.tables[c.tableId];
        const arrived = moveToward(c, table.x, table.y - 34, 155, dt);
        if (arrived) {
          c.state = "waiting_food";
          c.impatience = Math.max(c.isSalaryman ? 0.25 : 0, c.impatience - 0.18);
          const dishesToOrder = c.orderDishes || c.members.map((m) => m.dishType);
          dishesToOrder.forEach((dishType) => {
            state.kitchenQueue.push({
              id: genId(),
              tableId: table.id,
              customerId: c.id,
              dishType,
            });
          });
        }
      } else if (c.state === "waiting_food") {
        c.impatience = Math.min(1, c.impatience + dt * 0.036 * personalImpMult);
        if (c.impatience > 0.7 && !isEnjo) {
          state.anger += dt * (c.isSalaryman ? 1.65 : 1.1);
        }
      } else if (c.state === "eating") {
        const table = state.tables[c.tableId];
        const nampa = table.nampaId ? state.nampas.find((n) => n.id === table.nampaId) : null;
        if (nampa && nampa.state === "harassing") {
          c.harassed = true;
          // 食事進行は停滞（クレーム加算は updateNampas 側で各迷惑客ごとに独立処理！）
          if (!nampa.shieldedByGuard) {
            c.impatience = Math.min(1, c.impatience + dt * 0.14);
          }
        } else {
          c.impatience = Math.max(0, c.impatience - dt * 0.08);
          const eatDuration = c.isFoodFighter
            ? 11.2
            : c.isSalaryman
            ? 4.2
            : c.isBigEater
            ? 8.0
            : c.isClubGroup
            ? 9.8
            : c.partySize === 1
            ? 6.2
            : c.partySize === 2
            ? 7.2
            : c.partySize === 3
            ? 8.2
            : 9.0;
          c.eatProgress += dt / eatDuration;
          if (c.eatProgress >= 1) {
            c.eatProgress = 1;
            // このテーブルに「卓上タブレット」があればテーブル会計をスキップして即レジへ！
            if (table.hasTablet) {
              completeTableCheck(state, table, c);
            } else {
              c.state = "waiting_check";
            }
          }
        }
      } else if (c.state === "waiting_check") {
        c.impatience = Math.min(1, c.impatience + dt * 0.045 * personalImpMult);
        if (c.impatience > 0.7 && !isEnjo) {
          state.anger += dt * (c.isSalaryman ? 1.7 : 1.2);
        }
      } else if (c.state === "checking") {
        // ウェイトレスが進行
      } else if (c.state === "to_register") {
        const qIdx = state.registerQueue.indexOf(c.id);
        const rx = POINTS.registerHead.x + (qIdx % 2 === 0 ? -18 : 18);
        const ry = POINTS.registerHead.y + Math.min(qIdx, 5) * 34;
        const arrived = moveToward(c, rx, ry, 145, dt);
        if (arrived) {
          c.state = "waiting_register";
        }
      } else if (c.state === "waiting_register") {
        const qIdx = state.registerQueue.indexOf(c.id);
        const rx = POINTS.registerHead.x + (qIdx % 2 === 0 ? -18 : 18);
        const ry = POINTS.registerHead.y + Math.min(qIdx, 5) * 34;
        moveToward(c, rx, ry, 120, dt);
        c.impatience = Math.min(1, c.impatience + dt * 0.05 * personalImpMult);
        if (c.impatience > 0.65 && !isEnjo) {
          state.anger += dt * (c.isSalaryman ? 1.85 : 1.35);
        }
      } else if (c.state === "leaving") {
        const arrived = moveToward(c, POINTS.exit.x, POINTS.exit.y, 180, dt);
        if (arrived) {
          state.customers.splice(i, 1);
        }
      }
    }
  }

  // ----- 厨房（キッチンスタッフ）更新 -----
  function updateKitchen(state, dt) {
    const lv = state.upgrades.kitchenLv;
    const cookDuration = lv === 1 ? 3.1 : lv === 2 ? 2.2 : lv === 3 ? 1.55 : 1.05;
    const batchSize = lv >= 4 ? 2 : 1;

    state.staff.kitchen.forEach((chef) => {
      if (chef.state === "idle") {
        // 清潔な皿がないと料理を作れない！
        if (state.kitchenQueue.length > 0 && state.cleanPlates > 0) {
          const takeCount = Math.min(batchSize, state.kitchenQueue.length, state.cleanPlates);
          chef.currentTickets = state.kitchenQueue.splice(0, takeCount);
          state.cleanPlates -= takeCount;
          chef.state = "cooking";
          chef.progress = 0;
        }
      } else if (chef.state === "cooking") {
        // コンロ故障中は調理速度が激減（店長激励オーラで+40%！）
        const stoveMult = state.breakdowns.kitchen > 0 ? 0.14 : 1.0;
        const motiveMult = chef.motivated ? 1.4 : 1.0;
        chef.progress += (dt / cookDuration) * stoveMult * motiveMult;
        if (chef.progress >= 1) {
          chef.currentTickets.forEach((ticket) => {
            state.readyDishes.push({
              id: ticket.id,
              tableId: ticket.tableId,
              customerId: ticket.customerId,
              dishType: ticket.dishType,
              claimedByWaitress: null,
            });
          });
          if (lv >= 4 && chef.currentTickets.length >= 2) {
            addBurst(state, chef.x, chef.y - 10, "#ff8c00", 8, 90);
            addPopup(state, chef.x, chef.y - 26, "🔥 2皿コンボ!", "#ffd166", 13);
          }
          chef.currentTickets = [];
          chef.progress = 0;
          chef.state = "idle";
        }
      }
    });
  }

  function checkoutCustomerAtRegister(state, cust, popupIdx = 0) {
    cust.state = "leaving";
    const members = cust.members || [{ dishType: cust.dishType || 0, isChild: false }];
    const partySize = cust.partySize || 1;
    const isBigEater = !!cust.isBigEater;
    const isFoodFighter = !!cust.isFoodFighter;
    const isClubGroup = !!cust.isClubGroup;
    let basePrice = 0;
    if (isFoodFighter) {
      const dishes = cust.orderDishes || [0, 1, 2, 0, 1, 2, 0, 1, 2, 0];
      dishes.forEach((dt) => {
        basePrice += 950 + (dt % 3) * 220;
      });
      basePrice += 3500; // フードファイター完食賞金！
    } else if (isBigEater) {
      const dishes = cust.orderDishes || [0, 1, 2];
      dishes.forEach((dt) => {
        basePrice += 950 + (dt % 3) * 220;
      });
      basePrice += 500; // 大食いボーナス！
    } else {
      members.forEach((m) => {
        basePrice += m.isChild ? 780 : 950 + (m.dishType % 3) * 220;
      });
      if (isClubGroup) basePrice += 1200; // 部活打ち上げボーナス！
      else if (partySize === 2) basePrice += 200;
      else if (partySize === 3) basePrice += 450;
      else if (partySize >= 4) basePrice += 700;
    }

    const tvMult = state.dailyEvent && state.dailyEvent.id === "tv_crew" ? 1.6 : 1.0;
    const earned = Math.round(basePrice * state.salesMultiplier * tvMult);
    state.sales += earned;
    state.wallet += earned;
    state.dailySales += earned;
    state.stats.totalServed += partySize;
    state.anger = Math.max(
      0,
      state.anger - (isFoodFighter ? 6.0 : isClubGroup ? 3.2 : isBigEater ? 1.8 : 0.9 + (partySize - 1) * 0.45)
    );

    // 特殊客の追加ボーナス／評価判定
    if (cust.isCritic) {
      if (cust.impatience < 0.48) {
        const tip = Math.round(3000 * state.salesMultiplier * tvMult);
        state.sales += tip;
        state.wallet += tip;
        state.dailySales += tip;
        state.anger = Math.max(0, state.anger - 12);
        addPopup(state, POINTS.registerHead.x, POINTS.registerHead.y - 46, `⭐ 評論家大絶賛! +¥${tip} & クレーム-12%!`, "#c084fc", 17);
        addXp(state, 42);
      } else if (!cust.criticPenalized && cust.impatience >= 0.72) {
        cust.criticPenalized = true;
        state.anger += 15;
        global.FamiAudio.playDangerBuzz();
        addPopup(state, POINTS.registerHead.x, POINTS.registerHead.y - 46, "💥 評論家が酷評! クレーム+15%!", "#ef4444", 17);
      }
    } else if (cust.isSalaryman && cust.impatience < 0.65) {
      const hurryTip = Math.round(400 * state.salesMultiplier * tvMult);
      state.sales += hurryTip;
      state.wallet += hurryTip;
      state.dailySales += hurryTip;
      addPopup(state, POINTS.registerHead.x, POINTS.registerHead.y - 44, `💼 助かった！チップ+¥${hurryTip}`, "#4cd97b", 13);
    }

    const prefix = isFoodFighter
      ? "🏆大食い王 "
      : isClubGroup
      ? "⚾部活6名 "
      : isBigEater
      ? "🍔大食い "
      : partySize >= 4
      ? "👨‍👩‍👧‍👦 "
      : partySize === 3
      ? "👨‍👩‍👧 "
      : partySize === 2
      ? "👥 "
      : "";
    addPopup(
      state,
      POINTS.registerHead.x,
      POINTS.registerHead.y - 24 - popupIdx * 18,
      `${prefix}+¥${earned.toLocaleString()}`,
      "#ffd166",
      isFoodFighter || isClubGroup || isBigEater || partySize >= 2 ? 16 : 15
    );
    const xpGain = Math.round(
      (isFoodFighter ? 95 : isClubGroup ? 62 : isBigEater ? 30 : 17 + (partySize - 1) * 9) * state.salesMultiplier
    );
    addXp(state, xpGain);
  }

  // ----- ウェイトレス更新 -----
  function updateWaitresses(state, dt) {
    const lv = state.upgrades.waitressLv;
    const baseMoveSpeed = lv === 1 ? 165 : lv === 2 ? 225 : lv === 3 ? 280 : 395;
    const maxCarry = lv <= 2 ? 1 : lv === 3 ? 2 : 3;
    const baseTableCheckTime = lv === 1 ? 1.45 : lv === 2 ? 1.0 : lv === 3 ? 0.65 : 0.24;
    const baseRegisterTime = lv === 1 ? 1.9 : lv === 2 ? 1.35 : lv === 3 ? 0.85 : 0.36;

    state.staff.waitress.forEach((w) => {
      const motive = w.motivated ? 1.4 : 1.0;
      const moveSpeed = baseMoveSpeed * motive;
      const tableCheckTime = baseTableCheckTime / motive;
      const registerTime = baseRegisterTime / motive;

      // レジ打ち専任スタッフ：レジに常駐して高速会計のみを行う
      if (w.isCashier) {
        const cashierTime = registerTime * 0.62;
        const arrived = moveToward(w, POINTS.registerStaff.x, POINTS.registerStaff.y, moveSpeed, dt);
        if (!arrived) {
          w.state = "to_register";
          return;
        }
        const readyIds = state.registerQueue.filter((id) => {
          const c = state.customers.find((x) => x.id === id);
          return c && c.state === "waiting_register";
        });
        if (readyIds.length === 0 || state.breakdowns.register > 0) {
          w.state = readyIds.length === 0 ? "idle" : "registering";
          if (readyIds.length === 0) w.workProgress = 0;
          return;
        }
        w.state = "registering";
        w.workProgress += dt / cashierTime;
        if (w.workProgress >= 1) {
          w.workProgress = 0;
          const batch = lv >= 4 ? 2 : 1;
          let count = 0;
          for (let b = 0; b < batch; b++) {
            const idx = state.registerQueue.findIndex((id) => {
              const c = state.customers.find((x) => x.id === id);
              return c && c.state === "waiting_register";
            });
            if (idx === -1) break;
            const cid = state.registerQueue.splice(idx, 1)[0];
            const cust = state.customers.find((c) => c.id === cid);
            if (cust) {
              checkoutCustomerAtRegister(state, cust, b);
              count += 1;
            }
          }
          if (count > 0) {
            global.FamiAudio.playRegister();
            addBurst(state, POINTS.registerStaff.x, POINTS.registerStaff.y + 10, "#ffd166", 7, 85);
          }
        }
        return;
      }

      // Lv.4 残像記録
      if (lv >= 4 && w.isMoving) {
        w.trailTimer += dt;
        if (w.trailTimer > 0.035) {
          w.trailTimer = 0;
          w.trail.push({ x: w.x, y: w.y });
          if (w.trail.length > 5) w.trail.shift();
        }
      } else if (w.trail.length > 0) {
        w.trail.shift();
      }

      if (w.state === "idle") {
        // 優先1: レジ待ち客がいる場合、レジ専任がおらず誰もレジに向かっていない時のみ「1名だけ」向かう
        const someoneAtRegister = state.staff.waitress.some(
          (other) => other.id !== w.id && (other.isCashier || other.state === "to_register" || other.state === "registering")
        );
        const waitingRegCust = state.registerQueue
          .map((id) => state.customers.find((c) => c.id === id))
          .find((c) => c && c.state === "waiting_register");

        if (!state.upgrades.hasCashier && waitingRegCust && !someoneAtRegister) {
          w.state = "to_register";
          w.workProgress = 0;
          return;
        }

        // 優先2: 配膳待ち料理がある
        const unclaimedDishes = state.readyDishes.filter((d) => !d.claimedByWaitress);
        if (unclaimedDishes.length > 0) {
          const take = unclaimedDishes.slice(0, maxCarry);
          take.forEach((d) => (d.claimedByWaitress = w.id));
          w.pendingDishes = take;
          w.state = "to_pass";
          return;
        }

        // 優先3: テーブルお会計待ちがある
        const checkCust = state.customers.find(
          (c) => c.state === "waiting_check" && !state.staff.waitress.some((o) => o.targetTableId === c.tableId)
        );
        if (checkCust) {
          w.targetTableId = checkCust.tableId;
          w.state = "to_check";
          return;
        }

        // 待機位置に戻る
        moveToward(w, w.homeX, w.homeY, moveSpeed * 0.75, dt);
      } else if (w.state === "to_pass") {
        const arrived = moveToward(w, POINTS.passCounter.x, POINTS.passCounter.y, moveSpeed, dt);
        if (arrived) {
          const ids = new Set((w.pendingDishes || []).map((d) => d.id));
          w.carryingDishes = [];
          for (let i = state.readyDishes.length - 1; i >= 0; i--) {
            if (ids.has(state.readyDishes[i].id)) {
              w.carryingDishes.push(state.readyDishes[i]);
              state.readyDishes.splice(i, 1);
            }
          }
          w.pendingDishes = [];
          w.state = w.carryingDishes.length > 0 ? "delivering" : "idle";
        }
      } else if (w.state === "delivering") {
        if (w.carryingDishes.length === 0) {
          w.state = "idle";
          return;
        }
        const dish = w.carryingDishes[0];
        const table = state.tables[dish.tableId];
        const reachBonus = lv >= 4 ? 48 : 10;
        const d = dist(w.x, w.y, table.x, table.y + 52);
        const arrived = d <= reachBonus || moveToward(w, table.x, table.y + 52, moveSpeed, dt);
        if (arrived) {
          w.carryingDishes.shift();
          const cust = state.customers.find((c) => c.id === dish.customerId);
          if (cust && cust.state === "waiting_food") {
            cust.dishesServed = (cust.dishesServed || 0) + 1;
            if (!cust.servedDishTypes) cust.servedDishTypes = [];
            cust.servedDishTypes.push(dish.dishType);
            global.FamiAudio.playOrderBell();
            addBurst(state, table.x, table.y, "#ffd166", 6, 70);
            if (cust.dishesServed >= (cust.orderCount || cust.partySize || 1)) {
              cust.state = "eating";
              cust.eatProgress = 0;
            }
          }
          if (w.carryingDishes.length === 0) {
            w.state = "idle";
          }
        }
      } else if (w.state === "to_check") {
        const table = state.tables[w.targetTableId];
        const cust = table ? state.customers.find((c) => c.id === table.customerId) : null;
        if (!cust || cust.state !== "waiting_check") {
          w.targetTableId = null;
          w.state = "idle";
          return;
        }
        const arrived = moveToward(w, table.x, table.y + 52, moveSpeed, dt);
        if (arrived) {
          cust.state = "checking";
          cust.checkProgress = 0;
          w.state = "checking";
        }
      } else if (w.state === "checking") {
        const table = state.tables[w.targetTableId];
        const cust = table ? state.customers.find((c) => c.id === table.customerId) : null;
        if (!cust || cust.state !== "checking") {
          w.targetTableId = null;
          w.state = "idle";
          return;
        }
        const checkMult = cust.isClubGroup
          ? 1.55
          : cust.isBigEater
          ? 1.35
          : cust.partySize === 1
          ? 1.0
          : cust.partySize === 2
          ? 1.15
          : cust.partySize === 3
          ? 1.3
          : 1.45;
        cust.checkProgress += dt / (tableCheckTime * checkMult);
        if (cust.checkProgress >= 1) {
          completeTableCheck(state, table, cust);

          // Lv.4 最終形態：範囲一括会計
          if (lv >= 4) {
            let extra = 0;
            state.tables.forEach((otherT) => {
              if (otherT.id === table.id || otherT.state !== "occupied") return;
              const oc = state.customers.find((c) => c.id === otherT.customerId);
              if (oc && oc.state === "waiting_check" && dist(table.x, table.y, otherT.x, otherT.y) <= 270) {
                completeTableCheck(state, otherT, oc);
                extra += 1;
              }
            });
            if (extra > 0) {
              addShockwave(state, table.x, table.y, "#ff8fab", 130, 4);
              addPopup(state, table.x, table.y - 36, `✨ 一括会計 +${extra + 1}卓!`, "#ff8fab", 15);
            }
          }

          w.targetTableId = null;
          w.state = "idle";
        }
      } else if (w.state === "to_register") {
        const arrived = moveToward(w, POINTS.registerStaff.x, POINTS.registerStaff.y, moveSpeed, dt);
        if (arrived) {
          w.state = "registering";
          w.workProgress = 0;
        }
      } else if (w.state === "registering") {
        const readyIds = state.registerQueue.filter((id) => {
          const c = state.customers.find((x) => x.id === id);
          return c && c.state === "waiting_register";
        });
        if (readyIds.length === 0) {
          w.state = "idle";
          w.workProgress = 0;
          return;
        }
        if (state.breakdowns.register > 0) {
          return; // レジ故障中はレジ打ち不可！
        }
        w.workProgress += dt / registerTime;
        if (w.workProgress >= 1) {
          w.workProgress = 0;
          const batch = lv >= 4 ? 2 : 1;
          let count = 0;
          for (let b = 0; b < batch; b++) {
            const idx = state.registerQueue.findIndex((id) => {
              const c = state.customers.find((x) => x.id === id);
              return c && c.state === "waiting_register";
            });
            if (idx === -1) break;
            const cid = state.registerQueue.splice(idx, 1)[0];
            const cust = state.customers.find((c) => c.id === cid);
            if (cust) {
              checkoutCustomerAtRegister(state, cust, b);
              count += 1;
            }
          }
          if (count > 0) {
            global.FamiAudio.playRegister();
            addBurst(state, POINTS.registerStaff.x, POINTS.registerStaff.y + 10, "#4cd97b", 7, 85);
          }
          // まだ行列があれば続ける、空ならidleへ
          if (state.registerQueue.length === 0) {
            w.state = "idle";
          }
        }
      }
    });
  }

  function completeTableCheck(state, table, cust) {
    table.state = "dirty";
    table.customerId = null;
    // 皿の総数を厳密に保存：提供した皿数と同じ枚数がテーブルに残る
    table.dirtyPlates = cust.dishesServed || cust.partySize || 1;
    table.claimedByPartTimer = null;

    cust.state = "to_register";
    cust.tableId = null;
    state.registerQueue.push(cust.id);
    addBurst(state, table.x, table.y - 10, "#fff3bf", 5, 65);
  }

  // ----- アルバイト（バッシング＆皿洗い＋スマホサボり）更新 -----
  function updatePartTimers(state, dt) {
    const lv = state.upgrades.partTimerLv;
    const baseMoveSpeed = lv === 1 ? 150 : lv === 2 ? 205 : lv === 3 ? 255 : 350;
    const baseBusTime = lv === 1 ? 1.15 : lv === 2 ? 0.72 : lv === 3 ? 0.4 : 0.14;
    const baseWashTime = lv === 1 ? 2.1 : lv === 2 ? 1.4 : lv === 3 ? 1.0 : 0.55;
    const washBatch = lv >= 4 ? 3 : lv === 3 ? 2 : 1; // Lv.4伝説のスーパーバイトは3皿同時手洗い！

    state.staff.partTimer.forEach((p) => {
      if (p.shoutTimer > 0) p.shoutTimer = Math.max(0, p.shoutTimer - dt);
      if (p.hustleTimer > 0) p.hustleTimer = Math.max(0, p.hustleTimer - dt);

      // サボり中はタップされるまでスマホを見続ける（ホールだと客の不満が溜まる！）
      if (p.state === "slacking") {
        p.isMoving = false;
        if (p.y > 174) {
          // ホール（客席エリア）でサボっていると客から見えて不満・クレームが上昇
          const visibleGuests = state.customers.filter((c) => c.state !== "leaving");
          if (visibleGuests.length > 0) {
            state.anger += dt * 1.65;
            visibleGuests.forEach((c) => {
              const cx = c.tableId !== null && state.tables[c.tableId] ? state.tables[c.tableId].x : c.x;
              const cy = c.tableId !== null && state.tables[c.tableId] ? state.tables[c.tableId].y : c.y;
              if (dist(p.x, p.y, cx, cy) <= 300) {
                c.impatience = Math.min(1, c.impatience + dt * 0.055);
              }
            });
          }
        }
        return;
      }

      // 定期的にスマホを見てサボる（Lv.4最大時は絶対にサボらない！）
      if (lv < 4 && Number.isFinite(p.slackCooldown)) {
        p.slackCooldown -= dt;
        if (p.slackCooldown <= 0) {
          p.resumeState = p.state;
          p.state = "slacking";
          p.isMoving = false;
          global.FamiAudio.playPhoneSlack();
          if (p.y > 174) {
            addPopup(state, p.x, p.y - 34, "💢 ホールでサボり中！客が不満!!", "#ff4757", 15);
          } else {
            addPopup(state, p.x, p.y - 34, "📱 洗い場でサボり中!", "#ffd166", 15);
          }
          return;
        }
      }

      const speedBoost = (p.hustleTimer > 0 ? 1.38 : 1.0) * (p.motivated ? 1.4 : 1.0);
      const moveSpeed = baseMoveSpeed * speedBoost;
      const busTime = baseBusTime / speedBoost;
      const washTime = baseWashTime / speedBoost;

      if (p.state === "idle") {
        // 清潔皿が少ない・またはシンクに皿が溜まっている場合は皿洗いを優先（食洗機Lv.3稼働時は回収寄り）
        if ((state.cleanPlates <= 3 && state.sinkDirtyDishes > 0) || (state.shop.dishwasherLv < 3 && state.sinkDirtyDishes >= 5)) {
          p.state = "to_wash";
          return;
        }

        // 片付け待ちテーブルを探す
        const dirtyTable = state.tables.find((t) => t.state === "dirty" && !t.claimedByPartTimer);
        if (dirtyTable) {
          dirtyTable.claimedByPartTimer = p.id;
          p.targetTableId = dirtyTable.id;
          p.state = "to_table";
          return;
        }

        // 未洗浄の皿があれば洗う
        if (state.sinkDirtyDishes > 0) {
          p.state = "to_wash";
          return;
        }

        moveToward(p, p.homeX, p.homeY, moveSpeed * 0.75, dt);
      } else if (p.state === "to_table") {
        const table = state.tables[p.targetTableId];
        if (!table || table.state !== "dirty") {
          p.targetTableId = null;
          p.state = "idle";
          return;
        }
        const arrived = moveToward(p, table.x, table.y + 40, moveSpeed, dt);
        if (arrived) {
          p.state = "bussing";
          p.workProgress = 0;
        }
      } else if (p.state === "bussing") {
        const table = state.tables[p.targetTableId];
        if (!table || table.state !== "dirty") {
          p.targetTableId = null;
          p.state = "idle";
          return;
        }
        p.workProgress += dt / busTime;
        if (p.workProgress >= 1) {
          p.carryingDirty = table.dirtyPlates || 1;
          table.dirtyPlates = 0;
          table.state = "clean";
          table.claimedByPartTimer = null;
          p.targetTableId = null;
          p.workProgress = 0;
          addBurst(state, table.x, table.y, "#48cae4", 7, 75);
          p.state = "to_sink";
        }
      } else if (p.state === "to_sink") {
        const arrived = moveToward(p, POINTS.sinkDrop.x, POINTS.sinkDrop.y, moveSpeed, dt);
        if (arrived) {
          state.sinkDirtyDishes += p.carryingDirty;
          p.carryingDirty = 0;
          p.state = "idle";
        }
      } else if (p.state === "to_wash") {
        const arrived = moveToward(p, POINTS.sinkWash.x, POINTS.sinkWash.y, moveSpeed, dt);
        if (arrived) {
          p.state = "washing";
          p.workProgress = 0;
        }
      } else if (p.state === "washing") {
        if (state.sinkDirtyDishes <= 0) {
          p.state = "idle";
          p.workProgress = 0;
          return;
        }
        if (state.breakdowns.sink > 0) {
          return; // 洗い場詰まり中は洗えない！
        }
        p.workProgress += dt / washTime;
        if (p.workProgress >= 1) {
          p.workProgress = 0;
          const washed = Math.min(state.sinkDirtyDishes, washBatch);
          state.sinkDirtyDishes -= washed;
          state.cleanPlates = Math.min(state.totalPlates, state.cleanPlates + washed);
          global.FamiAudio.playDishClean();
          addBurst(state, p.x, p.y - 12, "#90e0ef", 6, 70);
          // 清潔皿に余裕があり、要片付けテーブルがあれば回収へ戻る
          if (state.cleanPlates >= 4 && state.tables.some((t) => t.state === "dirty" && !t.claimedByPartTimer) && state.sinkDirtyDishes < 5) {
            p.state = "idle";
          }
        }
      }
    });
  }

  // ----- サービスお茶係更新（2日目〜イライラMAX客へお茶を届けてイライラ半減！） -----
  function updateTeaServers(state, dt) {
    const moveSpeed = 275;
    state.staff.teaServer.forEach((ts) => {
      if (ts.shoutTimer > 0) ts.shoutTimer = Math.max(0, ts.shoutTimer - dt);
      if (ts.cooldown > 0) {
        ts.cooldown = Math.max(0, ts.cooldown - dt);
        moveToward(ts, ts.homeX, ts.homeY, moveSpeed * 0.7, dt);
        return;
      }

      if (ts.state === "idle") {
        // イライラゲージがMAX（0.95以上）になったお客さんを探す
        const maxedCust = state.customers.find(
          (c) =>
            c.state !== "leaving" &&
            c.impatience >= 0.95 &&
            !state.staff.teaServer.some((other) => other.id !== ts.id && other.targetCustomerId === c.id)
        );
        if (maxedCust) {
          ts.targetCustomerId = maxedCust.id;
          ts.state = "serving";
        } else {
          moveToward(ts, ts.homeX, ts.homeY, moveSpeed * 0.65, dt);
        }
      } else if (ts.state === "serving") {
        const cust = state.customers.find((c) => c.id === ts.targetCustomerId);
        if (!cust || cust.state === "leaving" || cust.impatience < 0.6) {
          ts.targetCustomerId = null;
          ts.state = "idle";
          return;
        }
        const tx = cust.tableId !== null && state.tables[cust.tableId] ? state.tables[cust.tableId].x : cust.x;
        const ty = cust.tableId !== null && state.tables[cust.tableId] ? state.tables[cust.tableId].y + 44 : cust.y + 18;
        const arrived = dist(ts.x, ts.y, tx, ty) <= 28 || moveToward(ts, tx, ty, moveSpeed, dt);
        if (arrived) {
          // 熱いお茶をサービス → イライラゲージを半減！
          cust.impatience = cust.impatience * 0.5;
          global.FamiAudio.playOrderBell();
          addBurst(state, tx, ty - 18, "#4ade80", 9, 85);
          addPopup(state, tx, ty - 34, "🍵 お茶サービス！イライラ半減", "#4ade80", 14);
          ts.shoutText = "熱いお茶どうぞ🍵";
          ts.shoutTimer = 1.0;
          ts.targetCustomerId = null;
          ts.state = "idle";
          ts.cooldown = 1.1;
        }
      }
    });
  }

  // ----- ナンパ・ヤンキー・バイクヤンキー更新（それぞれ独立してクレームゲージを上昇！） -----
  function updateNampas(state, dt) {
    for (let i = state.nampas.length - 1; i >= 0; i--) {
      const n = state.nampas[i];
      const isBoss = n.kind === "boss_yankee";
      const isBiker = n.kind === "biker_yankee" || isBoss;
      const isYankee = n.kind === "yankee";

      if (n.state === "approaching") {
        // 店内を練り歩いている間もそれぞれクレームゲージを上昇させる！
        const walkAnger = isBoss ? 3.2 : isBiker ? 2.2 : isYankee ? 1.4 : 0.9;
        addAnger(state, dt * (n.shieldedByGuard ? walkAnger * 0.35 : walkAnger));

        const table = state.tables[n.targetTableId];
        const cust = table ? state.customers.find((c) => c.id === table.customerId) : null;
        if (!table || !cust || table.state !== "occupied" || (table.nampaId && table.nampaId !== n.id)) {
          n.state = "leaving";
          continue;
        }
        const approachSpeed = isBiker ? 195 : 128;
        const arrived = moveToward(n, table.x + 58, table.y - 18, approachSpeed, dt);
        if (arrived) {
          n.state = "harassing";
          table.nampaId = n.id;
        }
      } else if (n.state === "harassing") {
        // テーブルに絡んでいる間はさらに急上昇（Lv.3+警備のVIPガード中でも完全0にはならず70%減）
        const harassAnger = isBoss ? 5.6 : isBiker ? 4.6 : isYankee ? 3.6 : 2.8;
        addAnger(state, dt * (n.shieldedByGuard ? harassAnger * 0.3 : harassAnger));

        const table = state.tables[n.targetTableId];
        const cust = table ? state.customers.find((c) => c.id === table.customerId) : null;
        if (!table || !cust || table.state !== "occupied") {
          releaseNampaTable(state, n);
          n.state = "leaving";
        }
      } else if (n.state === "subdued") {
        // 制圧・格闘中も周囲がざわつき微増（警備1人だと他の迷惑客を放置している間に溜まる）
        const fightAnger = isBiker ? 1.0 : isYankee ? 0.65 : 0.4;
        state.anger += dt * fightAnger;
      } else if (n.state === "flying") {
        // Lv.4警備兵による店外吹っ飛ばし演出！
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        n.spin += 18 * dt;
        if (Math.random() < 0.6) {
          state.particles.push({
            x: n.x,
            y: n.y,
            vx: (Math.random() - 0.5) * 60,
            vy: (Math.random() - 0.5) * 60,
            size: 3 + Math.random() * 2,
            color: Math.random() < 0.5 ? "#ffd166" : "#ff6b35",
            life: 0.3,
            maxLife: 0.3,
          });
        }
        if (n.x < -80 || n.x > CANVAS_W + 80 || n.y < -80 || n.y > CANVAS_H + 80) {
          state.nampas.splice(i, 1);
        }
      } else if (n.state === "leaving") {
        const arrived = moveToward(n, POINTS.exit.x, POINTS.exit.y, 210, dt);
        if (arrived) {
          state.nampas.splice(i, 1);
        }
      }
    }
  }

  // ----- ガチクレーマー更新（警備兵無効・店長が蹴り飛ばして撃退！） -----
  function updateComplainers(state, dt) {
    for (let i = state.complainers.length - 1; i >= 0; i--) {
      const comp = state.complainers[i];
      if (comp.state === "entering") {
        const arrived = moveToward(comp, comp.targetX, comp.targetY, 135, dt);
        if (arrived) {
          comp.state = "raging";
        }
        addAnger(state, dt * 1.0);
      } else if (comp.state === "raging") {
        addAnger(state, dt * 3.0);
      } else if (comp.state === "flying") {
        comp.x += comp.vx * dt;
        comp.y += comp.vy * dt;
        comp.spin = (comp.spin || 0) + 18 * dt;
        if (comp.x < -80 || comp.x > CANVAS_W + 80 || comp.y < -80 || comp.y > CANVAS_H + 80) {
          state.complainers.splice(i, 1);
        }
      } else if (comp.state === "leaving") {
        const arrived = moveToward(comp, POINTS.exit.x, POINTS.exit.y, 190, dt);
        if (arrived) {
          state.complainers.splice(i, 1);
        }
      }
    }
  }

  function releaseNampaTable(state, nampa) {
    if (nampa.targetTableId !== null && state.tables[nampa.targetTableId]) {
      if (state.tables[nampa.targetTableId].nampaId === nampa.id) {
        state.tables[nampa.targetTableId].nampaId = null;
      }
    }
  }

  // ----- 警備兵更新（主人公と共有のHPゲージを直接減らす！2人同時なら2倍速！） -----
  function updateGuards(state, dt) {
    state.staff.guard.forEach((g) => {
      const lv = state.upgrades.guardLv;
      g.level = lv;
      if (g.shoutTimer > 0) g.shoutTimer = Math.max(0, g.shoutTimer - dt);

      const moveSpeed = lv === 1 ? 180 : lv === 2 ? 245 : lv === 3 ? 320 : 480;
      // 1人あたりの対敵HP減少速度（Lv.4も手応えのある撃退時間に調整・2人同時で2倍速！）
      const baseDps = lv === 1 ? 1.45 : lv === 2 ? 2.4 : lv === 3 ? 4.2 : 6.4;
      const guardDps = baseDps * (g.motivated ? 1.4 : 1.0);
      // Lv.2+ は出待ちブロック（入口出現直後から察知可能）
      const detectMaxY = lv >= 2 ? 685 : 590;

      if (g.state === "patrol") {
        // 未対処の敵を優先し、全員対処中なら一番警備が少ない敵へ加勢（2人同時で2倍速撃退！）
        const candidates = state.nampas.filter(
          (n) =>
            n.state === "harassing" ||
            n.state === "subdued" ||
            (n.state === "approaching" && n.y <= detectMaxY)
        );
        if (candidates.length > 0) {
          candidates.sort((a, b) => {
            const cntA = state.staff.guard.filter((o) => o.targetNampaId === a.id).length;
            const cntB = state.staff.guard.filter((o) => o.targetNampaId === b.id).length;
            if (cntA !== cntB) return cntA - cntB;
            return dist(g.x, g.y, a.x, a.y) - dist(g.x, g.y, b.x, b.y);
          });
          const target = candidates[0];
          g.targetNampaId = target.id;
          g.state = "chasing";
          if (lv >= 3) {
            target.shieldedByGuard = true;
          }
          global.FamiAudio.playWhistle();
          g.shoutText = lv >= 4 ? "逃がさねぇ!!" : lv >= 3 ? "VIP保護!" : "待て!!";
          g.shoutTimer = 0.9;
        } else {
          // 待機所で軽くパトロール
          const px = g.homeX + Math.sin(state.time * 1.4 + g.id) * 18;
          moveToward(g, px, g.homeY, moveSpeed * 0.45, dt);
        }
      } else if (g.state === "chasing") {
        const target = state.nampas.find((n) => n.id === g.targetNampaId);
        if (!target || target.state === "flying" || target.state === "leaving") {
          g.targetNampaId = null;
          g.state = "patrol";
          return;
        }
        if (lv >= 3) target.shieldedByGuard = true;

        const arrived = dist(g.x, g.y, target.x, target.y) < 38 || moveToward(g, target.x, target.y, moveSpeed, dt);
        if (arrived) {
          g.state = "handling";
          if (lv >= 3 && target.state !== "subdued") {
            target.state = "subdued";
            addShockwave(state, target.x, target.y, lv >= 4 ? "#ff6b35" : "#38bdf8", lv >= 4 ? 110 : 65, lv >= 4 ? 7 : 4);
          }
        }
      } else if (g.state === "handling") {
        const target = state.nampas.find((n) => n.id === g.targetNampaId);
        if (!target || target.state === "flying" || target.state === "leaving") {
          g.targetNampaId = null;
          g.workProgress = 0;
          g.state = "patrol";
          return;
        }
        // 敵の左右に分かれて囲む
        const offsetX = (g.id % 2 === 0 ? -20 : 20);
        moveToward(g, target.x + offsetX, target.y, moveSpeed, dt);

        // 主人公と同じ共有HPゲージを直接減らす！（2人同時なら2倍速！）
        target.hp -= dt * guardDps;
        g.workProgress = Math.max(0, Math.min(1, 1 - target.hp / target.maxHp));
        if (target.hp <= 0) {
          repelNampa(state, target, g, false);
          g.targetNampaId = null;
          g.workProgress = 0;
          g.state = "patrol";
        }
      }
    });
  }

  function repelNampa(state, nampa, guard = null, kickedByManager = false) {
    if (nampa.state === "flying" || nampa.state === "leaving") return;
    releaseNampaTable(state, nampa);
    nampa.claimedByGuard = null;
    const isBoss = nampa.kind === "boss_yankee";
    const isBiker = nampa.kind === "biker_yankee" || isBoss;
    const isYankee = nampa.kind === "yankee" || isBiker;
    if (isYankee) {
      state.stats.yankeeRepelled += 1;
    } else {
      state.stats.nampaRepelled += 1;
    }

    const clock = getClockInfo(state);
    const isUltimateGuard = guard && guard.level >= 4;
    const launchFlying = isUltimateGuard || kickedByManager;
    // 2日目以降のエンドレスでは撃退によるクレーム回復を無効化
    const canHealAnger = !(state.gameMode === "endless" && clock.day >= 2);

    if (launchFlying) {
      // Lv.4警備兵 または Lv.4武闘派店長の蹴り：店外へ吹っ飛ばし（画面揺れなし！）
      nampa.state = "flying";
      const ang = Math.atan2(POINTS.exit.y - nampa.y, POINTS.exit.x - nampa.x);
      nampa.vx = Math.cos(ang) * 920;
      nampa.vy = Math.sin(ang) * 920;

      global.FamiAudio.playSmash();
      addShockwave(state, nampa.x, nampa.y, kickedByManager ? "#ef4444" : "#ffd166", isBiker ? 180 : 140, 8);
      addShockwave(state, nampa.x, nampa.y, "#ffd166", isBiker ? 130 : 100, 5);
      addBurst(state, nampa.x, nampa.y, "#ffd166", isBiker ? 24 : 18, 240);
      addBurst(state, nampa.x, nampa.y, "#ff6b35", isBiker ? 16 : 10, 180);

      if (guard) {
        guard.shoutText = GUARD_SHOUTS_ULT[Math.floor(Math.random() * GUARD_SHOUTS_ULT.length)];
        guard.shoutTimer = 1.1;
      }

      state.customers.forEach((c) => {
        if (dist(c.x, c.y, nampa.x, nampa.y) <= 280) {
          c.impatience = Math.max(0, c.impatience - 0.35);
        }
      });
      if (canHealAnger) {
        state.anger = Math.max(0, state.anger - (isBiker ? 2.0 : isYankee ? 1.4 : 1.0));
      }
      addPopup(
        state,
        nampa.x,
        nampa.y - 18,
        kickedByManager
          ? "🥋 店長の烈風蹴り!! 退店!!"
          : isBoss
          ? "💥 総長撃破!!"
          : isBiker
          ? "💥 バイクごと吹っ飛ばし!!"
          : isYankee
          ? "💥 ヤンキー撃破!!"
          : "💥 吹っ飛ばし撃退!!",
        "#ffd166",
        isBiker ? 20 : 18
      );
      addXp(state, isBoss ? 80 : isBiker ? 50 : isYankee ? 30 : 20);
    } else {
      nampa.state = "leaving";
      if (guard) {
        guard.shoutText = GUARD_SHOUTS_STD[Math.floor(Math.random() * GUARD_SHOUTS_STD.length)];
        guard.shoutTimer = 0.9;
      }
      addBurst(state, nampa.x, nampa.y, "#38bdf8", 10, 120);
      addPopup(
        state,
        nampa.x,
        nampa.y - 20,
        isBoss ? "🚫 総長撃退!!" : isBiker ? "🚫 暴走族撃退!!" : isYankee ? "🚫 ヤンキー撃退!!" : "🚫 ナンパ撃退!",
        "#4ecdc4",
        15
      );
      if (canHealAnger) {
        state.anger = Math.max(0, state.anger - 0.6);
      }
      addXp(state, isBoss ? 60 : isBiker ? 36 : isYankee ? 20 : 12);
    }
  }

  // ----- エフェクト更新 -----
  function updateEffects(state, dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const pop = state.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) state.popups.splice(i, 1);
    }
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }
  }

  // ===== ローグライク 3択アップグレード =====
  function rollUpgrades(state, isOpeningDraft = false) {
    const eligible = UPGRADE_POOL.filter((u) => u.canOffer(state));
    const bottleneck = detectBottleneck(state);

    // シャッフル
    const shuffled = [...eligible].sort(() => Math.random() - 0.5);
    const chosen = [];

    if (isOpeningDraft) {
      // 開店前ボーナス：役割が被らないように3つ選んで戦略の幅を出す
      const usedRoles = new Set();
      for (const u of shuffled) {
        if (chosen.length >= 3) break;
        if (!usedRoles.has(u.role) || u.id === "cashier_hire") {
          chosen.push(u);
          usedRoles.add(u.id === "cashier_hire" ? "cashier" : u.role);
        }
      }
      for (const u of shuffled) {
        if (chosen.length >= 3) break;
        if (!chosen.includes(u)) chosen.push(u);
      }
      return chosen.slice(0, 3);
    }

    // 序盤（最初の強化または2回目）に警備兵が未解放なら必ず候補に含める
    if (state.upgrades.guardLv === 0 && state.upgradesPicked <= 2) {
      const guardCard = shuffled.find((u) => u.id === "guard_lv");
      if (guardCard) {
        chosen.push(guardCard);
      }
    }

    // 2日目でお茶係がまだ0名なら優先して候補に混ぜる
    if (state.gameMode === "endless" && getClockInfo(state).day >= 2 && state.staff.teaServer.length === 0) {
      const teaCard = shuffled.find((u) => u.id === "tea_server_hire" && !chosen.includes(u));
      if (teaCard && chosen.length < 3) {
        chosen.push(teaCard);
      }
    }

    // レジ混雑時でレジ専任が未導入なら優先して候補に混ぜる
    if (state.registerQueue.length >= 3 && !state.upgrades.hasCashier) {
      const cashierCard = shuffled.find((u) => u.id === "cashier_hire" && !chosen.includes(u));
      if (cashierCard && chosen.length < 3) {
        chosen.push(cashierCard);
      }
    }

    // ボトルネック解決カードを1枚優先して混ぜる
    if (bottleneck.key !== "none") {
      const fixCard = shuffled.find((u) => u.bottleneckKey === bottleneck.key && !chosen.includes(u));
      if (fixCard && chosen.length < 3) {
        chosen.push(fixCard);
      }
    }

    // 残りをランダムに埋める（なるべく役割が被らないように）
    for (const u of shuffled) {
      if (chosen.length >= 3) break;
      if (!chosen.includes(u)) {
        chosen.push(u);
      }
    }

    return chosen.slice(0, 3);
  }

  function openUpgradeModal(state, opts = {}) {
    const isOpeningDraft = !!opts.isOpeningDraft;
    state.mode = "upgrade";
    state.currentChoices = rollUpgrades(state, isOpeningDraft);
    // 誤クリック防止：モーダル出現から0.5秒間は選択ロック！
    state.upgradeLockUntil = isOpeningDraft ? 0 : performance.now() + 500;
    global.FamiAudio.playLevelUp();

    const bottleneck = detectBottleneck(state);
    if (isOpeningDraft) {
      dom.upgradeBadge.textContent = "🌟 OPENING DRAFT! 開店前ボーナス";
      dom.upgradeTitle.textContent = "開店前ブースト！最初の強化を1つ選ぼう";
      dom.upgradeAdvice.textContent = "開店ダッシュの戦略を選択してください（選択後に営業スタート！）";
    } else {
      dom.upgradeBadge.textContent = "LEVEL UP! 営業強化タイム";
      dom.upgradeTitle.textContent = `評判 Lv.${state.rank} 到達！強化を1つ選んでください`;
      dom.upgradeAdvice.textContent = `店長メモ：${bottleneck.text}`;
    }
    dom.upgradeCards.innerHTML = "";

    state.currentChoices.forEach((u, idx) => {
      const info = u.getDisplay(state);
      const isRecommended = !isOpeningDraft && bottleneck.key !== "none" && u.bottleneckKey === bottleneck.key;

      const card = document.createElement("button");
      card.className =
        "upgrade-card" +
        (info.ultimate ? " ultimate" : info.cursed ? " cursed" : isRecommended ? " recommended" : "") +
        (!isOpeningDraft ? " locked-guard" : "");
      card.innerHTML = `
        <div class="card-top-tags">
          <span class="card-cat">${u.category}</span>
          ${
            info.ultimate
              ? '<span class="card-tag-ult">✨ 最終形態へ覚醒!!</span>'
              : info.cursed
              ? '<span class="card-tag-risk">⚠️ ハイリスク</span>'
              : isRecommended
              ? '<span class="card-tag-hot">🔥 ボトルネック解消</span>'
              : ""
          }
        </div>
        <div class="card-icon">${u.icon}</div>
        <div class="card-title">${info.title}</div>
        <div class="card-lv-transition">${info.lvText}</div>
        <div class="card-desc">${info.desc}</div>
        <div class="card-key">クリック または [${idx + 1}] キー</div>
      `;
      card.addEventListener("click", () => selectUpgrade(state, idx));
      dom.upgradeCards.appendChild(card);
    });

    if (!isOpeningDraft) {
      setTimeout(() => {
        dom.upgradeCards.querySelectorAll(".locked-guard").forEach((el) => el.classList.remove("locked-guard"));
      }, 500);
    }

    showOverlay("upgrade");
  }

  function selectUpgrade(state, idx) {
    if (state.mode !== "upgrade") return;
    if (performance.now() < state.upgradeLockUntil) return; // 誤クリック防止ガード！
    const u = state.currentChoices[idx];
    if (!u) return;

    const displayInfo = u.getDisplay(state);
    const triggeredUltimate = u.apply(state);
    state.upgradesPicked += 1;
    state.currentChoices = [];

    if (triggeredUltimate) {
      global.FamiAudio.playUltimateAwaken();
      triggerShake(state, 10, 0.25);
      addPopup(state, CANVAS_W / 2, 260, `✨ ${displayInfo.title} 覚醒!!`, "#ffd166", 24);
      addShockwave(state, CANVAS_W / 2, 340, "#ffd166", 260, 8);
    } else {
      global.FamiAudio.playOrderBell();
    }

    state.mode = "playing";
    showOverlay(null);

    if (state.pendingOpeningStart) {
      state.pendingOpeningStart = false;
      // 開店直後に2組すぐ来店させてテンポよく開始
      spawnCustomer(state);
      spawnCustomer(state);
    }

    updateHud(state);
  }

  // ===== 終了処理 =====
  function finishGame(state, isClear, reason = null) {
    state.mode = isClear ? "clear" : "gameover";
    const clock = getClockInfo(state);

    if (reason === "pc_incomplete") {
      global.FamiAudio.playGameOver();
      dom.resultBadge.textContent = "💻 PC集計未完了… GAME OVER";
      dom.resultBadge.classList.add("fail");
      dom.resultTitle.textContent =
        state.gameMode === "endless"
          ? `${clock.completedDays}日勤務でPC締め処理失敗…`
          : "22:00 閉店！しかしPC集計が終わらず失敗…";
      dom.resultDesc.textContent = `レジ横のPC作業が ${Math.floor(state.pcTaskProgress * 100)}% で時間切れになりました！店長をPCに戻して100%完了させよう！`;
      dom.resTimeLabel.textContent = state.gameMode === "endless" ? "連続勤務記録 / PC進捗" : "到達時刻 / PC進捗";
      dom.resTime.textContent =
        state.gameMode === "endless"
          ? `${clock.completedDays}日 (PC ${Math.floor(state.pcTaskProgress * 100)}%)`
          : `${clock.text} (PC ${Math.floor(state.pcTaskProgress * 100)}%)`;
    } else if (state.gameMode === "endless") {
      global.FamiAudio.playGameOver();
      dom.resultBadge.textContent = "♾️ エンドレス勤務終了";
      dom.resultBadge.classList.toggle("fail", clock.completedDays === 0);
      dom.resultTitle.textContent = `記録：${clock.completedDays}日と${clock.hoursInShift}時間 連続勤務！`;
      dom.resultDesc.textContent =
        clock.completedDays >= 2
          ? "驚異の24時間シフト耐久力！伝説のファミレス店長です！"
          : clock.completedDays >= 1
          ? "見事24時間フルシフトを達成！次はさらなる連勤記録を目指そう！"
          : "24時間営業の洗礼を受けました…！警備兵や皿洗い強化で1日突破を目指そう！";
      dom.resTimeLabel.textContent = "連続勤務記録 / 到達時刻";
      dom.resTime.textContent = `${clock.completedDays}日${clock.hoursInShift}時間 (${clock.text})`;
    } else if (isClear) {
      global.FamiAudio.playGameClear();
      dom.resultBadge.textContent = "🎉 営業大成功！CLEAR";
      dom.resultBadge.classList.remove("fail");
      dom.resultTitle.textContent = "22:00 閉店！見事に店を回し切りました！";
      dom.resultDesc.textContent =
        state.anger < 35
          ? "神オペレーション！お客様も大満足の伝説的な一日でした！"
          : "怒涛のラッシュを耐え抜き、無事閉店まで営業を守り抜きました！";
      dom.resTimeLabel.textContent = "到達時刻 / クレーム";
      dom.resTime.textContent = `${clock.text} / ${Math.round(state.anger)}%`;
    } else {
      global.FamiAudio.playGameOver();
      dom.resultBadge.textContent = "💥 クレーム炎上… GAME OVER";
      dom.resultBadge.classList.add("fail");
      dom.resultTitle.textContent = `${clock.text} 営業継続不能…`;
      dom.resultDesc.textContent = "怒り・クレームゲージが100%に達してしまいました。ボトルネック対策や警備兵の育成を見直してリベンジしよう！";
      dom.resTimeLabel.textContent = "到達時刻 / クレーム";
      dom.resTime.textContent = `${clock.text} / ${Math.round(state.anger)}%`;
    }

    dom.resSales.textContent = `¥${state.sales.toLocaleString()}`;
    dom.resCustomers.textContent = `${state.stats.totalArrived}人 / ${state.stats.totalServed}人`;
    dom.resNampa.textContent = `${state.stats.nampaRepelled} / ${state.stats.yankeeRepelled}`;

    const chips = [
      { label: `🍳 キッチン ${state.staff.kitchen.length}名 Lv.${state.upgrades.kitchenLv}`, ult: state.upgrades.kitchenLv >= 4 },
      {
        label: `🍽️ ウェイトレス ${state.staff.waitress.filter((w) => !w.isCashier).length}名${state.upgrades.hasCashier ? "+レジ専任" : ""} Lv.${state.upgrades.waitressLv}`,
        ult: state.upgrades.waitressLv >= 4,
      },
      { label: `🫧 バイト ${state.staff.partTimer.length}名 Lv.${state.upgrades.partTimerLv}`, ult: state.upgrades.partTimerLv >= 4 },
      {
        label:
          state.upgrades.guardLv === 0
            ? "🕶️ 警備兵 未解放"
            : `🕶️ 警備兵 ${state.staff.guard.length}名 Lv.${state.upgrades.guardLv}`,
        ult: state.upgrades.guardLv >= 4,
      },
    ];
    dom.resultBuild.innerHTML = chips
      .map((ch) => `<span class="build-chip${ch.ult ? " ult" : ""}">${ch.label}${ch.ult ? " ★MAX" : ""}</span>`)
      .join("");

    showOverlay("result");
    updateHud(state);
  }

  // ===== 🛒 店舗設備ショップ =====
  function renderShopModal(state) {
    dom.shopWallet.textContent = `¥${state.wallet.toLocaleString()}`;
    dom.shopItems.innerHTML = "";
    SHOP_ITEMS.forEach((item) => {
      const maxed = item.isMaxed(state);
      const price = item.getPrice(state);
      const canBuy = !maxed && state.wallet >= price;

      const btn = document.createElement("button");
      btn.className = "shop-item" + (maxed ? " maxed" : "");
      btn.disabled = !canBuy;
      btn.innerHTML = `
        <div class="shop-item-top">
          <span class="shop-item-icon">${item.icon}</span>
          <span class="shop-item-price">${maxed ? "MAX" : "¥" + price.toLocaleString()}</span>
        </div>
        <div class="shop-item-name">${item.name}</div>
        <div class="shop-item-lv">${item.getLvText(state)}</div>
        <div class="shop-item-desc">${item.desc}</div>
      `;
      btn.addEventListener("click", () => {
        if (item.isMaxed(state) || state.wallet < price) return;
        state.wallet -= price;
        item.buy(state);
        global.FamiAudio.playPurchase();
        renderShopModal(state);
        updateHud(state);
      });
      dom.shopItems.appendChild(btn);
    });
  }

  function openShopModal(state) {
    if (state.mode !== "playing") return;
    state.mode = "shop";
    renderShopModal(state);
    showOverlay("shop");
  }

  function closeShopModal(state) {
    if (state.mode !== "shop") return;
    state.mode = "playing";
    showOverlay(null);
    updateHud(state);
  }

  // ===== キャンバスクリック操作：タップした場所へ主人公（店長）が駆けつける！ =====
  function handleCanvasClick(evt) {
    if (gameState.mode !== "playing") return;
    global.FamiAudio.unlock();

    // object-fit: contain による上下・左右の黒余白を除いた実描画領域で正確に座標変換
    const rect = dom.canvas.getBoundingClientRect();
    const canvasAspect = CANVAS_W / CANVAS_H;
    const rectAspect = rect.width / rect.height;
    let drawW = rect.width;
    let drawH = rect.height;
    let offsetX = 0;
    let offsetY = 0;
    if (rectAspect > canvasAspect) {
      drawW = rect.height * canvasAspect;
      offsetX = (rect.width - drawW) / 2;
    } else {
      drawH = rect.width / canvasAspect;
      offsetY = (rect.height - drawH) / 2;
    }

    let mx = Math.max(36, Math.min(CANVAS_W - 36, ((evt.clientX - rect.left - offsetX) / drawW) * CANVAS_W));
    let my = Math.max(88, Math.min(CANVAS_H - 36, ((evt.clientY - rect.top - offsetY) / drawH) * CANVAS_H));

    // 右上のPCデスク／PC吹き出し付近をタップした場合は確実にPC作業位置へ誘導
    if (mx >= 1040 && mx <= 1185 && my <= 195) {
      mx = POINTS.pcDesk.x;
      my = POINTS.pcDesk.y;
    }

    gameState.manager.targetX = mx;
    gameState.manager.targetY = my;
    gameState.manager.hasMoveTarget = true;
    addBurst(gameState, mx, my, "#38bdf8", 4, 55);
  }

  // ===== DOM & HUD管理 =====
  const dom = {
    canvas: document.getElementById("game-canvas"),
    clockLabel: document.getElementById("hud-clock-label"),
    clock: document.getElementById("hud-clock"),
    phase: document.getElementById("hud-phase"),
    timeBar: document.getElementById("hud-time-bar"),
    eventTag: document.getElementById("hud-event-tag"),
    sales: document.getElementById("hud-sales"),
    quota: document.getElementById("hud-quota"),
    rank: document.getElementById("hud-rank"),
    xpBar: document.getElementById("hud-xp-bar"),
    angerCard: document.querySelector(".anger-card"),
    angerText: document.getElementById("hud-anger-text"),
    angerBar: document.getElementById("hud-anger-bar"),
    bottleneck: document.getElementById("hud-bottleneck"),
    counters: document.getElementById("hud-counters"),

    rosterManager: document.getElementById("roster-manager"),
    rosterKitchen: document.getElementById("roster-kitchen"),
    rosterWaitress: document.getElementById("roster-waitress"),
    rosterPartTimer: document.getElementById("roster-parttimer"),
    rosterGuard: document.getElementById("roster-guard"),

    statManagerLv: document.getElementById("stat-manager-lv"),
    statPcPct: document.getElementById("stat-pc-pct"),
    hudPcBar: document.getElementById("hud-pc-bar"),
    statKitchenCnt: document.getElementById("stat-kitchen-cnt"),
    statKitchenLv: document.getElementById("stat-kitchen-lv"),
    statWaitressCnt: document.getElementById("stat-waitress-cnt"),
    statWaitressLv: document.getElementById("stat-waitress-lv"),
    statPartTimerCnt: document.getElementById("stat-parttimer-cnt"),
    statPartTimerLv: document.getElementById("stat-parttimer-lv"),
    statGuardCnt: document.getElementById("stat-guard-cnt"),
    statGuardLv: document.getElementById("stat-guard-lv"),

    btnShop: document.getElementById("btn-shop"),
    btnSpeed: document.getElementById("btn-speed"),
    btnPause: document.getElementById("btn-pause"),
    btnMute: document.getElementById("btn-mute"),

    overlayTitle: document.getElementById("overlay-title"),
    overlayTasks: document.getElementById("overlay-tasks"),
    overlayUpgrade: document.getElementById("overlay-upgrade"),
    overlayShop: document.getElementById("overlay-shop"),
    overlayPause: document.getElementById("overlay-pause"),
    overlayResult: document.getElementById("overlay-result"),

    btnStart: document.getElementById("btn-start"),
    btnStartFast: document.getElementById("btn-start-fast"),
    btnStartEndless: document.getElementById("btn-start-endless"),
    btnOpenTasks: document.getElementById("btn-open-tasks"),
    btnCloseTasks: document.getElementById("btn-close-tasks"),
    btnCloseShop: document.getElementById("btn-close-shop"),
    shopWallet: document.getElementById("shop-wallet"),
    shopItems: document.getElementById("shop-items"),
    btnResume: document.getElementById("btn-resume"),
    btnRestartPause: document.getElementById("btn-restart-pause"),
    btnToTitlePause: document.getElementById("btn-to-title-pause"),
    btnRetry: document.getElementById("btn-retry"),
    btnToTitle: document.getElementById("btn-to-title"),

    upgradeBadge: document.getElementById("upgrade-badge"),
    upgradeTitle: document.getElementById("upgrade-title"),
    upgradeAdvice: document.getElementById("upgrade-advice"),
    upgradeCards: document.getElementById("upgrade-cards"),

    resultBadge: document.getElementById("result-badge"),
    resultTitle: document.getElementById("result-title"),
    resultDesc: document.getElementById("result-desc"),
    resSales: document.getElementById("res-sales"),
    resCustomers: document.getElementById("res-customers"),
    resNampa: document.getElementById("res-nampa"),
    resTimeLabel: document.getElementById("res-time-label"),
    resTime: document.getElementById("res-time"),
    resultBuild: document.getElementById("result-build"),
  };

  const ctx = dom.canvas.getContext("2d");
  let currentDpr = 1;

  // Retina / HiDPI ディスプレイでもくっきり高画質で描画するための解像度設定
  function syncCanvasResolution() {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const targetW = Math.round(CANVAS_W * dpr);
    const targetH = Math.round(CANVAS_H * dpr);
    if (dom.canvas.width !== targetW || dom.canvas.height !== targetH) {
      dom.canvas.width = targetW;
      dom.canvas.height = targetH;
    }
    currentDpr = dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
  }
  syncCanvasResolution();
  window.addEventListener("resize", syncCanvasResolution);

  let lastShiftDuration = 210;
  let lastGameMode = "normal";
  let gameState = createInitialState(lastShiftDuration, lastGameMode);

  function showOverlay(name) {
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    const map = [
      ["title", dom.overlayTitle],
      ["tasks", dom.overlayTasks],
      ["upgrade", dom.overlayUpgrade],
      ["shop", dom.overlayShop],
      ["paused", dom.overlayPause],
      ["result", dom.overlayResult],
    ];
    map.forEach(([key, el]) => {
      const active = name === key;
      el.classList.toggle("visible", active);
      el.setAttribute("aria-hidden", active ? "false" : "true");
      el.inert = !active;
    });
  }

  function updateHud(state) {
    const clock = getClockInfo(state);
    dom.clockLabel.textContent =
      state.gameMode === "endless"
        ? `♾️ 24時間営業 (勤務:${clock.completedDays}日${clock.hoursInShift}h)`
        : "営業時間 (11:00→22:00)";
    dom.clock.textContent = clock.text;
    dom.phase.textContent = clock.phase;
    dom.phase.classList.toggle("rush", clock.isRush);
    dom.timeBar.style.width = `${(clock.ratio * 100).toFixed(1)}%`;
    dom.eventTag.textContent = state.dailyEvent ? state.dailyEvent.badge : "";

    dom.sales.textContent = `¥${state.wallet.toLocaleString()}`;
    if (state.gameMode === "endless") {
      const met = state.dailySales >= state.dailyQuota;
      dom.quota.textContent = met
        ? `✓ ノルマ達成! (本日¥${state.dailySales.toLocaleString()})`
        : `日次ノルマ: ¥${state.dailySales.toLocaleString()} / ¥${state.dailyQuota.toLocaleString()}`;
      dom.quota.classList.toggle("met", met);
    } else {
      dom.quota.textContent = `総売上: ¥${state.sales.toLocaleString()}`;
      dom.quota.classList.remove("met");
    }

    const canBuySomething = SHOP_ITEMS.some((it) => !it.isMaxed(state) && state.wallet >= it.getPrice(state));
    dom.btnShop.classList.toggle("can-buy", canBuySomething && state.mode === "playing");
    dom.rank.textContent = `Lv.${state.rank}`;
    dom.xpBar.style.width = `${Math.min(100, (state.xp / state.xpToNext) * 100).toFixed(1)}%`;

    const angerPct = Math.round(state.anger);
    dom.angerText.textContent = `${angerPct}%`;
    dom.angerBar.style.width = `${Math.min(100, state.anger).toFixed(1)}%`;
    dom.angerCard.classList.toggle("danger", state.anger >= 70);

    const bn = detectBottleneck(state);
    dom.bottleneck.textContent = bn.text;
    dom.bottleneck.className = "bottleneck-hint" + (bn.level === "crit" ? " crit" : bn.level === "warn" ? " warn" : "");

    const pcPct = Math.floor(state.pcTaskProgress * 100);
    dom.statManagerLv.textContent = state.upgrades.managerLv >= 4 ? "MAX" : `Lv.${state.upgrades.managerLv}`;
    dom.rosterManager.classList.toggle("maxed", state.upgrades.managerLv >= 4);
    dom.statPcPct.textContent = pcPct >= 100 ? "💻PC完了 ✓" : `💻必須PC ${pcPct}%`;
    dom.statPcPct.classList.toggle("done", pcPct >= 100);
    dom.statPcPct.classList.toggle("urgent", pcPct < 100 && clock.ratio >= 0.65);
    if (dom.hudPcBar) {
      dom.hudPcBar.style.width = `${Math.min(100, pcPct)}%`;
    }

    dom.statKitchenCnt.textContent = state.staff.kitchen.length;
    dom.statKitchenLv.textContent = state.upgrades.kitchenLv >= 4 ? "MAX" : `Lv.${state.upgrades.kitchenLv}`;
    dom.rosterKitchen.classList.toggle("maxed", state.upgrades.kitchenLv >= 4);

    const hallWaitressCnt = state.staff.waitress.filter((w) => !w.isCashier).length;
    dom.statWaitressCnt.textContent = state.upgrades.hasCashier ? `${hallWaitressCnt}名+レジ` : `${hallWaitressCnt}名`;
    dom.statWaitressLv.textContent = state.upgrades.waitressLv >= 4 ? "MAX" : `Lv.${state.upgrades.waitressLv}`;
    dom.rosterWaitress.classList.toggle("maxed", state.upgrades.waitressLv >= 4);

    dom.statPartTimerCnt.textContent = state.staff.partTimer.length;
    dom.statPartTimerLv.textContent = state.upgrades.partTimerLv >= 4 ? "MAX" : `Lv.${state.upgrades.partTimerLv}`;
    dom.rosterPartTimer.classList.toggle("maxed", state.upgrades.partTimerLv >= 4);

    dom.statGuardCnt.textContent = state.staff.guard.length;
    dom.statGuardLv.textContent =
      state.upgrades.guardLv === 0 ? "未解放" : state.upgrades.guardLv >= 4 ? "MAX" : `Lv.${state.upgrades.guardLv}`;
    dom.rosterGuard.classList.toggle("locked", state.upgrades.guardLv === 0);
    dom.rosterGuard.classList.toggle("maxed", state.upgrades.guardLv >= 4);

    dom.counters.textContent = `来客: ${state.stats.totalArrived} | 会計: ${state.stats.totalServed} | 皿: ${state.cleanPlates}/${state.totalPlates} | 席: ${state.activeTableCount}卓 | 撃退: ${state.stats.nampaRepelled}/${state.stats.yankeeRepelled}`;
  }

  function startGame(duration, gameMode = "normal") {
    lastShiftDuration = duration;
    lastGameMode = gameMode;
    global.FamiAudio.unlock();
    gameState = createInitialState(duration, gameMode);
    gameState.pendingOpeningStart = true;
    dom.btnSpeed.textContent = "1.0x";
    updateHud(gameState);
    // ゲーム開始時に最初のアップグレードを1つ選択してから開店
    openUpgradeModal(gameState, { isOpeningDraft: true });
  }

  // ===== イベントリスナー =====
  dom.canvas.addEventListener("click", handleCanvasClick);
  dom.btnStart.addEventListener("click", () => startGame(210, "normal"));
  dom.btnStartFast.addEventListener("click", () => startGame(120, "fast"));
  dom.btnStartEndless.addEventListener("click", () => startGame(ENDLESS_DAY_SECONDS, "endless"));
  dom.btnRetry.addEventListener("click", () => startGame(lastShiftDuration, lastGameMode));
  dom.btnRestartPause.addEventListener("click", () => startGame(lastShiftDuration, lastGameMode));
  function returnToTitle() {
    gameState = createInitialState(lastShiftDuration, lastGameMode);
    dom.btnSpeed.textContent = "1.0x";
    showOverlay("title");
    updateHud(gameState);
  }

  dom.btnToTitle.addEventListener("click", returnToTitle);
  if (dom.btnToTitlePause) {
    dom.btnToTitlePause.addEventListener("click", returnToTitle);
  }
  if (dom.btnOpenTasks) {
    dom.btnOpenTasks.addEventListener("click", () => showOverlay("tasks"));
  }
  if (dom.btnCloseTasks) {
    dom.btnCloseTasks.addEventListener("click", () => showOverlay("title"));
  }

  dom.btnResume.addEventListener("click", () => {
    if (gameState.mode === "paused") {
      gameState.mode = "playing";
      showOverlay(null);
    }
  });

  dom.btnShop.addEventListener("click", () => {
    if (gameState.mode === "playing") openShopModal(gameState);
    else if (gameState.mode === "shop") closeShopModal(gameState);
  });
  dom.btnCloseShop.addEventListener("click", () => closeShopModal(gameState));

  dom.btnPause.addEventListener("click", () => {
    if (gameState.mode === "playing") {
      gameState.mode = "paused";
      showOverlay("paused");
    } else if (gameState.mode === "paused") {
      gameState.mode = "playing";
      showOverlay(null);
    }
  });

  dom.btnSpeed.addEventListener("click", () => {
    const speeds = [1, 1.5, 2];
    const next = speeds[(speeds.indexOf(gameState.speedMultiplier) + 1) % speeds.length];
    gameState.speedMultiplier = next;
    dom.btnSpeed.textContent = `${next.toFixed(1)}x`;
  });

  dom.btnMute.addEventListener("click", () => {
    const muted = global.FamiAudio.toggleMute();
    dom.btnMute.textContent = muted ? "🔇" : "🔊";
  });

  // スマホでもワンタッチでPC机へ戻れるように店長ピルにタップ帰還を設定
  if (dom.rosterManager) {
    dom.rosterManager.title = "タップで店長がPC作業へ戻る [P]";
    dom.rosterManager.addEventListener("click", () => {
      if (gameState.mode !== "playing") return;
      gameState.manager.targetX = POINTS.pcDesk.x;
      gameState.manager.targetY = POINTS.pcDesk.y;
      gameState.manager.hasMoveTarget = true;
      addBurst(gameState, POINTS.pcDesk.x, POINTS.pcDesk.y, "#38bdf8", 5, 55);
    });
  }

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    keysDown.add(k);

    if (gameState.mode === "upgrade") {
      if (e.key === "1") selectUpgrade(gameState, 0);
      if (e.key === "2") selectUpgrade(gameState, 1);
      if (e.key === "3") selectUpgrade(gameState, 2);
    } else if (k === "b") {
      if (gameState.mode === "playing") openShopModal(gameState);
      else if (gameState.mode === "shop") closeShopModal(gameState);
    } else if (k === "p" && gameState.mode === "playing") {
      // [P]キーでワンタッチでレジ横PCへ帰還！
      gameState.manager.targetX = POINTS.pcDesk.x;
      gameState.manager.targetY = POINTS.pcDesk.y;
      gameState.manager.hasMoveTarget = true;
      addBurst(gameState, POINTS.pcDesk.x, POINTS.pcDesk.y, "#38bdf8", 5, 55);
    } else if (e.key === "Escape") {
      if (dom.overlayTasks && dom.overlayTasks.classList.contains("visible")) {
        showOverlay("title");
      } else if (gameState.mode === "shop") {
        closeShopModal(gameState);
      } else if (gameState.mode === "playing") {
        gameState.mode = "paused";
        showOverlay("paused");
      } else if (gameState.mode === "paused") {
        gameState.mode = "playing";
        showOverlay(null);
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    keysDown.delete(e.key.toLowerCase());
  });
  window.addEventListener("blur", () => keysDown.clear());

  // ===== requestAnimationFrame メインループ（deltaTime補正） =====
  let lastTimestamp = performance.now();
  let hudAccum = 0;

  function frame(now) {
    const rawDt = (now - lastTimestamp) / 1000;
    lastTimestamp = now;
    const clampedDt = Math.min(rawDt, 0.05); // タブ切替後のスパイク防止

    if (gameState.mode === "playing") {
      updateSimulation(gameState, clampedDt * gameState.speedMultiplier);
      hudAccum += clampedDt;
      if (hudAccum >= 0.1) {
        hudAccum = 0;
        updateHud(gameState);
      }
    } else {
      // タイトル画面やポーズ中も背景アニメのみ軽微に進める
      gameState.time += clampedDt * 0.4;
    }

    ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    global.FamiRenderer.render(ctx, gameState);
    requestAnimationFrame(frame);
  }

  // デバッグ・検証用フック（コンソールからも状態確認可能）
  global.FamiGame = {
    getState: () => gameState,
    startGame,
    spawnNampa: () => spawnNampa(gameState, "nampa"),
    spawnYankee: () => spawnNampa(gameState, "yankee"),
    spawnBikerYankee: () => spawnNampa(gameState, "biker_yankee"),
    spawnBossYankee: () => spawnNampa(gameState, "boss_yankee"),
    spawnExecutive: () => spawnExecutive(gameState),
    spawnCleanRobot: () => spawnCleanRobot(gameState),
    spawnSpill: () => spawnSpill(gameState),
    openShop: () => openShopModal(gameState),
    rollDailyEvent: () => rollDailyEvent(gameState),
    spawnBigEater: () => spawnCustomer(gameState, 1, true, false),
    spawnClubGroup: () => spawnCustomer(gameState, 6, false, true),
    spawnFoodFighter: () => spawnCustomer(gameState, 1, false, false, "food_fighter"),
    spawnSalaryman: () => spawnCustomer(gameState, 1, false, false, "salaryman"),
    spawnStreamer: () => spawnCustomer(gameState, 1, false, false, "streamer"),
    spawnCritic: () => spawnCustomer(gameState, 1, false, false, "critic"),
    spawnComplainer: () => spawnComplainer(gameState),
    spawnTeaServer: () => spawnTeaServer(gameState),
    triggerBreakdown: (k) => triggerBreakdown(gameState, k),
    expandTables: () => expandTables(gameState, 2),
    triggerUpgrade: () => {
      if (gameState.mode === "playing") openUpgradeModal(gameState);
    },
  };

  showOverlay("title");
  updateHud(gameState);
  requestAnimationFrame(frame);
})(window);
