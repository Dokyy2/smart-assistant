import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

globalThis.window = {};
vm.runInThisContext(fs.readFileSync(new URL("../data/services.js", import.meta.url), "utf8"));
globalThis.services = globalThis.window.services;
const app = fs.readFileSync(new URL("../scripts/app.js", import.meta.url), "utf8");
const segment = app.slice(app.indexOf("function normalize"), app.indexOf("function getExtraIntro"));
vm.runInThisContext(segment);

const top = text => detectServices(text)[0]?.name;

test("ordinary phrases do not become a birth-registration request", () => {
  assert.deepEqual(detectServices("تمام شكرا"), []);
  assert.deepEqual(detectServices("عايز كتاب"), []);
  assert.deepEqual(detectServices("ابني سخن اعمل ايه"), []);
});

test("core Egyptian Arabic requests route to the right service", () => {
  assert.equal(top("مراتي ولدت عايز شهادة ميلاد"), "تسجيل المواليد");
  assert.equal(top("ابني عنده 4 شهور تطعيمه امتى"), "التطعيمات");
  assert.equal(top("ابني عنده ٤ شهور تطعيمه امتى"), "التطعيمات");
  assert.equal(top("عايز عنوان مكتب صحة العباسية"), "جميع مكاتب الصحة بالقاهرة");
  assert.equal(top("المكتب قافل يوم الجمعة اروح فين"), "خدمات الطوارئ");
  assert.equal(top("عايزة اركب لولب"), "تنمية الأسرة");
  assert.equal(top("حقنة منع الحمل"), "تنمية الأسرة");
  assert.equal(top("بطاقة التأمين ضاعت"), "التأمين الصحي");
  assert.equal(top("شهادة وفاة والدي"), "تسجيل الوفيات");
});

test("urgent medical wording is detected before service routing", () => {
  assert.equal(isUrgentMedicalText("عندي ألم في صدري ومش قادر اتنفس"), true);
  assert.equal(isUrgentMedicalText("عايز شهادة ميلاد"), false);
});
