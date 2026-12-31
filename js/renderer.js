/**
 * ファミレスウォーズ - Canvas描画モジュール
 * 各キャラクター・設備の描画を関数分離し、後でPNGスプライトへ容易に差し替え可能な設計。
 */
(function (global) {
  // ===== 将来のPNG差し替え用レジストリ =====
  // 例: FamiRenderer.registerSprite("guard_lv4", imgElement);
  const SPRITE_REGISTRY = {};

  function registerSprite(key, image) {
    SPRITE_REGISTRY[key] = image;
  }

  function getSprite(key) {
    const img = SPRITE_REGISTRY[key];
    if (!img || !img.complete || img.naturalWidth === 0) return null;
    return img;
  }

  function tryDrawSprite(ctx, key, x, y, w, h, rotation = 0) {
    const img = getSprite(key);
    if (!img) return false;
    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate(rotation);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
    return true;
  }

  /**
   * アスペクト比を維持してPNGスプライトを描画（接地影・回転・反転対応）
   */
  function drawSpriteFit(ctx, key, x, y, opts = {}) {
    const img = getSprite(key);
    if (!img) return false;
    const maxW = opts.maxW || 56;
    const maxH = opts.maxH || 56;
    const anchorX = opts.anchorX !== undefined ? opts.anchorX : 0.5;
    const anchorY = opts.anchorY !== undefined ? opts.anchorY : 0.62;
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;

    ctx.save();
    ctx.translate(x, y);
    if (opts.alpha !== undefined && opts.alpha < 1) {
      ctx.globalAlpha = opts.alpha;
    }
    if (opts.shadow) {
      ctx.fillStyle = "rgba(20, 12, 6, 0.24)";
      ctx.beginPath();
      ctx.ellipse(0, opts.shadowY !== undefined ? opts.shadowY : dh * (1 - anchorY) - 2, opts.shadowRx || Math.max(11, dw * 0.34), opts.shadowRy || 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (opts.rotation) ctx.rotate(opts.rotation);
    if (opts.flipX) ctx.scale(-1, 1);
    ctx.drawImage(img, -dw * anchorX, -dh * anchorY, dw, dh);
    ctx.restore();
    return true;
  }

  // ===== 共通図形ヘルパー =====
  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawSpeechBubble(ctx, x, y, text, bg = "#ffffff", border = "#3b2820", textColor = "#2b1912", scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.font = "900 12px 'Hiragino Kaku Gothic ProN', sans-serif";
    const metrics = ctx.measureText(text);
    const padX = 9;
    const w = Math.max(36, metrics.width + padX * 2);
    const h = 24;

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    roundRect(ctx, -w / 2, -h - 6, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // 吹き出しのしっぽ
    ctx.beginPath();
    ctx.moveTo(-5, -7);
    ctx.lineTo(0, 0);
    ctx.lineTo(5, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // しっぽの境界線を隠す
    ctx.fillStyle = bg;
    ctx.fillRect(-5, -9, 10, 3);

    ctx.fillStyle = textColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 0, -h / 2 - 6);
    ctx.restore();
  }

  function drawWarningTriangle(ctx, x, y, size = 24, t = 0) {
    const pulse = 1 + Math.sin(t * 12) * 0.08;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    // 黄色い警告三角形
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3.2;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 1.08, size * 0.85);
    ctx.lineTo(-size * 1.08, size * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // びっくりマーク「！」
    ctx.fillStyle = "#111827";
    roundRect(ctx, -3, -size * 0.48, 6, size * 0.72, 2.5);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, size * 0.52, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawProgressRing(ctx, x, y, radius, progress, color, bg = "rgba(0,0,0,0.45)") {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = bg;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, progress)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  function drawDishIcon(ctx, x, y, type = 0, scale = 1) {
    const dishIdx = type === 3 ? 3 : (((type || 0) % 4) + 4) % 4;
    if (drawSpriteFit(ctx, `dish_${dishIdx}`, x, y, { maxW: 32 * scale, maxH: 28 * scale, anchorY: 0.55 })) {
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // 皿
    ctx.fillStyle = "#fffdf8";
    ctx.strokeStyle = "#c8bfb2";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (type === 3) {
      // お子様ランチ（旗付き！）
      ctx.fillStyle = "#ff9f1c";
      ctx.beginPath();
      ctx.ellipse(-2, 1, 6.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6e341d";
      ctx.beginPath();
      ctx.arc(5, 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // 爪楊枝の赤い旗
      ctx.strokeStyle = "#d4a373";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.lineTo(-2, -11);
      ctx.stroke();
      ctx.fillStyle = "#ff4757";
      ctx.beginPath();
      ctx.moveTo(-2, -11);
      ctx.lineTo(5, -8.5);
      ctx.lineTo(-2, -6);
      ctx.closePath();
      ctx.fill();
    } else if (type % 3 === 0) {
      // ハンバーグ
      ctx.fillStyle = "#6e341d";
      ctx.beginPath();
      ctx.ellipse(-1, 0, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#52b788";
      ctx.beginPath();
      ctx.arc(6, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (type % 3 === 1) {
      // オムライス
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#e63946";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(0, -3, 4, 0);
      ctx.stroke();
    } else {
      // ナポリタン / パスタ
      ctx.fillStyle = "#f77f00";
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#52b788";
      ctx.beginPath();
      ctx.arc(0, -1, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCleanPlateStack(ctx, x, y, count) {
    if (count <= 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 71, 87, 0.85)";
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const layers = Math.min(count, 8);
    ctx.save();
    for (let i = 0; i < layers; i++) {
      const oy = -i * 2.8;
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : "#f1f5f9";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(x, y + oy, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDirtyPlateStack(ctx, x, y, count) {
    const layers = Math.min(Math.max(1, count), 10);
    ctx.save();
    for (let i = 0; i < layers; i++) {
      const oy = -i * 3.5;
      ctx.fillStyle = i % 2 === 0 ? "#ebe2d5" : "#ded3c3";
      ctx.strokeStyle = "#8a7868";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y + oy, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 食べ残しシミ
      ctx.fillStyle = "#c96f4b";
      ctx.beginPath();
      ctx.arc(x + (i % 2 ? 3 : -2), y + oy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ===== フロア・設備描画 =====
  function drawFloor(ctx, state) {
    const W = state.width;
    const H = state.height;
    const t = state.time;

    const bgImg = getSprite("floor_bg");
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, W, H);
    } else {
      // ベース背景（暖かいファミレス床）
      ctx.fillStyle = "#f4e6d2";
      ctx.fillRect(0, 0, W, H);

      // 市松模様の床タイル（ダイニングエリア）
      const tile = 44;
      ctx.fillStyle = "rgba(218, 192, 160, 0.32)";
      for (let gx = 0; gx < W; gx += tile) {
        for (let gy = 176; gy < H; gy += tile) {
          if (((gx / tile + gy / tile) | 0) % 2 === 0) {
            ctx.fillRect(gx, gy, tile, tile);
          }
        }
      }

      // ゾーン区切り線（上部の厨房・洗い場・レジ）
      ctx.fillStyle = "#3a2a22";
      ctx.fillRect(0, 0, W, 174);
    }

    // 1. 厨房ゾーン (x: 16..540, y: 14..164)
    drawKitchenZone(ctx, state, t);

    // 2. 洗い場ゾーン (x: 556..918, y: 14..164)
    drawSinkZone(ctx, state, t);

    // 3. レジカウンターゾーン (x: 934..1184, y: 14..204)
    drawRegisterZone(ctx, state, t);

    // 4. 警備ステーション (x: 945..1165, y: 458..552)
    drawGuardPost(ctx, state, t);

    // 5. 入口 & ウェイティングエリア (x: 560..1184, y: 615..688)
    drawEntranceZone(ctx, state, t);

    // 6. ショップ購入：セルフドリンクバー (左下 x: 24..214, y: 632..686)
    if (state.shop && state.shop.drinkBar) {
      drawDrinkBar(ctx, state, t);
    }

    // 7. こぼれたドリンク／床汚れ（店長のモップ掃除対象！）
    if (state.spills && state.spills.length > 0) {
      drawSpills(ctx, state, t);
    }
  }

  function drawDrinkBar(ctx, state, t) {
    const x = 24, y = 634, w = 212, h = 50;
    if (getSprite("equip_drinkbar")) {
      drawSpriteFit(ctx, "equip_drinkbar", x + 64, y + 18, { maxW: 112, maxH: 92, anchorY: 0.68, shadow: true, shadowRx: 40, shadowRy: 11 });
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.6;
      roundRect(ctx, x + 2, y + 32, 206, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff8eb";
      ctx.font = "900 10.5px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("☕ セルフドリンクバー（イライラ-22%）", x + 105, y + 46);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    const colors = ["#ef4444", "#f59e0b", "#22c55e", "#38bdf8", "#a855f7"];
    colors.forEach((col, i) => {
      ctx.fillStyle = col;
      roundRect(ctx, x + 12 + i * 38, y + 7, 26, 18, 4);
      ctx.fill();
    });

    ctx.fillStyle = "#fff8eb";
    ctx.font = "900 11px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("☕ セルフドリンクバー（イライラ-22%）", x + w / 2, y + 41);
    ctx.restore();
  }

  function drawSpills(ctx, state, t) {
    state.spills.forEach((sp) => {
      ctx.save();
      ctx.translate(sp.x, sp.y);
      // 水たまり
      ctx.fillStyle = sp.color || "rgba(245, 158, 11, 0.58)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 13, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(14, 7, 10, 6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // 倒れた紙コップ
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.4;
      roundRect(ctx, -16, -7, 11, 8, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (sp.cleanProgress > 0) {
        drawProgressRing(ctx, sp.x, sp.y - 24, 11, sp.cleanProgress, "#38bdf8");
      } else {
        const s = 0.86 + Math.sin(t * 9 + sp.id) * 0.05;
        drawSpeechBubble(ctx, sp.x, sp.y - 16, "🧹 こぼれ! 店長掃除", "#fef3c7", "#b45309", "#78350f", s);
      }
    });
  }

  function drawKitchenZone(ctx, state, t) {
    const x = 16, y = 14, w = 524, h = 152;
    const hasBg = !!getSprite("floor_bg");
    if (!hasBg) {
      // ステンレス床
      ctx.fillStyle = "#d9dee3";
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();

      // タイル目地
      ctx.strokeStyle = "rgba(90, 105, 120, 0.16)";
      ctx.lineWidth = 1;
      for (let gx = x + 32; gx < x + w; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }

      // コンロ台（奥）
      ctx.fillStyle = "#5c6670";
      roundRect(ctx, x + 12, y + 8, w - 24, 34, 6);
      ctx.fill();

      // 配膳カウンター（手前）
      ctx.fillStyle = "#8d5b3e";
      roundRect(ctx, x + 6, y + h - 30, w - 12, 26, 6);
      ctx.fill();
      ctx.fillStyle = "#b87f57";
      roundRect(ctx, x + 10, y + h - 27, w - 20, 12, 4);
      ctx.fill();
    }

    // コンロバーナー（調理中炎エフェクト）
    const activeCooks = state.staff.kitchen.filter((k) => k.state === "cooking").length;
    for (let i = 0; i < 4; i++) {
      const bx = x + 78 + i * 120;
      const by = y + 25;
      if (!hasBg) {
        ctx.fillStyle = "#2b3036";
        ctx.beginPath();
        ctx.arc(bx, by, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      if (i < activeCooks) {
        const flick = Math.sin(t * 22 + i * 2) * 2;
        ctx.fillStyle = state.upgrades.kitchenLv >= 4 ? "#ff3b30" : "#ff8c00";
        ctx.beginPath();
        ctx.arc(bx, by, 8 + flick * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff176";
        ctx.beginPath();
        ctx.arc(bx, by, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // ラベル（背景イラストの上でも読みやすいバッジ）
    if (hasBg) {
      ctx.fillStyle = "rgba(30, 20, 14, 0.72)";
      roundRect(ctx, x + 8, y + h - 24, 242, 20, 6);
      ctx.fill();
    }
    ctx.fillStyle = state.cleanPlates === 0 ? (hasBg ? "#fca5a5" : "#b91c1c") : (hasBg ? "#fff8eb" : "#2b1c14");
    ctx.font = "900 11.5px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(
      `🍳 厨房 (注文:${state.kitchenQueue.length} / 完成:${state.readyDishes.length} / 皿:${state.cleanPlates}/${state.totalPlates})`,
      x + 14,
      y + h - 10
    );

    // 清潔な皿スタック（カウンター中央左）
    drawCleanPlateStack(ctx, x + 260, y + h - 22, state.cleanPlates);

    // 完成皿をカウンター上に並べる
    state.readyDishes.slice(0, 10).forEach((dish, idx) => {
      const dx = x + 298 + (idx % 6) * 36;
      const dy = y + h - 19 - Math.floor(idx / 6) * 14;
      drawDishIcon(ctx, dx, dy, dish.dishType, 0.9);
      // 湯気
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(dx - 3, dy - 10);
      ctx.quadraticCurveTo(dx + Math.sin(t * 6 + idx) * 3, dy - 16, dx - 1, dy - 21);
      ctx.stroke();
    });

    // 厨房ボトルネック／故障警告（故障時は黄色い警告三角⚠️を大きく表示！）
    if (state.breakdowns && state.breakdowns.kitchen > 0) {
      ctx.save();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4.5;
      roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
      ctx.stroke();
      for (let s = 0; s < 3; s++) {
        const sy = y + 28 - ((t * 24 + s * 14) % 24);
        ctx.fillStyle = "rgba(30, 30, 36, 0.55)";
        ctx.beginPath();
        ctx.arc(x + 120 + s * 130, sy, 10 + (s % 2) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      drawWarningTriangle(ctx, x + w / 2, y + 54, 24, t);
      drawSpeechBubble(
        ctx,
        x + w / 2,
        y + 112,
        `🔧 コンロ故障中! 店長で修理 (${Math.round((1 - state.breakdowns.kitchen) * 100)}%)`,
        "#fef08a",
        "#713f12",
        "#111827",
        0.95
      );
    } else if (state.cleanPlates <= 0 && state.kitchenQueue.length > 0) {
      const pulse = 0.75 + Math.sin(t * 10) * 0.25;
      drawSpeechBubble(ctx, x + 195, y + 66, "🍽️ 皿切れ！調理不可!!", "#ff4757", "#7a0c18", "#ffffff", 0.98 + pulse * 0.08);
    } else if (state.kitchenQueue.length >= 4) {
      const pulse = 0.75 + Math.sin(t * 8) * 0.25;
      drawSpeechBubble(ctx, x + 145, y + 66, `🔥 注文渋滞 x${state.kitchenQueue.length}`, "#ff4757", "#7a0c18", "#ffffff", 0.95 + pulse * 0.06);
    } else if (state.readyDishes.length >= 4) {
      drawSpeechBubble(ctx, x + 390, y + 124, `🍽️ 配膳待ち x${state.readyDishes.length}`, "#ff9f43", "#7a3b00", "#2b1200", 0.95);
    }
  }

  function drawSinkZone(ctx, state, t) {
    const x = 556, y = 14, w = 362, h = 152;
    const dwLv = (state.shop && state.shop.dishwasherLv) || 0;
    const hasBg = !!getSprite("floor_bg");

    if (!hasBg) {
      // 洗い場床
      ctx.fillStyle = dwLv >= 3 ? "#d0f4ff" : dwLv >= 1 ? "#d9edf7" : "#cfe0ea";
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();

      // 手洗いシンク槽（左半分）
      ctx.fillStyle = "#6e8696";
      roundRect(ctx, x + 14, y + 12, 162, 54, 8);
      ctx.fill();
      ctx.fillStyle = "#8ecae6";
      roundRect(ctx, x + 22, y + 18, 146, 40, 6);
      ctx.fill();
    }

    // 業務用食洗機ユニット（右半分：ショップでアップグレード！）
    const dx = x + 188, dy = y + 10, dw = 160, dh = 58;
    if (dwLv === 0) {
      if (!hasBg) {
        ctx.fillStyle = "rgba(100, 116, 139, 0.25)";
        ctx.strokeStyle = "rgba(71, 85, 105, 0.45)";
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.8;
        roundRect(ctx, dx, dy, dw, dh, 8);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#475569";
        ctx.font = "800 10px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("食洗機スペース (🛒ショップ導入)", dx + dw / 2, dy + 33);
      }
    } else if (getSprite("equip_dishwasher")) {
      const isWashing = state.sinkDirtyDishes > 0 && !(state.breakdowns && state.breakdowns.sink > 0);
      drawSpriteFit(ctx, "equip_dishwasher", dx + 74, dy + 34, { maxW: 96, maxH: 82, anchorY: 0.55 });
      if (isWashing) {
        for (let i = 0; i < 4; i++) {
          const ang = t * (5 + dwLv * 2) + i * 1.5;
          ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
          ctx.beginPath();
          ctx.arc(dx + 74 + Math.cos(ang) * 24, dy + 32 + Math.sin(ang * 1.4) * 12, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      roundRect(ctx, dx + 22, dy + 56, 104, 17, 5);
      ctx.fill();
      ctx.fillStyle = dwLv >= 3 ? "#ffd166" : "#7dd3fc";
      ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(dwLv >= 3 ? "✨超音波食洗機 Lv.3" : dwLv === 2 ? "⚡業務用食洗機 Lv.2" : "🫧食洗機 Lv.1", dx + 74, dy + 68);
    } else {
      // ステンレス製・業務用食洗機本体
      ctx.fillStyle = dwLv >= 3 ? "#0f172a" : dwLv === 2 ? "#334155" : "#64748b";
      ctx.strokeStyle = dwLv >= 3 ? "#ffd166" : dwLv === 2 ? "#38bdf8" : "#cbd5e1";
      ctx.lineWidth = 2.2;
      roundRect(ctx, dx, dy, dw, dh, 8);
      ctx.fill();
      ctx.stroke();

      // 食洗機ガラス窓（稼働中は水流と泡が回転！）
      const isWashing = state.sinkDirtyDishes > 0 && !(state.breakdowns && state.breakdowns.sink > 0);
      ctx.fillStyle = isWashing ? "#0369a1" : "#1e293b";
      roundRect(ctx, dx + 10, dy + 8, 96, 36, 5);
      ctx.fill();

      if (isWashing) {
        for (let i = 0; i < 5; i++) {
          const ang = t * (5 + dwLv * 2) + i * 1.3;
          const bx = dx + 58 + Math.cos(ang) * 28;
          const by = dy + 26 + Math.sin(ang * 1.4) * 11;
          ctx.fillStyle = "rgba(186, 230, 253, 0.88)";
          ctx.beginPath();
          ctx.arc(bx, by, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 操作パネル＆LEDランプ
      ctx.fillStyle = "#1e293b";
      roundRect(ctx, dx + 112, dy + 8, 40, 36, 4);
      ctx.fill();
      ctx.fillStyle = state.breakdowns && state.breakdowns.sink > 0 ? "#ef4444" : isWashing ? "#22c55e" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(dx + 124, dy + 18, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.font = "900 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Lv.${dwLv}`, dx + 132, dy + 37);

      ctx.fillStyle = "#e0f2fe";
      ctx.font = "900 9.5px 'Hiragino Kaku Gothic ProN', sans-serif";
      const dwName = dwLv >= 3 ? "✨超音波食洗機" : dwLv === 2 ? "⚡業務用食洗機" : "🫧小型食洗機";
      ctx.fillText(dwName, dx + 58, dy + 54);
    }

    // 汚れた皿の山（シンク横）
    if (state.sinkDirtyDishes > 0) {
      const stacks = Math.min(3, Math.ceil(state.sinkDirtyDishes / 4));
      for (let s = 0; s < stacks; s++) {
        const remain = Math.min(4, state.sinkDirtyDishes - s * 4);
        drawDirtyPlateStack(ctx, x + 54 + s * 30, y + 114, remain);
      }
    }

    // ラベル
    if (hasBg) {
      ctx.fillStyle = "rgba(15, 28, 40, 0.72)";
      roundRect(ctx, x + 10, y + h - 24, 245, 20, 6);
      ctx.fill();
    }
    ctx.fillStyle = hasBg ? "#e0f2fe" : "#183344";
    ctx.font = "900 11.5px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`🫧 洗い場 (未洗浄:${state.sinkDirtyDishes} / 食洗機:${dwLv > 0 ? "Lv." + dwLv : "なし"})`, x + 16, y + h - 10);

    // 皿山積み・洗い場故障警告（黄色い三角⚠️で視認性UP！）
    if (state.breakdowns && state.breakdowns.sink > 0) {
      ctx.save();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4.5;
      roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
      ctx.stroke();
      ctx.restore();
      drawWarningTriangle(ctx, x + w / 2, y + 54, 24, t);
      drawSpeechBubble(
        ctx,
        x + w / 2,
        y + 112,
        `🔧 洗い場故障中! 店長で修理 (${Math.round((1 - state.breakdowns.sink) * 100)}%)`,
        "#fef08a",
        "#713f12",
        "#111827",
        0.94
      );
    } else if (state.sinkDirtyDishes >= 5) {
      drawSpeechBubble(ctx, x + 110, y + 92, `🍽️ 皿山積み x${state.sinkDirtyDishes}!`, "#ff4757", "#7a0c18", "#fff", 0.96);
    }
  }

  function drawRegisterZone(ctx, state, t) {
    const x = 934, y = 14, w = 250, h = 152;
    const hasBg = !!getSprite("floor_bg");
    if (!hasBg) {
      ctx.fillStyle = "#e8d5bc";
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();

      // レジカウンター
      ctx.fillStyle = "#7f4f24";
      roundRect(ctx, x + 18, y + 26, w - 36, 48, 8);
      ctx.fill();
    }

    // 💻 店長用PC（背景あり時は右端のPC机の上、なし時はレジ横左側）
    const pcX = hasBg ? 1076 : x + 24;
    const pcY = hasBg ? 102 : y + 28;
    const pcPct = Math.min(1, state.pcTaskProgress || 0);
    const pcDone = pcPct >= 1;
    const pcUrgent = !pcDone && state.dayRatio >= 0.65;
    if (getSprite("equip_pc")) {
      drawSpriteFit(ctx, "equip_pc", pcX + 38, pcY + 18, { maxW: 66, maxH: 52, anchorY: 0.55 });
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = pcDone ? "#4cd97b" : pcUrgent ? "#ff4757" : "#38bdf8";
      ctx.lineWidth = pcUrgent ? 2.2 : 1.5;
      roundRect(ctx, pcX - 2, pcY + 38, 80, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pcDone ? "#4ade80" : pcUrgent ? "#fecaca" : "#7dd3fc";
      ctx.font = "900 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pcDone ? "✓ 集計完了" : `💻必須 ${Math.floor(pcPct * 100)}%`, pcX + 38, pcY + 48);
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(pcX + 3, pcY + 52, 70, 5);
      ctx.fillStyle = pcDone ? "#4cd97b" : pcUrgent ? "#ff4757" : "#38bdf8";
      ctx.fillRect(pcX + 3, pcY + 52, 70 * pcPct, 5);
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = pcDone ? "#4cd97b" : pcUrgent ? "#ff4757" : "#38bdf8";
      ctx.lineWidth = pcUrgent ? 2.5 : 1.8;
      roundRect(ctx, pcX, pcY, 74, 42, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pcDone ? "#14532d" : pcUrgent ? "#7f1d1d" : "#0c4a6e";
      ctx.fillRect(pcX + 4, pcY + 4, 66, 24);
      ctx.fillStyle = pcDone ? "#4ade80" : pcUrgent ? "#fecaca" : "#7dd3fc";
      ctx.font = "900 9.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(pcDone ? "✓ 集計完了" : `💻必須 ${Math.floor(pcPct * 100)}%`, pcX + 37, pcY + 19);
      // PC進捗バー
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(pcX + 4, pcY + 31, 66, 6);
      ctx.fillStyle = pcDone ? "#4cd97b" : pcUrgent ? "#ff4757" : "#38bdf8";
      ctx.fillRect(pcX + 4, pcY + 31, 66 * pcPct, 6);
    }

    // PC未完了の分かりやすい案内吹き出し（店長がPCから離れている時や終盤に表示）
    if (!pcDone && !(state.manager && state.manager.activeAction === "pc")) {
      const bubbleBg = pcUrgent ? "#ff4757" : "#e0f2fe";
      const bubbleBorder = pcUrgent ? "#450a0a" : "#0284c7";
      const bubbleTxt = pcUrgent ? "#ffffff" : "#0c4a6e";
      const msg = pcUrgent
        ? `⚠️ PC必須 ${Math.floor(pcPct * 100)}%!`
        : `💻 要PC作業 (${Math.floor(pcPct * 100)}%)`;
      drawSpeechBubble(ctx, pcX + 36, hasBg ? pcY - 8 : pcY + 86, msg, bubbleBg, bubbleBorder, bubbleTxt, pcUrgent ? 0.92 + Math.sin(t * 10) * 0.05 : 0.8);
    }

    // レジ本体
    const regBroken = state.breakdowns && state.breakdowns.register > 0;
    if (!hasBg) {
      ctx.fillStyle = "#2b2d42";
      roundRect(ctx, x + 150, y + 32, 54, 34, 5);
      ctx.fill();
      ctx.fillStyle = regBroken ? (Math.sin(t * 18) > 0 ? "#facc15" : "#450a0a") : "#4ecdc4";
      ctx.fillRect(x + 157, y + 37, 40, 12);
    }

    // レジ待ちガイドレーン（床に点線・背景カウンターに被らない位置）
    ctx.save();
    ctx.strokeStyle = "rgba(180, 90, 40, 0.45)";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    const laneX = hasBg ? 912 : 976;
    const laneY = hasBg ? 222 : 184;
    const laneW = hasBg ? 170 : 178;
    const laneH = hasBg ? 194 : 224;
    roundRect(ctx, laneX, laneY, laneW, laneH, 12);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#6c4830";
    ctx.font = "800 11px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▼ レジ待ちレーン ▼", laneX + laneW / 2, laneY + 16);

    if (hasBg) {
      ctx.fillStyle = "rgba(35, 22, 12, 0.78)";
      roundRect(ctx, 822, 166, 174, 20, 6);
      ctx.fill();
      ctx.fillStyle = "#fef3c7";
      ctx.font = "900 11.5px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`💰 お会計レジ (待ち:${state.registerQueue.length})`, 828, 180);
    } else {
      ctx.fillStyle = "#3b2210";
      ctx.font = "900 11.5px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`💰 お会計レジ (待ち:${state.registerQueue.length})`, x + 16, y + h - 10);
    }

    if (regBroken) {
      ctx.save();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4.5;
      roundRect(ctx, x + 2, y + 2, w - 4, h - 4, 10);
      ctx.stroke();
      ctx.restore();
      drawWarningTriangle(ctx, x + 177, y + 54, 22, t);
      drawSpeechBubble(
        ctx,
        x + 165,
        y + 114,
        `🔧 レジ故障! 店長修理 (${Math.round((1 - state.breakdowns.register) * 100)}%)`,
        "#fef08a",
        "#713f12",
        "#111827",
        0.92
      );
    } else if (state.registerQueue.length >= 3) {
      const pulse = Math.sin(t * 9) * 0.05;
      drawSpeechBubble(ctx, x + 125, y + 105, `💸 レジ行列 ${state.registerQueue.length}人!`, "#ff4757", "#7a0c18", "#fff", 0.98 + pulse);
    }
  }

  function drawGuardPost(ctx, state, t) {
    const gx = 1065, gy = 486;
    ctx.save();
    ctx.fillStyle = state.upgrades.guardLv >= 4 ? "rgba(255, 193, 7, 0.24)" : "rgba(44, 62, 80, 0.14)";
    ctx.strokeStyle = state.upgrades.guardLv >= 4 ? "#f59e0b" : "#4a5568";
    ctx.lineWidth = 2;
    roundRect(ctx, gx - 88, gy - 42, 176, 84, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.font = "900 11px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "center";
    const label =
      state.upgrades.guardLv === 0
        ? "🕶️ 警備待機所（未解放）"
        : state.upgrades.guardLv >= 4
        ? "🔥 最強警備ステーション 🔥"
        : `🕶️ 警備待機所 (Lv.${state.upgrades.guardLv})`;
    ctx.fillText(label, gx, gy + 32);

    // Lv.2+ の出待ち察知レーダー
    if (state.upgrades.guardLv >= 2) {
      const r = 68 + ((t * 45) % 45);
      const alpha = Math.max(0, 1 - (r - 68) / 45) * 0.35;
      ctx.strokeStyle = state.upgrades.guardLv >= 4 ? `rgba(255, 107, 53, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEntranceZone(ctx, state, t) {
    if (getSprite("floor_bg")) {
      // 背景イラストの右下ガラスドアを活かし、上にウェルカムプレートだけ配置
      ctx.save();
      ctx.fillStyle = "rgba(120, 26, 26, 0.88)";
      roundRect(ctx, 1004, 598, 152, 22, 6);
      ctx.fill();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "#fff6e8";
      ctx.font = "900 11.5px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🚪 いらっしゃいませ", 1080, 613);
      ctx.restore();
    } else {
      // 入口マット（右下）
      ctx.fillStyle = "#9d2b2b";
      roundRect(ctx, 1018, 636, 140, 48, 8);
      ctx.fill();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#fff6e8";
      ctx.font = "900 13px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🚪 いらっしゃいませ", 1088, 664);
    }

    // ウェイティングベンチ
    ctx.fillStyle = "#8d5524";
    roundRect(ctx, 560, 650, 390, 26, 8);
    ctx.fill();
    ctx.fillStyle = "#c0392b";
    roundRect(ctx, 566, 646, 378, 14, 5);
    ctx.fill();

    ctx.fillStyle = "#5c3b28";
    ctx.font = "800 11px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`🪑 席待ちベンチ (${state.waitingQueue.length}名)`, 566, 638);

    if (state.waitingQueue.length >= 4) {
      drawSpeechBubble(ctx, 760, 622, `⏳ 満席待ち ${state.waitingQueue.length}人`, "#ff9f43", "#7a3b00", "#2b1200", 0.94 + Math.sin(t * 7) * 0.04);
    }
  }

  // ===== テーブル描画（最大12卓対応・未拡張スロットは点線表示） =====
  function drawTable(ctx, table, state) {
    const { x, y } = table;
    const t = state.time;

    if (!table.unlocked) {
      ctx.save();
      ctx.strokeStyle = "rgba(127, 79, 36, 0.28)";
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 2;
      roundRect(ctx, x - 52, y - 34, 104, 68, 10);
      ctx.stroke();
      ctx.fillStyle = "rgba(127, 79, 36, 0.35)";
      ctx.font = "800 10px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`🚧 拡張予定 T${table.id + 1}`, x, y + 4);
      ctx.restore();
      return;
    }

    ctx.save();
    // ナンパ被害テーブルの警告ハロー
    if (table.nampaId) {
      const nampa = state.nampas.find((n) => n.id === table.nampaId);
      const shielded = nampa && nampa.shieldedByGuard;
      const pulse = 0.55 + Math.sin(t * 10) * 0.25;
      ctx.fillStyle = shielded
        ? `rgba(56, 189, 248, ${0.22 + pulse * 0.12})`
        : `rgba(255, 59, 92, ${0.2 + pulse * 0.18})`;
      roundRect(ctx, x - 78, y - 54, 156, 108, 16);
      ctx.fill();
      ctx.strokeStyle = shielded ? "#38bdf8" : "#ff4757";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const tableSpriteKey = table.hasTablet ? "table_tablet" : "table";
    if (drawSpriteFit(ctx, tableSpriteKey, x, y + 2, { maxW: 152, maxH: 102, anchorY: 0.52, shadow: true, shadowY: 42, shadowRx: 66, shadowRy: 12 })) {
      // テーブル番号の控えめバッジ
      ctx.fillStyle = "rgba(45, 25, 10, 0.55)";
      roundRect(ctx, x - 18, y + 24, 36, 14, 4);
      ctx.fill();
      ctx.fillStyle = "#fff8eb";
      ctx.font = "900 9.5px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`T${table.id + 1}`, x, y + 34);
    } else {
      // ファミレス風赤いビニールソファ（フォールバック図形）
      ctx.fillStyle = "#b83227";
      ctx.strokeStyle = "#6e1913";
      ctx.lineWidth = 2;
      roundRect(ctx, x - 52, y - 43, 104, 20, 7);
      ctx.fill();
      ctx.stroke();

      roundRect(ctx, x - 52, y + 23, 104, 20, 7);
      ctx.fill();
      ctx.stroke();

      // テーブル影
      ctx.fillStyle = "rgba(45, 25, 10, 0.18)";
      roundRect(ctx, x - 52, y - 19, 108, 44, 9);
      ctx.fill();

      // 木目調テーブル天板
      ctx.fillStyle = "#d99b66";
      ctx.strokeStyle = "#7f4f24";
      ctx.lineWidth = 2.5;
      roundRect(ctx, x - 54, y - 23, 108, 46, 9);
      ctx.fill();
      ctx.stroke();

      // テーブル番号
      ctx.fillStyle = "rgba(75, 42, 18, 0.45)";
      ctx.font = "900 11px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`T${table.id + 1}`, x - 47, y - 12);

      // メニュースタンド（このテーブルにタブレット会計が導入されていれば青タブレットを描画！）
      if (table.hasTablet) {
        ctx.fillStyle = "#1e293b";
        roundRect(ctx, x + 32, y - 19, 16, 15, 3);
        ctx.fill();
        ctx.fillStyle = "#38bdf8";
        ctx.fillRect(x + 34, y - 17, 12, 10);
      } else {
        ctx.fillStyle = "#fff8eb";
        ctx.fillRect(x + 34, y - 18, 12, 16);
        ctx.fillStyle = "#e63946";
        ctx.fillRect(x + 36, y - 16, 8, 5);
      }
    }

    // テーブル上の料理または汚れた皿
    if (table.state === "dirty") {
      drawDirtyPlateStack(ctx, x, y + 4, table.dirtyPlates || 2);
      // ハエ・汚れマーク＆バッシング待ちサイン
      drawSpeechBubble(ctx, x, y - 34, "🍽️ 要片付け", "#ffe8cc", "#9c5211", "#6b2d00", 0.88);
    } else if (table.customerId) {
      const cust = state.customers.find((c) => c.id === table.customerId);
      if (cust) {
        const served = cust.servedDishTypes || [];
        if (served.length > 0 && (cust.state === "waiting_food" || cust.state === "eating" || cust.state === "waiting_check" || cust.state === "checking")) {
          if (cust.isFoodFighter || cust.orderCount >= 10) {
            // フードファイター：下段6皿＋上段4皿の合計10皿タワー！！
            const offsets = [
              [-28, -9], [-4, -9], [20, -9],
              [-28, 10], [-4, 10], [20, 10],
              [-22, -16], [4, -16], [-18, 2], [10, 2],
            ];
            served.slice(0, 10).forEach((dt, idx) => {
              drawDishIcon(ctx, x + offsets[idx][0], y + offsets[idx][1], dt, idx >= 6 ? 0.72 : 0.76);
            });
          } else if (cust.isClubGroup || cust.orderCount >= 6) {
            // 部活帰り6人組：テーブルいっぱいに最大6皿を並べる！
            const offsets = [
              [-28, -10], [-4, -10], [20, -10],
              [-28, 10], [-4, 10], [20, 10],
            ];
            served.slice(0, 6).forEach((dt, idx) => {
              drawDishIcon(ctx, x + offsets[idx][0], y + offsets[idx][1], dt, 0.76);
            });
          } else if (cust.isBigEater) {
            // 深夜の大食い客（3皿）
            const offsets = [[-22, -6], [14, -6], [-4, 10]];
            served.slice(0, 3).forEach((dt, idx) => {
              drawDishIcon(ctx, x + offsets[idx][0], y + offsets[idx][1], dt, 0.88);
            });
          } else if (cust.partySize === 1) {
            drawDishIcon(ctx, x - 8, y + 2, served[0], 1.05);
          } else if (cust.partySize === 2) {
            const offsets = [[-18, -6], [14, 8]];
            served.slice(0, 2).forEach((dt, idx) => {
              drawDishIcon(ctx, x + offsets[idx][0], y + offsets[idx][1], dt, 0.92);
            });
          } else if (cust.partySize === 3) {
            // 3人組（上2皿＋手前に子供用お子様ランチ）
            const offsets = [[-22, -8], [14, -8], [-2, 11]];
            served.slice(0, 3).forEach((dt, idx) => {
              drawDishIcon(ctx, x + offsets[idx][0], y + offsets[idx][1], dt, 0.88);
            });
          } else {
            // 4人家族（上2皿＋手前に子供用お子様ランチ2皿）
            const offsets = [[-23, -9], [13, -9], [-21, 11], [13, 11]];
            served.slice(0, 4).forEach((dt, idx) => {
              drawDishIcon(ctx, x + offsets[idx][0], y + offsets[idx][1], dt, 0.82);
            });
          }
        }
        // 進捗リングやステータス吹き出し（着席中の客の頭と重ならない高さに配置）
        if (cust.isStreamer && cust.impatience > 0.45 && cust.state !== "leaving") {
          const pulse = 0.94 + Math.sin(t * 14) * 0.06;
          drawSpeechBubble(ctx, x, y - 56, "🔴 炎上配信中!! (3倍)", "#dc2626", "#450a0a", "#ffffff", pulse);
        } else if (cust.state === "waiting_food") {
          const waitLabel = cust.isFoodFighter
            ? `🏆 満足させられるかな？ ${cust.dishesServed}/${cust.orderCount || 10}`
            : cust.isSalaryman
            ? "💢 早くしてくれ!!"
            : cust.isCritic
            ? "👔 覆面調査中..."
            : cust.isStreamer
            ? "📱 LIVE 料理待ち"
            : cust.isClubGroup
            ? `⚾ 部活6人組 ${cust.dishesServed}/${cust.orderCount || 6}`
            : cust.isBigEater
            ? `🍔 大食い ${cust.dishesServed}/${cust.orderCount || 3}`
            : cust.partySize === 1
            ? "🍳 料理待ち"
            : cust.partySize === 4
            ? `👨‍👩‍👧‍👦 待ち ${cust.dishesServed}/4`
            : cust.hasChild
            ? `👨‍👩‍👧 待ち ${cust.dishesServed}/${cust.partySize}`
            : `👥 料理待ち ${cust.dishesServed}/${cust.partySize}`;
          drawSpeechBubble(
            ctx,
            x,
            y - 55,
            waitLabel,
            cust.isFoodFighter
              ? "#fef3c7"
              : cust.isSalaryman
              ? "#fee2e2"
              : cust.isCritic
              ? "#f3e8ff"
              : cust.isClubGroup
              ? "#dbeafe"
              : cust.isBigEater
              ? "#ffedd5"
              : "#fff8eb",
            cust.isFoodFighter
              ? "#b45309"
              : cust.isSalaryman
              ? "#b91c1c"
              : cust.isCritic
              ? "#7e22ce"
              : cust.isClubGroup
              ? "#1d4ed8"
              : cust.isBigEater
              ? "#ea580c"
              : "#d97706",
            cust.isFoodFighter
              ? "#451a03"
              : cust.isSalaryman
              ? "#7f1d1d"
              : cust.isCritic
              ? "#581c87"
              : cust.isClubGroup
              ? "#1e3a8a"
              : "#78350f",
            0.86
          );
        } else if (cust.state === "eating") {
          drawProgressRing(ctx, x + 18, y + 10, 11, cust.eatProgress, table.nampaId ? "#ff4757" : "#4cd97b");
          if (cust.isCritic) {
            drawSpeechBubble(ctx, x, y - 55, "👔 採点中...", "#f3e8ff", "#7e22ce", "#581c87", 0.8);
          } else if (cust.isFoodFighter) {
            drawSpeechBubble(ctx, x, y - 55, "🏆 まだまだ余裕だぜ…", "#fef3c7", "#b45309", "#451a03", 0.82);
          }
        } else if (cust.state === "waiting_check") {
          drawSpeechBubble(
            ctx,
            x,
            y - 55,
            cust.isFoodFighter ? "🏆 ごちそうさん!" : cust.isSalaryman ? "💢 急ぎお会計!" : "💴 お会計!",
            "#fff3bf",
            "#d97706",
            "#5c2b00",
            0.92
          );
        } else if (cust.state === "checking") {
          drawProgressRing(ctx, x + 18, y + 10, 11, cust.checkProgress, "#ffd166");
          drawSpeechBubble(ctx, x, y - 55, "🧾 会計中...", "#e3fafc", "#0c8599", "#0b4f5c", 0.86);
        }
      }
    }

    ctx.restore();
  }

  // ===== 一般客描画（1人・2人組・3〜4人家族・部活6人組・大食い・サラリーマン・配信者・評論家対応） =====
  function drawPersonSprite(ctx, px, py, member, impatience, harassed, bob, customScale = null) {
    const isBig = !!member.isBigEater;
    const isClub = !!member.isClubMember;
    const isSalaryman = !!member.isSalaryman;
    const isStreamer = !!member.isStreamer;
    const isCritic = !!member.isCritic;
    const isFoodFighter = !!member.isFoodFighter;
    const scale = customScale !== null ? customScale : member.isChild ? 0.74 : 1.0;

    ctx.save();
    ctx.translate(px, py + bob);
    ctx.scale(scale, scale);

    // 評論家／フードファイターオーラ
    if (isFoodFighter) {
      const grad = ctx.createRadialGradient(0, -4, 4, 0, -4, 24);
      grad.addColorStop(0, "rgba(255, 215, 0, 0.75)");
      grad.addColorStop(1, "rgba(245, 158, 11, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -4, 24, 0, Math.PI * 2);
      ctx.fill();
    } else if (isCritic) {
      ctx.strokeStyle = "rgba(192, 132, 252, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -2, 20, 0, Math.PI * 2);
      ctx.stroke();
    }

    // PNGスプライトがある場合は各客種専用スプライトを描画
    let custKey = "cust_man";
    if (isFoodFighter) custKey = "cust_foodfighter";
    else if (isBig) custKey = "cust_bigeater";
    else if (isSalaryman) custKey = "cust_salaryman";
    else if (isCritic) custKey = "cust_critic";
    else if (isStreamer) custKey = "cust_streamer";
    else if (isClub) custKey = "cust_club";
    else if (member.isChild) custKey = "cust_child";
    else {
      const hash = ((member.shirtColor || "#").charCodeAt(1) || 0) + ((member.hairColor || "#").charCodeAt(1) || 0);
      custKey = hash % 2 === 0 ? "cust_woman" : "cust_man";
    }
    const maxH = isBig ? 54 : isFoodFighter ? 52 : member.isChild ? 44 : 48;
    if (drawSpriteFit(ctx, custKey, 0, 0, { maxW: 52, maxH, anchorY: 0.62, shadow: true, shadowY: 14, shadowRx: isBig ? 17 : 12, shadowRy: 4.5 })) {
      // イライラ／ナンパ被害時の視覚フィードバック（💢アイコン）
      if (impatience > 0.55 || harassed || isSalaryman) {
        ctx.font = "900 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(harassed ? "💦" : "💢", 14, -20);
      }
      ctx.restore();
      return;
    }

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.ellipse(0, isBig ? 17 : 14, isBig ? 20 : 13, isBig ? 6.5 : 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 体
    ctx.fillStyle = isFoodFighter ? "#ffffff" : isSalaryman ? "#1e293b" : isCritic ? "#581c87" : member.shirtColor;
    ctx.strokeStyle = isFoodFighter ? "#b45309" : "#2b1d17";
    ctx.lineWidth = 2;
    if (isBig) {
      ctx.beginPath();
      ctx.ellipse(0, 6, 19, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-7, -3);
      ctx.lineTo(7, -3);
      ctx.lineTo(5, 9);
      ctx.lineTo(-5, 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      roundRect(ctx, -12, -2, 24, 17, 8);
      ctx.fill();
      ctx.stroke();
      if (isClub) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-10, 0, 2.5, 14);
        ctx.fillRect(7.5, 0, 2.5, 14);
      } else if (isSalaryman) {
        // 白シャツVネック＋赤い緩んだネクタイ＋ブリーフケース
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(-5, -2);
        ctx.lineTo(5, -2);
        ctx.lineTo(0, 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(-1.5, 0, 3, 12);
        // ブリーフケース
        ctx.fillStyle = "#78350f";
        roundRect(ctx, 11, 5, 10, 8, 2);
        ctx.fill();
      } else if (isFoodFighter) {
      // クールな逆立て銀髪＋黄金の王冠
      ctx.fillStyle = "#e2e8f0";
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -13, 11.5, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.stroke();
      // ミニ王冠
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, -21);
      ctx.lineTo(-9, -29);
      ctx.lineTo(-3, -25);
      ctx.lineTo(0, -31);
      ctx.lineTo(3, -25);
      ctx.lineTo(9, -29);
      ctx.lineTo(7, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isCritic) {
        // 蝶ネクタイ＆金ボタン
        ctx.fillStyle = "#ffd166";
        ctx.beginPath();
        ctx.moveTo(-5, 0);
        ctx.lineTo(5, 4);
        ctx.lineTo(5, 0);
        ctx.lineTo(-5, 4);
        ctx.closePath();
        ctx.fill();
      } else if (isFoodFighter) {
        // 黄金のチャンピオンたすき＋両手にナイフ＆フォーク！
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-10, -2);
        ctx.lineTo(10, 14);
        ctx.stroke();
        // フォークとナイフ
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-15, 6); ctx.lineTo(-15, -6);
        ctx.moveTo(15, 6); ctx.lineTo(15, -6);
        ctx.stroke();
      } else if (isStreamer) {
        // 自撮り棒＆リングライト！
        ctx.strokeStyle = "#475569";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, 4);
        ctx.lineTo(20, -14);
        ctx.stroke();
        ctx.strokeStyle = impatience > 0.45 ? "#ff4757" : "#f8fafc";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(21, -17, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#111827";
        ctx.fillRect(19, -19, 4, 5);
      }
    }

    // 頭
    ctx.fillStyle = "#ffe0bd";
    ctx.strokeStyle = "#2b1d17";
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (isBig) {
      ctx.ellipse(0, -11, 13.5, 11.8, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, -10, 11, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    if (isBig) {
      ctx.fillStyle = "rgba(255, 118, 117, 0.45)";
      ctx.beginPath();
      ctx.arc(-8, -7, 3, 0, Math.PI * 2);
      ctx.arc(8, -7, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // 髪型・帽子
    if (member.isChild) {
      ctx.fillStyle = member.capColor || "#ffd166";
      ctx.beginPath();
      ctx.arc(0, -13, 11.2, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = member.visorColor || "#ff6b35";
      ctx.fillRect(-10, -15, 22, 3.5);
      ctx.fillStyle = "rgba(255, 107, 129, 0.5)";
      ctx.beginPath();
      ctx.arc(-6, -6, 2.2, 0, Math.PI * 2);
      ctx.arc(6, -6, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (isFoodFighter) {
      // クールな逆立て銀髪＋黄金の王冠
      ctx.fillStyle = "#e2e8f0";
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -13, 11.5, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.stroke();
      // ミニ王冠
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#92400e";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, -21);
      ctx.lineTo(-9, -29);
      ctx.lineTo(-3, -25);
      ctx.lineTo(0, -31);
      ctx.lineTo(3, -25);
      ctx.lineTo(9, -29);
      ctx.lineTo(7, -21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isCritic) {
      // 評論家のベレー帽＆モノクル
      ctx.fillStyle = "#581c87";
      ctx.beginPath();
      ctx.ellipse(0, -20, 13, 5.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(4, -9, 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = member.hairColor;
      ctx.beginPath();
      ctx.arc(0, isBig ? -14 : -13, isBig ? 13 : 11, Math.PI * 0.95, Math.PI * 2.05);
      ctx.fill();
      if (isClub) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-10.5, -16, 21, 3.2);
      }
      if (isSalaryman) {
        // 額にピキピキ青筋マーク（常時イライラ）
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(4, -17); ctx.lineTo(6, -15); ctx.lineTo(8, -17);
        ctx.moveTo(4, -13); ctx.lineTo(6, -15); ctx.lineTo(8, -13);
        ctx.stroke();
      }
    }

    // 表情（サラリーマンは最初から眉間にシワ）
    ctx.fillStyle = "#2b1d17";
    ctx.beginPath();
    ctx.arc(-4, -9, 1.5, 0, Math.PI * 2);
    ctx.arc(4, -9, 1.5, 0, Math.PI * 2);
    ctx.fill();

    if (impatience > 0.55 || harassed || isSalaryman) {
      ctx.strokeStyle = "#c0392b";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -13);
      ctx.lineTo(-2, -11);
      ctx.moveTo(6, -13);
      ctx.lineTo(2, -11);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -3, 3.5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#5c3b28";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -7, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCustomer(ctx, customer, state) {
    const members = customer.members || [
      { shirtColor: customer.shirtColor, hairColor: customer.hairColor, isChild: false },
    ];

    const t = state.time;
    const isSeated =
      customer.tableId !== null &&
      (customer.state === "waiting_food" ||
        customer.state === "eating" ||
        customer.state === "waiting_check" ||
        customer.state === "checking");

    const hasTableSprite = !!getSprite("table");

    if (isSeated) {
      const table = state.tables[customer.tableId];
      if (hasTableSprite) {
        // 左右ソファ型のテーブルイラストに合わせて左右に自然着席！
        if (members.length === 1) {
          drawPersonSprite(ctx, table.x - 48, table.y - 4, members[0], customer.impatience, customer.harassed, 0, 0.94);
        } else if (members.length === 2) {
          drawPersonSprite(ctx, table.x - 48, table.y - 4, members[0], customer.impatience, customer.harassed, 0, 0.94);
          drawPersonSprite(ctx, table.x + 48, table.y - 4, members[1], customer.impatience, customer.harassed, 0, 0.94);
        } else if (members.length === 3) {
          drawPersonSprite(ctx, table.x - 48, table.y - 17, members[0], customer.impatience, customer.harassed, 0, 0.88);
          drawPersonSprite(ctx, table.x - 48, table.y + 13, members[1], customer.impatience, customer.harassed, 0, 0.88);
          drawPersonSprite(ctx, table.x + 48, table.y - 2, members[2], customer.impatience, customer.harassed, 0, 0.84);
        } else if (members.length === 4) {
          drawPersonSprite(ctx, table.x - 48, table.y - 17, members[0], customer.impatience, customer.harassed, 0, 0.86);
          drawPersonSprite(ctx, table.x - 48, table.y + 13, members[1], customer.impatience, customer.harassed, 0, 0.86);
          drawPersonSprite(ctx, table.x + 48, table.y - 15, members[2], customer.impatience, customer.harassed, 0, 0.82);
          drawPersonSprite(ctx, table.x + 48, table.y + 13, members[3], customer.impatience, customer.harassed, 0, 0.82);
        } else {
          // 部活6人組：左ソファ3名・右ソファ3名
          const ys = [-22, -2, 18];
          ys.forEach((oy, idx) => {
            if (members[idx]) drawPersonSprite(ctx, table.x - 50, table.y + oy, members[idx], customer.impatience, customer.harassed, 0, 0.78);
            if (members[idx + 3]) drawPersonSprite(ctx, table.x + 50, table.y + oy, members[idx + 3], customer.impatience, customer.harassed, 0, 0.78);
          });
        }
      } else if (members.length === 1) {
        drawPersonSprite(ctx, table.x, table.y - 34, members[0], customer.impatience, customer.harassed, 0);
      } else if (members.length === 2) {
        drawPersonSprite(ctx, table.x - 18, table.y - 34, members[0], customer.impatience, customer.harassed, 0);
        drawPersonSprite(ctx, table.x + 18, table.y + 34, members[1], customer.impatience, customer.harassed, 0);
      } else if (members.length === 3) {
        // 3人組：上ソファに大人2名、下ソファに子供1名
        drawPersonSprite(ctx, table.x - 23, table.y - 34, members[0], customer.impatience, customer.harassed, 0);
        drawPersonSprite(ctx, table.x + 23, table.y - 34, members[1], customer.impatience, customer.harassed, 0);
        drawPersonSprite(ctx, table.x, table.y + 35, members[2], customer.impatience, customer.harassed, 0);
      } else if (members.length === 4) {
        // 4人家族：上ソファに大人2名、下ソファに子供2名
        drawPersonSprite(ctx, table.x - 23, table.y - 34, members[0], customer.impatience, customer.harassed, 0);
        drawPersonSprite(ctx, table.x + 23, table.y - 34, members[1], customer.impatience, customer.harassed, 0);
        drawPersonSprite(ctx, table.x - 19, table.y + 35, members[2], customer.impatience, customer.harassed, 0);
        drawPersonSprite(ctx, table.x + 19, table.y + 35, members[3], customer.impatience, customer.harassed, 0);
      } else {
        // 6人組（部活帰り）：上ソファに3名、下ソファに3名ぎっしり着席！
        const topXs = [-32, 0, 32];
        const botXs = [-32, 0, 32];
        topXs.forEach((ox, idx) => {
          if (members[idx]) {
            drawPersonSprite(ctx, table.x + ox, table.y - 34, members[idx], customer.impatience, customer.harassed, 0, 0.84);
          }
        });
        botXs.forEach((ox, idx) => {
          if (members[idx + 3]) {
            drawPersonSprite(ctx, table.x + ox, table.y + 35, members[idx + 3], customer.impatience, customer.harassed, 0, 0.84);
          }
        });
      }
    } else {
      const baseBob = customer.isMoving ? Math.sin(t * 14 + customer.id) * 2.5 : 0;
      if (members.length === 1) {
        drawPersonSprite(ctx, customer.x, customer.y, members[0], customer.impatience, customer.harassed, baseBob);
      } else if (members.length === 2) {
        drawPersonSprite(ctx, customer.x - 11, customer.y - 2, members[0], customer.impatience, customer.harassed, baseBob);
        drawPersonSprite(ctx, customer.x + 11, customer.y + 3, members[1], customer.impatience, customer.harassed, -baseBob * 0.7);
      } else if (members.length === 3) {
        // 3人組（大人2名＋手前に子供1名）
        drawPersonSprite(ctx, customer.x - 14, customer.y - 3, members[0], customer.impatience, customer.harassed, baseBob);
        drawPersonSprite(ctx, customer.x + 14, customer.y - 3, members[1], customer.impatience, customer.harassed, -baseBob * 0.7);
        drawPersonSprite(ctx, customer.x, customer.y + 8, members[2], customer.impatience, customer.harassed, baseBob * 1.15);
      } else if (members.length === 4) {
        // 4人家族（大人2名＋手前に子供2名）
        drawPersonSprite(ctx, customer.x - 15, customer.y - 4, members[0], customer.impatience, customer.harassed, baseBob);
        drawPersonSprite(ctx, customer.x + 15, customer.y - 4, members[1], customer.impatience, customer.harassed, -baseBob * 0.7);
        drawPersonSprite(ctx, customer.x - 10, customer.y + 9, members[2], customer.impatience, customer.harassed, baseBob * 1.15);
        drawPersonSprite(ctx, customer.x + 10, customer.y + 9, members[3], customer.impatience, customer.harassed, -baseBob * 1.05);
      } else {
        // 6人組（部活帰り：前後3人ずつでワイワイ移動）
        const backOff = [[-18, -7], [0, -8], [18, -7]];
        const frontOff = [[-16, 8], [0, 9], [16, 8]];
        backOff.forEach(([ox, oy], idx) => {
          if (members[idx]) {
            drawPersonSprite(ctx, customer.x + ox, customer.y + oy, members[idx], customer.impatience, customer.harassed, idx % 2 ? -baseBob : baseBob, 0.78);
          }
        });
        frontOff.forEach(([ox, oy], idx) => {
          if (members[idx + 3]) {
            drawPersonSprite(ctx, customer.x + ox, customer.y + oy, members[idx + 3], customer.impatience, customer.harassed, idx % 2 ? baseBob : -baseBob, 0.78);
          }
        });
      }

      // 移動中・待機中の特殊客／グループ人数バッジ
      const hasSpecialBadge =
        members.length > 1 ||
        customer.isBigEater ||
        customer.isFoodFighter ||
        customer.isSalaryman ||
        customer.isStreamer ||
        customer.isCritic;
      if (hasSpecialBadge && customer.state !== "leaving") {
        ctx.save();
        ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.textAlign = "center";
        const tag = customer.isFoodFighter
          ? "🏆大食い王10皿"
          : customer.isSalaryman
          ? "💼急ぎ"
          : customer.isStreamer
          ? customer.impatience > 0.45
            ? "🔴炎上中!"
            : "📱配信者"
          : customer.isCritic
          ? "👔評論家"
          : customer.isClubGroup
          ? "⚾部活6名"
          : customer.isBigEater
          ? "🍔大食い3皿"
          : members.length >= 4
          ? "👨‍👩‍👧‍👦4名"
          : customer.hasChild
          ? "👨‍👩‍👧3名"
          : "👥2名";
        const bw = customer.isFoodFighter ? 76 : customer.isBigEater ? 62 : customer.isClubGroup ? 58 : members.length >= 4 ? 52 : 48;
        ctx.fillStyle = customer.isFoodFighter
          ? "#b45309"
          : customer.isSalaryman
          ? "#b91c1c"
          : customer.isStreamer
          ? customer.impatience > 0.45
            ? "#dc2626"
            : "#db2777"
          : customer.isCritic
          ? "#7e22ce"
          : customer.isClubGroup
          ? "#1d4ed8"
          : customer.isBigEater
          ? "#c2410c"
          : members.length >= 4
          ? "#9a3412"
          : customer.hasChild
          ? "#7c2d12"
          : "#1e3a5f";
        roundRect(ctx, customer.x - bw / 2, customer.y - 38, bw, 15, 5);
        ctx.fill();
        ctx.fillStyle = "#fff8eb";
        ctx.fillText(tag, customer.x, customer.y - 27);
        ctx.restore();
      }
    }

    // イライラゲージ（蓄積時のみ表示）
    if (customer.impatience > 0.25 && customer.state !== "leaving") {
      const gx = isSeated ? state.tables[customer.tableId].x : customer.x;
      const gy = isSeated ? state.tables[customer.tableId].y - 56 : customer.y - 28;
      const bw = 30;
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(gx - bw / 2, gy, bw, 5);
      ctx.fillStyle = customer.impatience > 0.7 ? "#ff4757" : "#ffd166";
      ctx.fillRect(gx - bw / 2 + 1, gy + 1, (bw - 2) * Math.min(1, customer.impatience), 3);
      ctx.restore();
    }
  }

  // ===== ナンパ客描画 =====
  function drawNampa(ctx, nampa, state) {
    const t = state.time;
    const isFlying = nampa.state === "flying";
    const bob = isFlying ? 0 : Math.sin(t * 11 + nampa.id) * 2.5;

    if (getSprite("nampa")) {
      if (!isFlying) {
        ctx.save();
        ctx.strokeStyle = nampa.shieldedByGuard ? "#38bdf8" : "rgba(255, 64, 129, 0.85)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(nampa.x, nampa.y, 20 + Math.sin(t * 10) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteFit(ctx, "nampa", nampa.x, nampa.y + bob, { maxW: 54, maxH: 56, anchorY: 0.62, rotation: isFlying ? (nampa.spin || 0) : 0, shadow: !isFlying, shadowY: 16 });
      if (!isFlying && nampa.state !== "leaving") {
        const floatY = Math.sin(t * 7 + nampa.id) * 4;
        ctx.save();
        ctx.font = "900 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("💕", nampa.x - 18, nampa.y - 28 + floatY);
        ctx.fillText("⚠️", nampa.x + 18, nampa.y - 28 - floatY);
        if (nampa.shieldedByGuard) {
          drawSpeechBubble(ctx, nampa.x + 12, nampa.y - 38, "🛡️ 制圧中!", "#38bdf8", "#0c4a6e", "#082f49", 0.88);
        } else if (nampa.hp > 0 && nampa.hp < nampa.maxHp) {
          drawSpeechBubble(ctx, nampa.x + 12, nampa.y - 38, `💢 撃退中!`, "#ff4757", "#7a0c18", "#fff", 0.86);
        } else if (nampa.hp > 0) {
          drawSpeechBubble(ctx, nampa.x + 12, nampa.y - 38, "ねえお茶しよ♡", "#ffdeeb", "#d6336c", "#7d1138", 0.82);
        }
        ctx.restore();
      } else if (isFlying) {
        ctx.save();
        ctx.font = "900 16px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#7a0c18";
        ctx.lineWidth = 3;
        ctx.textAlign = "center";
        ctx.strokeText("うわぁぁぁ!!", nampa.x, nampa.y - 26);
        ctx.fillText("うわぁぁぁ!!", nampa.x, nampa.y - 26);
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.translate(nampa.x, nampa.y + bob);
    if (isFlying) {
      ctx.rotate(nampa.spin || 0);
    }

    // 警告リング（滞在中）
    if (!isFlying) {
      const ringR = 20 + Math.sin(t * 10) * 3;
      ctx.strokeStyle = nampa.shieldedByGuard ? "#38bdf8" : "rgba(255, 64, 129, 0.85)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 影
    if (!isFlying) {
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 16, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // チャラい派手シャツ（ショッキングピンク＋開き襟）
    ctx.fillStyle = "#ff2e93";
    ctx.strokeStyle = "#3d0823";
    ctx.lineWidth = 2;
    roundRect(ctx, -13, -3, 26, 19, 7);
    ctx.fill();
    ctx.stroke();

    // 開き襟Vネック＆金ネックレス
    ctx.fillStyle = "#ffdbac";
    ctx.beginPath();
    ctx.moveTo(-5, -3);
    ctx.lineTo(0, 7);
    ctx.lineTo(5, -3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 2, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // 頭
    ctx.fillStyle = "#ffdbac";
    ctx.strokeStyle = "#3d0823";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -11, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 金髪リーゼント／チャラ髪
    ctx.fillStyle = "#f9c74f";
    ctx.beginPath();
    ctx.moveTo(-12, -13);
    ctx.quadraticCurveTo(-8, -28, 12, -22);
    ctx.quadraticCurveTo(15, -14, 10, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // チャラサングラス or 気絶グルグル目
    if (isFlying || nampa.state === "subdued") {
      ctx.strokeStyle = "#2b1d17";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -13); ctx.lineTo(-2, -9);
      ctx.moveTo(-2, -13); ctx.lineTo(-6, -9);
      ctx.moveTo(2, -13); ctx.lineTo(6, -9);
      ctx.moveTo(6, -13); ctx.lineTo(2, -9);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#9b5de5";
      ctx.fillRect(-8, -14, 7, 4.5);
      ctx.fillRect(1, -14, 7, 4.5);
      ctx.strokeStyle = "#2b1d17";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-1, -12);
      ctx.lineTo(1, -12);
      ctx.stroke();
    }

    ctx.restore();

    // 吹き出し＆ハート・警告アイコン（回転外に描く）
    if (!isFlying && nampa.state !== "leaving") {
      const floatY = Math.sin(t * 7 + nampa.id) * 4;
      ctx.save();
      ctx.font = "900 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("💕", nampa.x - 18, nampa.y - 26 + floatY);
      ctx.fillText("⚠️", nampa.x + 18, nampa.y - 26 - floatY);

      if (nampa.shieldedByGuard) {
        drawSpeechBubble(ctx, nampa.x + 12, nampa.y - 34, "🛡️ 制圧中!", "#38bdf8", "#0c4a6e", "#082f49", 0.88);
      } else if (nampa.hp > 0 && nampa.hp < nampa.maxHp) {
        drawSpeechBubble(ctx, nampa.x + 12, nampa.y - 34, `💢 あと${nampa.hp}回!`, "#ff4757", "#7a0c18", "#fff", 0.86);
      } else if (nampa.hp > 0) {
        drawSpeechBubble(ctx, nampa.x + 12, nampa.y - 34, "ねえお茶しよ♡", "#ffdeeb", "#d6336c", "#7d1138", 0.82);
      }
      ctx.restore();
    } else if (isFlying) {
      ctx.save();
      ctx.font = "900 16px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#7a0c18";
      ctx.lineWidth = 3;
      ctx.textAlign = "center";
      ctx.strokeText("うわぁぁぁ!!", nampa.x, nampa.y - 24);
      ctx.fillText("うわぁぁぁ!!", nampa.x, nampa.y - 24);
      ctx.restore();
    }
  }

  // ===== ヤンキー客描画（20:00〜登場・耐久＆制圧時間2倍） =====
  function drawYankee(ctx, yankee, state) {
    const t = state.time;
    const isFlying = yankee.state === "flying";
    const bob = isFlying ? 0 : Math.sin(t * 10 + yankee.id) * 2.5;

    if (getSprite("yankee")) {
      if (!isFlying) {
        ctx.save();
        ctx.strokeStyle = yankee.shieldedByGuard ? "#38bdf8" : "rgba(220, 38, 38, 0.92)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(yankee.x, yankee.y, 23 + Math.sin(t * 12) * 3.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteFit(ctx, "yankee", yankee.x, yankee.y + bob, { maxW: 62, maxH: 60, anchorY: 0.62, rotation: isFlying ? (yankee.spin || 0) : 0, shadow: !isFlying, shadowY: 17 });
      if (!isFlying && yankee.state !== "leaving") {
        const floatY = Math.sin(t * 9 + yankee.id) * 4;
        ctx.save();
        ctx.font = "900 14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("💢", yankee.x - 20, yankee.y - 31 + floatY);
        ctx.fillText("⚡", yankee.x + 20, yankee.y - 31 - floatY);
        if (yankee.shieldedByGuard) {
          drawSpeechBubble(ctx, yankee.x + 12, yankee.y - 42, "🛡️ SP制圧中!", "#38bdf8", "#0c4a6e", "#082f49", 0.9);
        } else if (yankee.hp > 0 && yankee.hp < yankee.maxHp) {
          drawSpeechBubble(ctx, yankee.x + 12, yankee.y - 42, "💢 ヤンキー撃退中!", "#b91c1c", "#450a0a", "#ffd166", 0.9);
        } else if (yankee.hp > 0) {
          drawSpeechBubble(ctx, yankee.x + 12, yankee.y - 42, "あぁん？コラ！", "#1f2937", "#ef4444", "#ffd166", 0.88);
        }
        ctx.restore();
      } else if (isFlying) {
        ctx.save();
        ctx.font = "900 17px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.fillStyle = "#ff6b35";
        ctx.strokeStyle = "#2b0909";
        ctx.lineWidth = 3.5;
        ctx.textAlign = "center";
        ctx.strokeText("覚えとけよぉぉ!!", yankee.x, yankee.y - 28);
        ctx.fillText("覚えとけよぉぉ!!", yankee.x, yankee.y - 28);
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.translate(yankee.x, yankee.y + bob);
    if (isFlying) {
      ctx.rotate(yankee.spin || 0);
    }

    // 威圧オーラリング（深紅）
    if (!isFlying) {
      const ringR = 23 + Math.sin(t * 12) * 3.5;
      ctx.strokeStyle = yankee.shieldedByGuard ? "#38bdf8" : "rgba(220, 38, 38, 0.92)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 影
    if (!isFlying) {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 17, 16, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 黒の長ラン／特攻服＋金ボタン＋赤サラシ
    ctx.fillStyle = "#111827";
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 2.2;
    roundRect(ctx, -16, -4, 32, 22, 6);
    ctx.fill();
    ctx.stroke();

    // 赤いインナー（サラシ）
    ctx.fillStyle = "#dc2626";
    ctx.fillRect(-5, -3, 10, 19);

    // 金ボタン
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(-8, 2, 1.8, 0, Math.PI * 2);
    ctx.arc(-8, 9, 1.8, 0, Math.PI * 2);
    ctx.arc(8, 2, 1.8, 0, Math.PI * 2);
    ctx.arc(8, 9, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 木刀／鉄パイプを肩に担ぐ
    ctx.save();
    ctx.translate(15, 2);
    ctx.rotate(isFlying ? 0.5 : -0.5 + Math.sin(t * 8) * 0.12);
    ctx.fillStyle = "#92400e";
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 1.4;
    roundRect(ctx, -2.5, -18, 5, 22, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 頭
    ctx.fillStyle = "#f5cca0";
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 特大リーゼント（紫がかった黒）
    ctx.fillStyle = "#1e1b4b";
    ctx.strokeStyle = "#09090b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-13, -14);
    ctx.quadraticCurveTo(-18, -32, 14, -27);
    ctx.quadraticCurveTo(22, -21, 12, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 表情（メンチ切り or 気絶）
    if (isFlying || yankee.state === "subdued") {
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -14); ctx.lineTo(-2, -10);
      ctx.moveTo(-2, -14); ctx.lineTo(-6, -10);
      ctx.moveTo(2, -14); ctx.lineTo(6, -10);
      ctx.moveTo(6, -14); ctx.lineTo(2, -10);
      ctx.stroke();
    } else {
      // 鋭い眉と睨み目
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-8, -16); ctx.lineTo(-2, -13);
      ctx.moveTo(8, -16); ctx.lineTo(2, -13);
      ctx.stroke();
      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.arc(-4.5, -12, 1.8, 0, Math.PI * 2);
      ctx.arc(4.5, -12, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // 不機嫌口
      ctx.strokeStyle = "#7f1d1d";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.lineTo(4, -7);
      ctx.stroke();
    }

    ctx.restore();

    if (!isFlying && yankee.state !== "leaving") {
      const floatY = Math.sin(t * 9 + yankee.id) * 4;
      ctx.save();
      ctx.font = "900 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("💢", yankee.x - 20, yankee.y - 29 + floatY);
      ctx.fillText("⚡", yankee.x + 20, yankee.y - 29 - floatY);

      if (yankee.shieldedByGuard) {
        drawSpeechBubble(ctx, yankee.x + 12, yankee.y - 38, "🛡️ SP制圧中!", "#38bdf8", "#0c4a6e", "#082f49", 0.9);
      } else if (yankee.hp > 0 && yankee.hp < yankee.maxHp) {
        drawSpeechBubble(ctx, yankee.x + 12, yankee.y - 38, `💢 ヤンキー あと${yankee.hp}回!`, "#b91c1c", "#450a0a", "#ffd166", 0.9);
      } else if (yankee.hp > 0) {
        drawSpeechBubble(ctx, yankee.x + 12, yankee.y - 38, "あぁん？コラ！", "#1f2937", "#ef4444", "#ffd166", 0.88);
      }
      ctx.restore();
    } else if (isFlying) {
      ctx.save();
      ctx.font = "900 17px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.fillStyle = "#ff6b35";
      ctx.strokeStyle = "#2b0909";
      ctx.lineWidth = 3.5;
      ctx.textAlign = "center";
      ctx.strokeText("覚えとけよぉぉ!!", yankee.x, yankee.y - 26);
      ctx.fillText("覚えとけよぉぉ!!", yankee.x, yankee.y - 26);
      ctx.restore();
    }
  }

  // ===== 3日目〜バイクヤンキー（暴走族）描画（撃退まで6倍！） =====
  function drawBikerYankee(ctx, biker, state) {
    const t = state.time;
    const isFlying = biker.state === "flying";
    const vibrate = isFlying ? 0 : Math.sin(t * 42 + biker.id) * 1.6;

    if (getSprite("biker_yankee")) {
      if (!isFlying) {
        ctx.save();
        ctx.strokeStyle = biker.shieldedByGuard ? "#38bdf8" : "rgba(239, 68, 68, 0.92)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(biker.x, biker.y, 30 + Math.sin(t * 14) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteFit(ctx, "biker_yankee", biker.x, biker.y + vibrate, { maxW: 84, maxH: 76, anchorY: 0.58, rotation: isFlying ? (biker.spin || 0) : 0, shadow: !isFlying, shadowY: 22, shadowRx: 28, shadowRy: 9 });
      if (!isFlying && biker.state !== "leaving") {
        const floatY = Math.sin(t * 10 + biker.id) * 4;
        ctx.save();
        ctx.font = "900 15px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("🏍️", biker.x - 28, biker.y - 40 + floatY);
        ctx.fillText("💢", biker.x + 28, biker.y - 40 - floatY);
        if (biker.shieldedByGuard) {
          drawSpeechBubble(ctx, biker.x + 12, biker.y - 50, "🛡️ SP激闘中!", "#38bdf8", "#0c4a6e", "#082f49", 0.94);
        } else if (biker.hp > 0 && biker.hp < biker.maxHp) {
          drawSpeechBubble(ctx, biker.x + 12, biker.y - 50, "🏍️ 暴走族 激闘中!", "#991b1b", "#450a0a", "#ffd166", 0.95);
        } else if (biker.hp > 0) {
          drawSpeechBubble(ctx, biker.x + 12, biker.y - 50, "パラリラァ!!(耐久6倍)", "#111827", "#ef4444", "#ffd166", 0.92);
        }
        ctx.restore();
      } else if (isFlying) {
        ctx.save();
        ctx.font = "900 18px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#450a0a";
        ctx.lineWidth = 4;
        ctx.textAlign = "center";
        ctx.strokeText("単車があぁぁぁ!!", biker.x, biker.y - 34);
        ctx.fillText("単車があぁぁぁ!!", biker.x, biker.y - 34);
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.translate(biker.x, biker.y + vibrate);
    if (isFlying) {
      ctx.rotate(biker.spin || 0);
    }

    // 威圧の二重炎オーラリング
    if (!isFlying) {
      const r1 = 30 + Math.sin(t * 14) * 4;
      ctx.strokeStyle = biker.shieldedByGuard ? "#38bdf8" : "rgba(239, 68, 68, 0.92)";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 2, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = biker.shieldedByGuard ? "rgba(56, 189, 248, 0.45)" : "rgba(255, 209, 102, 0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, r1 + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 影
    if (!isFlying) {
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(0, 21, 28, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // --- 族車バイク本体 ---
    // 竹ヤリマフラー（後ろに突き出す）
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, 14);
    ctx.lineTo(31, -4);
    ctx.stroke();

    // 排気ガス煙（静止・走行中）
    if (!isFlying) {
      const puff = (t * 24) % 14;
      ctx.fillStyle = `rgba(203, 213, 225, ${0.65 - puff / 24})`;
      ctx.beginPath();
      ctx.arc(34 + puff * 0.6, -7 - puff * 0.5, 4 + puff * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // 前後タイヤ
    ctx.fillStyle = "#111827";
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-18, 15, 8.5, 0, Math.PI * 2);
    ctx.arc(17, 15, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // ホイール
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(-18, 15, 3, 0, Math.PI * 2);
    ctx.arc(17, 15, 3, 0, Math.PI * 2);
    ctx.fill();

    // バイクフレーム＆深紅タンク（ロケットカウル風）
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#450a0a";
    ctx.lineWidth = 2;
    roundRect(ctx, -20, 1, 38, 13, 5);
    ctx.fill();
    ctx.stroke();

    // 金フレアライン
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(-15, 5, 24, 3);

    // 三段シート（後ろに高くそびえる！）
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(18, 4);
    ctx.lineTo(24, -18);
    ctx.lineTo(15, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // アップハン＆ヘッドライト
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(-19, -11);
    ctx.stroke();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(-23, 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // --- 搭乗ヤンキー（白の特攻服＋特大金リーゼント） ---
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#991b1b";
    ctx.lineWidth = 2;
    roundRect(ctx, -11, -12, 22, 18, 5);
    ctx.fill();
    ctx.stroke();

    // 特攻服の紅たすき
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -11);
    ctx.lineTo(8, 5);
    ctx.stroke();

    // 頭
    ctx.fillStyle = "#f5cca0";
    ctx.strokeStyle = "#1f2937";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -20, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 超特大リーゼント（金＆黒ツートン）
    ctx.fillStyle = "#f59e0b";
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -22);
    ctx.quadraticCurveTo(-24, -40, 12, -34);
    ctx.quadraticCurveTo(22, -27, 11, -20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // グラサン or 気絶目
    if (isFlying || biker.state === "subdued") {
      ctx.strokeStyle = "#111827";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -22); ctx.lineTo(-2, -18);
      ctx.moveTo(-2, -22); ctx.lineTo(-6, -18);
      ctx.moveTo(2, -22); ctx.lineTo(6, -18);
      ctx.moveTo(6, -22); ctx.lineTo(2, -18);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#09090b";
      ctx.fillRect(-9, -23, 8, 4.5);
      ctx.fillRect(1, -23, 8, 4.5);
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(4, -15);
      ctx.stroke();
    }

    ctx.restore();

    if (!isFlying && biker.state !== "leaving") {
      const floatY = Math.sin(t * 10 + biker.id) * 4;
      ctx.save();
      ctx.font = "900 15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🏍️", biker.x - 26, biker.y - 38 + floatY);
      ctx.fillText("💢", biker.x + 26, biker.y - 38 - floatY);

      if (biker.shieldedByGuard) {
        drawSpeechBubble(ctx, biker.x + 12, biker.y - 46, "🛡️ SP激闘中!", "#38bdf8", "#0c4a6e", "#082f49", 0.94);
      } else if (biker.hp > 0 && biker.hp < biker.maxHp) {
        drawSpeechBubble(ctx, biker.x + 12, biker.y - 46, `🏍️ 暴走族 あと${biker.hp}回!`, "#991b1b", "#450a0a", "#ffd166", 0.95);
      } else if (biker.hp > 0) {
        drawSpeechBubble(ctx, biker.x + 12, biker.y - 46, "パラリラァ!!(耐久6倍)", "#111827", "#ef4444", "#ffd166", 0.92);
      }
      ctx.restore();
    } else if (isFlying) {
      ctx.save();
      ctx.font = "900 18px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 4;
      ctx.textAlign = "center";
      ctx.strokeText("単車があぁぁぁ!!", biker.x, biker.y - 32);
      ctx.fillText("単車があぁぁぁ!!", biker.x, biker.y - 32);
      ctx.restore();
    }
  }

  // ===== ガチクレーマー描画（警備兵無効・店長が蹴って撃退！） =====
  function drawComplainer(ctx, comp, state) {
    const t = state.time;
    const isFlying = comp.state === "flying";
    const shake = comp.state === "raging" ? Math.sin(t * 28 + comp.id) * 2.2 : 0;

    if (getSprite("complainer")) {
      if (!isFlying && comp.state !== "leaving") {
        ctx.save();
        const r = 24 + Math.sin(t * 14) * 4;
        ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
        ctx.beginPath();
        ctx.arc(comp.x, comp.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteFit(ctx, "complainer", comp.x + shake, comp.y, { maxW: 58, maxH: 58, anchorY: 0.62, rotation: isFlying ? (comp.spin || 0) : 0, shadow: !isFlying, shadowY: 16 });
      if (isFlying) {
        ctx.save();
        ctx.font = "900 17px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#450a0a";
        ctx.lineWidth = 3.5;
        ctx.textAlign = "center";
        ctx.strokeText("訴えてやるぅぅぅ!!", comp.x, comp.y - 28);
        ctx.fillText("訴えてやるぅぅぅ!!", comp.x, comp.y - 28);
        ctx.restore();
      } else if (comp.state !== "leaving") {
        const pulse = 0.95 + Math.sin(t * 11) * 0.06;
        const pct = Math.round(((comp.maxHp - comp.hp) / comp.maxHp) * 100);
        drawSpeechBubble(
          ctx,
          comp.x,
          comp.y - 40,
          pct > 0 ? `🥋 論破中... ${pct}%` : "🤬 店長呼べ!! (店長が蹴り退治!)",
          "#dc2626",
          "#450a0a",
          "#ffd166",
          pulse
        );
        if (comp.hp < comp.maxHp) {
          drawEnemyHpBar(ctx, comp, 20);
        }
      }
      return;
    }

    ctx.save();
    ctx.translate(comp.x + shake, comp.y);
    if (isFlying) {
      ctx.rotate(comp.spin || 0);
    }

    if (!isFlying && comp.state !== "leaving") {
      const r = 24 + Math.sin(t * 14) * 4;
      ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 影
    if (!isFlying) {
      ctx.fillStyle = "rgba(0,0,0,0.24)";
      ctx.beginPath();
      ctx.ellipse(0, 16, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 体（派手な赤黒ジャケット）
    ctx.fillStyle = "#991b1b";
    ctx.strokeStyle = "#2b0909";
    ctx.lineWidth = 2;
    roundRect(ctx, -14, -3, 28, 19, 7);
    ctx.fill();
    ctx.stroke();

    // 頭（激怒で真っ赤！）
    ctx.fillStyle = comp.state === "leaving" ? "#ffe0bd" : "#fca5a5";
    ctx.beginPath();
    ctx.arc(0, -11, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 髪
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.arc(0, -14, 11.5, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // 激怒顔＆メガホン
    ctx.strokeStyle = "#450a0a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, -15); ctx.lineTo(-2, -12);
    ctx.moveTo(7, -15); ctx.lineTo(2, -12);
    ctx.stroke();
    ctx.fillStyle = "#450a0a";
    ctx.beginPath();
    ctx.arc(0, -6, 3.8, 0, Math.PI * 2);
    ctx.fill();

    if (!isFlying && comp.state !== "leaving") {
      // メガホン
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(10, -7);
      ctx.lineTo(24, -14);
      ctx.lineTo(24, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    if (isFlying) {
      ctx.save();
      ctx.font = "900 17px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#450a0a";
      ctx.lineWidth = 3.5;
      ctx.textAlign = "center";
      ctx.strokeText("訴えてやるぅぅぅ!!", comp.x, comp.y - 26);
      ctx.fillText("訴えてやるぅぅぅ!!", comp.x, comp.y - 26);
      ctx.restore();
    } else if (comp.state !== "leaving") {
      const pulse = 0.95 + Math.sin(t * 11) * 0.06;
      const pct = Math.round(((comp.maxHp - comp.hp) / comp.maxHp) * 100);
      drawSpeechBubble(
        ctx,
        comp.x,
        comp.y - 36,
        pct > 0 ? `🥋 論破中... ${pct}%` : "🤬 店長呼べ!! (店長が蹴り退治!)",
        "#dc2626",
        "#450a0a",
        "#ffd166",
        pulse
      );
      if (comp.hp < comp.maxHp) {
        drawEnemyHpBar(ctx, comp, 20);
      }
    }
  }

  // ===== 👑 暴走族「総長」（ボス級バイクヤンキー・耐久10倍） =====
  function drawBossYankee(ctx, boss, state) {
    const t = state.time;
    const isFlying = boss.state === "flying";
    if (getSprite("boss_yankee")) {
      if (!isFlying) {
        ctx.save();
        const r = 42 + Math.sin(t * 16) * 5;
        const grad = ctx.createRadialGradient(boss.x, boss.y, 8, boss.x, boss.y, r);
        grad.addColorStop(0, "rgba(255, 209, 102, 0.7)");
        grad.addColorStop(0.6, "rgba(220, 38, 38, 0.48)");
        grad.addColorStop(1, "rgba(220, 38, 38, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(boss.x, boss.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const vibrate = isFlying ? 0 : Math.sin(t * 42 + boss.id) * 1.8;
      drawSpriteFit(ctx, "boss_yankee", boss.x, boss.y + vibrate, { maxW: 102, maxH: 92, anchorY: 0.58, rotation: isFlying ? (boss.spin || 0) : 0, shadow: !isFlying, shadowY: 26, shadowRx: 34, shadowRy: 11 });
      if (!isFlying && boss.state !== "leaving") {
        drawSpeechBubble(
          ctx,
          boss.x,
          boss.y - 58,
          boss.shieldedByGuard ? "👑 総長 激闘中!!" : "👑 暴走族「総長」降臨!!",
          "#7f1d1d",
          "#ffd166",
          "#ffd166",
          0.98
        );
      } else if (isFlying) {
        ctx.save();
        ctx.font = "900 19px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#450a0a";
        ctx.lineWidth = 4;
        ctx.textAlign = "center";
        ctx.strokeText("総長が飛んだぁぁ!!", boss.x, boss.y - 38);
        ctx.fillText("総長が飛んだぁぁ!!", boss.x, boss.y - 38);
        ctx.restore();
      }
      return;
    }
    ctx.save();
    // 巨大な黄金＆深紅の特攻バイクオーラ＋本体を1.22倍で豪華描画
    ctx.translate(boss.x, boss.y);
    if (!isFlying) {
      const r = 38 + Math.sin(t * 16) * 5;
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, r);
      grad.addColorStop(0, "rgba(255, 209, 102, 0.7)");
      grad.addColorStop(0.6, "rgba(220, 38, 38, 0.5)");
      grad.addColorStop(1, "rgba(220, 38, 38, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ベースはバイクヤンキー描画を活かしつつ「総長旗＆王冠」を載せる
    drawBikerYankee(ctx, boss, state);

    if (boss.state !== "flying" && boss.state !== "leaving") {
      ctx.save();
      // 後ろに翻る赤い「総長」のぼり旗
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(boss.x + 22, boss.y - 12);
      ctx.lineTo(boss.x + 26, boss.y - 52);
      ctx.stroke();
      ctx.fillStyle = "#dc2626";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 1.6;
      roundRect(ctx, boss.x + 26, boss.y - 52, 24, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffd166";
      ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("総長", boss.x + 38, boss.y - 40);
      ctx.restore();
    }
  }

  // ===== 敵の共有HP（撃退ゲージ）バー描画 =====
  function drawEnemyHpBar(ctx, enemy, offsetY = 22) {
    if (enemy.state === "flying" || enemy.state === "leaving") return;
    if (enemy.hp >= enemy.maxHp) return;
    const ratio = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
    const bw = enemy.kind === "boss_yankee" ? 56 : enemy.kind === "biker_yankee" ? 48 : 36;
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    roundRect(ctx, enemy.x - bw / 2, enemy.y + offsetY, bw, 7, 3);
    ctx.fill();
    ctx.fillStyle = ratio < 0.35 ? "#4cd97b" : ratio < 0.7 ? "#ffd166" : "#ff4757";
    roundRect(ctx, enemy.x - bw / 2 + 1, enemy.y + offsetY + 1, (bw - 2) * ratio, 5, 2);
    ctx.fill();
    ctx.restore();
  }

  // ===== 🧹 お掃除ロボ描画（ショップ設備・30万円） =====
  function drawCleanRobot(ctx, bot, state) {
    if (drawSpriteFit(ctx, "clean_robot", bot.x, bot.y, { maxW: 44, maxH: 38, anchorY: 0.55, shadow: true, shadowY: 11, shadowRx: 17, shadowRy: 7 })) return;
    const t = state.time;

    ctx.save();
    ctx.translate(bot.x, bot.y);

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(0, 6, 17, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // 回転ブラシ
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ang = t * 14 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * 19, Math.sin(ang) * 12);
      ctx.stroke();
    }

    // ルンバ型丸ボディ
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#0284c7";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 上部パネル＆LEDリング
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.ellipse(0, -1, 8, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(0, -1, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ===== 🎩 本部役員描画（2日目〜午前10時来訪・店長応対必須） =====
  function drawExecutive(ctx, exec, state) {
    const t = state.time;
    const bob = exec.state === "entering" || exec.state === "leaving" ? Math.sin(t * 11) * 2 : 0;

    if (getSprite("executive")) {
      if (exec.state === "waiting") {
        ctx.save();
        ctx.strokeStyle = exec.greetProgress > 0 ? "#4cd97b" : "#ffd166";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(exec.x, exec.y, 24 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteFit(ctx, "executive", exec.x, exec.y + bob, { maxW: 56, maxH: 60, anchorY: 0.62, shadow: true, shadowY: 17 });
      if (exec.state === "waiting") {
        if (exec.greetProgress > 0) {
          drawProgressRing(ctx, exec.x, exec.y - 38, 12, exec.greetProgress, "#4cd97b");
          const execLine = exec.talkLine || `🤝 役員応対中 ${Math.floor(exec.greetProgress * 100)}%`;
          drawSpeechBubble(ctx, exec.x, exec.y - 56, `${execLine} (${Math.floor(exec.greetProgress * 100)}%)`, "#dcfce7", "#15803d", "#14532d", 0.88);
        } else {
          const urgent = exec.waitTimer > 15;
          drawSpeechBubble(
            ctx,
            exec.x,
            exec.y - 40,
            urgent ? "🎩 本部役員「店長はまだかね!?」" : "🎩 本部役員「店長、ご挨拶を」",
            urgent ? "#fee2e2" : "#fef3c7",
            urgent ? "#b91c1c" : "#b45309",
            urgent ? "#7f1d1d" : "#451a03",
            0.92
          );
        }
      }
      return;
    }

    ctx.save();
    ctx.translate(exec.x, exec.y + bob);

    if (exec.state === "waiting") {
      const r = 24 + Math.sin(t * 9) * 3;
      ctx.strokeStyle = exec.greetProgress > 0 ? "#4cd97b" : "#ffd166";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.beginPath();
    ctx.ellipse(0, 16, 15, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 高級黒スーツ＋金バッジ＋アタッシュケース
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    roundRect(ctx, -14, -3, 28, 19, 6);
    ctx.fill();
    ctx.stroke();

    // 白シャツ＆紫ネクタイ
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-5, -3); ctx.lineTo(5, -3); ctx.lineTo(0, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#9333ea";
    ctx.fillRect(-1.6, 0, 3.2, 12);

    // 金の社章ピン
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(7, 3, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // アタッシュケース
    ctx.fillStyle = "#334155";
    roundRect(ctx, 13, 5, 11, 9, 2);
    ctx.fill();

    // 頭（白髪まじり・ダンディ）
    ctx.fillStyle = "#f5cca0";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 銀髪オールバック
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(0, -15, 11.2, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // 眼鏡＆口髭
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-7, -14, 5.5, 4);
    ctx.strokeRect(1.5, -14, 5.5, 4);
    ctx.fillStyle = "#64748b";
    ctx.fillRect(-4, -7, 8, 2);

    ctx.restore();

    if (exec.state === "waiting") {
      if (exec.greetProgress > 0) {
        drawProgressRing(ctx, exec.x, exec.y - 34, 12, exec.greetProgress, "#4cd97b");
        const execLine = exec.talkLine || `🤝 役員応対中 ${Math.floor(exec.greetProgress * 100)}%`;
        drawSpeechBubble(ctx, exec.x, exec.y - 52, `${execLine} (${Math.floor(exec.greetProgress * 100)}%)`, "#dcfce7", "#15803d", "#14532d", 0.88);
      } else {
        const urgent = exec.waitTimer > 15;
        drawSpeechBubble(
          ctx,
          exec.x,
          exec.y - 36,
          urgent ? "🎩 本部役員「店長はまだかね!?」" : "🎩 本部役員「店長、ご挨拶を」",
          urgent ? "#fee2e2" : "#fef3c7",
          urgent ? "#b91c1c" : "#b45309",
          urgent ? "#7f1d1d" : "#451a03",
          0.92
        );
      }
    }
  }

  // ===== 🤖 配膳ネコ型ロボット描画（ショップ設備） =====
  function drawServeRobot(ctx, bot, state) {
    const t = state.time;
    const bob = bot.isMoving ? Math.sin(t * 16 + bot.id) * 1.5 : 0;

    if (getSprite("serve_robot")) {
      drawSpriteFit(ctx, "serve_robot", bot.x, bot.y + bob, { maxW: 50, maxH: 56, anchorY: 0.62, shadow: true, shadowY: 16 });
      if (bot.carryingDishes && bot.carryingDishes.length > 0) {
        bot.carryingDishes.forEach((d, idx) => {
          drawDishIcon(ctx, bot.x + 15 + idx * 4, bot.y - 2 - idx * 6, d.dishType, 0.72);
        });
      }
      return;
    }

    ctx.save();
    ctx.translate(bot.x, bot.y + bob);

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.2)";
    ctx.beginPath();
    ctx.ellipse(0, 16, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 白い配膳ロボ胴体＋トレイ段
    ctx.fillStyle = "#f8fafc";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    roundRect(ctx, -13, -6, 26, 22, 6);
    ctx.fill();
    ctx.stroke();

    // トレイのライン
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-11, 2, 22, 3);
    ctx.fillRect(-11, 9, 22, 3);

    // ネコ耳モニター頭
    ctx.fillStyle = "#1e293b";
    roundRect(ctx, -12, -21, 24, 15, 5);
    ctx.fill();
    ctx.stroke();
    // ネコ耳
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(-11, -20); ctx.lineTo(-7, -28); ctx.lineTo(-2, -20);
    ctx.moveTo(11, -20); ctx.lineTo(7, -28); ctx.lineTo(2, -20);
    ctx.fill();
    ctx.stroke();

    // LED顔 (^ω^)
    ctx.fillStyle = "#38bdf8";
    ctx.font = "900 9px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("^ω^", 0, -11);

    // 運んでいる料理
    if (bot.carryingDishes && bot.carryingDishes.length > 0) {
      bot.carryingDishes.forEach((d, idx) => {
        drawDishIcon(ctx, 13 + idx * 4, -2 - idx * 5, d.dishType, 0.72);
      });
    }

    ctx.restore();
  }

  // ===== 🧑‍💼 主人公（店長）描画：タップ移動先マーカー＋行動範囲オーラ付き =====
  function drawManager(ctx, manager, state) {
    if (!manager) return;
    const t = state.time;

    // 1. タップした移動先マーカー
    if (manager.hasMoveTarget) {
      const r = 10 + Math.sin(t * 12) * 3;
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(manager.targetX, manager.targetY, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
      ctx.fill();
      ctx.restore();
    }

    // 2. 店長の自動行動オーラリング（この範囲内の故障・サボり・クレーマー・こぼれ・迷惑客に自動対応！）
    ctx.save();
    const isActing = !!manager.activeAction;
    const auraR = manager.auraRadius || 84;
    ctx.strokeStyle = isActing ? "rgba(255, 209, 102, 0.85)" : "rgba(56, 189, 248, 0.42)";
    ctx.fillStyle = isActing ? "rgba(255, 209, 102, 0.1)" : "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = isActing ? 2.6 : 1.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(manager.x, manager.y, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const lv = manager.level || 1;
    const isUltimate = lv >= 4;
    const bob = manager.isMoving ? Math.sin(t * 18) * 3 : 0;

    if (getSprite(`manager_lv${lv}`)) {
      if (isUltimate) {
        ctx.save();
        const aura = 30 + Math.sin(t * 14) * 4;
        const grad = ctx.createRadialGradient(manager.x, manager.y - 2, 6, manager.x, manager.y - 2, aura);
        grad.addColorStop(0, "rgba(186, 230, 253, 0.8)");
        grad.addColorStop(0.6, "rgba(56, 189, 248, 0.42)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(manager.x, manager.y - 2, aura, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const kickRot = manager.kickTimer > 0 ? -0.26 : 0;
      const kickKey = manager.kickTimer > 0 && getSprite("manager_lv4") ? "manager_lv4" : `manager_lv${lv}`;
      drawSpriteFit(ctx, kickKey, manager.x, manager.y + bob, { maxW: isUltimate || manager.kickTimer > 0 ? 68 : 56, maxH: 62, anchorY: 0.62, rotation: kickRot, shadow: true, shadowY: 18 });
      if (manager.activeAction) {
        ctx.save();
        ctx.font = "900 17px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(manager.activeActionIcon || "⚡", manager.x + 22, manager.y - 16 + Math.sin(t * 16) * 3);
        ctx.restore();
      }
      ctx.save();
      ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isUltimate ? "#0c4a6e" : "#1e293b";
      roundRect(ctx, manager.x - 30, manager.y + 21, 60, 15, 5);
      ctx.fill();
      ctx.strokeStyle = isUltimate ? "#38bdf8" : "#ffd166";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = isUltimate ? "#e0f2fe" : "#ffd166";
      ctx.fillText(isUltimate ? "👓店長MAX" : `👓店長Lv.${lv}`, manager.x, manager.y + 32);
      ctx.restore();
      if (manager.shoutTimer > 0 && manager.shoutText) {
        drawSpeechBubble(ctx, manager.x, manager.y - 40, manager.shoutText, "#fef3c7", "#b45309", "#451a03", 0.94);
      }
      return;
    }

    ctx.save();
    ctx.translate(manager.x, manager.y + bob);

    // Lv.4 最終形態：知性あふれる究極インテリ店長オーラ（青銀〜金）
    if (isUltimate) {
      const aura = 26 + Math.sin(t * 14) * 3.5;
      const grad = ctx.createRadialGradient(0, -2, 6, 0, -2, aura);
      grad.addColorStop(0, "rgba(186, 230, 253, 0.85)");
      grad.addColorStop(0.6, "rgba(56, 189, 248, 0.45)");
      grad.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -2, aura, 0, Math.PI * 2);
      ctx.fill();
    }

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.24)";
    ctx.beginPath();
    ctx.ellipse(0, 16, 14, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 蹴りモーション（インテリ店長がクレーマーや不良を蹴り飛ばした瞬間！）
    if (manager.kickTimer > 0) {
      ctx.rotate(-0.35);
      // 華麗なハイキック
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      roundRect(ctx, 8, 2, 20, 8, 3);
      ctx.fill();
      ctx.stroke();
    }

    // インテリ店長スーツ（Lvが上がるほど洗練された濃紺エリートスーツ＋金ピンへ！）
    ctx.fillStyle = lv >= 3 ? "#0f172a" : lv === 2 ? "#1e3a5f" : "#334155";
    ctx.strokeStyle = isUltimate ? "#38bdf8" : "#ffd166";
    ctx.lineWidth = isUltimate ? 2.4 : 1.8;
    roundRect(ctx, -13, -3, 26, 18, 7);
    ctx.fill();
    ctx.stroke();

    // 白ドレスシャツ中央
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(6, -3);
    ctx.lineTo(3, 13);
    ctx.lineTo(-3, 13);
    ctx.closePath();
    ctx.fill();

    // シルクネクタイ（Lv.4はプラチナブルー、Lv.3はワインレッド、Lv.1-2は紺）
    ctx.fillStyle = isUltimate ? "#38bdf8" : lv === 3 ? "#be123c" : "#1d4ed8";
    ctx.fillRect(-1.8, -1, 3.6, 12);

    // 頭
    ctx.fillStyle = "#ffe0bd";
    ctx.strokeStyle = "#2b1d17";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // きりっとしたインテリ七三ヘア
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, -15, 11.2, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    // 目＋インテリ眼鏡（Lv.2〜銀縁眼鏡、Lv.3〜キラッと光るレンズ、Lv.4はキラーン光沢！）
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(-4, -11, 1.5, 0, Math.PI * 2);
    ctx.arc(4, -11, 1.5, 0, Math.PI * 2);
    ctx.fill();

    if (lv >= 2) {
      ctx.fillStyle = isUltimate ? "rgba(224, 242, 254, 0.72)" : "rgba(224, 242, 254, 0.35)";
      ctx.strokeStyle = isUltimate ? "#38bdf8" : "#cbd5e1";
      ctx.lineWidth = 1.5;
      roundRect(ctx, -9, -14.5, 7.5, 5.2, 1.5);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, 1.5, -14.5, 7.5, 5.2, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1.5, -12); ctx.lineTo(1.5, -12);
      ctx.stroke();

      // Lv.3〜 眼鏡キラーン演出
      if (lv >= 3 && Math.sin(t * 4) > 0.4) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, -13.5); ctx.lineTo(-4, -10.2);
        ctx.moveTo(2.5, -13.5); ctx.lineTo(6.5, -10.2);
        ctx.stroke();
      }
    }

    // クールな余裕スマイル
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -8, 3.2, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();

    // アクティブ行動中の道具アイコン
    if (manager.activeAction) {
      ctx.font = "900 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(manager.activeActionIcon || "⚡", 18, -12 + Math.sin(t * 16) * 3);
    }

    ctx.restore();

    // 足元の「👓店長 Lv.X」ラベル
    ctx.save();
    ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = isUltimate ? "#0c4a6e" : "#1e293b";
    roundRect(ctx, manager.x - 30, manager.y + 19, 60, 15, 5);
    ctx.fill();
    ctx.strokeStyle = isUltimate ? "#38bdf8" : "#ffd166";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = isUltimate ? "#e0f2fe" : "#ffd166";
    ctx.fillText(isUltimate ? "👓店長MAX" : `👓店長Lv.${lv}`, manager.x, manager.y + 30);
    ctx.restore();

    if (manager.shoutTimer > 0 && manager.shoutText) {
      drawSpeechBubble(ctx, manager.x, manager.y - 36, manager.shoutText, "#fef3c7", "#b45309", "#451a03", 0.94);
    }
  }

  // ===== キッチンスタッフ描画 =====
  function drawKitchenStaff(ctx, staff, state) {
    const lv = state.upgrades.kitchenLv;
    const t = state.time;
    const isUltimate = lv >= 4;
    const bounce = staff.state === "cooking" ? Math.abs(Math.sin(t * (isUltimate ? 20 : 12) + staff.id)) * 3 : 0;

    if (getSprite(`kitchen_lv${lv}`)) {
      drawSpriteFit(ctx, `kitchen_lv${lv}`, staff.x, staff.y - bounce, { maxW: isUltimate ? 64 : 56, maxH: 58, anchorY: 0.62, shadow: true, shadowY: 16 });
      if (staff.state === "cooking") {
        drawProgressRing(ctx, staff.x, staff.y - 38, 10, staff.progress, isUltimate ? "#ff5722" : "#ffb703");
      }
      return;
    }

    ctx.save();
    ctx.translate(staff.x, staff.y - bounce);

    // Lv.4 炎オーラ
    if (isUltimate) {
      const auraR = 24 + Math.sin(t * 14 + staff.id) * 3;
      const grad = ctx.createRadialGradient(0, -4, 6, 0, -4, auraR);
      grad.addColorStop(0, "rgba(255, 224, 102, 0.7)");
      grad.addColorStop(0.6, "rgba(255, 87, 34, 0.45)");
      grad.addColorStop(1, "rgba(255, 87, 34, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -4, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // コックコート
    ctx.fillStyle = isUltimate ? "#fff3bf" : "#ffffff";
    ctx.strokeStyle = isUltimate ? "#d9480f" : "#3b2f2f";
    ctx.lineWidth = 2;
    roundRect(ctx, -13, -3, 26, 18, 7);
    ctx.fill();
    ctx.stroke();

    // スカーフ
    ctx.fillStyle = isUltimate ? "#ff3b30" : "#e63946";
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.lineTo(0, 6);
    ctx.lineTo(6, -2);
    ctx.closePath();
    ctx.fill();

    // 頭
    ctx.fillStyle = "#ffe0bd";
    ctx.beginPath();
    ctx.arc(0, -11, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // コック帽（Lvが高いほど立派に）
    const hatH = 10 + lv * 2.5;
    ctx.fillStyle = isUltimate ? "#ffd166" : "#ffffff";
    ctx.beginPath();
    ctx.arc(-5, -19 - hatH * 0.4, 6, 0, Math.PI * 2);
    ctx.arc(5, -19 - hatH * 0.4, 6, 0, Math.PI * 2);
    ctx.arc(0, -21 - hatH * 0.5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-9, -22, 18, 6);

    // フライパン振り演出
    if (staff.state === "cooking") {
      const panRot = Math.sin(t * (isUltimate ? 28 : 16) + staff.id) * 0.35;
      ctx.save();
      ctx.translate(14, 2);
      ctx.rotate(panRot);
      ctx.fillStyle = "#343a40";
      ctx.fillRect(0, -2, 12, 4);
      ctx.beginPath();
      ctx.ellipse(15, 0, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();

    if (staff.state === "cooking") {
      drawProgressRing(ctx, staff.x, staff.y - 34, 10, staff.progress, isUltimate ? "#ff5722" : "#ffb703");
    }
  }

  // ===== ウェイトレス描画（レジ打ち専任スタッフも区別描画） =====
  function drawWaitress(ctx, staff, state) {
    const lv = state.upgrades.waitressLv;
    const isCashier = !!staff.isCashier;
    const spriteKey = isCashier ? `cashier_lv${lv}` : `waitress_lv${lv}`;
    const t = state.time;
    const isUltimate = lv >= 4;

    if (getSprite(spriteKey)) {
      if (isUltimate && !isCashier && staff.trail && staff.trail.length > 0) {
        staff.trail.forEach((pt, idx) => {
          const alpha = ((idx + 1) / (staff.trail.length + 1)) * 0.35;
          drawSpriteFit(ctx, spriteKey, pt.x, pt.y, { maxW: 58, maxH: 56, anchorY: 0.62, alpha });
        });
      }
      const bob = staff.isMoving ? Math.sin(t * (isUltimate ? 22 : 14) + staff.id) * 2.5 : 0;
      drawSpriteFit(ctx, spriteKey, staff.x, staff.y + bob, { maxW: isUltimate ? 62 : 54, maxH: 56, anchorY: 0.62, shadow: true, shadowY: 16 });
      if (staff.carryingDishes && staff.carryingDishes.length > 0) {
        staff.carryingDishes.forEach((d, idx) => {
          drawDishIcon(ctx, staff.x + 17 + idx * 5, staff.y - 4 - idx * 6, d.dishType, 0.78);
        });
      }
      if (isCashier) {
        ctx.save();
        ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#064e3b";
        roundRect(ctx, staff.x - 27, staff.y + 19, 54, 15, 5);
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        ctx.fillText("🧾レジ専任", staff.x, staff.y + 30);
        ctx.restore();
      }
      if (staff.state === "registering") {
        drawProgressRing(ctx, staff.x, staff.y - 36, 10, staff.workProgress, isCashier ? "#ffd166" : "#4cd97b");
      }
      return;
    }

    // Lv.4 分身ダッシュ残像
    if (isUltimate && !isCashier && staff.trail && staff.trail.length > 0) {
      staff.trail.forEach((pt, idx) => {
        const alpha = ((idx + 1) / (staff.trail.length + 1)) * 0.38;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#ff8fab";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    const bob = staff.isMoving ? Math.sin(t * (isUltimate ? 22 : 14) + staff.id) * 2.5 : 0;

    ctx.save();
    ctx.translate(staff.x, staff.y + bob);

    if (isUltimate) {
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      grad.addColorStop(0, isCashier ? "rgba(76, 217, 123, 0.55)" : "rgba(255, 209, 102, 0.55)");
      grad.addColorStop(1, "rgba(255, 107, 157, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 15, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 制服ワンピース＆エプロン（レジ専任はエメラルド＋金リボン）
    ctx.fillStyle = isCashier ? "#10b981" : isUltimate ? "#ff4d8d" : "#ff6b35";
    ctx.strokeStyle = isCashier ? "#064e3b" : "#3b1d14";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(10, -2);
    ctx.lineTo(14, 15);
    ctx.lineTo(-14, 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 白エプロン
    ctx.fillStyle = isCashier ? "#fef3c7" : "#ffffff";
    ctx.beginPath();
    ctx.moveTo(-7, 1);
    ctx.lineTo(7, 1);
    ctx.lineTo(9, 14);
    ctx.lineTo(-9, 14);
    ctx.closePath();
    ctx.fill();

    // 頭＆ポニーテール
    ctx.fillStyle = isCashier ? "#2b2d42" : "#5c3317";
    ctx.beginPath();
    ctx.arc(9, -12, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffe0bd";
    ctx.beginPath();
    ctx.arc(0, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 前髪
    ctx.fillStyle = isCashier ? "#2b2d42" : "#5c3317";
    ctx.beginPath();
    ctx.arc(0, -13, 10, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    // カチューシャ／サンバイザー／Lv.4ティアラリボン
    ctx.fillStyle = isCashier ? "#ffd166" : isUltimate ? "#ffd166" : "#fff";
    ctx.beginPath();
    ctx.ellipse(0, -20, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 持っている料理トレイ
    if (staff.carryingDishes && staff.carryingDishes.length > 0) {
      ctx.fillStyle = "#495057";
      ctx.beginPath();
      ctx.ellipse(15, 0, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      staff.carryingDishes.forEach((d, idx) => {
        drawDishIcon(ctx, 15 + idx * 5, -4 - idx * 5, d.dishType, 0.72);
      });
    }

    ctx.restore();

    // レジ専任の肩書きタグ
    if (isCashier) {
      ctx.save();
      ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#064e3b";
      roundRect(ctx, staff.x - 27, staff.y + 18, 54, 15, 5);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.fillText("🧾レジ専任", staff.x, staff.y + 29);
      ctx.restore();
    }

    if (staff.state === "registering") {
      drawProgressRing(ctx, staff.x, staff.y - 30, 10, staff.workProgress, isCashier ? "#ffd166" : "#4cd97b");
    }
  }

  // ===== サービスお茶係描画（2日目〜イライラMAX客へお茶提供→イライラ半減） =====
  function drawTeaServer(ctx, staff, state) {
    const t = state.time;
    const bob = staff.isMoving ? Math.sin(t * 16 + staff.id) * 2.5 : 0;

    if (getSprite("tea_server")) {
      drawSpriteFit(ctx, "tea_server", staff.x, staff.y + bob, { maxW: 54, maxH: 56, anchorY: 0.62, shadow: true, shadowY: 16 });
      ctx.save();
      ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#14532d";
      roundRect(ctx, staff.x - 24, staff.y + 19, 48, 15, 5);
      ctx.fill();
      ctx.fillStyle = "#bbf7d0";
      ctx.fillText("🍵お茶係", staff.x, staff.y + 30);
      ctx.restore();
      if (staff.shoutTimer > 0 && staff.shoutText) {
        drawSpeechBubble(ctx, staff.x, staff.y - 38, staff.shoutText, "#dcfce7", "#15803d", "#14532d", 0.9);
      }
      return;
    }

    ctx.save();
    ctx.translate(staff.x, staff.y + bob);

    // 優しい抹茶オーラ
    ctx.strokeStyle = "rgba(74, 222, 128, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -1, 19 + Math.sin(t * 8) * 1.5, 0, Math.PI * 2);
    ctx.stroke();

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 15, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 抹茶色の和風エプロン制服
    ctx.fillStyle = "#15803d";
    ctx.strokeStyle = "#052e16";
    ctx.lineWidth = 2;
    roundRect(ctx, -12, -2, 24, 17, 7);
    ctx.fill();
    ctx.stroke();

    // クリーム帯＆前掛け
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(-10, 4, 20, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-7, 8, 14, 7);

    // 頭＆お団子ヘア
    ctx.fillStyle = "#3f2e26";
    ctx.beginPath();
    ctx.arc(0, -21, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffe0bd";
    ctx.beginPath();
    ctx.arc(0, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#3f2e26";
    ctx.beginPath();
    ctx.arc(0, -13, 10, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();

    // お盆＆湯気の立つ熱い緑茶（湯呑み）
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.ellipse(15, 2, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ecfdf5";
    ctx.strokeStyle = "#166534";
    ctx.lineWidth = 1.4;
    roundRect(ctx, 11, -5, 8, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(12.2, -4, 5.6, 2.2);
    // 湯気
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(15, -7);
    ctx.quadraticCurveTo(17 + Math.sin(t * 9) * 2, -12, 14, -16);
    ctx.stroke();

    ctx.restore();

    // 肩書きタグ
    ctx.save();
    ctx.font = "900 10px 'Hiragino Kaku Gothic ProN', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#14532d";
    roundRect(ctx, staff.x - 24, staff.y + 18, 48, 15, 5);
    ctx.fill();
    ctx.fillStyle = "#bbf7d0";
    ctx.fillText("🍵お茶係", staff.x, staff.y + 29);
    ctx.restore();

    if (staff.shoutTimer > 0 && staff.shoutText) {
      drawSpeechBubble(ctx, staff.x, staff.y - 34, staff.shoutText, "#dcfce7", "#15803d", "#14532d", 0.9);
    }
  }

  // ===== アルバイト（皿回収＆皿洗い＋スマホサボり対応）描画 =====
  function drawPartTimer(ctx, staff, state) {
    const lv = state.upgrades.partTimerLv;
    const isSlacking = staff.state === "slacking";
    const t = state.time;
    const isUltimate = lv >= 4;
    const isHustling = staff.hustleTimer > 0;
    const bob = staff.isMoving ? Math.sin(t * (isHustling ? 22 : 15) + staff.id) * 2.5 : 0;
    const ptKey = isSlacking ? "parttimer_slack" : `parttimer_lv${lv}`;

    if (getSprite(ptKey)) {
      const isSlackingInHall = isSlacking && staff.y > 174;
      if (isSlacking) {
        ctx.save();
        const r = 24 + Math.sin(t * (isSlackingInHall ? 13 : 9)) * 3.5;
        ctx.fillStyle = isSlackingInHall ? "rgba(255, 71, 87, 0.28)" : "rgba(255, 209, 102, 0.24)";
        ctx.beginPath();
        ctx.arc(staff.x, staff.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isSlackingInHall ? "#ff4757" : "#ff9f1c";
        ctx.lineWidth = isSlackingInHall ? 3 : 2.6;
        ctx.stroke();
        ctx.restore();
      } else if (isHustling) {
        ctx.save();
        ctx.strokeStyle = "rgba(76, 217, 123, 0.85)";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(staff.x, staff.y, 21 + Math.sin(t * 16) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteFit(ctx, ptKey, staff.x, staff.y + bob, { maxW: isUltimate ? 60 : 54, maxH: 56, anchorY: 0.62, shadow: true, shadowY: 16 });
      if (staff.carryingDirty > 0) {
        drawDirtyPlateStack(ctx, staff.x - 18, staff.y + bob, staff.carryingDirty);
      }
      if (isSlacking) {
        const floatY = Math.sin(t * 7 + staff.id) * 3;
        ctx.save();
        ctx.font = "900 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("📱", staff.x - 18, staff.y - 26 + floatY);
        ctx.fillText(isSlackingInHall ? "💢" : "♪", staff.x + 18, staff.y - 26 - floatY);
        ctx.restore();
        const sScale = 0.92 + Math.sin(t * (isSlackingInHall ? 11 : 8)) * 0.05;
        if (isSlackingInHall) {
          drawSpeechBubble(ctx, staff.x, staff.y - 36, "💢 ホールサボり! 店長一喝!!", "#ff4757", "#7a0c18", "#ffffff", sScale);
        } else {
          drawSpeechBubble(ctx, staff.x, staff.y - 36, "📱 サボり中! 店長呼出!!", "#fff3bf", "#d97706", "#78350f", sScale);
        }
      } else if (staff.shoutTimer > 0 && staff.shoutText) {
        drawSpeechBubble(ctx, staff.x, staff.y - 36, staff.shoutText, "#d8f5a2", "#2b8a3e", "#1b4332", 0.9);
      } else if (staff.state === "washing") {
        drawProgressRing(ctx, staff.x, staff.y - 35, 10, staff.workProgress, "#48cae4");
      }
      return;
    }

    ctx.save();
    ctx.translate(staff.x, staff.y + bob);

    // サボり中の目立つパルスリング（ホールなら赤警告、洗い場なら黄警告）
    const isSlackingInHall = isSlacking && staff.y > 174;
    if (isSlacking) {
      const r = 23 + Math.sin(t * (isSlackingInHall ? 13 : 9)) * 3.5;
      ctx.fillStyle = isSlackingInHall ? "rgba(255, 71, 87, 0.28)" : "rgba(255, 209, 102, 0.24)";
      ctx.beginPath();
      ctx.arc(0, -2, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isSlackingInHall ? "#ff4757" : "#ff9f1c";
      ctx.lineWidth = isSlackingInHall ? 3 : 2.6;
      ctx.stroke();
    } else if (isHustling) {
      ctx.strokeStyle = "rgba(76, 217, 123, 0.85)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -2, 21 + Math.sin(t * 16) * 2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isUltimate) {
      ctx.strokeStyle = "rgba(72, 202, 228, 0.75)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -2, 20 + Math.sin(t * 10) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 影
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 14, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tシャツ＋前掛け
    ctx.fillStyle = isSlacking ? "#64748b" : isUltimate ? "#00b4d8" : "#2a9d8f";
    ctx.strokeStyle = "#143632";
    ctx.lineWidth = 2;
    roundRect(ctx, -12, -2, 24, 16, 7);
    ctx.fill();
    ctx.stroke();

    // 頭（サボり中は少しうつむき気味）
    const headOffsetY = isSlacking ? 2 : 0;
    ctx.fillStyle = "#ffe0bd";
    ctx.beginPath();
    ctx.arc(0, -10 + headOffsetY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // サボり中はスマホ画面の青い光が顔に当たる
    if (isSlacking) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
      ctx.beginPath();
      ctx.arc(4, -7 + headOffsetY, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    // キャップ／ハチマキ
    ctx.fillStyle = isUltimate ? "#ffd166" : "#264653";
    ctx.beginPath();
    ctx.arc(0, -13 + headOffsetY, 10.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-10, -15 + headOffsetY, 22, 3.5);

    // サボり中のスマホ本体
    if (isSlacking) {
      ctx.save();
      ctx.translate(10, 1);
      ctx.rotate(-0.22);
      ctx.fillStyle = "#0f172a";
      roundRect(ctx, -4, -7, 9, 14, 2);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(-2.8, -5, 6.6, 10);
      ctx.restore();
    }

    // 運んでいる汚れた皿
    if (staff.carryingDirty > 0) {
      drawDirtyPlateStack(ctx, -15, 0, staff.carryingDirty);
    }

    ctx.restore();

    if (isSlacking) {
      const floatY = Math.sin(t * 7 + staff.id) * 3;
      ctx.save();
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("📱", staff.x - 18, staff.y - 24 + floatY);
      ctx.fillText(isSlackingInHall ? "💢" : "♪", staff.x + 18, staff.y - 24 - floatY);
      ctx.restore();
      const sScale = 0.92 + Math.sin(t * (isSlackingInHall ? 11 : 8)) * 0.05;
      if (isSlackingInHall) {
        drawSpeechBubble(ctx, staff.x, staff.y - 32, "💢 ホールサボり! 店長一喝!!", "#ff4757", "#7a0c18", "#ffffff", sScale);
      } else {
        drawSpeechBubble(ctx, staff.x, staff.y - 32, "📱 サボり中! 店長呼出!!", "#fff3bf", "#d97706", "#78350f", sScale);
      }
    } else if (staff.shoutTimer > 0 && staff.shoutText) {
      drawSpeechBubble(ctx, staff.x, staff.y - 32, staff.shoutText, "#d8f5a2", "#2b8a3e", "#1b4332", 0.9);
    } else if (staff.state === "washing") {
      drawProgressRing(ctx, staff.x, staff.y - 30, 10, staff.workProgress, "#48cae4");
    }
  }

  // ===== 警備兵描画（仕様通り drawGuard(ctx, guard) として独立分離） =====
  function drawGuard(ctx, guard) {
    const lv = guard.level || 1;
    const t = guard.animTime || performance.now() / 1000;
    const bob = guard.isMoving ? Math.sin(t * (lv >= 4 ? 22 : 13) + (guard.id || 0)) * 2.5 : 0;

    if (getSprite(`guard_lv${lv}`)) {
      if (lv >= 4) {
        ctx.save();
        const auraR = 36 + Math.sin(t * 14) * 4;
        const grad = ctx.createRadialGradient(guard.x, guard.y - 2, 8, guard.x, guard.y - 2, auraR);
        grad.addColorStop(0, "rgba(255, 238, 130, 0.72)");
        grad.addColorStop(0.55, "rgba(255, 107, 53, 0.42)");
        grad.addColorStop(1, "rgba(255, 45, 85, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(guard.x, guard.y - 2, auraR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawSpriteFit(ctx, `guard_lv${lv}`, guard.x, guard.y + bob, { maxW: lv >= 4 ? 76 : 58, maxH: lv >= 4 ? 74 : 60, anchorY: 0.62, shadow: true, shadowY: lv >= 4 ? 20 : 17 });
      if (guard.state === "handling") {
        drawProgressRing(ctx, guard.x, guard.y - (lv >= 4 ? 44 : 38), 10, guard.workProgress || 0, lv >= 3 ? "#38bdf8" : "#ffd166");
      }
      if (guard.shoutTimer > 0 && guard.shoutText) {
        drawSpeechBubble(ctx, guard.x, guard.y - (lv >= 4 ? 46 : 38), guard.shoutText, "#e0f2fe", "#0369a1", "#0c4a6e", 0.9);
      }
      return;
    }

    ctx.save();
    ctx.translate(guard.x, guard.y + bob);

    // ----- Lv.4 最終形態：ムキムキ刺青サングラス -----
    if (lv >= 4) {
      // 1. 発光オーラ（金〜紅の衝撃オーラ）
      const pulse = Math.sin(t * 14) * 4;
      const auraR = 36 + pulse;
      const grad = ctx.createRadialGradient(0, -2, 8, 0, -2, auraR);
      grad.addColorStop(0, "rgba(255, 238, 130, 0.88)");
      grad.addColorStop(0.55, "rgba(255, 107, 53, 0.55)");
      grad.addColorStop(1, "rgba(255, 45, 85, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, -2, auraR, 0, Math.PI * 2);
      ctx.fill();

      // オーラの電撃スパーク線
      ctx.strokeStyle = "#fff3b0";
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const ang = t * 5 + (i * Math.PI) / 3;
        const r1 = 22;
        const r2 = 30 + (i % 2) * 5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1 - 2);
        ctx.lineTo(Math.cos(ang + 0.15) * r2, Math.sin(ang + 0.15) * r2 - 2);
        ctx.stroke();
      }

      // 影
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath();
      ctx.ellipse(0, 20, 22, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 極太マッスル両腕（露出＋トライバル刺青）
      ctx.fillStyle = "#f1b588";
      ctx.strokeStyle = "#3a1c0e";
      ctx.lineWidth = 2.4;

      // 左肩・上腕
      ctx.beginPath();
      ctx.ellipse(-22, 1, 10, 11, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 右肩・上腕
      ctx.beginPath();
      ctx.ellipse(22, 1, 10, 11, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 腕〜肩のトライバル刺青模様（左右）
      ctx.strokeStyle = "#161922";
      ctx.lineWidth = 2.2;
      // 左トライバル
      ctx.beginPath();
      ctx.moveTo(-28, -4);
      ctx.lineTo(-20, -1);
      ctx.lineTo(-26, 3);
      ctx.lineTo(-18, 6);
      ctx.moveTo(-24, -7);
      ctx.lineTo(-17, -4);
      ctx.stroke();
      // 右トライバル
      ctx.beginPath();
      ctx.moveTo(28, -4);
      ctx.lineTo(20, -1);
      ctx.lineTo(26, 3);
      ctx.lineTo(18, 6);
      ctx.moveTo(24, -7);
      ctx.lineTo(17, -4);
      ctx.stroke();

      // 逆三角形の極太マッスル胴体（黒タンクトップ）
      ctx.fillStyle = "#18181b";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-20, -8);
      ctx.lineTo(20, -8);
      ctx.lineTo(13, 18);
      ctx.lineTo(-13, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 胸筋ライン＆金チェーン
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -4, 9, 0.2, Math.PI - 0.2);
      ctx.stroke();

      // 頭（精悍な輪郭）
      ctx.fillStyle = "#f1b588";
      ctx.strokeStyle = "#3a1c0e";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -16, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 逆立ち短髪
      ctx.fillStyle = "#111116";
      ctx.beginPath();
      ctx.moveTo(-11, -20);
      ctx.lineTo(-8, -29);
      ctx.lineTo(-3, -25);
      ctx.lineTo(0, -31);
      ctx.lineTo(4, -25);
      ctx.lineTo(9, -29);
      ctx.lineTo(11, -20);
      ctx.closePath();
      ctx.fill();

      // 漆黒グラサン＋キラーン光沢
      ctx.fillStyle = "#09090b";
      roundRect(ctx, -11, -20, 10, 6.5, 2);
      ctx.fill();
      roundRect(ctx, 1, -20, 10, 6.5, 2);
      ctx.fill();
      ctx.fillRect(-1, -18, 2, 2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-9, -18.5);
      ctx.lineTo(-5, -15);
      ctx.moveTo(3, -18.5);
      ctx.lineTo(7, -15);
      ctx.stroke();

      // ニヤリ口
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.quadraticCurveTo(1, -8, 5, -11);
      ctx.stroke();

      ctx.restore();

      // 吹き出し（撃退直後など）
      if (guard.shoutTimer > 0 && guard.shoutText) {
        drawSpeechBubble(ctx, guard.x, guard.y - 38, guard.shoutText, "#ffd166", "#7f1d1d", "#2b0909", 1.05);
      }
      return;
    }

    // ----- Lv.1〜Lv.3 描画 -----
    // 影
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.beginPath();
    ctx.ellipse(0, 16, 12 + lv * 2, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 体格スケール（Lv1: 標準24 / Lv2: ガッチリ30 / Lv3: SP体格36）
    const bodyW = lv === 1 ? 24 : lv === 2 ? 30 : 35;
    const bodyH = lv === 1 ? 17 : lv === 2 ? 19 : 21;

    // 制服ベース
    ctx.fillStyle = lv === 1 ? "#3b5998" : lv === 2 ? "#1e3a5f" : "#1f2937";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    roundRect(ctx, -bodyW / 2, -3, bodyW, bodyH, 7);
    ctx.fill();
    ctx.stroke();

    if (lv === 1) {
      // Lv.1 新人ガードマン：白い襟＋警棒
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(0, 4);
      ctx.lineTo(4, -3);
      ctx.closePath();
      ctx.fill();

      // 警棒
      ctx.save();
      ctx.translate(bodyW / 2 + 2, 4);
      ctx.rotate(guard.state === "handling" ? Math.sin(t * 24) * 0.6 : -0.4);
      ctx.fillStyle = "#111827";
      roundRect(ctx, -2, -12, 4.5, 16, 2);
      ctx.fill();
      ctx.restore();
    } else if (lv === 2) {
      // Lv.2 ベテラン警備：金バッジ＋無線機（肩アンテナ）
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(-6, 3, 3, 0, Math.PI * 2);
      ctx.fill();

      // 肩無線機
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(8, -5, 6, 9);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(11, -5);
      ctx.lineTo(13, -15);
      ctx.stroke();
      // 点滅LED
      ctx.fillStyle = Math.sin(t * 10) > 0 ? "#22c55e" : "#14532d";
      ctx.beginPath();
      ctx.arc(11, -2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (lv === 3) {
      // Lv.3 タクティカルSP：防弾ベスト＋SPプレート＋装甲肩
      ctx.fillStyle = "#111827";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      roundRect(ctx, -12, -1, 24, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#38bdf8";
      ctx.font = "900 8px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("SP", 0, 10);

      // タックル中のスピードライン
      if (guard.state === "chasing") {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, -4); ctx.lineTo(-30, -4);
        ctx.moveTo(-20, 6); ctx.lineTo(-28, 6);
        ctx.stroke();
      }
    }

    // 頭
    ctx.fillStyle = "#f5cca0";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 帽子 or ヘッドセット
    if (lv <= 2) {
      ctx.fillStyle = lv === 1 ? "#1e3a8a" : "#0f172a";
      ctx.beginPath();
      ctx.arc(0, -16, 11, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-12, -17, 24, 4);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(-3, -21, 6, 3);
    } else {
      // Lv.3 SPのクールな短髪＋インカム＋細身サングラス
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, -15, 10.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#020617";
      ctx.fillRect(-9, -15, 8, 4.5);
      ctx.fillRect(1, -15, 8, 4.5);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(9, -11, 3, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }

    // 目（Lv.1-2）
    if (lv <= 2) {
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-4, -11, 1.5, 0, Math.PI * 2);
      ctx.arc(4, -11, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    if (guard.state === "handling") {
      drawProgressRing(ctx, guard.x, guard.y - 34, 10, guard.workProgress || 0, lv >= 3 ? "#38bdf8" : "#ffd166");
    }
    if (guard.shoutTimer > 0 && guard.shoutText) {
      drawSpeechBubble(ctx, guard.x, guard.y - 34, guard.shoutText, "#e0f2fe", "#0369a1", "#0c4a6e", 0.9);
    }
  }

  // ===== エフェクト＆フローティングテキスト描画 =====
  function drawEffects(ctx, state) {
    // 衝撃波リング
    state.shockwaves.forEach((sw) => {
      const ratio = 1 - sw.life / sw.maxLife;
      const r = sw.startR + (sw.endR - sw.startR) * ratio;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - ratio);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * (1 - ratio * 0.6);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // パーティクル
    state.particles.forEach((p) => {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // ポップアップテキスト
    state.popups.forEach((pop) => {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `900 ${pop.size || 15}px 'Hiragino Kaku Gothic ProN', sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(25, 12, 6, 0.85)";
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color || "#ffd166";
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    });
  }

  // ===== メイン描画エントリー =====
  function render(ctx, state) {
    ctx.save();

    drawFloor(ctx, state);

    // テーブル描画
    state.tables.forEach((table) => drawTable(ctx, table, state));

    // Yソートしてキャラクターを奥から手前に描画
    const entities = [];
    state.customers.forEach((c) => entities.push({ y: c.y, draw: () => drawCustomer(ctx, c, state) }));
    state.staff.kitchen.forEach((k) => entities.push({ y: k.y, draw: () => drawKitchenStaff(ctx, k, state) }));
    state.staff.waitress.forEach((w) => entities.push({ y: w.y, draw: () => drawWaitress(ctx, w, state) }));
    state.staff.partTimer.forEach((p) => entities.push({ y: p.y, draw: () => drawPartTimer(ctx, p, state) }));
    (state.staff.teaServer || []).forEach((ts) => entities.push({ y: ts.y, draw: () => drawTeaServer(ctx, ts, state) }));
    (state.staff.robots || []).forEach((bot) => entities.push({ y: bot.y, draw: () => drawServeRobot(ctx, bot, state) }));
    (state.staff.cleanRobots || []).forEach((cb) => entities.push({ y: cb.y, draw: () => drawCleanRobot(ctx, cb, state) }));
    if (state.manager) {
      entities.push({ y: state.manager.y + 2, draw: () => drawManager(ctx, state.manager, state) });
    }
    state.staff.guard.forEach((g) => {
      g.animTime = state.time;
      entities.push({ y: g.y, draw: () => drawGuard(ctx, g) });
    });
    state.nampas.forEach((n) =>
      entities.push({
        y: n.y + 4,
        draw: () => {
          if (n.kind === "boss_yankee") drawBossYankee(ctx, n, state);
          else if (n.kind === "biker_yankee") drawBikerYankee(ctx, n, state);
          else if (n.kind === "yankee") drawYankee(ctx, n, state);
          else drawNampa(ctx, n, state);
          drawEnemyHpBar(ctx, n, n.kind === "biker_yankee" || n.kind === "boss_yankee" ? 24 : 20);
        },
      })
    );
    (state.complainers || []).forEach((comp) =>
      entities.push({
        y: comp.y + 5,
        draw: () => drawComplainer(ctx, comp, state),
      })
    );
    (state.executives || []).forEach((exec) =>
      entities.push({
        y: exec.y + 5,
        draw: () => drawExecutive(ctx, exec, state),
      })
    );

    entities.sort((a, b) => a.y - b.y);
    entities.forEach((e) => e.draw());

    // ゲリラ豪雨イベントの雨エフェクトのみ（夜間の暗転は見づらいため廃止！）
    if (state.dailyEvent && state.dailyEvent.id === "storm") {
      ctx.strokeStyle = "rgba(186, 230, 253, 0.3)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 28; i++) {
        const rx = ((i * 97 + state.time * 320) % (state.width + 60)) - 30;
        const ry = ((i * 61 + state.time * 540) % (state.height + 60)) - 30;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 8, ry + 18);
        ctx.stroke();
      }
    }

    // エフェクト類は最前面
    drawEffects(ctx, state);

    // 怒り危険時の画面赤ビネット演出
    if (state.anger >= 70) {
      const dangerAlpha = ((state.anger - 70) / 30) * (0.22 + Math.sin(state.time * 8) * 0.08);
      ctx.strokeStyle = `rgba(255, 45, 85, ${Math.max(0, dangerAlpha)})`;
      ctx.lineWidth = 20;
      ctx.strokeRect(0, 0, state.width, state.height);
    }

    ctx.restore();
  }

  // グローバル公開（drawGuard単体も直接参照可能）
  global.drawGuard = drawGuard;
  global.FamiRenderer = {
    render,
    registerSprite,
    drawFloor,
    drawTable,
    drawCustomer,
    drawNampa,
    drawYankee,
    drawBikerYankee,
    drawBossYankee,
    drawComplainer,
    drawExecutive,
    drawManager,
    drawServeRobot,
    drawCleanRobot,
    drawKitchenStaff,
    drawWaitress,
    drawTeaServer,
    drawPartTimer,
    drawGuard,
    drawEffects,
  };
})(window);
