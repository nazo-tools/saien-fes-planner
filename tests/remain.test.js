// 残数データの検算と、売り切れの回の扱い。
import { describe, it, expect } from "vitest";
import { SHOWS } from "../shows.js";
import { REMAIN, remainOf, isSoldOut } from "../remain.js";
import { slotFace, fitsPlan } from "../planner.js";
import { arrange, explainMissing } from "../arrange.js";

describe("REMAIN", () => {
  const byId = new Map(SHOWS.map((s) => [s.id, s]));

  it("書いた回はすべて実在し、残数は0以上の整数", () => {
    for (const [day, perShow] of Object.entries(REMAIN)) {
      for (const [id, perStart] of Object.entries(perShow)) {
        const starts = (byId.get(id)?.slots[day] ?? []).map((x) => x.start);
        for (const [start, n] of Object.entries(perStart)) {
          expect(starts, `${id} ${day} ${start}`).toContain(start);
          expect(Number.isInteger(n) && n >= 0, `${id} ${start}`).toBe(true);
        }
      }
    }
  });

  it("1日目は再入場チケット以外の全回に残数がある", () => {
    const missing = [];
    for (const s of SHOWS) {
      for (const x of s.slots["12-12"] ?? []) {
        if (remainOf(s.id, "12-12", x.start) == null) missing.push(`${s.id} ${x.start}`);
      }
    }
    expect(missing).toEqual(["opaque 19:25"]);
  });

  it("売り切れはメリクリの13:00と17:50", () => {
    expect(isSoldOut("merikuri", "12-12", "13:00")).toBe(true);
    expect(isSoldOut("merikuri", "12-12", "17:50")).toBe(true);
    expect(isSoldOut("merikuri", "12-12", "13:20")).toBe(false);
    expect(isSoldOut("merikuri", "12-13", "13:00")).toBe(false);
  });
});

describe("売り切れの回", () => {
  const show = { id: "a", slots: { d1: [{ start: "10:00", end: "11:00" }, { start: "13:00", end: "14:00" }] } };
  const sold = (id, day, start) => id === "a" && start === "10:00";

  it("ボタンは「完売」になる。選んでいれば選択中のまま", () => {
    expect(slotFace({ state: "free" }, show.slots.d1[0], { soldOut: true })).toEqual({ kind: "soldout", word: "完売" });
    expect(slotFace({ state: "conflict", with: [] }, show.slots.d1[0], { soldOut: true }).kind).toBe("soldout");
    expect(slotFace({ state: "chosen" }, show.slots.d1[0], { soldOut: true }).kind).toBe("chosen");
  });

  it("「今の予定に入るものだけ」では、売り切れの回しか入らない公演を出さない", () => {
    const plan = [{ label: "昼", day: "d1", start: "12:30", end: "14:30" }];
    expect(fitsPlan(show, "d1", plan, 0)).toBe(true);
    expect(fitsPlan(show, "d1", plan, 0, { soldOut: sold })).toBe(false);
  });

  it("組み合わせでは売り切れの回を使わない", () => {
    const opts = { days: ["d1"], buffer: 0, soldOut: sold };
    const res = arrange([show], ["a"], [], opts);
    expect(res.best).toBe(1);
    expect(res.plans[0].picks.map((p) => p.start)).toEqual(["13:00"]);
  });

  it("全部売り切れの公演は「回がない」理由に入る", () => {
    const all = () => true;
    expect(explainMissing([show], ["a"], [], { days: ["d1"], buffer: 0, soldOut: all }).noSlot).toEqual(["a"]);
  });
});
