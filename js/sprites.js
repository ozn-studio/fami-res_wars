/**
 * ファミレスウォーズ - PNGスプライト一括プリロード & 登録モジュール
 */
(function (global) {
  const SPRITE_BASE = "assets/sprites/";

  const SPRITE_LIST = [
    "floor_bg",
    "manager_lv1",
    "manager_lv2",
    "manager_lv3",
    "manager_lv4",
    "guard_lv1",
    "guard_lv2",
    "guard_lv3",
    "guard_lv4",
    "waitress_lv1",
    "waitress_lv2",
    "waitress_lv3",
    "waitress_lv4",
    "cashier",
    "tea_server",
    "kitchen_lv1",
    "kitchen_lv2",
    "kitchen_lv3",
    "kitchen_lv4",
    "parttimer_lv1",
    "parttimer_lv2",
    "parttimer_lv3",
    "parttimer_slack",
    "nampa",
    "yankee",
    "biker_yankee",
    "boss_yankee",
    "complainer",
    "executive",
    "cust_woman",
    "cust_man",
    "cust_child",
    "cust_club",
    "cust_bigeater",
    "cust_foodfighter",
    "cust_salaryman",
    "cust_critic",
    "cust_streamer",
    "serve_robot",
    "clean_robot",
    "table",
    "table_tablet",
    "dish_0",
    "dish_1",
    "dish_2",
    "dish_3",
    "equip_pc",
    "equip_drinkbar",
    "equip_dishwasher",
  ];

  // エイリアス（同一スプライトを複数Lvキーに割り当て）
  const ALIASES = {
    cashier: ["cashier_lv1", "cashier_lv2", "cashier_lv3", "cashier_lv4"],
    parttimer_lv3: ["parttimer_lv4"],
  };

  let loadedCount = 0;
  let failedCount = 0;

  function loadAllSprites() {
    if (!global.FamiRenderer || typeof global.FamiRenderer.registerSprite !== "function") {
      return;
    }
    SPRITE_LIST.forEach((key) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        loadedCount += 1;
        global.FamiRenderer.registerSprite(key, img);
        const aliases = ALIASES[key];
        if (aliases) {
          aliases.forEach((aliasKey) => global.FamiRenderer.registerSprite(aliasKey, img));
        }
      };
      img.onerror = () => {
        failedCount += 1;
      };
      img.src = `${SPRITE_BASE}${key}.png?v=2`;
    });
  }

  global.FamiSprites = {
    loadAllSprites,
    getStatus: () => ({ total: SPRITE_LIST.length, loaded: loadedCount, failed: failedCount }),
  };

  loadAllSprites();
})(window);
